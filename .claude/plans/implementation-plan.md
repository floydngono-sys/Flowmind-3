# FlowMind MVP Implementation Plan
## Missing MUST_HAVE Features Implementation Strategy

**Plan Date:** 2025-01-19
**Target MVP Completion:** All 7 MUST_HAVE features functional end-to-end
**Constraint:** Infrastructure First → Shared Services → Features

---

## MUST_HAVE Features to Implement (7 Total)

| ID | Feature | Current State | Gap |
|----|---------|---------------|-----|
| TIMER_006 | Adaptive Durations (AI) | None | Needs AI service + performance data aggregation |
| TASK_004 | AI Auto-decomposition | Partial (manual modal exists) | Enhance with automatic decomposition logic |
| TASK_011 | Goal-based Planning | Partial (manual generation) | Full daily goal → subtasks → pomodoros pipeline |
| FOCUS_003 | Strict Mode | None | Needs tab focus detection + URL blocking |
| SYNC_001 | Cloud Sync | Partial (timer only) | Cross-device sync for all data types |
| AI_001 | AI Planning Assistant | None | Conversational multi-turn planning interface |
| MON_001 | Freemium Model | Minimal (1 gate only) | Full tier-based feature system |

---

## Implementation Phases

### Phase 0: Infrastructure & Shared Services (PREREQUISITE)
Must complete before any features can be built.

#### 0.1 Cloud Sync Infrastructure
**Purpose:** Enable cross-device data synchronization (required for all AI features)

**Files to create:**
- `src/services/SyncService.ts` - Main sync orchestrator
- `src/services/ConflictResolver.ts` - Handle simultaneous updates
- `src/hooks/useSyncedState.ts` - React hook for synced state

**Database schema changes:**
- Add migration: Add `last_synced_at`, `sync_version`, `device_id` to all data tables
- Add migration: Create `sync_logs` table for tracking changes

**Key capabilities:**
1. Track last modified timestamp for all entities
2. Detect conflicts (simultaneous updates)
3. Merge strategy: timestamp-based (latest wins)
4. Background sync queue for offline changes
5. Bidirectional sync: cloud → client and client → cloud

**Status check:** Users can access same data across devices

#### 0.2 AI Service Abstraction Layer
**Purpose:** Provide unified interface for all AI operations (required for all AI features)

**Files to create:**
- `src/services/AIService.ts` - Unified AI interface
- `supabase/functions/ai-inference/index.ts` - New edge function for inference endpoints
- `src/types/ai.ts` - AI request/response types

**Abstraction methods:**
1. `generatePlan(goal, deadline)` - Existing, enhance
2. `getAdaptiveDuration(taskHistory)` - NEW: Recommend focus time
3. `detectWorkStyle(sessionData)` - NEW: Analyze user patterns
4. `rankTasks(tasks, context)` - NEW: AI priority ranking
5. `parseNaturalLanguage(text)` - NEW: Extract task structure

**Status check:** All AI calls go through unified service with proper rate limits

#### 0.3 Feature Gate & Subscription System
**Purpose:** Enforce tier-based access control

**Files to create:**
- `src/services/SubscriptionService.ts` - Check tier & limits
- `src/services/FeatureGateService.ts` - Access control
- `src/hooks/useFeatureGate.ts` - React hook for UI gates

**Database schema changes:**
- Add migration: Extend `users` table with Stripe fields (optional, for future payment)
  - `stripe_customer_id`, `stripe_subscription_id`, `pro_started_at`, `pro_expires_at`
- Add migration: Create `feature_usage` table
  - `user_id`, `feature_key`, `usage_count`, `reset_date`, `limit`

#### 0.4 Performance Analytics Service
**Purpose:** Collect data for AI adaptive algorithms

**Files to create:**
- `src/services/AnalyticsService.ts` - Aggregate session data

**Data to track (minimal, performance-focused):**
1. Per-user daily stats: focus time, break time, session count, completion rate
2. Per-task stats: estimated vs actual duration, retry count, tags
3. Per-time-slot stats: productivity by hour of day
4. Fatigue indicator: completion_rate trend over past 7 days

---

### Phase 1: Monetization Foundation
Implement tier-based system to support feature gates for AI/focus features.

