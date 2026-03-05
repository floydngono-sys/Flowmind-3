# Scheduling Intelligence Features - Test Plan

## Overview
This document provides comprehensive test procedures for the 4 new scheduling intelligence features: Conflict Detection, Smart Rescheduling, Smart Time Suggestions, and Daily/Weekly Optimization.

---

## Feature 1: Conflict Detection & Resolution

### 1.1 Test Setup
- Create 3-4 tasks with varying durations (30m, 60m, 90m, 120m)
- Schedule some tasks on the same day/time to create overlaps
- Set one task with 8+ hours to test overload detection
- Create a goal with a past target date to test deadline risk

### 1.2 Core Functionality Tests

**Test 1.2.1 - Overlap Detection**
- Schedule Task A: 2:00 PM - 3:00 PM
- Schedule Task B: 2:30 PM - 3:30 PM (overlaps by 30 minutes)
- Navigate to Planner → Conflicts tab
- Click "Scan"
- Expected: "Scheduling Conflict: Overlapping Tasks" appears with HIGH severity
- Verify: Conflict shows both task names, 30-minute overlap, and suggestion to reschedule

**Test 1.2.2 - Daily Overload Detection**
- Schedule 5 tasks totaling 550 minutes (9h 10m) on same day
- Click "Scan" in Conflicts tab
- Expected: "Day Overloaded" conflict appears with CRITICAL severity (550m > 600m threshold)
- Verify: Conflict shows exact overrun time and suggests moving tasks

**Test 1.2.3 - Back-to-Back Session Detection**
- Schedule Task A: 10:00 AM - 11:00 AM (60m deep work)
- Schedule Task B: 11:02 AM - 11:30 AM (only 2 min gap, 28m duration)
- Click "Scan"
- Expected: "Back-to-Back Focus Sessions" appears with MEDIUM severity
- Verify: Shows gap duration and recommends 10-minute break

**Test 1.2.4 - Unrealistic Duration Detection**
- Create Task with 10-hour estimated duration
- Click "Scan"
- Expected: "Unrealistic Time Estimate" conflict appears with HIGH severity
- Verify: Suggests breaking into 2-4 hour subtasks

**Test 1.2.5 - Deadline Risk Detection**
- Create a goal with target date 3 days ago, 2 incomplete subtasks
- Click "Scan"
- Expected: "Overdue: [Goal Name]" appears with CRITICAL severity
- Verify: Shows days overdue and remaining subtasks

### 1.3 Interaction Tests

**Test 1.3.6 - Expand Conflict Details**
- Click on any conflict in the list
- Expected: Conflict expands to show full description, suggestion, and better time options
- Click again to collapse
- Expected: Conflict collapses smoothly

**Test 1.3.7 - Better Time Suggestions**
- Expand an overlap conflict
- Expected: 2 alternative time slots appear with scores (e.g., "90% fit", "85% fit")
- Verify: Each option shows date, time, reasoning, and confidence score
- Click on first option
- Expected: Shows "Move Task B to [new time] with 10-minute break"

**Test 1.3.8 - Resolve Individual Conflict**
- Click "X" button on any conflict
- Expected: Conflict disappears from list
- Verify: "Mark as Resolved" button also removes it
- Refresh page
- Expected: Conflict no longer appears (persisted in DB)

**Test 1.3.9 - Dismiss All Conflicts**
- Have 3+ conflicts in list
- Click "Dismiss all" button
- Expected: All conflicts disappear with confirmation
- Navigate away and back
- Expected: No conflicts shown on next visit

### 1.4 Edge Cases

**Test 1.4.10 - No Conflicts**
- Delete all tasks and goals
- Click "Scan"
- Expected: Green checkmark with "No conflicts detected. Your schedule looks healthy!"

**Test 1.4.11 - Multiple Conflicts Same Task**
- Schedule Task A to overlap with Tasks B and C
- Click "Scan"
- Expected: At least 2 overlap conflicts appear (A-B, A-C)

**Test 1.4.12 - Concurrent Scans**
- Click "Scan" twice rapidly
- Expected: Loading state shows, only one scan completes

---

## Feature 2: Smart Rescheduling

### 2.1 Test Setup
- Create 2-3 goals with past target dates
- Create 1-2 goals with target dates 2-3 days away with multiple incomplete subtasks
- Ensure you have some completed goals for contrast

### 2.2 Core Functionality Tests

**Test 2.2.1 - Overdue Goal Detection**
- Create Goal A with target date 5 days ago, 1 completed subtask, 2 incomplete
- Navigate to Planner → Reschedule tab
- Click "Scan"
- Expected: Goal A appears in suggestions with CRITICAL urgency
- Verify: Shows "Goal is 5 days overdue" message

