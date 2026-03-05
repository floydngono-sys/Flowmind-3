# FlowMind Application Testing Plan

## Overview

This document outlines the comprehensive testing strategy for FlowMind, covering all critical user flows, security, performance, and edge cases.

---

## 1. Test Environment Setup

### 1.1 Required Test Environments

- **Local Development**: For developer unit and integration testing
- **Staging**: Mirror of production for pre-release validation
- **Production**: Live environment with real users

### 1.2 Test Data Setup

```sql
-- Create test users with different subscription tiers
INSERT INTO auth.users (id, email) VALUES
  ('test-free-user-id', 'free@test.com'),
  ('test-pro-user-id', 'pro@test.com'),
  ('test-premium-user-id', 'premium@test.com');

-- Assign subscription tiers
UPDATE users SET
  subscription_tier = 'free',
  trial_ends_at = NOW() - INTERVAL '1 day'
WHERE id = 'test-free-user-id';

UPDATE users SET
  subscription_tier = 'pro',
  subscription_status = 'active'
WHERE id = 'test-pro-user-id';

UPDATE users SET
  subscription_tier = 'premium',
  subscription_status = 'active'
WHERE id = 'test-premium-user-id';
```

---

## 2. Unit Testing

### 2.1 Database Functions

#### Test: `get_sync_efficiency()`

```sql
-- Test case: Calculate sync efficiency for user with good performance
SELECT get_sync_efficiency('test-user-id', 7);
-- Expected: Returns efficiency percentage based on sync logs

-- Test case: No sync history
SELECT get_sync_efficiency('new-user-id', 7);
-- Expected: Returns 0 or NULL
```

#### Test: `check_device_sync_health()`

```sql
-- Test case: Healthy device
SELECT check_device_sync_health('test-user-id', 'device-1');
-- Expected: Returns health metrics

-- Test case: Device with sync failures
SELECT check_device_sync_health('test-user-id', 'failing-device');
-- Expected: Returns low health score
```

### 2.2 Service Classes

#### AdaptiveDurationService

```typescript
describe('AdaptiveDurationService', () => {
  test('should calculate average duration correctly', async () => {
    const service = new AdaptiveDurationService();
    const avg = await service.getAverageDuration('task-123');
    expect(avg).toBeGreaterThan(0);
  });

  test('should track completion accurately', async () => {
    const service = new AdaptiveDurationService();
    await service.trackCompletion('task-123', 1500, 1800);
    // Verify record created in adaptive_duration_analytics
  });

  test('should provide recommendations based on history', async () => {
    const recommendation = await service.getRecommendation('task-type', 1800);
    expect(recommendation).toHaveProperty('suggestedDuration');
    expect(recommendation).toHaveProperty('confidence');
  });
});
```

#### CloudSyncService

```typescript
describe('CloudSyncService', () => {
  test('should sync task changes to cloud', async () => {
    const service = new CloudSyncService();
    const result = await service.syncEntity('tasks', taskData);
    expect(result.success).toBe(true);
  });

  test('should handle offline queue', async () => {
    // Simulate offline mode
    navigator.onLine = false;
    const result = await service.syncEntity('tasks', taskData);
    expect(result.queued).toBe(true);
  });

  test('should detect conflicts', async () => {
    const service = new CloudSyncService();
    const conflict = await service.detectConflict('task-123', localData, remoteData);
    expect(conflict).toBe(true);
  });
});
```

#### SubscriptionService

```typescript
describe('SubscriptionService', () => {
  test('should check trial status correctly', async () => {
    const service = new SubscriptionService();
    const status = await service.getTrialStatus('test-user-id');
    expect(status).toHaveProperty('isTrialActive');
    expect(status).toHaveProperty('daysRemaining');
  });

  test('should enforce quota limits', async () => {
    const canUse = await service.canUseFeature('ai_planning', 'free-user-id');
    expect(typeof canUse).toBe('boolean');
  });

  test('should handle payment failures gracefully', async () => {
    // Test payment failure handling
    const result = await service.handlePaymentFailure('user-123');
    expect(result.notificationSent).toBe(true);
  });
});
```