#### 1.1 Expand Subscription Model
**Files to modify:**
- Database: Migrations for subscription fields
- `src/contexts/AuthContext.tsx` - Load subscription info on login
- `src/components/Settings/Settings.tsx` - Show current tier

#### 1.2 Apply Feature Gates to Existing AI Feature
**Files to modify:**
- `src/components/AI/AIPlanModal.tsx` - Already has basic gate, enhance it

**Status check:** AI plan generation properly gated by tier

---

### Phase 2: Cloud Sync Implementation
Enable cross-device data synchronization (prerequisite for adaptive AI features).

#### 2.1 Database Schema for Sync
**Migration to apply:**
- Add `last_synced_at` timestamptz to all data tables
- Create `sync_logs` table for tracking changes
- Add `device_id` text field to user_settings

#### 2.2 Implement SyncService
**File:** `src/services/SyncService.ts`

**Methods:**
- `syncUpcoming()` - Push pending changes to cloud
- `syncDownstream()` - Pull new changes from cloud
- `resolveConflict(local, remote)` - Merge strategy (timestamp-based)

#### 2.3 Enable Tasks & Settings Sync
**Files to modify:**
- `src/components/Tasks/TaskList.tsx` - Use sync service for updates
- `src/components/Settings/Settings.tsx` - Sync settings changes

**Status check:** Users can work across devices seamlessly

---

### Phase 3: Core AI Service Implementation
Build unified AI infrastructure for all adaptive algorithms.

#### 3.1 Deploy AI Inference Edge Function
**File:** `supabase/functions/ai-inference/index.ts`

**Endpoints:**
- `adaptive_duration`: Recommend focus time
- `task_ranking`: Urgency scoring
- `work_style`: Analyze patterns
- `natural_language`: Parse text to tasks

#### 3.2 Implement AIService Wrapper
**File:** `src/services/AIService.ts`

**Methods:**
1. `generatePlan()` - Existing, use new endpoint
2. `suggestDuration(taskTitle, history)` - Recommend focus time
3. `rankTasksByPriority(tasks, context)` - AI urgency scoring
4. `parseTaskFromText(text)` - Extract from natural language

#### 3.3 Add Usage Tracking
**File:** `src/services/AIService.ts`

- Track token usage and costs
- Write to `ai_usage_logs` table

**Status check:** All AI calls tracked and rate-limited

---

### Phase 4: MUST_HAVE Feature #1 - Adaptive Durations
Enable AI-powered focus time recommendations.

#### 4.1 Collect Task Performance Data
**File:** `src/services/AnalyticsService.ts`

**Analyze:**
- For each task tag: average estimated vs actual duration
- Completion rates by duration
- Time-of-day performance patterns

#### 4.2 Implement Duration Recommendation
**File:** `src/services/AIService.ts::suggestDuration()`

**Logic:**
1. Find similar tasks from history
2. Calculate completion rates by duration
3. AI recommends optimal duration
4. Return: recommended time + confidence

#### 4.3 UI Integration
**Files to modify:**
- `src/components/Tasks/TaskList.tsx` - Show suggested duration
- `src/components/Timer/Timer.tsx` - Display recommendation

#### 4.4 Gate Behind Pro Tier
**Status check:** Adaptive recommendations appear for Pro users

---

### Phase 5: MUST_HAVE Feature #2 - AI Auto-Decomposition
Enhance existing AI plan generation with automatic decomposition.

#### 5.1 Improve Plan Generation
**File:** `supabase/functions/generate-plan/index.ts`

**Enhancements:**
1. Auto-decompose goals without manual approval
2. Pre-fill subtasks with AI recommendations
3. Suggest optimal Pomodoro count

#### 5.2 Natural Language Task Parsing
**File:** `src/services/AIService.ts::parseTaskFromText()`

Extract key info: estimated time, category, subtasks

#### 5.3 Auto-Suggest on Task Creation
**Files to modify:**
- `src/components/Tasks/TaskList.tsx` - Add "Decompose" button
- When task > 30 min: show "Suggest subtasks?" prompt

#### 5.4 Link Decomposed Tasks to Timer
**Files to modify:**
- `src/components/Timer/Timer.tsx` - Show subtask hierarchy

**Status check:** Users can auto-decompose goals into subtasks

---

