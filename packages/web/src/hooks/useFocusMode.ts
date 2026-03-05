import { useCallback, useEffect, useState, useRef } from 'react';
import { focusService } from '../services/FocusService';
import type {
  FocusState,
  FocusLevel,
  FocusViolation,
  TabDetectionEvent,
  WebsiteBlockInfo,
  FocusAnalytics,
} from '../services/FocusService';

let focusServiceInstance = focusService;

export function useFocusMode(level: FocusLevel = 'strict') {
  const [isActive, setIsActive] = useState(false);
  const [focusState, setFocusState] = useState<FocusState | null>(null);
  const [violations, setViolations] = useState<FocusViolation[]>([]);
  const timerRef = useRef<number | null>(null);

  const handleViolation = useCallback((violation: FocusViolation) => {
    setViolations(prev => [...prev, violation]);
  }, []);

  useEffect(() => {
    focusServiceInstance.setViolationCallback(handleViolation);
    return () => focusServiceInstance.clearViolationCallback();
  }, [handleViolation]);

  useEffect(() => {
    if (!isActive) return;

    timerRef.current = window.setInterval(() => {
      const state = focusServiceInstance.getFocusState();
      if (state) {
        setFocusState({ ...state });
      }
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isActive]);

  const enableFocus = useCallback(async () => {
    await focusServiceInstance.enableStrictFocusMode(level);
    setIsActive(true);
    setFocusState(focusServiceInstance.getFocusState());
  }, [level]);

  const disableFocus = useCallback(async () => {
    await focusServiceInstance.disableFocusMode();
    setIsActive(false);
    setFocusState(null);
  }, []);

  const pauseFocus = useCallback(() => {
    focusServiceInstance.pauseFocus();
    setFocusState(focusServiceInstance.getFocusState());
  }, []);

  const resumeFocus = useCallback(() => {
    focusServiceInstance.resumeFocus();
    setFocusState(focusServiceInstance.getFocusState());
  }, []);

  return {
    isActive,
    focusState,
    violations,
    enableFocus,
    disableFocus,
    pauseFocus,
    resumeFocus,
    isPaused: focusState?.isPaused ?? false,
  };
}

export function useTabDetection() {
  const [events, setEvents] = useState<TabDetectionEvent[]>([]);
  const [currentTab, setCurrentTab] = useState<string | undefined>();

  const recordEvent = useCallback((event: TabDetectionEvent) => {
    setEvents(prev => [...prev, event]);
    if (event.eventType === 'focus_change') {
      setCurrentTab(event.currentTab);
    }
  }, []);

  useEffect(() => {
    focusServiceInstance.setTabDetectionCallback(recordEvent);
    return () => focusServiceInstance.clearTabDetectionCallback();
  }, [recordEvent]);

  const clearEvents = useCallback(() => {
    setEvents([]);
  }, []);

  const recordTabSwitch = useCallback((fromTab: string, toTab: string) => {
    const event: TabDetectionEvent = {
      timestamp: new Date(),
      eventType: 'tab_switch',
      previousTab: fromTab,
      currentTab: toTab,
    };
    focusServiceInstance.recordTabDetectionEvent(event);
  }, []);

  return {
    events,
    currentTab,
    recordTabSwitch,
    clearEvents,
  };
}

export function useWebsiteBlocking() {
  const [customBlocked, setCustomBlocked] = useState<WebsiteBlockInfo[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const blocked = focusServiceInstance.getCustomBlockedDomains();
    setCustomBlocked(blocked);
  }, []);

  const addDomain = useCallback((domain: string, reason?: string, category?: string) => {
    focusServiceInstance.addCustomBlockedDomain(domain, reason, category);
    setCustomBlocked(focusServiceInstance.getCustomBlockedDomains());
  }, []);

  const removeDomain = useCallback((domain: string) => {
    const success = focusServiceInstance.removeCustomBlockedDomain(domain);
    if (success) {
      setCustomBlocked(focusServiceInstance.getCustomBlockedDomains());
    }
    return success;
  }, []);

  const detectBlocked = useCallback((url: string): WebsiteBlockInfo | null => {
    return focusServiceInstance.detectBlockedWebsite(url);
  }, []);

  const resetBlocked = useCallback(() => {
    customBlocked.forEach(domain => {
      focusServiceInstance.removeCustomBlockedDomain(domain.domain);
    });
    setCustomBlocked([]);
  }, [customBlocked]);

  return {
    customBlocked,
    loading,
    addDomain,
    removeDomain,
    detectBlocked,
    resetBlocked,
  };
}

export function useFocusAnalytics() {
  const [analytics, setAnalytics] = useState<FocusAnalytics | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    timerRef.current = window.setInterval(() => {
      const data = focusServiceInstance.getAnalytics();
      setAnalytics(data);
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const resetAnalytics = useCallback(() => {
    focusServiceInstance.resetAnalytics();
    setAnalytics(focusServiceInstance.getAnalytics());
  }, []);

  const getFocusScore = useCallback(() => {
    return focusServiceInstance.calculateFocusScore();
  }, []);

  const getViolationsByType = useCallback(() => {
    return focusServiceInstance.getViolationsByType();
  }, []);

  const getViolationsBySeverity = useCallback(() => {
    return focusServiceInstance.getViolationsBySeverity();
  }, []);

  return {
    analytics,
    resetAnalytics,
    getFocusScore,
    getViolationsByType,
    getViolationsBySeverity,
  };
}

export function useFocusSessionTimer(targetDuration?: number) {
  const [remaining, setRemaining] = useState(targetDuration ?? 0);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (remaining <= 0) return;

    timerRef.current = window.setInterval(() => {
      setRemaining(prev => {
        const next = Math.max(0, prev - 1);
        if (targetDuration) {
          setProgress(((targetDuration - next) / targetDuration) * 100);
        }
        return next;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [remaining, targetDuration]);

  const reset = useCallback((duration: number) => {
    setRemaining(duration);
    setProgress(0);
  }, []);

  const pause = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const resume = useCallback(() => {
    if (remaining > 0 && !timerRef.current) {
      timerRef.current = window.setInterval(() => {
        setRemaining(prev => Math.max(0, prev - 1));
      }, 1000);
    }
  }, [remaining]);

  const isComplete = remaining === 0 && (targetDuration ?? 0) > 0;

  return {
    remaining,
    progress,
    reset,
    pause,
    resume,
    isComplete,
  };
}

export function useFocusViolations() {
  const [violations, setViolations] = useState<FocusViolation[]>([]);

  const handleViolation = useCallback((violation: FocusViolation) => {
    setViolations(prev => [...prev, violation]);
  }, []);

  useEffect(() => {
    focusServiceInstance.setViolationCallback(handleViolation);
    return () => focusServiceInstance.clearViolationCallback();
  }, [handleViolation]);

  const getViolations = useCallback(() => {
    return focusServiceInstance.getViolations();
  }, []);

  const clearViolations = useCallback(() => {
    focusServiceInstance.clearViolations();
    setViolations([]);
  }, []);

  const totalPenalty = violations.reduce(
    (sum, v) => sum + (v.penaltyApplied ? 30 : 0),
    0
  );

  const violationCount = violations.length;
  const blockedSiteViolations = violations.filter(v => v.type === 'blocked_site').length;
  const tabSwitchViolations = violations.filter(v => v.type === 'tab_switch').length;
  const newTabViolations = violations.filter(v => v.type === 'new_tab').length;
  const downloadViolations = violations.filter(v => v.type === 'download_attempt').length;

  return {
    violations,
    totalPenalty,
    violationCount,
    blockedSiteViolations,
    tabSwitchViolations,
    newTabViolations,
    downloadViolations,
    getViolations,
    clearViolations,
  };
}

export function useFocusSettings() {
  const settings = focusServiceInstance.getStrictModeSettings();

  const updateSettings = useCallback((newSettings: Partial<typeof settings>) => {
    focusServiceInstance.updateStrictModeSettings(newSettings);
  }, []);

  const setBlockedWebsites = useCallback((sites: string[]) => {
    updateSettings({ blockedWebsites: sites });
  }, [updateSettings]);

  const setGracePeriod = useCallback((seconds: number) => {
    updateSettings({ gracePeriodSeconds: seconds });
  }, [updateSettings]);

  const setPenalty = useCallback((seconds: number) => {
    updateSettings({ penaltySeconds: seconds });
  }, [updateSettings]);

  const setAllowEmergencyExit = useCallback((allow: boolean) => {
    updateSettings({ allowEmergencyExit: allow });
  }, [updateSettings]);

  const setBlockNewTabs = useCallback((block: boolean) => {
    updateSettings({ blockNewTabs: block });
  }, [updateSettings]);

  const setBlockDownloads = useCallback((block: boolean) => {
    updateSettings({ blockDownloads: block });
  }, [updateSettings]);

  return {
    settings,
    updateSettings,
    setBlockedWebsites,
    setGracePeriod,
    setPenalty,
    setAllowEmergencyExit,
    setBlockNewTabs,
    setBlockDownloads,
  };
}