#### FeatureGateService

```typescript
describe('FeatureGateService', () => {
  test('should allow feature for correct tier', async () => {
    const service = new FeatureGateService();
    const allowed = await service.canAccess('advanced_analytics', 'premium-user');
    expect(allowed).toBe(true);
  });

  test('should block feature for insufficient tier', async () => {
    const allowed = await service.canAccess('advanced_analytics', 'free-user');
    expect(allowed).toBe(false);
  });

  test('should track feature usage', async () => {
    await service.trackUsage('free-user', 'ai_planning');
    // Verify usage logged in feature_usage table
  });

  test('should enforce rate limits', async () => {
    // Make 10 requests rapidly
    const requests = Array(10).fill(null).map(() =>
      service.canAccess('ai_planning', 'free-user')
    );
    const results = await Promise.all(requests);
    expect(results.filter(r => !r).length).toBeGreaterThan(0);
  });
});
```

### 2.3 React Hooks

#### useFeatureGate

```typescript
describe('useFeatureGate', () => {
  test('should return access status', () => {
    const { result } = renderHook(() =>
      useFeatureGate('advanced_analytics')
    );
    expect(result.current).toHaveProperty('hasAccess');
    expect(result.current).toHaveProperty('isLoading');
  });

  test('should show upgrade prompt for locked features', () => {
    const { result } = renderHook(() =>
      useFeatureGate('premium_feature')
    );
    expect(result.current.showUpgradePrompt).toBeDefined();
  });
});
```

#### useDeviceSync

```typescript
describe('useDeviceSync', () => {
  test('should register device on mount', async () => {
    const { result } = renderHook(() => useDeviceSync());
    await waitFor(() => expect(result.current.deviceId).toBeTruthy());
  });

  test('should sync changes automatically', async () => {
    const { result } = renderHook(() => useDeviceSync());
    act(() => {
      result.current.queueChange('tasks', taskData);
    });
    await waitFor(() => expect(result.current.pendingChanges).toBe(0));
  });
});
```

---

## 3. Integration Testing

### 3.1 Authentication Flow

#### Test Case 1: User Registration

```typescript
test('Complete signup flow', async () => {
  // 1. Navigate to signup page
  await page.goto('/signup');

  // 2. Fill in registration form
  await page.fill('[name="email"]', 'newuser@test.com');
  await page.fill('[name="password"]', 'SecurePass123!');
  await page.fill('[name="confirmPassword"]', 'SecurePass123!');

  // 3. Submit form
  await page.click('button[type="submit"]');

  // 4. Verify trial starts automatically
  await page.waitForSelector('[data-testid="trial-banner"]');

  // 5. Check database
  const user = await supabase
    .from('users')
    .select('*')
    .eq('email', 'newuser@test.com')
    .single();

  expect(user.data.subscription_tier).toBe('free');
  expect(user.data.trial_ends_at).toBeTruthy();
});
```

#### Test Case 2: Login and Session Management

```typescript
test('Login flow with session persistence', async () => {
  // 1. Login
  await page.goto('/login');
  await page.fill('[name="email"]', 'test@test.com');
  await page.fill('[name="password"]', 'password123');
  await page.click('button[type="submit"]');

  // 2. Verify redirect to dashboard
  await page.waitForURL('/dashboard');

  // 3. Refresh page
  await page.reload();

  // 4. Should remain logged in
  expect(page.url()).toContain('/dashboard');
});
```

### 3.2 Task Management Flow

#### Test Case 3: Create and Complete Task

```typescript
test('Task lifecycle: create → start → complete', async () => {
  // 1. Create task
  await page.click('[data-testid="add-task-btn"]');
  await page.fill('[name="title"]', 'Test Task');
  await page.fill('[name="duration"]', '25');
  await page.click('[data-testid="save-task"]');

  // 2. Start timer for task
  await page.click('[data-testid="start-timer-test-task"]');

  // 3. Wait for timer to count down
  await page.waitForTimeout(2000);

  // 4. Complete task
  await page.click('[data-testid="complete-task"]');

  // 5. Verify session logged
  const sessions = await supabase
    .from('focus_sessions')
    .select('*')
    .eq('task_id', 'test-task-id');

  expect(sessions.data.length).toBeGreaterThan(0);
});
```

