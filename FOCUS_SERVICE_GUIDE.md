# FocusService & Website Blocking Guide

Advanced focus mode implementation with real-time tab detection, website blocking, violation tracking, and comprehensive analytics.

## Overview

The FocusService provides:
- **Multi-Level Focus Modes**: Minimal, Strict, and Maximum levels
- **Real-Time Tab Detection**: Track tab switches and focus changes
- **Website Blocking**: Block distracting websites and custom domains
- **Violation Tracking**: Record and analyze focus mode violations
- **Pause/Resume Support**: Temporarily pause focus sessions
- **Advanced Analytics**: Focus score, interruption analysis, penalty tracking
- **Database Persistence**: Sync violations to Supabase
- **Emergency Controls**: Prevent new tabs, block downloads, fullscreen mode

## Core Service

### FocusService (`services/FocusService.ts`)

Main service for managing focus modes:

```typescript
// Focus mode control
enableStrictFocusMode(level?): Promise<void>      // Start focus session
disableFocusMode(): Promise<void>                  // End focus session
isFocusModeActive(): boolean                       // Check if active
getFocusState(): FocusState | null                // Get current state
getFocusLevel(): FocusLevel | null                // Get current level

// Pause/Resume
pauseFocus(): void                                 // Pause session
resumeFocus(): void                                // Resume session
isFocusPaused(): boolean                          // Check if paused
getActiveFocusTime(): number                      // Time excluding pauses
getTotalPausedTime(): number                      // Total paused time

// Website Detection & Blocking
detectBlockedWebsite(url): WebsiteBlockInfo | null
addCustomBlockedDomain(domain, reason?, category?): void
removeCustomBlockedDomain(domain): boolean
getCustomBlockedDomains(): WebsiteBlockInfo[]

// Tab Detection
setTabDetectionCallback(callback): void
recordTabDetectionEvent(event): void
getTabDetectionEvents(): TabDetectionEvent[]
clearTabDetectionEvents(): void

// Blocking Features
enableBlockDownloads(): void
disableBlockDownloads(): void
enableBlockNewTabs(): void
disableBlockNewTabs(): void

// Violations
setViolationCallback(callback): void
getViolations(): FocusViolation[]
clearViolations(): void
persistViolationToDatabase(userId, violation): Promise<void>
syncViolationsToDatabase(userId): Promise<void>

// Analytics
getAnalytics(): FocusAnalytics
calculateFocusScore(): number
getViolationsByType(): Record<string, number>
getViolationsBySeverity(): Record<string, number>
resetAnalytics(): void

// Settings
getStrictModeSettings(): StrictModeSettings
updateStrictModeSettings(settings): void

// Session Management
setCurrentSessionId(sessionId): void
getCurrentSessionId(): string | null
```

## Focus Levels

### Minimal
Basic focus with distraction hiding:
- Reduces motion and animations
- Hides distraction zones
- No enforcement

### Strict
Standard focus mode:
- Hides all distractions
- Reduces motion
- Blocks new tabs
- Tracks tab switches with grace period
- Records violations

### Maximum
Maximum enforcement:
- Fullscreen mode
- Blocks all new tabs and windows
- Blocks downloads
- Disables notifications
- Strict violation penalties
- Prevents page leaving (if enabled)

## React Hooks

### useFocusMode(level?)

Main hook for focus mode control:

```typescript
const {
  isActive,           // boolean - focus mode active
  focusState,         // FocusState | null
  violations,         // FocusViolation[]
  isPaused,          // boolean
  enableFocus,       // () => Promise<void>
  disableFocus,      // () => Promise<void>
  pauseFocus,        // () => void
  resumeFocus,       // () => void
} = useFocusMode('strict');

// Enable focus session
await enableFocus();

// Pause for a break
pauseFocus();

// Resume after break
resumeFocus();

// End session
await disableFocus();
```

### useTabDetection()

Track tab switches and focus changes:

```typescript
const {
  events,            // TabDetectionEvent[]
  currentTab,        // string | undefined
  recordTabSwitch,   // (from, to) => void
  clearEvents,       // () => void
} = useTabDetection();

// Record tab switch manually
recordTabSwitch('Tab 1', 'Tab 2');

// View all events
events.forEach(e => {
  console.log(e.eventType, e.timestamp);
  console.log(e.previousTab, e.currentTab);
});

// Clear history
clearEvents();
```

### useWebsiteBlocking()

Manage blocked websites:

```typescript
const {
  customBlocked,     // WebsiteBlockInfo[]
  loading,          // boolean
  addDomain,        // (domain, reason?, category?) => void
  removeDomain,     // (domain) => boolean
  detectBlocked,    // (url) => WebsiteBlockInfo | null
  resetBlocked,     // () => void
} = useWebsiteBlocking();

// Block custom domain
addDomain('example.com', 'Too distracting', 'social_media');

// Check if URL is blocked
const blocked = detectBlocked('https://example.com/page');
if (blocked) {
  console.log(blocked.reason);
  console.log(blocked.category);
}

// Unblock domain
removeDomain('example.com');

// View all custom blocked
customBlocked.forEach(info => {
  console.log(info.domain, info.reason);
});

// Reset all custom blocks
resetBlocked();
```

