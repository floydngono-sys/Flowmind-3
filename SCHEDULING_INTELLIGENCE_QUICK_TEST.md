# Quick Test Checklist - Scheduling Intelligence Features

## Pre-Test Setup (Do Once)
```
1. Create 5-6 tasks with durations: 30m, 60m, 90m, 120m
2. Create 2-3 goals with different target dates (1 overdue, 1 at-risk)
3. Complete 15+ focus sessions across different times/days
4. Schedule some overlapping tasks to trigger conflicts
```

---

## Feature 1: Conflict Detection (5 minutes)

| Test | Action | Expected Result | Status |
|------|--------|-----------------|--------|
| **Overlap** | Schedule Task A 2-3pm & Task B 2:30-3:30pm. Scan. | RED conflict: "Overlapping Tasks" |  |
| **Overload** | Schedule 550m (9h) on one day. Scan. | RED conflict: "Day Overloaded" |  |
| **Deadline** | Create overdue goal. Scan. | RED conflict: "Overdue" with days |  |
| **Expand** | Click on any conflict | Expands to show details & suggestions |  |
| **Resolve** | Click X on conflict | Disappears, stays gone on refresh |  |
| **Dismiss All** | Click "Dismiss all" button | All conflicts vanish |  |

---

## Feature 2: Smart Rescheduling (5 minutes)

| Test | Action | Expected Result | Status |
|------|--------|-----------------|--------|
| **Scan** | Click "Scan" in Reschedule tab | Finds 1+ overdue/at-risk goals |  |
| **Options** | Expand a suggestion | Shows 3 date options with confidence % |  |
| **Best Option** | Check marked "Best" option | Has highest confidence (85-90%) |  |
| **Apply** | Click "Apply" on any option | Button loads, suggestion disappears |  |
| **Database** | Check rescheduling_history table | New entry with user_id, new_date, reason |  |
| **Goal Update** | Verify goal target_date in DB | Updated to applied reschedule date |  |

---

## Feature 3: Smart Time Suggestions (5 minutes)

| Test | Action | Expected Result | Status |
|------|--------|-----------------|--------|
| **Generate** | Select 3+ tasks, click "Suggest" | Suggestions appear for each task |  |
| **Insights** | View insights panel | Shows: Peak Time, Best Day, Consistency % |  |
| **High Priority** | Compare HIGH vs LOW priority tasks | HIGH priority gets peak hour slot |  |
| **Alternatives** | Expand a suggestion | Shows 2-3 alternative time slots |  |
| **Accept** | Click green checkmark | Suggestion disappears, marked accepted |  |
| **Dismiss** | Click X button | Suggestion removed, doesn't reappear |  |

---

## Feature 4: Daily/Weekly Optimization (5 minutes)

| Test | Action | Expected Result | Status |
|------|--------|-----------------|--------|
| **Daily Plan** | Click "Optimize" in Daily mode | Shows: Total time, Task count, Load score, Tips |  |
| **Focus Blocks** | Review "Focus Schedule" | Tasks ordered by priority, 30-120m blocks |  |
| **Breaks** | Check break blocks | 60m lunch + 5-20m breaks between blocks |  |
| **Load Score** | Check load badge | Light (80+), Balanced (60-79), Heavy (<60) |  |
| **Weekly Plan** | Switch to "Weekly", click "Optimize" | 5-day calendar with task distribution |  |
| **Day Expand** | Click on a day in weekly view | Shows tasks for that day |  |
| **Tips** | Expand "Daily Tips" section | Shows 4 actionable tips (Pomodoro, batch, etc.) |  |

---

## Integration Tests (3 minutes)

| Test | Action | Expected Result | Status |
|------|--------|-----------------|--------|
| **Conflict → Reschedule** | Find deadline risk in Conflicts, reschedule in Smart Rescheduling | Both tabs handle same goal correctly |  |
| **Time Suggestion → Daily Plan** | Accept time suggestion, generate daily plan | Task appears in suggested time slot |  |
| **All Together** | Run: Conflict → Reschedule → Time Suggestions → Daily Plan | No errors, data syncs across features |  |

---

## Database/Security Tests (2 minutes)

| Test | Action | Expected Result | Status |
|------|--------|-----------------|--------|
| **Multi-User** | Test with 2 different user accounts | Each user sees only their own data |  |
| **Persistence** | Create conflict/suggestion, refresh page | Data still appears (not lost) |  |
| **RLS** | Check Supabase policies | WHERE user_id = auth.uid() enforced |  |

---

## Quick Performance Check (1 minute)

| Test | Action | Expected Result | Status |
|------|--------|-----------------|--------|
| **Conflict Scan** | 50+ tasks, click Scan | Completes in < 5 seconds |  |
| **Time Suggestions** | 50+ sessions, click Suggest | Completes in < 3 seconds |  |
| **Weekly Plan** | 50 tasks, click Optimize | Loads in < 3 seconds |  |

---

## Mobile Test (2 minutes)

| Test | Action | Expected Result | Status |
|------|--------|-----------------|--------|
| **Tab Scroll** | View on mobile (<768px), scroll tabs | Tabs scroll horizontally, readable |  |
| **Touch Expand** | Tap to expand conflicts/suggestions | Responds smoothly to touch |  |
| **Panel Layout** | View right-side panel on mobile | Single column layout, no overlap |  |

---

## Final Checks

- [ ] No console errors (F12 → Console)
- [ ] No red error messages in UI
- [ ] All buttons are clickable and responsive
- [ ] Loading spinners appear during processing
- [ ] Refresh page: data persists
- [ ] Switch between tabs: no data loss

---

**Total Test Time: ~25 minutes**

**Status:** ⬜ Not Started | ⏳ In Progress | ✅ Complete

**Tester Name:** _________________ **Date:** _____________

**Issues Found:**
- [ ] Critical (blocks usage)
- [ ] Major (significant impact)
- [ ] Minor (cosmetic/low impact)

**Notes:**
_________________________________________________________________