### 3.3 AI Planning Flow

#### Test Case 4: Generate AI Plan

```typescript
test('AI planning: goal → breakdown → tasks', async () => {
  // 1. Open AI assistant
  await page.click('[data-testid="ai-assistant-btn"]');

  // 2. Enter goal
  await page.fill('[data-testid="goal-input"]',
    'Learn React hooks in 2 weeks'
  );
  await page.click('[data-testid="generate-plan"]');

  // 3. Wait for AI response
  await page.waitForSelector('[data-testid="ai-plan"]', { timeout: 30000 });

  // 4. Accept plan
  await page.click('[data-testid="accept-plan"]');

  // 5. Verify tasks created
  const tasks = await supabase
    .from('tasks')
    .select('*')
    .eq('ai_plan_id', 'generated-plan-id');

  expect(tasks.data.length).toBeGreaterThan(0);
});
```

### 3.4 Subscription and Payment Flow

#### Test Case 5: Trial to Paid Conversion

```typescript
test('Trial user upgrades to Pro', async () => {
  // 1. Login as trial user
  await loginAs('trial-user@test.com');

  // 2. Navigate to pricing page
  await page.goto('/pricing');

  // 3. Select Pro plan
  await page.click('[data-testid="select-pro-plan"]');

  // 4. Mock Stripe checkout
  // (In production, use Stripe test mode)
  await mockStripeCheckout({
    success: true,
    subscriptionId: 'sub_test123'
  });

  // 5. Verify upgrade
  const user = await supabase
    .from('users')
    .select('subscription_tier')
    .eq('email', 'trial-user@test.com')
    .single();

  expect(user.data.subscription_tier).toBe('pro');
});
```

#### Test Case 6: Feature Gate Enforcement

```typescript
test('Free user blocked from premium feature', async () => {
  // 1. Login as free user
  await loginAs('free-user@test.com');

  // 2. Try to access advanced analytics
  await page.goto('/analytics/advanced');

  // 3. Should see upgrade prompt
  await page.waitForSelector('[data-testid="upgrade-prompt"]');

  // 4. Verify feature not accessible
  const advancedFeatures = await page.$$('[data-testid="advanced-chart"]');
  expect(advancedFeatures.length).toBe(0);
});
```

### 3.5 Multi-Device Sync Flow

#### Test Case 7: Cross-Device Synchronization

```typescript
test('Changes sync across devices', async () => {
  // Device 1: Create task
  const device1 = await newBrowserContext('device-1');
  const page1 = await device1.newPage();
  await loginAs('sync-test@test.com', page1);

  await page1.click('[data-testid="add-task-btn"]');
  await page1.fill('[name="title"]', 'Synced Task');
  await page1.click('[data-testid="save-task"]');

  // Device 2: Verify task appears
  const device2 = await newBrowserContext('device-2');
  const page2 = await device2.newPage();
  await loginAs('sync-test@test.com', page2);

  // Wait for sync
  await page2.waitForTimeout(2000);

  // Check for task
  const taskExists = await page2.isVisible('text=Synced Task');
  expect(taskExists).toBe(true);
});
```

#### Test Case 8: Conflict Resolution

```typescript
test('Handles sync conflicts gracefully', async () => {
  // 1. Login on two devices
  const [page1, page2] = await Promise.all([
    loginNewDevice('conflict-test@test.com'),
    loginNewDevice('conflict-test@test.com')
  ]);

  // 2. Edit same task on both devices offline
  await setOffline(page1);
  await setOffline(page2);

  await page1.click('[data-testid="edit-task-123"]');
  await page1.fill('[name="title"]', 'Version A');
  await page1.click('[data-testid="save"]');

  await page2.click('[data-testid="edit-task-123"]');
  await page2.fill('[name="title"]', 'Version B');
  await page2.click('[data-testid="save"]');

  // 3. Bring both online
  await setOnline(page1);
  await setOnline(page2);

  // 4. One should show conflict resolution UI
  const hasConflictUI = await page2.waitForSelector(
    '[data-testid="conflict-resolver"]',
    { timeout: 5000 }
  ).catch(() => null);

  expect(hasConflictUI).toBeTruthy();
});
```

