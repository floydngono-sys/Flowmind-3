export type FocusLevel = 'minimal' | 'strict' | 'maximum';

export interface FocusState {
  isActive: boolean;
  level: FocusLevel;
  startedAt: Date;
  elapsedSeconds: number;
  targetDuration?: number;
  isPaused?: boolean;
  pausedAt?: Date;
  totalPausedSeconds?: number;
}

export interface StrictModeSettings {
  enabled: boolean;
  blockedWebsites: string[];
  blockedUrlPatterns?: RegExp[];
  gracePeriodSeconds: number;
  allowEmergencyExit: boolean;
  penaltySeconds: number;
  blockNewTabs?: boolean;
  blockDownloads?: boolean;
}

export interface FocusViolation {
  id?: string;
  timestamp: Date;
  type: 'tab_switch' | 'blocked_site' | 'window_blur' | 'new_tab' | 'download_attempt';
  duration: number;
  penaltyApplied: boolean;
  sessionId?: string;
  blockedDomain?: string;
  severity?: 'minor' | 'moderate' | 'severe';
  recovered?: boolean;
}

export interface TabDetectionEvent {
  timestamp: Date;
  eventType: 'tab_switch' | 'tab_close' | 'tab_open' | 'focus_change';
  currentTab?: string;
  previousTab?: string;
  url?: string;
}

export interface WebsiteBlockInfo {
  domain: string;
  matchedPattern: string;
  reason: string;
  category?: string;
  addedDate?: Date;
  isCustom?: boolean;
}

export interface FocusAnalytics {
  focusedTime: number;
  pausedTime: number;
  interruptionCount: number;
  violationCount: number;
  totalPenalty: number;
  focusScore: number;
  interruptions: TabDetectionEvent[];
}

const DEFAULT_BLOCKED_SITES = [
  'youtube.com',
  'reddit.com',
  'twitter.com',
  'x.com',
  'tiktok.com',
  'facebook.com',
  'instagram.com',
  'netflix.com',
  'twitch.tv',
  'linkedin.com',
];

export class FocusService {
  private isFullscreenEnabled = false;
  private focusState: FocusState | null = null;
  private distractionCheckInterval: number | null = null;
  private focusStartTime: number | null = null;
  private strictModeSettings: StrictModeSettings;
  private violations: FocusViolation[] = [];
  private tabDetectionEvents: TabDetectionEvent[] = [];
  private tabSwitchTimestamp: number | null = null;
  private visibilityChangeListener: (() => void) | null = null;
  private beforeUnloadListener: ((e: BeforeUnloadEvent) => void) | null = null;
  private onViolationCallback: ((violation: FocusViolation) => void) | null = null;
  private onTabDetectionCallback: ((event: TabDetectionEvent) => void) | null = null;
  private currentSessionId: string | null = null;
  private pausedTime = 0;
  private pauseStartTime: number | null = null;
  private blockDownloadListener: ((e: Event) => void) | null = null;
  private blockNewTabListener: ((e: KeyboardEvent) => void) | null = null;
  private customBlockedDomains = new Map<string, WebsiteBlockInfo>();

  constructor() {
    this.strictModeSettings = {
      enabled: false,
      blockedWebsites: [...DEFAULT_BLOCKED_SITES],
      gracePeriodSeconds: 10,
      allowEmergencyExit: true,
      penaltySeconds: 120,
      blockNewTabs: false,
      blockDownloads: false,
    };
    this.loadSettings();
    this.loadCustomBlockedDomains();
  }

  private loadSettings(): void {
    try {
      const saved = localStorage.getItem('focus_strict_settings');
      if (saved) {
        this.strictModeSettings = { ...this.strictModeSettings, ...JSON.parse(saved) };
      }
    } catch (error) {
      console.error('Failed to load strict mode settings:', error);
    }
  }

  private saveSettings(): void {
    try {
      localStorage.setItem('focus_strict_settings', JSON.stringify(this.strictModeSettings));
    } catch (error) {
      console.error('Failed to save strict mode settings:', error);
    }
  }

  updateStrictModeSettings(settings: Partial<StrictModeSettings>): void {
    this.strictModeSettings = { ...this.strictModeSettings, ...settings };
    this.saveSettings();
  }

  getStrictModeSettings(): StrictModeSettings {
    return { ...this.strictModeSettings };
  }

  setViolationCallback(callback: (violation: FocusViolation) => void): void {
    this.onViolationCallback = callback;
  }

  clearViolationCallback(): void {
    this.onViolationCallback = null;
  }