### useFocusAnalytics()

Analyze focus session quality:

```typescript
const {
  analytics,         // FocusAnalytics | null
  resetAnalytics,    // () => void
  getFocusScore,     // () => number
  getViolationsByType,    // () => Record<string, number>
  getViolationsBySeverity // () => Record<string, number>
} = useFocusAnalytics();

// View session metrics
console.log(analytics?.focusedTime);      // Actual focus time
console.log(analytics?.pausedTime);       // Time paused
console.log(analytics?.interruptionCount); // Tab switches
console.log(analytics?.violationCount);   // Total violations
console.log(analytics?.totalPenalty);     // Penalty seconds
console.log(analytics?.focusScore);       // 0-100 score

// Get focus score
const score = getFocusScore();
console.log(`Session focus score: ${score}/100`);

// Violation breakdown
const byType = getViolationsByType();
console.log(byType.tab_switch);
console.log(byType.blocked_site);

const bySeverity = getViolationsBySeverity();
console.log(bySeverity.minor);
console.log(bySeverity.moderate);
console.log(bySeverity.severe);

// Reset for new session
resetAnalytics();
```

### useFocusSessionTimer(targetDuration?)

Countdown timer for focus sessions:

```typescript
const {
  remaining,    // Seconds left
  progress,     // 0-100 percentage
  reset,        // (duration) => void
  pause,        // () => void
  resume,       // () => void
  isComplete,   // boolean
} = useFocusSessionTimer(1500); // 25 minutes

// Check progress
console.log(`${remaining}s remaining`);
console.log(`Progress: ${progress}%`);

// Pause timer
pause();

// Resume timer
resume();

// Reset timer
reset(3000); // New target: 50 minutes

// Check completion
if (isComplete) {
  console.log('Session complete!');
}
```

### useFocusViolations()

Detailed violation tracking:

```typescript
const {
  violations,           // FocusViolation[]
  totalPenalty,        // Total penalty seconds
  violationCount,      // Total violations
  blockedSiteViolations,   // Count by type
  tabSwitchViolations,
  newTabViolations,
  downloadViolations,
  getViolations,       // () => FocusViolation[]
  clearViolations,     // () => void
} = useFocusViolations();

// View violation summary
console.log(`Total: ${violationCount}`);
console.log(`Penalty: ${totalPenalty}s`);
console.log(`Tab switches: ${tabSwitchViolations}`);
console.log(`Blocked sites: ${blockedSiteViolations}`);
console.log(`New tabs: ${newTabViolations}`);

// Detailed violations
violations.forEach(v => {
  console.log(v.type, v.timestamp);
  console.log(v.severity); // 'minor', 'moderate', 'severe'
  console.log(v.penaltyApplied);
  if (v.blockedDomain) {
    console.log('Tried to access:', v.blockedDomain);
  }
});

// Clear violations
clearViolations();
```

### useFocusSettings()

Configure focus mode behavior:

```typescript
const {
  settings,           // Current settings
  updateSettings,     // (partial) => void
  setBlockedWebsites, // (sites[]) => void
  setGracePeriod,     // (seconds) => void
  setPenalty,        // (seconds) => void
  setAllowEmergencyExit,
  setBlockNewTabs,
  setBlockDownloads,
} = useFocusSettings();

// View current settings
console.log(settings.blockedWebsites);
console.log(settings.gracePeriodSeconds);
console.log(settings.penaltySeconds);

// Update settings
setGracePeriod(15);  // 15 second grace period
setPenalty(180);     // 3 minute penalty

// Control blocking features
setBlockNewTabs(true);
setBlockDownloads(true);

// Allow emergency exit
setAllowEmergencyExit(false);

// Add/remove from blocked list
const newBlocked = [...settings.blockedWebsites, 'newsite.com'];
setBlockedWebsites(newBlocked);
```

## Data Models

### FocusState
```typescript
{
  isActive: boolean;
  level: 'minimal' | 'strict' | 'maximum';
  startedAt: Date;
  elapsedSeconds: number;
  targetDuration?: number;     // Total session duration
  isPaused?: boolean;
  pausedAt?: Date;
  totalPausedSeconds?: number;
}
```

### FocusViolation
```typescript
{
  id?: string;
  timestamp: Date;
  type: 'tab_switch' | 'blocked_site' | 'window_blur' | 'new_tab' | 'download_attempt';
  duration: number;                      // Seconds from trigger to recovery
  penaltyApplied: boolean;
  sessionId?: string;
  blockedDomain?: string;               // Domain that was blocked
  severity?: 'minor' | 'moderate' | 'severe';
  recovered?: boolean;                  // User recovered from violation
}
```

