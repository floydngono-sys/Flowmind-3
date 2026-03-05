# Progress Prediction Feature Testing Guide

## Overview
The Progress Prediction feature analyzes tasks and provides AI-powered insights including:
- **Completion Likelihood**: Probability of completing the task on schedule (0-100%)
- **Risk Factors**: Identified obstacles with severity levels and mitigation suggestions
- **Deadline Adjustments**: Suggested buffer time based on analysis
- **Historical Context**: Pattern analysis from similar past tasks

---

## Prerequisites
- Be logged into the application
- Have tasks created in the Planner
- Access to browser developer console (F12) for debugging

---

## Testing Scenarios

### Scenario 1: Basic Prediction with No Historical Data
**Goal**: Verify predictions work for new tasks without prior history

#### Steps:
1. Navigate to the **Planner** page
2. Click the **AI Planner** button to create a new goal
3. Fill in these details:
   - Goal Name: "Write API Documentation"
   - Priority: Medium
   - Estimated Duration: 120 minutes (2 hours)
   - Category: "Documentation"
4. Click **Create Goal**
5. Once created, **click the goal row** (not the expand button)
6. Look at the **Progress Prediction Panel** on the right side

#### Expected Results:
- Panel shows "Select a task to view progress predictions..." → Click the sparkles icon on the goal
- Loading spinner appears briefly
- Displays:
  - ✓ Completion Likelihood: ~70% (default for new tasks)
  - ✓ Confidence Score: ~50-70%
  - ✓ "No significant risk factors identified" (since task is new)
  - ✓ Predicted completion date approximately 1-2 days out

---

### Scenario 2: Prediction with Task Complexity Risk
**Goal**: Verify risk detection for overly complex tasks

#### Steps:
1. In the Planner, create a new goal with:
   - Goal Name: "Redesign Entire Dashboard"
   - Priority: High
   - Estimated Duration: 21,600 seconds (6 hours)
   - Category: "UI/UX"
2. Click the goal to view predictions
3. Click the sparkles icon on the goal row

#### Expected Results:
- ✓ Completion Likelihood: ~60% (reduced due to large scope)
- ✓ Risk Factor appears: **"Large Task Scope"**
  - Severity: Medium or High
  - Description: Mentions "6.0 hours"
  - Mitigation: "Break this down into smaller subtasks..."
- ✓ Suggested deadline adjustment shows buffer time

---

### Scenario 3: Prediction with Old/Aging Task
**Goal**: Verify detection of long-pending tasks

#### Steps:
1. Open browser console (F12) → Network tab
2. Look for a task that's been in your database for 7+ days (or create one via SQL)
3. Click on the task in the Planner
4. Observe the Progress Prediction Panel

#### Expected Results:
- ✓ Completion Likelihood: Reduced (deducted 2-20% based on age)
- ✓ Risk Factor: **"Task Aging"**
  - Shows number of days pending (e.g., "15 days")
  - Severity: Medium (7+ days) or High (30+ days)
  - Mitigation: "Schedule dedicated time..."
- ✓ Historical context shows completion rate if available

---

### Scenario 4: Prediction with Time Estimation Inaccuracy
**Goal**: Verify detection when user's estimates are consistently off

#### Steps:
1. **Create historical data** by completing 3-5 tasks in the same category:
   - Create task: "Review Code" (estimate: 30 min, category: "Code Review")
   - Complete it
   - Repeat for multiple tasks with the same category
2. For your completed tasks, check if actual duration was significantly different
3. Create a new task: "Review PR #245" (estimate: 30 min, same category)
4. Click to view predictions

#### Expected Results (if historical pattern exists):
- ✓ Historical Context section shows:
  - Category: "Code Review"
  - Completion Rate: (your actual completion %)
  - Similar Tasks: (count of similar past tasks)
  - Avg Duration: (compared to estimates)
- ✓ If actual time exceeded estimates by 50%+:
  - Risk Factor: **"Time Estimation Risk"**
  - Shows % over estimated (e.g., "Tasks typically take 75% longer")
  - Suggests additional buffer minutes
- ✓ Completion Likelihood adjusted based on historical accuracy

---