---

## 4. Security Testing

### 4.1 Row Level Security (RLS) Tests

#### Test: User Data Isolation

```sql
-- Test: User A cannot access User B's tasks
SET request.jwt.claims.sub = 'user-a-id';
SELECT * FROM tasks WHERE user_id = 'user-b-id';
-- Expected: 0 rows

-- Test: User can only see own focus sessions
SET request.jwt.claims.sub = 'user-a-id';
SELECT * FROM focus_sessions WHERE user_id = 'user-b-id';
-- Expected: 0 rows

-- Test: User cannot modify others' data
SET request.jwt.claims.sub = 'user-a-id';
UPDATE tasks SET title = 'Hacked' WHERE user_id = 'user-b-id';
-- Expected: 0 rows updated
```

#### Test: Subscription Data Protection

```sql
-- Test: User cannot view others' payment info
SET request.jwt.claims.sub = 'user-a-id';
SELECT * FROM payment_methods WHERE user_id = 'user-b-id';
-- Expected: 0 rows

-- Test: Cannot escalate subscription tier
SET request.jwt.claims.sub = 'user-a-id';
UPDATE users SET subscription_tier = 'premium' WHERE id = 'user-a-id';
-- Expected: Policy violation error
```

### 4.2 Authentication Security

#### Test Case 9: Password Strength Enforcement

```typescript
test('Rejects weak passwords', async () => {
  await page.goto('/signup');

  const weakPasswords = ['123', 'password', 'abc123'];

  for (const pwd of weakPasswords) {
    await page.fill('[name="password"]', pwd);
    await page.click('button[type="submit"]');

    const error = await page.textContent('[data-testid="password-error"]');
    expect(error).toContain('password');
  }
});
```

#### Test Case 10: Session Timeout

```typescript
test('Session expires after inactivity', async () => {
  // Login
  await loginAs('test@test.com');

  // Wait for session timeout (e.g., 30 minutes in test env)
  await page.waitForTimeout(1800000); // 30 min

  // Try to access protected route
  await page.goto('/dashboard');

  // Should redirect to login
  await page.waitForURL('/login');
});
```

### 4.3 API Security

#### Test Case 11: Rate Limiting

```typescript
test('Enforces API rate limits', async () => {
  const token = await getAuthToken('free-user@test.com');

  // Make 100 rapid requests
  const requests = Array(100).fill(null).map(() =>
    fetch('/api/ai-chat', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ message: 'Test' })
    })
  );

  const responses = await Promise.all(requests);
  const rateLimited = responses.filter(r => r.status === 429);

  expect(rateLimited.length).toBeGreaterThan(0);
});
```

#### Test Case 12: SQL Injection Prevention

```typescript
test('Prevents SQL injection attacks', async () => {
  const maliciousInputs = [
    "'; DROP TABLE tasks; --",
    "1' OR '1'='1",
    "admin'--",
  ];

  for (const input of maliciousInputs) {
    await page.fill('[name="taskTitle"]', input);
    await page.click('[data-testid="save-task"]');

    // Verify tasks table still exists and data is safe
    const tasks = await supabase.from('tasks').select('count');
    expect(tasks.error).toBeNull();
  }
});
```

---

## 5. Performance Testing

### 5.1 Load Testing

#### Test: Concurrent Users

```typescript
// Use k6 or Artillery for load testing
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 100 },  // Ramp up to 100 users
    { duration: '5m', target: 100 },  // Stay at 100 users
    { duration: '2m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests under 500ms
    http_req_failed: ['rate<0.01'],   // Less than 1% failures
  },
};

export default function () {
  // Login
  const loginRes = http.post('https://api.flowmind.app/auth/login', {
    email: 'load-test@test.com',
    password: 'password123',
  });

  check(loginRes, { 'login successful': (r) => r.status === 200 });

  const token = loginRes.json('token');

  // Fetch tasks
  const tasksRes = http.get('https://api.flowmind.app/tasks', {
    headers: { 'Authorization': `Bearer ${token}` },
  });

  check(tasksRes, { 'tasks loaded': (r) => r.status === 200 });

  sleep(1);
}
```

