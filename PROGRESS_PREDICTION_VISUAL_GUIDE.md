# Progress Prediction Feature - Visual Guide

## Feature Location

```
Planner Page Layout:

┌─────────────────────────────────────────────────────────────┐
│ FlowMind  📊 Focus  ✏️ Goals  📅 Planner  ⏰ History        │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────────────────────────────┐                   │
│  │ Planner                    AI Planner │                   │
│  │ 15 goals                             │                   │
│  │                                      │                   │
│  │  ☐  Goal Name   Priority Duration   │                   │
│  │  ──────────────────────────────────  │                   │
│  │  ☐  Build API     Medium   2h       │   ┌─────────────┐ │
│  │  ☐  Write Docs    High     3h       │   │ Progress    │ │
│  │  ☐  Test Feature  Medium   1h       │   │ Prediction  │ │
│  │     ↳ Subtask 1   Medium   30m      │   │             │ │
│  │     ↳ Subtask 2   Medium   30m      │   │ [Sparkles]  │ │
│  │                                      │   │ Task        │ │
│  └──────────────────────────────────────┘   └─────────────┘ │
│                                                              │
└─────────────────────────────────────────────────────────────┘

Click on a task to see the Progress Prediction Panel on the right!
```

---

## Progress Prediction Panel

### State 1: No Task Selected
```
┌─────────────────────────────────┐
│ Progress Prediction        🔄   │
├─────────────────────────────────┤
│                                 │
│         ↗️  📈                  │
│                                 │
│   Select a task to view        │
│   progress predictions and      │
│   risk analysis                │
│                                 │
└─────────────────────────────────┘
```

### State 2: Loading Prediction
```
┌─────────────────────────────────┐
│ Progress Prediction        🔄   │
├─────────────────────────────────┤
│                                 │
│      ⟳ (spinning)              │
│                                 │
│   Analyzing task and            │
│   generating predictions...     │
│                                 │
└─────────────────────────────────┘
```

### State 3: Prediction Loaded (Good)
```
┌─────────────────────────────────────────┐
│ Progress Prediction              🔄     │
│ Write Documentation                    │
├─────────────────────────────────────────┤
│                                         │
│ ┌─────────────────────────────────────┐ │
│ │ ↗️  Completion Likelihood      87%   │ │
│ │     Based on 12 similar tasks       │ │
│ │     This task has a strong          │ │
│ │     likelihood of completion.       │ │
│ └─────────────────────────────────────┘ │
│                                         │
│ ℹ️ Historical Context                  │
│ ├─ Category: Documentation             │
│ ├─ Completion Rate: 87%                │
│ ├─ Similar Tasks: 12 total             │
│ └─ Avg Duration: 45 min                │
│                                         │
│ 📅 Predicted Completion                │
│ Jan 18, 2024                           │
│ Suggested adjustment: None             │
│                                         │
│ ✓ No significant risk factors         │
│ This task has favorable conditions.    │
│                                         │
└─────────────────────────────────────────┘
```

### State 4: Prediction with Risks
```
┌─────────────────────────────────────────┐
│ Progress Prediction              🔄     │
│ Redesign Dashboard                     │
├─────────────────────────────────────────┤
│                                         │
│ ┌─────────────────────────────────────┐ │
│ │ ↘️  Completion Likelihood      58%   │ │
│ │     Based on 8 similar tasks        │ │
│ │     This task has moderate risk     │ │
│ │     with some factors to address.   │ │
│ └─────────────────────────────────────┘ │
│                                         │
│ ℹ️ Historical Context                  │
│ ├─ Category: UI/UX                    │
│ ├─ Completion Rate: 58%               │
│ ├─ Similar Tasks: 8 total             │
│ └─ Avg Duration: 5h                   │
│                                         │
│ 📅 Predicted Completion                │
│ Jan 20, 2024                           │
│ Suggested adjustment: Add 1 day buffer │
│                                         │
│ ⚠️  Risk Factors (2)                   │
│                                         │
│ ┌─────────────────────────────────────┐ │
│ │ 🔴 HIGH • task scope                │ │
│ │ Large Task Scope                    │ │
│ │ This task is estimated at 6 hours.  │ │
│ │ Large tasks are harder to complete  │ │
│ │ in one session.                     │ │
│ │                                     │ │
│ │ Impact: 60                          │ │
│ │                                     │ │
│ │ Mitigation: Break this down into    │ │
│ │ smaller subtasks of 1-2 hours each. │ │
│ └─────────────────────────────────────┘ │
│                                         │
│ ▶ Show 1 additional risk               │ │
│                                         │
└─────────────────────────────────────────┘
```

