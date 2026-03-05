# Progress Prediction Feature - Quick Start Testing

## What to Test in 5 Minutes

### 1. Access the Feature
- Go to **Planner** page
- Create a new goal via **AI Planner** button
- Click on any goal row in the table
- Look at the **Progress Prediction Panel** on the right

### 2. Verify Core Displays
Your panel should show:

```
┌─────────────────────────────────────┐
│ Progress Prediction                 │
├─────────────────────────────────────┤
│ ✓ Completion Likelihood: XX%        │
│ ✓ Confidence Score: XX%             │
│ ✓ Risk Factors (with colors)        │
│ ✓ Predicted Date                    │
│ ✓ Historical Context (if applicable)│
└─────────────────────────────────────┘
```

### 3. Test Three Scenarios

#### Small, Fresh Task
- Create: "Send Email" (10 min, now)
- Expected: 75%+ likelihood, GREEN, no risks

#### Large, Old Task
- Create: "Redesign Dashboard" (8 hours, created today)
- Expected: 60% likelihood, YELLOW, 1-2 risks

#### Create Historical Data
- Complete 5 tasks with same category
- Create 6th task in that category
- Expected: Shows historical context with completion rate

### 4. Test Interactions
- [ ] Click sparkles icon on goal → prediction loads
- [ ] Click refresh button → new prediction generates
- [ ] Risk factor cards show mitigation tips
- [ ] Dates are formatted clearly (e.g., "Jan 15, 2024")

### 5. Check Each Risk Type

| Risk Type | Trigger | Look For |
|-----------|---------|----------|
| **Large Task** | Estimate > 4 hours | "Large Task Scope" + "break into subtasks" |
| **Old Task** | Created 7+ days ago | "Task Aging" + day count |
| **Low History** | Category completion <60% | "Low Historical Success Rate" |
| **Time Overruns** | Actual > 150% of estimate | "Time Estimation Risk" + minutes to add |

---

## What Each Color Means

| Color | Likelihood | Status |
|-------|-----------|--------|
| 🟢 Green | 75-100% | Good chance of completion |
| 🟡 Yellow | 50-74% | Moderate risk, watch these |
| 🔴 Red | 0-49% | Significant challenges |

---

## Expected Risk Factor Examples

### Example 1: Large Task
```
MEDIUM • task scope
Large Task Scope
This task is estimated to take 6.5 hours.
Large tasks are harder to complete in one session.

Mitigation: Break this down into smaller subtasks
of 1-2 hours each for better progress tracking.
```

### Example 2: Historical Pattern
```
HIGH • historical pattern
Low Historical Success Rate
Similar tasks in the "Reports" category have only a
35% completion rate based on 8 past tasks.

Mitigation: Consider breaking this task into smaller,
more manageable subtasks. Review what caused
similar tasks to fail.
```

### Example 3: Time Estimation
```
MEDIUM • time estimation
Time Estimation Risk
Tasks in this category typically take 40% longer
than estimated.

Mitigation: Consider adding 24 extra minutes
to your estimate.
```

---

## One-Minute Test

1. Create goal: "Review Code" (30 min, category: "Code Review")
2. Click on it
3. Click sparkles icon to generate prediction
4. Verify you see:
   - ✓ Completion % (green/yellow/red)
   - ✓ Confidence score
   - ✓ At least one risk factor OR "No significant risks"
   - ✓ Predicted completion date
5. Click refresh button
6. Verify new prediction generates

**Time**: ~30 seconds per task

---

## Database Verification

To confirm data is saving:

```sql
-- Check if prediction exists
SELECT * FROM progress_predictions
WHERE task_id = 'YOUR_TASK_ID'
LIMIT 1;

-- Check if risks exist
SELECT * FROM risk_factors
WHERE task_id = 'YOUR_TASK_ID'
ORDER BY impact_score DESC;

-- Check historical patterns
SELECT * FROM historical_task_patterns
WHERE user_id = 'YOUR_USER_ID';
```

---

## Common Observations

- **First-time predictions**: May show "No historical data" → System learns over time
- **Multiple risks**: Shows 1-2 high-priority, rest collapsible → Reduces info overload
- **Suggested adjustments**: Only shows if 2+ risk factors exist → Conservative approach
- **Confidence scores**: Lower with fewer completed tasks → More data = more accurate

---

## Refresh Button Behavior

- Click anywhere = refreshes immediately
- Fast refresh (< 500ms) = likely cached
- Normal refresh (1-3s) = generating new prediction
- If fails = shows error with retry button

---

## Testing Checklist

- [ ] Can select task and see predictions
- [ ] Likelihood displays correct color
- [ ] Risk factors show for complex tasks
- [ ] Risk factors hide for simple tasks
- [ ] Historical context shows when available
- [ ] Dates are formatted correctly
- [ ] Refresh works without errors
- [ ] No console errors (F12)
- [ ] Data persists on page reload
- [ ] Works with 10+ different tasks

---

## Pro Testing Tips

1. **Use DevTools** (F12) → Network tab to see API calls
2. **Check Console** for any errors
3. **Test Mobile** (F12 → Device toolbar)
4. **Try Edge Cases**: tasks with no category, future dates, etc.
5. **Complete Tasks** in categories to build historical data

---

That's it! Test these scenarios and the feature is working correctly.