**Test 2.2.2 - At-Risk Deadline Detection**
- Create Goal B with target date 2 days away, 4 incomplete subtasks
- Click "Scan"
- Expected: Goal B appears with HIGH urgency
- Verify: Shows "4 subtasks remain with only 2 days until deadline"

**Test 2.2.3 - Multiple Reschedule Options**
- Select any overdue goal
- Expand to see all options
- Expected: 3+ date options appear, each with:
  - Date and workload level (Light/Moderate/Heavy)
  - Confidence score (65-90%)
  - Reason (e.g., "Light workload day", "One week from now")
- Verify: First option is marked as "Best" and highest confidence

**Test 2.2.4 - Optimal Date Selection**
- Check that "light workload" options appear before "heavy workload" options
- Verify confidence scores decrease from top option (90%) to bottom (65%)
- Expected: Best option aligns with lightest day in next 7 days

**Test 2.2.5 - Apply Reschedule**
- Select overdue Goal and click "Apply" on best option
- Expected: Button shows loading state, then success
- Expected: Suggestion disappears from list
- Verify: Goal's target_date updated in database
- Expected: Entry created in rescheduling_history table with reason, new date, and AI reasoning

**Test 2.2.6 - Manual Date Selection**
- Expand a suggestion with 3 options
- Click "Apply" on the 2nd or 3rd option (not the "Best" one)
- Expected: Works correctly with chosen date instead of AI recommendation
- Verify: rescheduling_history shows user chose non-optimal date

### 2.3 Interaction Tests