### Phase 6: MUST_HAVE Feature #3 - Goal-Based Planning Pipeline
Create end-to-end daily goal → subtasks → Pomodoro workflow.

#### 6.1 Daily Goal Input
**File:** `src/components/Tasks/TaskList.tsx`

**UI:**
- "Today's Goal" input field at top
- Auto-focus on app load

#### 6.2 Plan Generation on Goal Entry
**Files to modify:**
- `src/components/Tasks/TaskList.tsx` - Hook into goal input
- Call AI: generatePlan()
- Display subtasks in task list

#### 6.3 Daily Goal Tracking
**File:** `src/components/Analytics/Analytics.tsx`

Add to dashboard:
- Daily goal for today (if set)
- Subtasks completion progress

#### 6.4 Streak Integration
**Files to modify:**
- `src/components/Timer/Timer.tsx` - Update streak logic
- Streak only increments if ≥1 subtask from today's goal completed

**Status check:** Users can set daily goals and track completion

---

### Phase 7: MUST_HAVE Feature #4 - Strict Focus Mode
Implement application-level focus enforcement.

#### 7.1 Tab Focus Detection
**File:** `src/services/FocusService.ts` (new)

**Capabilities:**
1. Detect when user switches tabs away
2. Detect when browser window loses focus
3. Warn when trying to visit blocked sites

#### 7.2 Website Blocking
**File:** `src/services/FocusService.ts`

**Blocklist:**
- Default: youtube.com, reddit.com, twitter.com, tiktok.com, etc.
- User customizable in Settings
- Note: Web can only warn; blocking is PWA/desktop feature

#### 7.3 UI for Strict Mode Settings
**Files to modify:**
- `src/components/Settings/Settings.tsx` - Toggle + blocklist management

**Settings:**
- [ ] Enable strict mode
- Blocked websites: (editable list)
- Grace period: 0-30 seconds
- Allow emergency exit

#### 7.4 During Focus Session
**Files to modify:**
- `src/components/Timer/Timer.tsx` - Implement warnings

**Behavior:**
1. User tries to navigate away
2. Modal: "You're in focus mode. You have 10s to reconsider."
3. If still navigates: Deduct 2 min penalty
4. If returns within grace: Resume without penalty

#### 7.5 Gate Behind Pro Tier
**Status check:** Pro users can enable strict focus mode

---

### Phase 8: MUST_HAVE Feature #5 - Conversational AI Assistant
Enable multi-turn dialogue for dynamic planning.

#### 8.1 Chat Interface Component
**File:** `src/components/AI/AIAssistant.tsx` (new)

**UI:**
- Chat window with message history
- Input field for user queries
- Suggested quick actions: "Create plan", "Adjust priorities", "Suggest break"

#### 8.2 Multi-Turn Conversation Service
**File:** `src/services/ConversationService.ts` (new)

**Maintain context:**
- Store conversation history (last 10 exchanges)
- Include user's tasks, today's goals, performance data
- Include system context: current time, energy level

#### 8.3 New Edge Function: Chat Endpoint
**File:** `supabase/functions/ai-chat/index.ts` (new)

**Endpoint:**
```
POST /ai-chat
Body: { messages, context, user_id }
Returns: { response, actions, suggestedNext }
```

#### 8.4 Chat Commands
**Supported actions:**
- `start_timer`: {task_id, duration}
- `create_task`: {title, estimated_duration}
- `update_priority`: {task_id, priority}
- `generate_plan`: {goal_text}
- `suggest_break`: {duration}

#### 8.5 UI Integration
**Files to modify:**
- `src/App.tsx` - Add chat icon to navigation
- Positioning: Floating chat bubble (desktop) or slide-out drawer (mobile)

#### 8.6 Pro-Only Feature Gate
**Status check:** Pro users can access conversational planning assistant

---

### Phase 9: MUST_HAVE Feature #6 - Full Cloud Sync
Ensure all data syncs across devices seamlessly.

#### 9.1 Test & Validate All Sync Paths
**Test matrix:**
- Tasks: Create/Edit/Delete on device A, verify on device B within 5s
- Sessions: Complete on desktop, verify in history on mobile
- Settings: Change on mobile, verify on desktop
- Plans: Create on web, verify tasks appear on mobile
- Streaks: Complete on one device, verify updates on another