### TabDetectionEvent
```typescript
{
  timestamp: Date;
  eventType: 'tab_switch' | 'tab_close' | 'tab_open' | 'focus_change';
  currentTab?: string;
  previousTab?: string;
  url?: string;
}
```

### WebsiteBlockInfo
```typescript
{
  domain: string;                   // Domain being blocked
  matchedPattern: string;           // Pattern that matched
  reason: string;                   // Why it's blocked
  category?: string;                // Category (social_media, etc)
  addedDate?: Date;
  isCustom?: boolean;               // User-added vs default
}
```

### FocusAnalytics
```typescript
{
  focusedTime: number;              // Seconds of active focus
  pausedTime: number;               // Total paused time
  interruptionCount: number;        // Tab switches, focus changes
  violationCount: number;           // Total violations
  totalPenalty: number;             // Total penalty seconds
  focusScore: number;               // 0-100 quality score
  interruptions: TabDetectionEvent[];
}
```

### StrictModeSettings
```typescript
{
  enabled: boolean;
  blockedWebsites: string[];           // Default + custom
  blockedUrlPatterns?: RegExp[];
  gracePeriodSeconds: number;          // Grace period before penalty
  allowEmergencyExit: boolean;
  penaltySeconds: number;
  blockNewTabs?: boolean;              // Block Ctrl+T, Cmd+T
  blockDownloads?: boolean;            // Block downloads
}
```

## Usage Examples

### Basic Focus Session

```typescript
function FocusTimer() {
  const { isActive, enableFocus, disableFocus } = useFocusMode('strict');
  const { remaining } = useFocusSessionTimer(1500);

  return (
    <div>
      <button onClick={() => enableFocus()} disabled={isActive}>
        Start Focus
      </button>
      <button onClick={() => disableFocus()} disabled={!isActive}>
        End Focus
      </button>
      {isActive && <p>{remaining}s remaining</p>}
    </div>
  );
}
```

### Violation Monitoring

```typescript
function ViolationTracker() {
  const { violations, totalPenalty } = useFocusViolations();

  return (
    <div>
      <p>Violations: {violations.length}</p>
      <p>Penalty: {totalPenalty}s</p>
      <ul>
        {violations.map((v, i) => (
          <li key={i}>
            {v.type} - {v.timestamp.toLocaleTimeString()}
            {v.severity && ` (${v.severity})`}
          </li>
        ))}
      </ul>
    </div>
  );
}
```

### Website Blocking Management

```typescript
function BlockingSettings() {
  const { customBlocked, addDomain, removeDomain } = useWebsiteBlocking();
  const [newDomain, setNewDomain] = useState('');

  const handleAdd = () => {
    addDomain(newDomain, 'Too distracting');
    setNewDomain('');
  };

  return (
    <div>
      <input
        value={newDomain}
        onChange={(e) => setNewDomain(e.target.value)}
        placeholder="Domain to block"
      />
      <button onClick={handleAdd}>Block Domain</button>

      <h3>Blocked Domains</h3>
      {customBlocked.map((info) => (
        <div key={info.domain}>
          <span>{info.domain} - {info.reason}</span>
          <button onClick={() => removeDomain(info.domain)}>Unblock</button>
        </div>
      ))}
    </div>
  );
}
```

### Focus Dashboard

```typescript
function FocusDashboard() {
  const { analytics, getFocusScore } = useFocusAnalytics();
  const { settings } = useFocusSettings();

  if (!analytics) return <p>No session active</p>;

  const score = getFocusScore();

  return (
    <div>
      <h2>Focus Session</h2>
      <p>Focus Time: {analytics.focusedTime}s</p>
      <p>Paused Time: {analytics.pausedTime}s</p>
      <p>Interruptions: {analytics.interruptionCount}</p>
      <p>Violations: {analytics.violationCount}</p>
      <p>Penalty: {analytics.totalPenalty}s</p>

      <div style={{
        width: `${score}%`,
        background: score > 80 ? 'green' : score > 50 ? 'yellow' : 'red'
      }}>
        Score: {score}/100
      </div>

      <p>Grace Period: {settings.gracePeriodSeconds}s</p>
      <p>Penalty: {settings.penaltySeconds}s</p>
    </div>
  );
}
```

### Pause/Resume Control

```typescript
function FocusControls() {
  const { isActive, isPaused, pauseFocus, resumeFocus } = useFocusMode();

  if (!isActive) return null;

  return (
    <div>
      {!isPaused ? (
        <button onClick={pauseFocus}>Pause Focus</button>
      ) : (
        <button onClick={resumeFocus}>Resume Focus</button>
      )}
    </div>
  );
}
```