### Scenario 5: Prediction with Dependencies/Subtasks
**Goal**: Verify analysis of goal decomposition progress

#### Steps:
1. Create a goal: "Launch Mobile App"
2. Decompose it into 5 subtasks:
   - Design UI (not started)
   - Build Backend API (not started)
   - Connect to Database (not started)
   - Testing (not started)
   - Deployment (not started)
3. Complete only 1 subtask ("Design UI")
4. Keep the goal for 10+ days without completing more
5. Click the goal in Planner → View predictions

#### Expected Results:
- ✓ Historical Context: Shows subtask completion
  - "1/5 subtasks completed" or similar
- ✓ If progress is slow (7+ days with <30% completion):
  - Risk Factor: **"Slow Subtask Progress"**
  - Shows "Only 1 of 5 subtasks completed"
  - Mitigation: "Focus on completing at least one subtask per day"
- ✓ Completion Likelihood: Reduced due to slow progress

---

### Scenario 6: Prediction Refresh/Update
**Goal**: Verify predictions can be refreshed with latest data

#### Steps:
1. View a task's prediction
2. Note the Completion Likelihood percentage
3. Update the task (change duration, status, or category)
4. Click the **Refresh icon** (circular arrow) in the Progress Prediction Panel header
5. Wait for new prediction to generate

#### Expected Results:
- ✓ Loading spinner appears
- ✓ New prediction generates with potentially different values
- ✓ Risk factors may change based on updated task data
- ✓ Timestamp updates (check browser console for creation time)

---

### Scenario 7: Multiple Risk Factors Aggregation
**Goal**: Verify complex scenarios with multiple risks

#### Steps:
1. Create a goal with these characteristics:
   - Name: "Complete Annual Report"
   - Duration: 28,800 seconds (8 hours) - LARGE
   - Category: "Reports"
   - Leave it for 14+ days without starting - AGING
   - Make sure you have poor historical completion rate in "Reports" category
2. Create 3 subtasks but complete none - SLOW PROGRESS
3. View predictions

#### Expected Results:
- ✓ Multiple Risk Factors displayed:
  - "Large Task Scope" (high impact)
  - "Task Aging" (medium-high impact)
  - "Low Historical Success Rate" (if exists)
  - "Slow Subtask Progress" (if applicable)
- ✓ High priority risks shown expanded
- ✓ Medium/low risks shown in collapsible "Show X additional risks"
- ✓ Completion Likelihood: Significantly reduced (likely 30-50%)
- ✓ Strong suggested deadline adjustment (multiple days)

---

### Scenario 8: High Completion Likelihood (Green State)
**Goal**: Verify positive predictions for favorable tasks

#### Steps:
1. Create a goal:
   - Name: "Send Email Follow-up"
   - Duration: 600 seconds (10 minutes) - SMALL
   - Category: "Communication"
   - Create it today - FRESH
2. If you have good historical completion in "Communication": even better
3. View predictions

#### Expected Results:
- ✓ Completion Likelihood: 75%+ (green color)
- ✓ Trending Up icon (not down)
- ✓ Message: "This task has a strong likelihood of completion on schedule"
- ✓ Risk section shows: "No significant risk factors identified"
- ✓ Green success message with checkmark
- ✓ High confidence score (70%+)

---

## Verification Checklist

### UI Elements
- [ ] Progress Prediction Panel visible when task is selected
- [ ] "Select a task..." message shown when no task selected
- [ ] Loading spinner appears briefly when generating prediction
- [ ] Refresh button works in panel header
- [ ] Error message appears gracefully if prediction fails

### Prediction Content
- [ ] Completion Likelihood percentage displayed (0-100)
- [ ] Confidence score shown as percentage
- [ ] Color coding correct:
  - [ ] Green: 75%+ (optimistic)
  - [ ] Yellow: 50-74% (cautious)
  - [ ] Red: <50% (concerning)
- [ ] Icons match sentiment (up/down trends)

### Risk Factors Display
- [ ] Risk Factor section shows count: "Risk Factors (X)"
- [ ] High/critical severity risks shown first
- [ ] Medium/low risks in collapsible section
- [ ] Each risk shows:
  - [ ] Severity badge (Critical/High/Medium/Low)
  - [ ] Factor type (scope_creep, time_estimation, etc.)
  - [ ] Clear title
  - [ ] Descriptive explanation
  - [ ] Impact score (0-100)
  - [ ] Mitigation suggestion (if actionable)