---

## Likelihood Color States

### Green (75-100%) - Strong Likelihood
```
┌──────────────────────────┐
│ ↗️ 88%                   │
│ High confidence of       │
│ completion on schedule   │
│                          │
│ Color: Bright Green      │
│ Icon: Trending Up ↗️     │
└──────────────────────────┘
```

### Yellow (50-74%) - Moderate Risk
```
┌──────────────────────────┐
│ ↗️ 62%                   │
│ Moderate chance with     │
│ some risk factors        │
│                          │
│ Color: Golden Yellow     │
│ Icon: Trending Up ↗️     │
└──────────────────────────┘
```

### Red (0-49%) - High Risk
```
┌──────────────────────────┐
│ ↘️ 35%                   │
│ Significant challenges   │
│ may impact completion    │
│                          │
│ Color: Bright Red        │
│ Icon: Trending Down ↘️   │
└──────────────────────────┘
```

---

## Risk Factor Cards

### Risk Card Anatomy
```
┌────────────────────────────────────────────┐
│ 🟠 SEVERITY • FACTOR_TYPE              90  │  ← Impact Score
│                                    impact  │
│ Risk Title                                │
│ Detailed description explaining the risk  │
│ and why it matters for this specific task.│
│                                          │
│ ─────────────────────────────────────────│
│ Mitigation: Here's what you can do about │
│ this risk to improve completion chances. │
└────────────────────────────────────────────┘
```

### Risk Severity Colors
```
CRITICAL (Dark Red)          HIGH (Orange)
┌──────────────┐            ┌──────────────┐
│ Must address │            │ Should fix   │
│ immediately  │            │ soon         │
└──────────────┘            └──────────────┘

MEDIUM (Yellow)              LOW (Light Blue)
┌──────────────┐            ┌──────────────┐
│ Monitor      │            │ Note for     │
│ closely      │            │ future       │
└──────────────┘            └──────────────┘
```

---

## Risk Factor Examples

### Example 1: Large Task Risk
```
┌────────────────────────────────────────────┐
│ 🟡 MEDIUM • task scope                 45  │
│                                    impact  │
│ Large Task Scope                           │
│ This task is estimated to take 6.5 hours. │
│ Large tasks are harder to complete in one │
│ session and often face unexpected delays. │
│                                           │
│ ─────────────────────────────────────────│
│ Mitigation: Break this down into smaller  │
│ subtasks of 1-2 hours each for better     │
│ progress tracking and completion velocity.│
└────────────────────────────────────────────┘
```

### Example 2: Task Aging Risk
```
┌────────────────────────────────────────────┐
│ 🟡 MEDIUM • workload                  28   │
│                                    impact  │
│ Task Aging                                 │
│ This task has been in your backlog for    │
│ 14 days. Long-pending tasks have lower    │
│ completion rates and may be deprioritized.│
│                                           │
│ ─────────────────────────────────────────│
│ Mitigation: Schedule dedicated time for   │
│ this task or consider if it still aligns  │
│ with your current priorities.             │
└────────────────────────────────────────────┘
```

### Example 3: Time Estimation Risk
```
┌────────────────────────────────────────────┐
│ 🟡 MEDIUM • time_estimation            35  │
│                                    impact  │
│ Time Estimation Risk                       │
│ Tasks in this category typically take 55% │
│ longer than estimated. Your estimates are │
│ optimistic compared to actual delivery.   │
│                                           │
│ ─────────────────────────────────────────│
│ Mitigation: Consider adding 27 extra      │
│ minutes to your estimate for this type    │
│ of task to improve accuracy.              │
└────────────────────────────────────────────┘
```

### Example 4: Low Historical Success
```
┌────────────────────────────────────────────┐
│ 🔴 HIGH • historical_pattern           78  │
│                                    impact  │
│ Low Historical Success Rate                │
│ Similar tasks in the "Reports" category   │
│ have only a 32% completion rate based on  │
│ 8 past tasks. This category is risky.     │
│                                           │
│ ─────────────────────────────────────────│
│ Mitigation: Consider breaking this task   │
│ into smaller, more manageable subtasks.   │
│ Review what caused similar tasks to fail. │
└────────────────────────────────────────────┘
```