## Violation Severity Levels

### Minor (5 points)
- Download attempt
- New tab attempt (blocked)
- Brief window blur (<5s)

### Moderate (10 points)
- Blocked website visit attempt
- Tab switch beyond grace period
- Window blur (5-30s)

### Severe (15 points)
- Multiple violations in quick succession
- Repeated blocked site attempts
- Prolonged window blur (>30s)

## Focus Score Calculation

```
Base Score = 100
Violation Penalty = Violation Count × 5
Severity Penalty = Sum of severity scores
Pause Penalty = Score × 0.9 if session paused

Final Score = Max(0, Base - Violation - Severity)
           × Pause Penalty if paused
```

## Database Integration

### StrictFocusDBService

Persistent violation storage and stats:

```typescript
// Record violation
await strictFocusDBService.recordViolation(violation);

// Get violation history
const violations = await strictFocusDBService.getViolationHistory(userId, 7);

// Get session violations
const sessionViolations = await strictFocusDBService.getSessionViolations(sessionId);

// Get statistics
const stats = await strictFocusDBService.getViolationStats(userId, 7);
// {
//   totalViolations: 5,
//   totalPenalty: 300,
//   violationsByType: { tab_switch: 3, blocked_site: 2 },
//   violationsByDay: { '2024-01-15': 2, '2024-01-16': 3 }
// }

// Update session metrics
await strictFocusDBService.updateSessionViolationMetrics(sessionId, 3, 180);
```

## Best Practices

### 1. Session Setup
```typescript
// Set session ID before enabling focus
focusService.setCurrentSessionId(sessionId);
await focusService.enableStrictFocusMode('strict');
```

### 2. Violation Persistence
```typescript
// After session, sync violations
await focusService.syncViolationsToDatabase(userId);
```

### 3. Callback Management
```typescript
// Always clean up callbacks
const cleanup = useEffect(() => {
  focusService.setViolationCallback(handleViolation);
  return () => focusService.clearViolationCallback();
}, []);
```

### 4. Performance Monitoring
```typescript
// Update UI only when necessary
const { analytics } = useFocusAnalytics();
// Analytics update every second
```

### 5. Custom Domains
```typescript
// Add domains with clear reasons
addDomain('twitter.com', 'Social media distraction', 'social_media');
addDomain('youtube.com', 'Video distraction', 'entertainment');
```

## Settings Persistence

Settings persist to localStorage:
- `focus_strict_settings` - Strict mode configuration
- `focus_custom_blocked_domains` - Custom blocked domains

## Error Handling

All methods include error handling:

```typescript
try {
  await enableFocus();
} catch (error) {
  console.error('Failed to enable focus mode:', error);
  // Handle gracefully
}
```

## Performance Notes

- Analytics update every 1 second
- Violation callbacks fired immediately
- Tab detection events stored in memory
- Database sync is async (doesn't block UI)

## Keyboard Shortcuts (Maximum Mode)

- **Ctrl+T / Cmd+T**: Blocked (new tab)
- **Ctrl+N / Cmd+N**: Blocked (new window)
- **Ctrl+W / Cmd+W**: Not blocked (close tab still works)

## Browser Compatibility

- Fullscreen API: Chrome, Firefox, Safari (not IE)
- Page Visibility API: All modern browsers
- Notification API: All modern browsers
- Keyboard event capture: All browsers

## Advanced Usage

### Custom Violation Handler

```typescript
focusService.setViolationCallback((violation) => {
  // Send to analytics
  analytics.track('focus_violation', {
    type: violation.type,
    severity: violation.severity,
  });

  // Show notification
  showNotification(`Focus violation: ${violation.type}`);

  // Update session
  updateSessionViolations(violation);
});
```

### Tab Switch Detection

```typescript
focusService.setTabDetectionCallback((event) => {
  if (event.eventType === 'tab_switch') {
    logTabSwitch(event.previousTab, event.currentTab);
    checkBlockedSite(event.url);
  }
});
```

### Real-Time Monitoring

```typescript
const { analytics } = useFocusAnalytics();

// Update dashboard in real-time
useEffect(() => {
  if (analytics) {
    updateDashboard({
      score: analytics.focusScore,
      violations: analytics.violationCount,
      paused: isFocusPaused(),
    });
  }
}, [analytics]);
```

## Troubleshooting

### Focus mode not starting
- Check browser permissions (fullscreen, notifications)
- Ensure no overlapping focus mode instances
- Verify localStorage is available

### Violations not recorded
- Confirm session ID is set before enabling
- Check violation callback is registered
- Verify database connection for persistence

### Blocking not working
- Ensure strict mode is enabled
- Check blocked domain list
- Verify WebsiteBlockInfo pattern matches URL

## API Reference

See `FocusService` class definition for complete method signatures and database table schemas for persistence layer.