### 5.2 Database Performance

#### Test: Query Performance

```sql
-- Explain analyze for common queries
EXPLAIN ANALYZE
SELECT t.*, COUNT(fs.id) as session_count
FROM tasks t
LEFT JOIN focus_sessions fs ON fs.task_id = t.id
WHERE t.user_id = 'test-user-id'
GROUP BY t.id
ORDER BY t.created_at DESC;

-- Expected: Execution time < 50ms with proper indexes

-- Test: Sync efficiency calculation
EXPLAIN ANALYZE
SELECT get_sync_efficiency('test-user-id', 7);
-- Expected: Execution time < 100ms
```

#### Test: Index Effectiveness

```sql
-- Verify indexes are being used
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM tasks
WHERE user_id = 'test-user-id'
  AND status = 'active'
  AND created_at > NOW() - INTERVAL '7 days';

-- Should show "Index Scan" not "Seq Scan"
```

### 5.3 Frontend Performance

#### Test Case 13: Bundle Size

```bash
npm run build

# Check bundle sizes
du -sh dist/*.js

# Expected:
# - Main bundle < 500KB gzipped
# - Vendor bundle < 200KB gzipped
```

#### Test Case 14: Time to Interactive

```typescript
// Use Lighthouse CI
import { lighthouse } from '@playwright/test';

test('Performance metrics meet targets', async ({ page }) => {
  await page.goto('/');

  const report = await lighthouse(page);

  expect(report.lhr.categories.performance.score).toBeGreaterThan(0.9);
  expect(report.lhr.audits['first-contentful-paint'].numericValue).toBeLessThan(1500);
  expect(report.lhr.audits['time-to-interactive'].numericValue).toBeLessThan(3000);
});
```

---

## 6. End-to-End User Scenarios

### Scenario 1: New User Onboarding

```typescript
test('Complete onboarding flow', async () => {
  // 1. Signup
  await page.goto('/signup');
  await signUp('newuser@test.com', 'SecurePass123!');

  // 2. See trial banner
  await expect(page.locator('[data-testid="trial-banner"]')).toBeVisible();

  // 3. Create first task
  await page.click('[data-testid="add-task-btn"]');
  await page.fill('[name="title"]', 'My First Task');
  await page.click('[data-testid="save-task"]');

  // 4. Start timer
  await page.click('[data-testid="start-timer"]');
  await expect(page.locator('[data-testid="timer-active"]')).toBeVisible();

  // 5. Use AI assistant
  await page.click('[data-testid="ai-assistant"]');
  await page.fill('[data-testid="ai-input"]', 'Help me plan my week');
  await page.click('[data-testid="send"]');
  await expect(page.locator('[data-testid="ai-response"]')).toBeVisible();
});
```

### Scenario 2: Daily Usage Flow

```typescript
test('Typical daily user session', async () => {
  await loginAs('active-user@test.com');

  // 1. Check today's tasks
  await page.goto('/dashboard');
  await expect(page.locator('[data-testid="tasks-today"]')).toBeVisible();

  // 2. Complete a task
  await page.click('[data-testid="task-checkbox-1"]');
  await expect(page.locator('[data-testid="task-1-completed"]')).toBeVisible();

  // 3. View analytics
  await page.goto('/analytics');
  await expect(page.locator('[data-testid="productivity-chart"]')).toBeVisible();

  // 4. Check streak
  const streakText = await page.textContent('[data-testid="current-streak"]');
  expect(parseInt(streakText)).toBeGreaterThan(0);
});
```

### Scenario 3: Power User Workflow

