# Progress Prediction Feature - Testing Instructions Summary

## What You Need to Test

The Progress Prediction feature provides three key insights on the Planner page:

1. **Completion Likelihood** - Probability (%) of finishing on schedule
2. **Risk Factors** - Specific obstacles with severity and solutions
3. **Deadline Adjustments** - Suggested buffer time

---

## Quick Start (5 Minutes)

### Step 1: Access the Feature
1. Open your app and go to **Planner** page
2. Click **AI Planner** button
3. Create a new goal with:
   - Name: "Test Task"
   - Duration: 30 minutes
   - Category: "Testing"
4. Click the goal row in the table
5. Look at the **Progress Prediction Panel** on the right

### Step 2: Verify the Display
You should see a panel with:
- ✓ Completion Likelihood percentage (with color: green/yellow/red)
- ✓ Confidence score
- ✓ At least one risk factor OR "No significant risks" message
- ✓ Predicted completion date
- ✓ Refresh button (circular arrow icon)

### Step 3: Test Refresh
1. Click the refresh button
2. Wait for new prediction to generate (1-3 seconds)
3. Verify it calculates without errors

---

## Complete Test Scenarios (30 Minutes)

### Test 1: Small, Fresh Task (Expected: Good ✓)
**Action**: Create a task
- Name: "Send Email"
- Duration: 10 minutes
- Today

**Expected Result**:
- Completion Likelihood: **75-100%** (green)
- No risk factors
- Message: "No significant risk factors identified"

### Test 2: Large, Complex Task (Expected: Risks ⚠)
**Action**: Create a task
- Name: "Redesign Homepage"
- Duration: 8 hours
- Today

**Expected Result**:
- Completion Likelihood: **50-60%** (yellow/red)
- Risk Factor: "Large Task Scope"
  - Text mentions "8 hours"
  - Mitigation: "Break into subtasks"
- Suggested deadline adjustment shown

### Test 3: Old Task (Expected: Aging Risk ⏰)
**Action**: Create a task dated 14 days ago (use browser dev tools or SQL)
- Name: "Update Documentation"
- Duration: 3 hours
- Created: 14 days ago

**Expected Result**:
- Completion Likelihood: **Reduced** (added aging penalty)
- Risk Factor: "Task Aging"
  - Shows "14 days" pending
  - Mitigation: "Schedule dedicated time"

### Test 4: Build Historical Data (Expected: Pattern Analysis 📊)
**Action**: Complete 5 tasks in same category
1. Create task: "Code Review #1" (30 min, "Code Review" category)
2. Mark as completed
3. Repeat 4 more times
4. Create 6th task: "Code Review #6" (30 min, "Code Review" category)

**Expected Result** (after creating 6th):
- Historical Context section appears showing:
  - Category: "Code Review"
  - Completion Rate: 100%
  - Similar Tasks: 5 total
  - Avg Duration: ~30 min
- Likelihood based on historical completion rate

### Test 5: Goal with Subtasks (Expected: Decomposition Analysis 🎯)
**Action**: Create goal with subtasks
1. Create goal: "Launch Website"
2. Add 5 subtasks (design, backend, frontend, testing, deploy)
3. Complete only 1 subtask
4. Keep for 10+ days
5. View prediction

**Expected Result**:
- Historical Context shows subtask progress
- If slow progress: Risk Factor "Slow Subtask Progress"
- Mitigation: "Complete at least one subtask per day"

### Test 6: Multiple Risk Factors (Expected: Complex Scenario 🚨)
**Action**: Create challenging task
- Name: "Write Annual Report"
- Duration: 8 hours (large)
- Created: 14 days ago (aging)
- Category: "Reports" (poor historical completion, if exists)

**Expected Result**:
- Multiple risk factors displayed
- High-priority risks expanded
- Medium/low risks in collapsible section ("Show X additional risks")
- Completion Likelihood: **Low (30-50%)**
- Multiple day deadline adjustment

### Test 7: No Category Task (Expected: Limited Analysis 📋)
**Action**: Create task with NO category
- Name: "Miscellaneous Task"
- Duration: 2 hours
- No Category selected

**Expected Result**:
- Prediction still generates
- No "Historical Context" section
- Analysis based on task attributes only
- No historical pattern data

### Test 8: Perfect Conditions (Expected: Green Light 🟢)
**Action**: Create ideal task
- Name: "Quick Review"
- Duration: 10 minutes
- Category: "Code Review" (if you built history in Test 4)
- Create today

**Expected Result**:
- Completion Likelihood: **75-100%** (bright green)
- Icon: Trending up
- No risk factors OR only "low" severity
- Confidence: 70%+
- Message: "favorable conditions for completion"

---

## Verification Checklist