#### 9.2 Handle Edge Cases
- Simultaneous edits on two devices
- Offline → online transition
- Network interruption during sync
- User switches between devices rapidly

#### 9.3 Monitoring Dashboard
**File:** `src/components/Settings/Settings.tsx`

Add debugging info:
- Last synced: "Just now" | "2 minutes ago"
- Pending changes: X items pending
- Device ID: Show which device this is

**Status check:** All data properly synchronized across devices

---

### Phase 10: MUST_HAVE Feature #7 - Complete Freemium Model
Implement full tier-based feature system.

#### 10.1 Finalize Tier Definitions
**Update:** `src/services/SubscriptionService.ts`

**FREE Tier:**
- ✅ Basic timer, task management, history, streaks, presets (3 max)
- ✅ Cloud sync (timer only)
- ❌ All AI features, adaptive durations, strict mode, full sync, priority ranking, conversational assistant

**PRO Tier:**
- ✅ Everything in Free PLUS:
- ✅ Unlimited AI plans, adaptive durations, auto-decomposition, priority ranking, strict focus, full cloud sync, conversational assistant, advanced analytics, unlimited presets

#### 10.2 Update All Feature Gates
**Audit files:**
- `src/services/SubscriptionService.ts` - Ensure all features gated
- `src/components/**/*.tsx` - Add gates before Pro-only UI
- `supabase/functions/**/*.ts` - Add rate limit checks

#### 10.3 Mock Pro Features for Testing
**File:** `.env.local` (optional)
```
VITE_FORCE_PRO=true  # For testing all Pro features
```

**Status check:** Tier-based feature system fully implemented and tested

---

## Implementation Order Summary

**Critical Path (Sequential):**
1. Phase 0 - Infrastructure (Cloud Sync + AI Service + Feature Gates + Analytics) - 3-4 weeks
2. Phase 1 - Monetization Foundation - 1 week
3. Phase 2 - Cloud Sync Implementation - 2 weeks
4. Phase 3 - Core AI Service - 1 week
5. Phase 4 - Adaptive Durations (MUST_HAVE #1) - 2 weeks
6. Phase 5 - AI Auto-Decomposition (MUST_HAVE #2) - 1 week
7. Phase 6 - Goal-Based Planning (MUST_HAVE #3) - 1 week
8. Phase 7 - Strict Focus Mode (MUST_HAVE #4) - 1 week
9. Phase 8 - Conversational Assistant (MUST_HAVE #6) - 2 weeks
10. Phase 9 - Full Cloud Sync (MUST_HAVE #5) - 1 week
11. Phase 10 - Complete Freemium Model (MUST_HAVE #7) - 1 week

**Total Effort:** ~17 weeks for complete MVP

**Recommended Fast Path (8 weeks for core MVP):**
1. Phase 0 (infrastructure essentials only)
2. Phase 1 (basic tier system)
3. Phase 3 (AI service)
4. Phase 4 (adaptive durations)
5. Phase 6 (goal-based planning)

This delivers 3/7 MUST_HAVE features in ~8 weeks, then add others incrementally.

---

## Key Files to Create

**Services:**
- `src/services/SyncService.ts`
- `src/services/ConflictResolver.ts`
- `src/services/AIService.ts`
- `src/services/SubscriptionService.ts`
- `src/services/FeatureGateService.ts`
- `src/services/AnalyticsService.ts`
- `src/services/ConversationService.ts`
- `src/services/FocusService.ts`

**Hooks:**
- `src/hooks/useSyncedState.ts`
- `src/hooks/useFeatureGate.ts`
- `src/hooks/useSubscriptionTier.ts`

**Components:**
- `src/components/AI/AIAssistant.tsx`

**Edge Functions:**
- `supabase/functions/ai-inference/index.ts`
- `supabase/functions/ai-chat/index.ts`

**Types:**
- `src/types/ai.ts`
- `src/types/sync.ts`

---

## Critical Questions for User

1. **Timeline preference**: 17 weeks complete MVP vs 8 weeks partial with core AI?
2. **AI model**: Continue OpenAI gpt-4o-mini or alternative?
3. **Payment now**: Add Stripe integration or defer?
4. **Offline support**: Offline-first sync required?
5. **Target platforms**: Web + PWA only or also native mobile app?
6. **Caching**: Use Supabase views/caching or additional infrastructure?