```typescript
test('Advanced features workflow', async () => {
  await loginAs('premium-user@test.com');

  // 1. Create goal with AI
  await page.click('[data-testid="planning-wizard"]');
  await page.fill('[name="goal"]', 'Launch new product in 3 months');
  await page.click('[data-testid="generate-plan"]');
  await expect(page.locator('[data-testid="ai-plan"]')).toBeVisible();

  // 2. Set up dependencies
  await page.click('[data-testid="dependency-manager"]');
  await page.click('[data-testid="add-dependency"]');
  await selectTask('Design mockups');
  await selectTask('Implement UI');
  await page.click('[data-testid="save-dependency"]');

  // 3. View advanced analytics
  await page.goto('/analytics/advanced');
  await expect(page.locator('[data-testid="burndown-chart"]')).toBeVisible();

  // 4. Manage multiple devices
  await page.goto('/settings/devices');
  const devices = await page.$$('[data-testid^="device-"]');
  expect(devices.length).toBeGreaterThan(1);
});
```

---

## 7. Edge Case Testing

### Edge Case 1: Offline Functionality

```typescript
test('App works offline', async () => {
  await loginAs('offline-user@test.com');

  // Go offline
  await page.context().setOffline(true);

  // Create task offline
  await page.click('[data-testid="add-task-btn"]');
  await page.fill('[name="title"]', 'Offline Task');
  await page.click('[data-testid="save-task"]');

  // Task should be queued
  await expect(page.locator('[data-testid="offline-indicator"]')).toBeVisible();

  // Go back online
  await page.context().setOffline(false);

  // Wait for sync
  await page.waitForTimeout(2000);

  // Verify task synced
  const task = await supabase
    .from('tasks')
    .select('*')
    .eq('title', 'Offline Task')
    .single();

  expect(task.data).toBeTruthy();
});
```

### Edge Case 2: Network Interruption During Sync

```typescript
test('Handles network interruption gracefully', async () => {
  await loginAs('test@test.com');

  // Start creating multiple tasks
  const tasks = Array(10).fill(null);

  for (let i = 0; i < tasks.length; i++) {
    await page.click('[data-testid="add-task-btn"]');
    await page.fill('[name="title"]', `Task ${i}`);
    await page.click('[data-testid="save-task"]');

    // Simulate network interruption halfway through
    if (i === 5) {
      await page.context().setOffline(true);
    }
  }

  // Tasks 6-9 should be queued
  const queuedCount = await page.textContent('[data-testid="queued-changes"]');
  expect(parseInt(queuedCount)).toBeGreaterThan(0);

  // Restore network
  await page.context().setOffline(false);

  // All tasks should eventually sync
  await waitFor(async () => {
    const count = await page.textContent('[data-testid="queued-changes"]');
    return parseInt(count) === 0;
  }, { timeout: 10000 });
});
```

### Edge Case 3: Browser Crash Recovery

```typescript
test('Recovers from browser crash', async () => {
  await loginAs('crash-test@test.com');

  // Create task
  await page.click('[data-testid="add-task-btn"]');
  await page.fill('[name="title"]', 'Pre-crash Task');
  await page.click('[data-testid="save-task"]');

  // Store data in localStorage
  const storageState = await page.context().storageState();

  // Simulate crash by closing browser
  await page.close();
  await page.context().close();

  // Open new session with saved state
  const newContext = await browser.newContext({ storageState });
  const newPage = await newContext.newPage();
  await newPage.goto('/dashboard');

  // Task should still be there
  await expect(newPage.locator('text=Pre-crash Task')).toBeVisible();
});
```

### Edge Case 4: Expired Trial Handling

```typescript
test('Handles trial expiration gracefully', async () => {
  // Set user trial to expired
  await supabase
    .from('users')
    .update({ trial_ends_at: new Date(Date.now() - 86400000) })
    .eq('email', 'expired-trial@test.com');

  await loginAs('expired-trial@test.com');

  // Should see upgrade prompt
  await expect(page.locator('[data-testid="trial-expired-modal"]')).toBeVisible();

  // Free features should still work
  await page.click('[data-testid="add-task-btn"]');
  await page.fill('[name="title"]', 'Free Tier Task');
  await page.click('[data-testid="save-task"]');
  await expect(page.locator('text=Free Tier Task')).toBeVisible();

  // Premium features should be locked
  await page.goto('/analytics/advanced');
  await expect(page.locator('[data-testid="feature-locked"]')).toBeVisible();
});
```