---

## Historical Context Display

```
┌─────────────────────────────────────┐
│ ℹ️ Historical Context               │
├─────────────────────────────────────┤
│                                     │
│ Category          Completion Rate  │
│ Code Review       100%              │
│                                     │
│ Similar Tasks     Avg Duration     │
│ 12 total          45 minutes        │
│                                     │
│ Notes:                              │
│ • Strong completion record          │
│ • Estimates are accurate            │
│ • Consistent delivery time          │
│                                     │
└─────────────────────────────────────┘
```

---

## User Interaction Flow

```
User Flow:

[1] Click task in planner
        ↓
[2] Progress Prediction Panel loads
        ↓
[3] Select from three options:

    Option A: View Details
    ├─ Click sparkles icon
    ├─ See completion likelihood
    ├─ Read risk factors
    └─ Check predicted date

    Option B: Refresh Prediction
    ├─ Click refresh button (↻)
    ├─ Wait 1-3 seconds
    ├─ See updated analysis
    └─ Note any changes

    Option C: Explore Risks
    ├─ Read risk descriptions
    ├─ Click "Show additional risks"
    ├─ Review mitigation tips
    └─ Plan adjustments
```

---

## Responsive Layouts

### Desktop (1200px+)
```
┌─ Planner ──────┬─ Prediction ──┐
│  [Table]       │  [Panel]      │
│  [Tasks]       │  [Risks]      │
│  [List]        │  [Date]       │
└────────────────┴───────────────┘
```

### Tablet (768px-1199px)
```
┌─ Planner ────────────────┐
│  [Table]                 │
│  [Tasks] [Prediction]    │
│         [Risks]          │
└──────────────────────────┘
```

### Mobile (<768px)
```
┌─ Planner ────────────────┐
│  [Tasks]                 │
│  [Tasks]                 │
│  [Tasks]                 │
├─ Prediction (Full) ──────┤
│  [Likelihood]            │
│  [Risks]                 │
│  [Date]                  │
└──────────────────────────┘
```

---

## Completion Likelihood Gauge

```
Visual Representation:

0% ────────────────────────────────── 100%
|        |        |        |        |
Low      Low-     Medium   High-    High
Risk     Medium           High      Confidence

Color:
🔴 0-49%  (Concerning)
🟡 50-74% (Cautious)
🟢 75-100% (Optimistic)

Example Data Points:
🟢 90% - Simple, fresh task, good history
🟡 65% - Medium-sized, aging, mixed history
🔴 35% - Complex, very old, poor history
```

---

## Data Persistence Flow

```
Task Selected
    ↓
API Query for Prediction
    ↓
    ├─ Found: Display existing prediction
    │   └─ User can refresh for new one
    │
    └─ Not Found: Generate new
        ├─ Analyze task attributes
        ├─ Check historical patterns
        ├─ Identify risk factors
        ├─ Calculate likelihood
        ├─ Save to database
        └─ Display in panel
```

---

## Summary Visual

```
Progress Prediction Feature Overview:

          Input Data
              ↓
      ┌───────────────┐
      │ Task Analysis │
      ├───────────────┤
      │ • Complexity  │
      │ • Age         │
      │ • History     │
      └───────────────┘
              ↓
      ┌───────────────┐
      │ Risk Detection│
      ├───────────────┤
      │ • 7 risk types│
      │ • Severity    │
      │ • Impact      │
      └───────────────┘
              ↓
      ┌───────────────┐
      │ Prediction    │
      ├───────────────┤
      │ • Likelihood %│
      │ • Confidence  │
      │ • Date        │
      │ • Buffer time │
      └───────────────┘
              ↓
         User Display
```

---

## Key Takeaways for Testing

Visual cues to check:

- [ ] **Color matches likelihood**: Green ≥75%, Yellow 50-74%, Red <50%
- [ ] **Risk cards show icon + severity**: 🔴 CRITICAL/🟠 HIGH/🟡 MEDIUM/🔵 LOW
- [ ] **Icons indicate trends**: ↗️ positive, ↘️ negative
- [ ] **Dates are formatted**: "Mon DD, YYYY" format
- [ ] **Numbers are readable**: Good contrast on all backgrounds
- [ ] **Layout is balanced**: Panel doesn't overflow or cut off

Good luck testing!