  getViolations(): FocusViolation[] {
    return [...this.violations];
  }

  clearViolations(): void {
    this.violations = [];
  }

  async enableStrictFocusMode(level: FocusLevel = 'strict'): Promise<void> {
    this.focusState = {
      isActive: true,
      level,
      startedAt: new Date(),
      elapsedSeconds: 0,
      isPaused: false,
      totalPausedSeconds: 0,
    };

    document.body.classList.add('focus-mode', `focus-${level}`);

    if (level === 'maximum') {
      await this.requestFullscreen();
      await this.disableNotifications();
      this.preventTabSwitching();
      this.hideDistractions();
      this.enableBlockNewTabs();
      this.enableBlockDownloads();
    } else if (level === 'strict') {
      this.hideDistractions();
      this.reduceMotion();
      this.enableBlockNewTabs();
    }

    this.focusStartTime = Date.now();
    this.startFocusTracking();
  }

  private async requestFullscreen(): Promise<void> {
    try {
      const elem = document.documentElement;
      if (elem.requestFullscreen) {
        await elem.requestFullscreen();
        this.isFullscreenEnabled = true;
      }
    } catch (error) {
      console.warn('Fullscreen request failed:', error);
    }
  }

  private async disableNotifications(): Promise<void> {
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        try {
          const registration = await navigator.serviceWorker.ready;
          const notifications = await registration.getNotifications();
          notifications.forEach(n => n.close());
        } catch (error) {
          console.warn('Failed to disable notifications:', error);
        }
      }
    }
  }

  private preventTabSwitching(): void {
    this.visibilityChangeListener = () => {
      if (!this.focusState?.isActive) return;

      if (document.hidden) {
        this.tabSwitchTimestamp = Date.now();

        if (this.strictModeSettings.enabled) {
          const message = `Focus Mode: You have ${this.strictModeSettings.gracePeriodSeconds}s to return before penalty.`;
          console.warn(message);

          try {
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification('Focus Mode Warning', {
                body: message,
                tag: 'focus-warning',
                requireInteraction: true,
              });
            }
          } catch (error) {
            console.error('Notification error:', error);
          }
        }
      } else if (!document.hidden && this.tabSwitchTimestamp) {
        const duration = Math.floor((Date.now() - this.tabSwitchTimestamp) / 1000);

        if (this.strictModeSettings.enabled && duration > this.strictModeSettings.gracePeriodSeconds) {
          const violation: FocusViolation = {
            timestamp: new Date(),
            type: 'tab_switch',
            duration,
            penaltyApplied: true,
          };

          this.violations.push(violation);

          if (this.onViolationCallback) {
            this.onViolationCallback(violation);
          }
        }

        this.tabSwitchTimestamp = null;
      }
    };

    document.addEventListener('visibilitychange', this.visibilityChangeListener);

    this.beforeUnloadListener = (e: BeforeUnloadEvent) => {
      if (this.focusState?.isActive && this.strictModeSettings.enabled && !this.strictModeSettings.allowEmergencyExit) {
        e.preventDefault();
        e.returnValue = 'You are in strict focus mode. Are you sure you want to leave?';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', this.beforeUnloadListener);
  }

  private hideDistractions(): void {
    const style = document.createElement('style');
    style.id = 'focus-mode-styles';
    style.textContent = `
      .focus-mode {
        --focus-overlay: rgba(0, 0, 0, 0.02);
      }

      .focus-mode .distraction-zone {
        opacity: 0.3;
        pointer-events: none;
      }

      .focus-strict .distraction-zone {
        display: none !important;
      }

      .focus-maximum {
        overflow: hidden;
      }

      .focus-maximum .focus-timer {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        z-index: 10000;
        background: white;
        padding: 3rem;
        border-radius: 1rem;
        box-shadow: 0 20px 25px rgba(0, 0, 0, 0.1);
      }

      body.focus-mode {
        background-color: rgba(255, 255, 255, 0.98);
      }
    `;
    document.head.appendChild(style);
  }

  private reduceMotion(): void {
    document.body.style.setProperty('--animation-duration', '0.1s');
    document.body.classList.add('prefers-reduced-motion');
  }

  private startFocusTracking(): void {
    if (this.distractionCheckInterval !== null) {
      clearInterval(this.distractionCheckInterval);
    }

    this.distractionCheckInterval = window.setInterval(() => {
      if (this.focusState && this.focusStartTime) {
        this.focusState.elapsedSeconds = Math.floor((Date.now() - this.focusStartTime) / 1000);
      }
    }, 1000);
  }

  async disableFocusMode(): Promise<void> {
    if (!this.focusState?.isActive) return;

    document.body.classList.remove('focus-mode', `focus-${this.focusState.level}`);

    const styleEl = document.getElementById('focus-mode-styles');
    if (styleEl) {
      styleEl.remove();
    }

    document.body.classList.remove('prefers-reduced-motion');

    if (this.isFullscreenEnabled && document.fullscreenElement) {
      try {
        await document.exitFullscreen();
        this.isFullscreenEnabled = false;
      } catch (error) {
        console.warn('Exit fullscreen failed:', error);
      }
    }

    if (this.distractionCheckInterval !== null) {
      clearInterval(this.distractionCheckInterval);
      this.distractionCheckInterval = null;
    }

    if (this.visibilityChangeListener) {
      document.removeEventListener('visibilitychange', this.visibilityChangeListener);
      this.visibilityChangeListener = null;
    }

    if (this.beforeUnloadListener) {
      window.removeEventListener('beforeunload', this.beforeUnloadListener);
      this.beforeUnloadListener = null;
    }

    this.disableBlockDownloads();
    this.disableBlockNewTabs();

    this.tabSwitchTimestamp = null;
    this.focusState = null;
    this.focusStartTime = null;

    return Promise.resolve();
  }

  isFocusModeActive(): boolean {
    return this.focusState?.isActive ?? false;
  }

  getFocusState(): FocusState | null {
    return this.focusState;
  }

  getFocusLevel(): FocusLevel | null {
    return this.focusState?.level ?? null;
  }

  async enableAmbientMode(): Promise<void> {
    const style = document.createElement('style');
    style.id = 'ambient-mode-styles';
    style.textContent = `
      @keyframes gentle-pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.97; }
      }

      body.ambient-mode {
        background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
        animation: gentle-pulse 4s ease-in-out infinite;
      }

      body.ambient-mode .timer-display {
        font-feature-settings: "tnum" 1;
        font-variant-numeric: tabular-nums;
      }
    `;
    document.head.appendChild(style);
    document.body.classList.add('ambient-mode');
  }

  disableAmbientMode(): void {
    const styleEl = document.getElementById('ambient-mode-styles');
    if (styleEl) {
      styleEl.remove();
    }
    document.body.classList.remove('ambient-mode');
  }

  muteAllSounds(): void {
    document.querySelectorAll('audio, video').forEach(media => {
      (media as HTMLMediaElement).muted = true;
    });
    document.body.classList.add('sounds-muted');
  }

  unmuteAllSounds(): void {
    document.querySelectorAll('audio, video').forEach(media => {
      (media as HTMLMediaElement).muted = false;
    });
    document.body.classList.remove('sounds-muted');
  }

  getStatistics(): {
    focusedSessions: number;
    totalFocusTime: number;
    currentLevel: FocusLevel | null;
  } {
    return {
      focusedSessions: 0,
      totalFocusTime: this.focusState?.elapsedSeconds ?? 0,
      currentLevel: this.focusState?.level ?? null,
    };
  }

  setCurrentSessionId(sessionId: string): void {
    this.currentSessionId = sessionId;
  }

  getCurrentSessionId(): string | null {
    return this.currentSessionId;
  }

  handleGracePeriodViolation(durationSeconds: number): boolean {
    return durationSeconds > this.strictModeSettings.gracePeriodSeconds;
  }

  async persistViolationToDatabase(
    userId: string,
    violation: FocusViolation
  ): Promise<void> {
    if (!this.currentSessionId) {
      console.warn('No session ID set for violation persistence');
      return;
    }

    try {
      const dbViolation: Omit<StrictFocusViolation, 'id' | 'created_at'> = {
        user_id: userId,
        session_id: this.currentSessionId,
        violation_type: violation.type,
        blocked_domain: violation.blockedDomain,
        violation_timestamp: violation.timestamp,
        grace_period_exceeded: this.handleGracePeriodViolation(violation.duration),
        penalty_applied: violation.penaltyApplied,
        penalty_seconds: this.strictModeSettings.penaltySeconds,
        duration_seconds: violation.duration,
      };

      await strictFocusDBService.recordViolation(dbViolation);
    } catch (error) {
      console.error('Failed to persist violation to database:', error);
    }
  }

  async syncViolationsToDatabase(userId: string): Promise<void> {
    try {
      await strictFocusDBService.syncLocalViolationsToDatabase(
        userId,
        this.violations.map((v) => ({
          user_id: userId,
          session_id: this.currentSessionId || '',
          violation_type: v.type,
          blocked_domain: v.blockedDomain,
          violation_timestamp: v.timestamp,
          grace_period_exceeded: this.handleGracePeriodViolation(v.duration),
          penalty_applied: v.penaltyApplied,
          penalty_seconds: this.strictModeSettings.penaltySeconds,
          duration_seconds: v.duration,
        }))
      );
    } catch (error) {
      console.error('Failed to sync violations to database:', error);
    }
  }

  detectBlockedWebsite(url: string): WebsiteBlockInfo | null {
    try {
      const domain = new URL(url).hostname.replace('www.', '');

      // Check against blocked domains list
      const blocked = this.strictModeSettings.blockedWebsites.find((site) => {
        const siteDomain = site.replace('www.', '');
        return domain.endsWith(siteDomain);
      });

      if (blocked) {
        return {
          domain: blocked,
          matchedPattern: blocked,
          reason: 'Domain in blocked list',
          isCustom: false,
        };
      }

      // Check against custom blocked domains
      for (const [key, info] of this.customBlockedDomains) {
        if (domain.endsWith(key.replace('www.', ''))) {
          return info;
        }
      }

      return null;
    } catch {
      return null;
    }
  }

  addCustomBlockedDomain(domain: string, reason: string = '', category: string = 'custom'): void {
    const normalizedDomain = domain.replace('www.', '');
    this.customBlockedDomains.set(normalizedDomain, {
      domain,
      matchedPattern: normalizedDomain,
      reason: reason || `Blocked domain: ${domain}`,
      category,
      addedDate: new Date(),
      isCustom: true,
    });
    this.saveCustomBlockedDomains();
  }

  removeCustomBlockedDomain(domain: string): boolean {
    const normalizedDomain = domain.replace('www.', '');
    const deleted = this.customBlockedDomains.delete(normalizedDomain);
    if (deleted) {
      this.saveCustomBlockedDomains();
    }
    return deleted;
  }

  getCustomBlockedDomains(): WebsiteBlockInfo[] {
    return Array.from(this.customBlockedDomains.values());
  }

  private saveCustomBlockedDomains(): void {
    try {
      const domainMap = Array.from(this.customBlockedDomains.entries()).reduce((acc, [key, value]) => {
        acc[key] = value;
        return acc;
      }, {} as Record<string, WebsiteBlockInfo>);
      localStorage.setItem('focus_custom_blocked_domains', JSON.stringify(domainMap));
    } catch (error) {
      console.error('Failed to save custom blocked domains:', error);
    }
  }

  private loadCustomBlockedDomains(): void {
    try {
      const saved = localStorage.getItem('focus_custom_blocked_domains');
      if (saved) {
        const domainMap = JSON.parse(saved) as Record<string, WebsiteBlockInfo>;
        Object.entries(domainMap).forEach(([key, value]) => {
          this.customBlockedDomains.set(key, value);
        });
      }
    } catch (error) {
      console.error('Failed to load custom blocked domains:', error);
    }
  }

  setTabDetectionCallback(callback: (event: TabDetectionEvent) => void): void {
    this.onTabDetectionCallback = callback;
  }

  clearTabDetectionCallback(): void {
    this.onTabDetectionCallback = null;
  }

  recordTabDetectionEvent(event: TabDetectionEvent): void {
    this.tabDetectionEvents.push(event);
    if (this.onTabDetectionCallback) {
      this.onTabDetectionCallback(event);
    }
  }

  getTabDetectionEvents(): TabDetectionEvent[] {
    return [...this.tabDetectionEvents];
  }

  clearTabDetectionEvents(): void {
    this.tabDetectionEvents = [];
  }

  pauseFocus(): void {
    if (!this.focusState?.isActive || this.focusState?.isPaused) return;

    this.focusState.isPaused = true;
    this.focusState.pausedAt = new Date();
    this.pauseStartTime = Date.now();
  }

  resumeFocus(): void {
    if (!this.focusState?.isActive || !this.focusState?.isPaused) return;

    if (this.pauseStartTime) {
      const pauseDuration = Math.floor((Date.now() - this.pauseStartTime) / 1000);
      this.pausedTime += pauseDuration;
      this.pauseStartTime = null;
    }

    this.focusState.isPaused = false;
    this.focusState.pausedAt = undefined;
    this.focusState.totalPausedSeconds = this.pausedTime;
  }

  isFocusPaused(): boolean {
    return this.focusState?.isPaused ?? false;
  }

  getTotalPausedTime(): number {
    let total = this.pausedTime;

    if (this.focusState?.isPaused && this.pauseStartTime) {
      total += Math.floor((Date.now() - this.pauseStartTime) / 1000);
    }

    return total;
  }

  getActiveFocusTime(): number {
    if (!this.focusState?.isActive || !this.focusStartTime) return 0;
    return this.focusState.elapsedSeconds - this.getTotalPausedTime();
  }

  enableBlockDownloads(): void {
    if (this.blockDownloadListener) return;

    this.blockDownloadListener = (e: Event) => {
      if (this.focusState?.isActive && this.strictModeSettings.blockDownloads) {
        e.preventDefault();
        console.warn('Downloads are blocked during focus mode');

        const violation: FocusViolation = {
          timestamp: new Date(),
          type: 'download_attempt',
          duration: 0,
          penaltyApplied: false,
          severity: 'minor',
          sessionId: this.currentSessionId || undefined,
        };

        this.violations.push(violation);
        if (this.onViolationCallback) {
          this.onViolationCallback(violation);
        }
      }
    };

    document.addEventListener('click', this.blockDownloadListener, true);
  }

  disableBlockDownloads(): void {
    if (this.blockDownloadListener) {
      document.removeEventListener('click', this.blockDownloadListener, true);
      this.blockDownloadListener = null;
    }
  }

  enableBlockNewTabs(): void {
    if (this.blockNewTabListener) return;

    this.blockNewTabListener = (e: KeyboardEvent) => {
      if (!this.focusState?.isActive || !this.strictModeSettings.blockNewTabs) return;

      const isNewTabCommand = (e.ctrlKey || e.metaKey) && e.key === 't';
      const isNewWindowCommand = (e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'N';

      if (isNewTabCommand || isNewWindowCommand) {
        e.preventDefault();
        console.warn('New tabs/windows are blocked during focus mode');

        const violation: FocusViolation = {
          timestamp: new Date(),
          type: 'new_tab',
          duration: 0,
          penaltyApplied: false,
          severity: 'minor',
          sessionId: this.currentSessionId || undefined,
        };

        this.violations.push(violation);
        if (this.onViolationCallback) {
          this.onViolationCallback(violation);
        }
      }
    };

    window.addEventListener('keydown', this.blockNewTabListener);
  }

  disableBlockNewTabs(): void {
    if (this.blockNewTabListener) {
      window.removeEventListener('keydown', this.blockNewTabListener);
      this.blockNewTabListener = null;
    }
  }

  calculateFocusScore(): number {
    if (this.violations.length === 0) return 100;

    const totalViolations = this.violations.length;
    const totalPenalty = this.violations.reduce((sum, v) => sum + (v.severity === 'severe' ? 15 : v.severity === 'moderate' ? 10 : 5), 0);
    const violationScore = Math.max(0, 100 - (totalViolations * 5) - Math.min(totalPenalty, 50));

    if (this.focusState?.isPaused) {
      return violationScore * 0.9;
    }

    return Math.max(0, violationScore);
  }

  getAnalytics(): FocusAnalytics {
    const focusedTime = this.getActiveFocusTime();
    const pausedTime = this.getTotalPausedTime();
    const interruptionCount = this.tabDetectionEvents.filter(e => e.eventType !== 'focus_change').length;
    const violationCount = this.violations.length;
    const totalPenalty = this.violations.reduce((sum, v) => sum + (v.penaltyApplied ? (v.severity === 'severe' ? 60 : v.severity === 'moderate' ? 30 : 10) : 0), 0);
    const focusScore = this.calculateFocusScore();

    return {
      focusedTime,
      pausedTime,
      interruptionCount,
      violationCount,
      totalPenalty,
      focusScore,
      interruptions: [...this.tabDetectionEvents],
    };
  }

  resetAnalytics(): void {
    this.violations = [];
    this.tabDetectionEvents = [];
    this.pausedTime = 0;
    this.pauseStartTime = null;
  }

  getViolationsBySeverity(): Record<string, number> {
    const breakdown: Record<string, number> = {
      minor: 0,
      moderate: 0,
      severe: 0,
    };

    this.violations.forEach(v => {
      const severity = v.severity || 'moderate';
      breakdown[severity]++;
    });

    return breakdown;
  }

  getViolationsByType(): Record<string, number> {
    const breakdown: Record<string, number> = {
      tab_switch: 0,
      blocked_site: 0,
      window_blur: 0,
      new_tab: 0,
      download_attempt: 0,
    };

    this.violations.forEach(v => {
      breakdown[v.type] = (breakdown[v.type] || 0) + 1;
    });

    return breakdown;
  }
}

export const focusService = new FocusService();