**Test 2.3.7 - Dismiss Suggestion**
- Click "X" on any suggestion
- Expected: Suggestion disappears
- Refresh page
- Expected: Suggestion reappears on next scan (it's not persisted as dismissed)

**Test 2.3.8 - Quick View - Best Option**
- When suggestion is collapsed, show the best option inline
- Expected: Shows "Best: [Date]" with confidence score
- Expected: "Apply" button visible without expanding

**Test 2.3.9 - Urgency Indicator**
- View multiple suggestions with different urgencies
- CRITICAL suggestions: Red badge at top of list
- HIGH suggestions: Orange badge below critical
- MEDIUM suggestions: Yellow badges
- Expected: Visual hierarchy helps prioritize attention

### 2.4 Edge Cases

**Test 2.4.10 - No Rescheduling Needed**
- Ensure all goals have future dates and are on pace
- Click "Scan"
- Expected: "All on track - No tasks need rescheduling right now"

**Test 2.4.11 - Rescheduled Goal Re-scan**
- Reschedule an overdue goal to next week
- Click "Scan" again immediately
- Expected: That goal no longer appears in suggestions

**Test 2.4.12 - Workload Distribution**
- Have 10 tasks
- Run reschedule scan
- Verify suggested dates distribute tasks evenly across 5 workdays
- Expected: No single day gets more than 2 high-priority tasks

---

## Feature 3: Smart Time Suggestions

### 3.1 Test Setup
- Create 5-6 tasks with varying durations (30m, 45m, 60m, 90m, 120m)
- Complete at least 10-15 focus sessions spread across different times/days
- Ensure variety: some morning sessions, some afternoon, different days of week
- Set at least 2 tasks as HIGH priority, 2 as MEDIUM, 1 as LOW

### 3.2 Core Functionality Tests

**Test 3.2.1 - Generate Suggestions for Tasks**
- Navigate to Planner → Time Slots tab
- Select 3-4 tasks with estimated durations
- Click "Suggest"
- Expected: Suggestions appear for each task
- Verify: Each suggestion shows:
  - Task name
  - Suggested date and time range
  - Energy match (Peak/High/Medium/Low)
  - Duration in minutes
  - Productivity score percentage
  - Reasoning text

**Test 3.2.2 - Peak Energy Detection**
- After 15+ sessions, your peak hours should be identified
- Click "Suggest" to see pattern insights
- Expected: Insights panel shows:
  - "Peak Time: [9am-12pm]" or similar
  - "Best Day: [day of week]"
  - "Scheduling Consistency: [%]" with progress bar

**Test 3.2.3 - Priority-Based Scoring**
- Generate suggestions for one HIGH priority and one LOW priority task
- Expected: HIGH priority task gets slot during peak energy hours (9-12 usually)
- Expected: LOW priority task gets slot during moderate energy hours (afternoon)
- Expected: HIGH priority score is +5-10% higher than LOW

**Test 3.2.4 - Conflict-Free Slots**
- Schedule a task 2:00 PM - 4:00 PM
- Generate suggestion for another task
- Expected: No suggestion includes 2:00-4:00 PM time slot
- Expected: "conflict_free: true" for all suggestions

**Test 3.2.5 - Alternative Suggestions**
- Expand a suggestion
- Expected: Shows 2 alternative time slots
- Verify: Primary suggestion has highest score
- Verify: Alternatives show lower scores but different times

**Test 3.2.6 - Accept Suggestion**
- Click green checkmark on any suggestion
- Expected: Suggestion disappears
- Verify: suggestion.accepted = true in database
- Verify: Suggestion does not reappear on next load

**Test 3.2.7 - Dismiss Suggestion**
- Click X button on any suggestion
- Expected: Suggestion disappears
- Verify: Suggestion does not reappear immediately
- Load suggestions again
- Expected: Dismissed suggestion does not appear (accepted = false)

### 3.3 Consistency & Learning Tests

**Test 3.3.8 - Pattern Learning**
- Complete 5 sessions at 9:00 AM with high focus scores (8-10)
- Complete 5 sessions at 3:00 PM with low focus scores (3-5)
- Generate suggestions
- Expected: Morning times get significantly higher productivity scores
- Expected: insights show morning as peak time

**Test 3.3.9 - Day-of-Week Patterns**
- Complete 4 sessions on Mondays with average focus = 7
- Complete 4 sessions on Fridays with average focus = 4
- Generate suggestions
- Expected: Suggestions for Mon/Tue/Wed have higher scores than Fri/Sat

**Test 3.3.10 - Consistency Score Progression**
- Start with low consistency (<40)
- Complete 5 sessions at recommended times
- Generate suggestions again
- Expected: Consistency score increases
- Expected: Message disappears: "Complete more sessions to improve suggestions"

### 3.4 Edge Cases

**Test 3.4.11 - No Tasks with Duration**
- Create 3 tasks without estimated duration
- Click "Suggest"
- Expected: "No suggestions generated - Make sure tasks have estimated durations"

**Test 3.4.12 - No Historical Data**
- Fresh account with 0 sessions
- Generate suggestions
- Expected: Suggestions still appear using default productivity model
- Expected: "Using default productivity patterns" message appears
- Expected: Consistency score = 0%

**Test 3.4.13 - Task Without Duration**
- Create task with NULL estimated_duration
- Click "Suggest"
- Expected: That task is skipped; suggestions appear for other tasks

**Test 3.4.14 - Very Long Task**
- Create task with 480-minute (8-hour) duration
- Generate suggestions
- Expected: Suggestion includes this 8-hour block (does not split)
- Expected: May suggest Early Morning to fit in same day

---

## Feature 4: Daily/Weekly Optimization

### 4.1 Test Setup
- Create 8-10 tasks with mixed priorities (High/Medium/Low)
- Mix durations: 30m, 45m, 60m, 90m, 120m
- Have at least 3 "high priority" tasks
- Complete 20+ sessions to build productivity patterns
- Assign tasks to different categories (coding, planning, admin, etc.)

### 4.2 Daily Plan Tests

**Test 4.2.1 - Generate Daily Plan**
- Navigate to Planner → Optimize tab
- Ensure "Daily" is selected
- Click "Optimize"
- Expected: Plan appears with:
  - Total work time (e.g., "4h 30m")
  - Number of tasks
  - Load status (Light/Balanced/Heavy/Overloaded)
  - Recommended start/end times (e.g., "09:00 - 17:30")

**Test 4.2.2 - Task Ordering by Priority**
- Generate daily plan
- Verify order in "Focus Schedule":
  - All HIGH priority tasks appear first
  - MEDIUM priority tasks second
  - LOW priority tasks last
- Expected: First task is highest priority task

**Test 4.2.3 - Focus Block Distribution**
- Review generated focus blocks
- Expected: Each block is 30-120 minutes (split long tasks)
- Expected: No block is longer than 120 minutes
- Expected: Blocks are distributed throughout the day

**Test 4.2.4 - Break Insertion**
- Review break blocks in the schedule
- Expected: 1 lunch break (60m) around 12:00
- Expected: 5-10 minute breaks between blocks
- Expected: Longer recovery breaks (15-20m) after difficult tasks

**Test 4.2.5 - Load Scoring**
- Create plan with 240 minutes of work
- Expected: Load badge shows "Light" (green, 80+ score)
- Update task durations to 380 minutes
- Regenerate
- Expected: Load badge shows "Balanced" (yellow, 60-79 score)
- Update to 540 minutes
- Expected: Load badge shows "Overloaded" (red, <40 score)

**Test 4.2.6 - Daily Tips Display**
- Generate daily plan
- Click "Daily Tips" to expand
- Expected: 4 tips appear, such as:
  - "Start with your 3 high-priority tasks when your energy is highest"
  - "Use the Pomodoro technique for tasks under 30 minutes"
  - "Your historical data shows peak focus at 9:00. Schedule complex tasks during this time"
  - "Batch similar tasks together to reduce context-switching"

**Test 4.2.7 - Optimization Reasoning**
- Expand optimization reasoning section
- Expected: Shows explanation like:
  - "Optimized plan for 7 tasks (4h 15m total)"
  - "3 high-priority tasks have been scheduled first"
  - "Your personal productivity data indicates peak performance at 9:00"
  - "Warning: This is a heavy day. Consider moving lower-priority tasks to tomorrow"

### 4.3 Weekly Plan Tests

**Test 4.3.8 - Generate Weekly Plan**
- Switch to "Weekly" tab
- Click "Optimize"
- Expected: 5-day calendar appears (Mon-Fri)
- Expected: Each day shows:
  - Day name and date
  - Task count
  - Total time
  - Load bar
  - Load label (Light/Balanced/Heavy)

**Test 4.3.9 - Task Distribution**
- Review weekly plan
- Expected: Tasks distributed across all 5 days (no day has 0 tasks)
- Expected: Load is roughly balanced (no day >480m while another <120m)
- Expected: HIGH priority tasks distributed early in week

**Test 4.3.10 - Expand Day Details**
- Click on any day in weekly view
- Expected: Day expands to show list of tasks for that day
- Expected: Each task shows:
  - Colored priority dot
  - Task title
  - Duration
- Click again to collapse

**Test 4.3.11 - Overload Indicator**
- Create 20 tasks of 60 minutes each
- Generate weekly plan
- Expected: Any day with >480 minutes shows "Overloaded" badge in red
- Expected: Load bar overflows or turns red
- Verify suggestion appears: "Warning: This is a heavy day"

### 4.4 Productivity Pattern Integration Tests

**Test 4.4.12 - Peak Hour Alignment**
- After completing 20 sessions with peak at 9-11 AM
- Generate daily plan
- Expected: Most challenging HIGH priority tasks scheduled 9-11 AM
- Expected: Optimization reasoning mentions "peak performance at 9:00"

**Test 4.4.13 - Energy Level Recommendations**
- Check daily tips
- Expected: If peak energy detected at morning, tip says "Schedule complex tasks during this time"
- Expected: Low-energy afternoon tasks are shallow work (admin, reviews)

**Test 4.4.14 - Consistency Reflects in Load**
- After 30+ sessions, consistency = 80%
- Generate plan
- Expected: Load balancing is more aggressive/optimized
- Expected: Reasoning shows "Your consistent tracking enables precise load balancing"

### 4.5 Edge Cases

**Test 4.5.15 - No Tasks**
- Delete all tasks
- Click "Optimize"
- Daily: No plan shown, message: "No optimization needed - Create tasks first"
- Weekly: Empty view with message

**Test 4.5.16 - Single Task**
- Create 1 task (60m, HIGH priority)
- Generate daily plan
- Expected: Shows single focus block
- Expected: Load shows "Light"
- Expected: Tips mention "Start early with this high-priority task"

**Test 4.5.17 - All Same Duration**
- Create 6 tasks, all 60 minutes each
- Generate daily plan
- Expected: 6 blocks of exactly 60m each
- Expected: Evenly spaced throughout day with breaks

**Test 4.5.18 - Very Heavy Day**
- Create 15 tasks of 60 minutes each (900 minutes = 15 hours)
- Generate daily plan
- Expected: Only fits ~480 minutes (light day's limit)
- Expected: CRITICAL warning: "This is a heavy day. Consider moving lower-priority tasks to tomorrow"
- Expected: Weekly view shows this day's load is red/overloaded

**Test 4.5.19 - Mixed Durations Edge Case**
- Create tasks: 5m, 10m, 15m, 25m, 60m, 120m, 180m
- Expected: Plan intelligently groups small tasks and spreads large ones
- Expected: No single block exceeds 120 minutes (long task split or deferred)

---

## Cross-Feature Integration Tests

### 4.6.1 - Conflict Detection → Smart Rescheduling Workflow
1. Run Conflict Detection, find overdue goal
2. Switch to Smart Rescheduling
3. Find same goal in reschedule suggestions
4. Apply reschedule to move deadline
5. Return to Conflicts tab and rescan
6. Expected: That deadline-risk conflict is resolved/gone

### 4.6.2 - Smart Time Suggestions → Daily Optimization
1. Accept smart time suggestion for a task
2. Go to Daily Optimization
3. Generate daily plan
4. Expected: Task appears in its suggested time slot
5. Expected: If accepted suggestion conflicts with plan, plan takes precedence

### 4.6.3 - Daily Optimization → Conflict Detection
1. Generate daily optimization plan with 8 tasks
2. Switch to Conflict Detection and scan
3. Expected: Schedule blocks created from optimization plan
4. Expected: No conflicts appear (plan already resolved conflicts)

### 4.6.4 - All Features Together
1. Have 10 overdue/at-risk goals
2. Run Conflict Detection → find 5 deadline risks
3. Run Smart Rescheduling → reschedule all 5 to new dates
4. Generate time suggestions for remaining tasks
5. Build daily/weekly plan with suggestions
6. Rescan conflicts
7. Expected: All features work harmoniously without data corruption

---

## Database Validation Tests

### 4.7.1 - Data Persistence
- After running any feature, verify records in Supabase:
  - `schedule_conflicts`: Each conflict has correct data
  - `rescheduling_history`: Reschedules logged with user_id, task_id, new_date, reason
  - `time_suggestions`: Each suggestion has task_id, productivity_score, alternatives
  - `daily_optimization_plans`: Plans saved with ordered_task_ids, focus_blocks, break_blocks

### 4.7.2 - RLS Security
- Log in as User A, run all features
- Switch to User B
- Expected: User B sees only their own conflicts, suggestions, plans
- Expected: User B cannot see User A's data
- Verify via database: WHERE user_id clauses are enforced

### 4.7.3 - Data Cleanup
- Delete a task
- Expected: schedule_blocks.task_id becomes NULL (FK allows)
- Expected: rescheduling_history.task_id becomes NULL
- Expected: time_suggestions for that task can still be queried (soft delete pattern)

---

## Performance & Stress Tests

### 4.8.1 - Large Dataset (100+ tasks)
- Create 100 tasks spread across 10 goals
- Run Conflict Detection scan
- Expected: Completes within 5 seconds
- Expected: No N+1 queries (check network tab)

### 4.8.2 - Time Suggestions with 50+ Sessions
- Complete 50 sessions across various times/days
- Generate time suggestions
- Expected: Pattern analysis completes within 3 seconds
- Expected: Insights are accurate

### 4.8.3 - Weekly Plan with 50 Tasks
- Create 50 tasks
- Generate weekly plan
- Expected: Plan generates within 3 seconds
- Expected: UI renders without lag

---

## User Experience Tests

### 4.9.1 - Loading States
- All features show loading spinners during processing
- Buttons are disabled while loading
- Appropriate messages appear during scanning/optimizing

### 4.9.2 - Error Handling
- Simulate network error during scan
- Expected: Error message appears: "Failed to scan for conflicts"
- Expected: Retry button appears
- Click retry and verify it works

### 4.9.3 - Empty State Messages
- For each feature, test with no data
- Expected: Clear, actionable messages explain what to do

### 4.9.4 - Tab Navigation
- Switch between all 5 tabs rapidly
- Expected: No console errors
- Expected: Each tab retains its state when you return

### 4.9.5 - Mobile Responsiveness
- View Planner on mobile (< 768px)
- Expected: Tab buttons scroll horizontally
- Expected: Panels display properly in single column
- Expected: Touch interactions work (expand, click, scroll)

---

## Sign-Off Checklist

- [ ] All 19 core functionality tests pass
- [ ] All 12 interaction tests pass
- [ ] All 15 edge case tests pass
- [ ] All 4 cross-feature integration tests pass
- [ ] All 3 database validation tests pass
- [ ] All 3 performance tests pass within expected time
- [ ] All 5 UX tests pass
- [ ] No console errors in browser DevTools
- [ ] No data corruption or orphaned records
- [ ] No unauthorized data access between users
- [ ] Mobile experience is smooth and responsive

---

## Known Limitations / Future Improvements

1. **Conflict Detection** - Currently scans last 7 days; future could scan further ahead
2. **Smart Rescheduling** - Uses simple workload calculation; future could incorporate task complexity
3. **Time Suggestions** - Requires 3+ historical sessions for learning; cold-start users get defaults
4. **Daily Optimization** - Does not yet account for task dependencies; future will respect prerequisites
5. **All Features** - No undo functionality yet; reschedules and changes are permanent

---

**Test Plan Version:** 1.0
**Last Updated:** 2026-02-26
**Compatibility:** All 4 scheduling intelligence features