### Display Elements
- [ ] Completion Likelihood shows as percentage with color
- [ ] Confidence score visible
- [ ] Risk factors show with severity labels
- [ ] Mitigation suggestions present for risks
- [ ] Predicted date formatted clearly (e.g., "Jan 15, 2024")
- [ ] Suggested deadline adjustment displays
- [ ] Refresh button visible and clickable
- [ ] Historical context shows when available

### Color Coding
- [ ] Green: ≥75% likelihood
- [ ] Yellow: 50-74% likelihood
- [ ] Red: <50% likelihood

### Risk Factor Display
- [ ] Each risk shows: Title, Description, Impact Score
- [ ] High/Critical severity shown first
- [ ] Medium/Low severity collapsible
- [ ] Mitigation suggestions provided
- [ ] Factor type displayed (scope_creep, time_estimation, etc.)

### Interactions
- [ ] Clicking refresh reloads prediction
- [ ] Clicking goal row updates right panel
- [ ] Scrolling risk factors works smoothly
- [ ] No console errors on refresh
- [ ] Panel updates without page reload

### Data Persistence
- [ ] Prediction visible after page reload
- [ ] Different tasks show different predictions
- [ ] Risk factors consistent across views

---

## Expected Risk Types

### When You Should See Each Risk

| Risk | Triggered By | Example |
|------|--------------|---------|
| **Large Task Scope** | Duration > 4 hours | 8-hour redesign project |
| **Task Aging** | Created 7+ days ago | Task from 2 weeks ago |
| **Low Historical Success** | Category completion < 60% | Poor history in "Reports" |
| **Time Estimation Risk** | Past tasks ran 150%+ over | Always taking twice as long |
| **Slow Subtask Progress** | <30% done after 7 days | Goal with stalled subtasks |
| **Task Complexity** | Duration > 8 hours | 10-hour architectural task |

---

## Database Verification

After testing, verify data saved:

```sql
-- Check predictions exist
SELECT * FROM progress_predictions
ORDER BY created_at DESC
LIMIT 5;

-- Check risk factors exist
SELECT * FROM risk_factors
ORDER BY created_at DESC
LIMIT 10;

-- Check historical patterns
SELECT * FROM historical_task_patterns
ORDER BY completion_rate DESC;
```

---

## Troubleshooting During Testing

### Problem: "No prediction data available"
**Solution**: Click "Generate Prediction" button

### Problem: No risk factors showing
**Solution**: Create more complex scenarios:
- Larger tasks (>4 hours)
- Older tasks (7+ days)
- Goals with subtasks
- Multiple tasks in same category

### Problem: Historical Context missing
**Solution**:
- Select a category when creating tasks
- Complete several tasks in same category
- Category needed for historical patterns

### Problem: Predictions not saving
**Solution**:
- Check browser console (F12) for errors
- Verify you're logged in
- Check database RLS policies on progress_predictions

### Problem: Confidence score always 50%
**Solution**: System needs more data
- Complete more tasks
- Confidence increases with historical data
- Initial predictions start at 50% confidence

---

## Testing Checklist Summary

### Must Have Working
- [ ] Panel displays when task selected
- [ ] Likelihood percentage shows correctly
- [ ] At least one risk factor OR "no risks" message
- [ ] Predicted date displays
- [ ] Refresh button works
- [ ] No console errors
- [ ] Different tasks = different predictions

### Should Work
- [ ] Historical context shows when available
- [ ] Suggested deadline adjustment displays
- [ ] Risk mitigation suggestions shown
- [ ] Color coding is intuitive
- [ ] Data persists on reload

### Nice to Have
- [ ] Multiple risks aggregate well
- [ ] Confidence increases with data
- [ ] Performance is fast (<3s)
- [ ] Mobile view works properly

---

## Success =

When you can:
1. Select any task and see a prediction
2. See green, yellow, or red based on likelihood
3. Identify risk factors that make sense for the task
4. Read mitigation suggestions
5. See the feature persist after refresh
6. Have no console errors

**The feature is working correctly!**

---

## Next Steps After Testing

1. **Document findings**: Note any discrepancies
2. **Check database**: Verify predictions saved
3. **Test across browsers**: Firefox, Chrome, Safari
4. **Test on mobile**: Responsive design check
5. **Build more history**: Complete tasks for better accuracy

---

## Documentation Files

For more detailed information, see:

- **PROGRESS_PREDICTION_OVERVIEW.md** - Architecture and details
- **PROGRESS_PREDICTION_TESTING_GUIDE.md** - Complete test scenarios
- **PROGRESS_PREDICTION_QUICK_START.md** - Fast reference guide
- **PROGRESS_PREDICTION_TEST_DATA.sql** - Sample data setup

Good luck with testing!