---

## 8. Regression Testing

### Test Suite: Core Functionality

```typescript
describe('Regression: Core Features', () => {
  test('Task CRUD operations', async () => {
    // Create, Read, Update, Delete
  });

  test('Timer functionality', async () => {
    // Start, pause, resume, complete
  });

  test('Focus session logging', async () => {
    // Session creation and history
  });

  test('Analytics calculations', async () => {
    // Productivity metrics
  });
});
```

---

## 9. Accessibility Testing

### Test Case 15: Keyboard Navigation

```typescript
test('Full keyboard navigation support', async () => {
  await page.goto('/dashboard');

  // Tab through interactive elements
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter'); // Should open task modal

  await expect(page.locator('[data-testid="task-modal"]')).toBeVisible();

  // Escape to close
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-testid="task-modal"]')).not.toBeVisible();
});
```

### Test Case 16: Screen Reader Support

```typescript
test('ARIA labels present', async () => {
  await page.goto('/dashboard');

  // Check for ARIA labels
  const addButton = page.locator('[data-testid="add-task-btn"]');
  const ariaLabel = await addButton.getAttribute('aria-label');
  expect(ariaLabel).toBeTruthy();

  // Check heading hierarchy
  const h1 = await page.$$('h1');
  expect(h1.length).toBeGreaterThan(0);
});
```

---

## 10. Test Automation & CI/CD

### GitHub Actions Workflow

```yaml
# .github/workflows/test.yml
name: Test Suite

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: supabase/postgres
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v3

      - name: Setup Node
        uses: actions/setup-node@v3
        with:
          node-version: '18'

      - name: Install dependencies
        run: npm ci

      - name: Run linter
        run: npm run lint

      - name: Run type check
        run: npm run typecheck

      - name: Run unit tests
        run: npm run test:unit

      - name: Run integration tests
        run: npm run test:integration
        env:
          SUPABASE_URL: ${{ secrets.TEST_SUPABASE_URL }}
          SUPABASE_KEY: ${{ secrets.TEST_SUPABASE_KEY }}

      - name: Run E2E tests
        run: npm run test:e2e

      - name: Upload coverage
        uses: codecov/codecov-action@v3
```

---

## 11. Test Metrics & Success Criteria

### Coverage Targets

- **Unit Test Coverage**: > 80%
- **Integration Test Coverage**: > 70%
- **Critical Path Coverage**: 100%

### Performance Targets

- **Page Load Time**: < 2 seconds
- **API Response Time**: < 200ms (p95)
- **Time to Interactive**: < 3 seconds
- **Sync Latency**: < 500ms

### Quality Metrics

- **Bug Escape Rate**: < 5%
- **Test Flakiness**: < 2%
- **Test Execution Time**: < 10 minutes for full suite

---

## 12. Testing Tools & Setup

### Required Dependencies

```json
{
  "devDependencies": {
    "@playwright/test": "^1.40.0",
    "@testing-library/react": "^14.0.0",
    "@testing-library/jest-dom": "^6.1.0",
    "vitest": "^1.0.0",
    "k6": "^0.47.0",
    "lighthouse": "^11.0.0",
    "axe-core": "^4.8.0"
  }
}
```

### Test Scripts

```json
{
  "scripts": {
    "test": "vitest",
    "test:unit": "vitest run --coverage",
    "test:integration": "vitest run --config vitest.integration.config.ts",
    "test:e2e": "playwright test",
    "test:load": "k6 run tests/load/script.js",
    "test:security": "npm run test:rls && npm run test:auth",
    "test:rls": "psql $DATABASE_URL -f tests/security/rls-tests.sql",
    "test:accessibility": "playwright test --grep @a11y"
  }
}
```

---

## Conclusion

This testing plan ensures comprehensive coverage of FlowMind's functionality, security, and performance. Regular execution of these tests will maintain application quality and catch regressions early in the development cycle.

### Next Steps

1. Implement automated test suite
2. Set up CI/CD pipeline
3. Configure test environments
4. Train team on testing practices
5. Establish monitoring and alerting