### Historical Context
- [ ] Shows only when relevant (category exists)
- [ ] Displays:
  - [ ] Category name
  - [ ] Completion rate %
  - [ ] Total similar tasks
  - [ ] Average duration
- [ ] Info icon and header present

### Predicted Completion
- [ ] Shows predicted completion date
- [ ] Date format: "Month Day, Year"
- [ ] Suggested deadline adjustment shown when applicable
- [ ] Shows buffer time recommendation

### Data Persistence
- [ ] Prediction saves to database (check progress_predictions table)
- [ ] Risk factors saved (check risk_factors table)
- [ ] Refreshing page retains last prediction
- [ ] Predictions visible across page navigation

---

## Edge Cases to Test

### Edge Case 1: Empty Database
**Setup**: Fresh account with no tasks
**Expected**: "No prediction data available" with "Generate Prediction" button

### Edge Case 2: Task with No Category
**Setup**: Create task without selecting category
**Expected**:
- Prediction still generates
- Historical Context section missing
- Only uses age and complexity analysis

### Edge Case 3: Very Large Task (20+ hours)
**Expected**:
- High complexity risk flagged
- Likelihood significantly reduced
- Strong mitigation: "Break into subtasks"

### Edge Case 4: Rapid Refresh
**Setup**: Click refresh button multiple times quickly
**Expected**: Debounces or prevents duplicate predictions

### Edge Case 5: Network Error During Prediction
**Setup**: Disconnect internet, then try to generate prediction
**Expected**: Graceful error message with retry option

---

## Performance Testing

### Load Testing
1. Create 50+ tasks
2. View predictions for multiple tasks
3. Monitor browser performance
4. **Expected**: No freezing, predictions load in <3 seconds

### Database Query Check
1. Open browser DevTools → Network tab
2. Generate a prediction
3. **Expected**: Single query to generate_prediction or similar function
4. **Response time**: <2 seconds

---

## Debugging Tips

### Check Prediction in Database
```sql
-- View latest predictions
SELECT id, task_id, completion_likelihood, confidence_score, created_at
FROM progress_predictions
ORDER BY created_at DESC
LIMIT 5;

-- View risk factors
SELECT * FROM risk_factors
WHERE prediction_id = 'YOUR_PREDICTION_ID'
ORDER BY impact_score DESC;

-- View historical patterns
SELECT * FROM historical_task_patterns
WHERE user_id = 'YOUR_USER_ID';
```

### Browser Console
```javascript
// Check if service is loaded
window.__progressPredictionService

// View last error
console.log('Check browser console for any errors during prediction generation')
```

### Monitoring
- Check browser console for errors
- Verify database writes in DevTools → Network
- Monitor confidence score trends (should improve with more data)

---

## Success Criteria

A successful implementation should:
1. ✓ Display predictions within 3 seconds of task selection
2. ✓ Show accurate completion likelihood (reflects historical data)
3. ✓ Identify 2-4 relevant risk factors for complex tasks
4. ✓ Provide actionable mitigation suggestions
5. ✓ Display suggested deadline adjustments
6. ✓ Handle edge cases gracefully (no crashes)
7. ✓ Update predictions when data changes
8. ✓ Work across multiple page navigations
9. ✓ Display historical patterns when available
10. ✓ Color-code predictions intuitively (green=good, red=risky)

---

## Common Issues & Solutions

| Issue | Cause | Solution |
|-------|-------|----------|
| "No prediction data available" | Task has no historical data | Generate prediction using refresh button |
| Completion likelihood always 70% | No historical pattern data | Complete more tasks in same category |
| Risk factors missing | Task doesn't trigger any conditions | Create more complex scenarios (larger tasks, old tasks) |
| Predictions not saving | Database error | Check RLS policies on progress_predictions table |
| Very low confidence scores | Insufficient data | System needs more completed tasks for accuracy |

---

## Conclusion

This feature provides powerful analytics for task planning. Complete all scenarios above to ensure robust functionality across different task types and historical data states.
