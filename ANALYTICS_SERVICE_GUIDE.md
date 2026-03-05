# Analytics Service & Performance Metrics Guide

Comprehensive analytics and performance data collection system for tracking productivity, user behavior, and system insights.

## Overview

The Analytics Service provides:
- **Performance Data**: Session tracking, completion rates, time analytics
- **Productivity Metrics**: Overall scores, consistency, efficiency, focus levels
- **Goal Analytics**: Goal completion, time-to-completion, abandonment tracking
- **Estimation Accuracy**: Track how well users estimate task duration
- **Work Style Profiling**: Identify peak productivity hours, fatigue levels, preferences
- **Strengths & Weaknesses**: Category-based performance analysis
- **Trend Analysis**: Measure productivity improvements/declines

## Core Service

### AnalyticsService (`services/AnalyticsService.ts`)

Main service for collecting and analyzing performance data:

```typescript
// Daily statistics across a time period
getDailyStats(userId, daysBack?): DailyStats[]

// Task performance by category/tag
getTaskStatsByTag(userId, daysBack?): TaskStats[]

// Identify when user is most productive
getTimeSlotStats(userId, daysBack?): TimeSlotStats[]

// Detect user fatigue level
detectFatigueLevel(userId, daysBack?): 'low'|'medium'|'high'

// Build comprehensive work style profile
buildWorkStyleProfile(userId): WorkStyleProfile

// Get goal completion analytics
getGoalAnalytics(userId, daysBack?): GoalAnalytics

// Track estimation accuracy
getEstimationAccuracy(userId, daysBack?, limit?): EstimationAccuracy[]

// Analyze single session
getSessionPerformance(userId, sessionId): SessionPerformance

// Comprehensive productivity score
getProductivityMetrics(userId, daysBack?): ProductivityMetrics

// Identify strengths and improvement areas
getStrengthsAndWeaknesses(userId, daysBack?): StrengthsAndWeaknesses

// Measure productivity direction
getProductivityTrend(userId, daysBack?): number
```

## React Hooks

### Daily Statistics (`useAnalytics`)

**useDailyStats(daysBack?)**
Get daily performance statistics:
```typescript
const { stats, loading, error } = useDailyStats(7);

stats.forEach(day => {
  console.log(day.date);              // '2024-01-01'
  console.log(day.totalFocusMinutes); // 120
  console.log(day.sessionCount);      // 4
  console.log(day.completionRate);    // 0.85 (85%)
  console.log(day.tasksCompleted);    // 5
});
```

**useTaskStats(daysBack?)**
Track performance by task category:
```typescript
const { stats } = useTaskStats(30);

stats.forEach(tag => {
  console.log(tag.tag);                    // 'work'
  console.log(tag.totalAttempts);          // 25
  console.log(tag.avgEstimatedDuration);   // 1500 (seconds)
  console.log(tag.avgActualDuration);      // 1680
  console.log(tag.completionRate);         // 0.92 (92%)
});
```

**useTimeSlotStats(daysBack?)**
Find peak productivity hours:
```typescript
const { stats } = useTimeSlotStats(14);

// Sorted by productivity
const peakHours = stats.filter(s => s.avgCompletionRate > 0.8);
console.log('Most productive at:', peakHours.map(s => `${s.hour}:00`));
```

### User Profiles & Fatigue

**useWorkStyleProfile()**
Get user's work preferences and patterns:
```typescript
const { profile } = useWorkStyleProfile();

console.log(profile.preferredFocusDuration);    // 25 (minutes)
console.log(profile.peakProductivityHours);    // [9, 14, 20]
console.log(profile.fatigueLevel);             // 'low'|'medium'|'high'
console.log(profile.optimalSessionsPerDay);    // 4
console.log(profile.workConsistency);          // 0-100 score
```

**useFatigueLevel()**
Simple fatigue detection:
```typescript
const { fatigueLevel } = useFatigueLevel();

if (fatigueLevel === 'high') {
  return <TakeBreakerSuggestion />;
}
```

### Goal Analytics

**useGoalAnalytics(daysBack?)**
Track goal completion performance:
```typescript
const { analytics } = useGoalAnalytics(30);

console.log(analytics.totalGoals);        // 15
console.log(analytics.completedGoals);    // 12
console.log(analytics.completionRate);    // 80%
console.log(analytics.avgTimeToComplete); // 2.5 (hours)
console.log(analytics.inProgressCount);   // 2
console.log(analytics.abandonedCount);    // 1
```

### Estimation & Accuracy

**useEstimationAccuracy(daysBack?, limit?)**
Track how well users estimate task duration:
```typescript
const { accuracies, avgAccuracy } = useEstimationAccuracy(30, 10);

console.log(`Average accuracy: ${avgAccuracy.toFixed(1)}%`);

accuracies.forEach(task => {
  console.log(task.taskTitle);   // 'Write report'
  console.log(task.estimated);   // 1800 (30 min)
  console.log(task.actual);      // 2100 (35 min)
  console.log(task.accuracy);    // 85.7%
  console.log(task.trend);       // 'improving'|'declining'|'stable'
});
```

### Performance Metrics

**useSessionPerformance(sessionId)**
Analyze single session quality:
```typescript
const { performance } = useSessionPerformance(sessionId);

console.log(performance.sessionId);
console.log(performance.focusDuration);    // seconds
console.log(performance.efficiency);       // 0-100 score
console.log(performance.focusViolations);  // strict focus mode violations
console.log(performance.quality);          // 'excellent'|'good'|'fair'|'poor'
```

**useProductivityMetrics(daysBack?)**
Get comprehensive productivity score:
```typescript
const { metrics, refresh } = useProductivityMetrics(30);

console.log(metrics.overallScore);  // 0-100
console.log(metrics.consistency);   // 0-100
console.log(metrics.efficiency);    // 0-100
console.log(metrics.focus);         // 0-100
console.log(metrics.trend);         // 'improving'|'declining'|'stable'
console.log(metrics.recommendations); // Array of suggestions
```

### Trend Analysis

**useProductivityTrend(daysBack?)**
Measure productivity direction:
```typescript
const { trend, trendDirection } = useProductivityTrend(30);

if (trendDirection === 'improving') {
  return <CongratulationsWidget trend={trend} />;
}
```

**useStrengthsAndWeaknesses(daysBack?)**
Identify performance patterns:
```typescript
const { analysis } = useStrengthsAndWeaknesses(30);

analysis.strengths.forEach(s => {
  console.log(`Strong in: ${s.category} (${s.score}%)`);
});

analysis.weaknesses.forEach(w => {
  console.log(`Needs work: ${w.category} (${w.score}%)`);
});

analysis.improvements.forEach(i => {
  console.log(`Suggestion: ${i}`);
});
```

## Data Models

### DailyStats
```typescript
{
  date: string;                 // '2024-01-01'
  totalFocusMinutes: number;    // Total focus time
  totalBreakMinutes: number;    // Total break time
  sessionCount: number;         // Number of sessions
  completionRate: number;       // 0-1 completion rate
  tasksCompleted: number;       // Count of completed tasks
  focusViolations?: number;     // Strict focus mode violations
  avgPenaltySeconds?: number;   // Average penalty duration
}
```

### TaskStats
```typescript
{
  tag?: string;                     // Category/tag
  totalAttempts: number;            // Total task attempts
  avgEstimatedDuration: number;     // Avg estimated duration
  avgActualDuration: number;        // Avg actual duration
  completionRate: number;           // 0-1 completion rate
  estimationAccuracy?: number;      // 0-100 accuracy score
  categoryBreakdown?: Record<string, number>;
}
```

### ProductivityMetrics
```typescript
{
  overallScore: number;             // 0-100
  consistency: number;              // 0-100 (daily stability)
  efficiency: number;               // 0-100 (time utilization)
  focus: number;                    // 0-100 (completion rate)
  trend: 'improving'|'declining'|'stable';
  recommendations: string[];        // Actionable suggestions
}
```

### GoalAnalytics
```typescript
{
  totalGoals: number;               // Total goals set
  completedGoals: number;           // Successfully completed
  completionRate: number;           // 0-100%
  avgTimeToComplete: number;        // Hours
  inProgressCount: number;          // Currently active
  abandonedCount: number;           // Abandoned goals
}
```

### EstimationAccuracy
```typescript
{
  taskTitle: string;                // Task name
  estimated: number;                // Estimated seconds
  actual: number;                   // Actual seconds
  accuracy: number;                 // 0-100%
  trend: 'improving'|'declining'|'stable';
}
```

### SessionPerformance
```typescript
{
  sessionId: string;
  focusDuration: number;            // Seconds
  breakDuration: number;            // Seconds
  tasksCompleted: number;
  focusViolations: number;
  efficiency: number;               // 0-100
  quality: 'excellent'|'good'|'fair'|'poor';
}
```

## Usage Examples

### Dashboard Overview

```typescript
function ProductivityDashboard() {
  const { metrics } = useProductivityMetrics(30);
  const { analysis } = useStrengthsAndWeaknesses(30);
  const { profile } = useWorkStyleProfile();

  return (
    <div>
      <MetricsCard
        score={metrics?.overallScore}
        trend={metrics?.trend}
        recommendations={metrics?.recommendations}
      />

      <StrengthsSection strengths={analysis?.strengths} />
      <WeaknessesSection weaknesses={analysis?.weaknesses} />

      <PeakHoursChart hours={profile?.peakProductivityHours} />
    </div>
  );
}
```

### Goal Tracking

```typescript
function GoalTracker() {
  const { analytics } = useGoalAnalytics(30);

  return (
    <div>
      <GoalStats analytics={analytics} />
    </div>
  );
}
```

### Estimation Feedback

```typescript
function EstimationTrainer() {
  const { accuracies, avgAccuracy } = useEstimationAccuracy(30);

  return (
    <div>
      <AccuracyScore score={avgAccuracy} />
      <EstimationHistory
        tasks={accuracies}
        onImprove={() => showTips()}
      />
    </div>
  );
}
```

### Fatigue Detection

```typescript
function WorkBalanceIndicator() {
  const { fatigueLevel } = useFatigueLevel();
  const { metrics } = useProductivityMetrics(7);

  if (fatigueLevel === 'high') {
    return (
      <Alert severity="warning">
        You're showing signs of fatigue. Consider taking a break
        or simplifying your tasks.
      </Alert>
    );
  }

  return <ProductivityStatus metrics={metrics} />;
}
```

## Metrics Calculation

### Overall Productivity Score
```
(consistency + efficiency + focus) / 3
```

### Consistency
```
100 - (standard_deviation_of_completion_rates * 100)
```

### Efficiency
```
min(100, (avg_minutes_per_day / 120) * 100)
```

### Focus
```
(average_completion_rate * 100)
```

### Estimation Accuracy
```
(min(estimated, actual) / max(estimated, actual)) * 100
```

### Session Quality
```
- excellent: efficiency >= 95%
- good: efficiency >= 85%
- fair: efficiency >= 70%
- poor: efficiency < 70%
```

## Database Tables

Analytics data is stored in existing tables:
- `sessions` - Session records
- `tasks` - Task completion data
- `goal_planning_state` - Goal tracking
- `strict_focus_violations` - Focus mode data
- `task_duration_analytics` - Duration tracking
- `ai_usage_logs` - AI feature usage

## Performance Considerations

### Query Optimization
- Daily stats cache results for faster subsequent queries
- Time slot analysis groups by hour for efficiency
- Task stats aggregated by tag to minimize data transfer

### Data Volume
- Supports analytics across 1-90 day periods
- Handles 1000+ tasks and sessions efficiently
- Goal tracking scales with user activity

### Caching
Consider caching metrics that don't change frequently:
```typescript
const cache = new Map<string, { data: any; timestamp: number }>();

async function getCachedMetrics(userId: string) {
  const key = `metrics_${userId}`;
  const cached = cache.get(key);

  if (cached && Date.now() - cached.timestamp < 300000) {
    return cached.data;
  }

  const metrics = await analyticsService.getProductivityMetrics(userId);
  cache.set(key, { data: metrics, timestamp: Date.now() });
  return metrics;
}
```

## Trend Detection

Trends are calculated by comparing first and second half of period:

```typescript
trend = (second_half_avg - first_half_avg) / first_half_avg

- positive: improving
- negative: declining
- near zero: stable
```

## Recommendations Engine

Automatically generated based on metrics:
- Consistency < 60: "Maintain more consistent habits"
- Efficiency < 50: "Increase daily focus time"
- Fatigue high: "Take breaks and do lighter tasks"
- Recent decline: "Completion rate declining, try simpler tasks"

## Best Practices

1. **Fetch Data at Component Mount**: Use hooks to auto-fetch on component load
2. **Batch Requests**: Load multiple metrics together when possible
3. **Time Periods**: Use 7 days for recent trends, 30 for long-term
4. **Error Handling**: Always check loading state before rendering
5. **Responsive Updates**: Refresh after completing sessions
6. **User Communication**: Show trends in friendly language

## API Reference

### getDailyStats
```typescript
getDailyStats(userId: string, daysBack: number = 7): Promise<DailyStats[]>
```

### getTaskStatsByTag
```typescript
getTaskStatsByTag(userId: string, daysBack: number = 30): Promise<TaskStats[]>
```

### getTimeSlotStats
```typescript
getTimeSlotStats(userId: string, daysBack: number = 14): Promise<TimeSlotStats[]>
```

### detectFatigueLevel
```typescript
detectFatigueLevel(userId: string, daysBack: number = 7): Promise<'low'|'medium'|'high'>
```

### buildWorkStyleProfile
```typescript
buildWorkStyleProfile(userId: string): Promise<WorkStyleProfile>
```

### getGoalAnalytics
```typescript
getGoalAnalytics(userId: string, daysBack: number = 30): Promise<GoalAnalytics>
```

### getEstimationAccuracy
```typescript
getEstimationAccuracy(
  userId: string,
  daysBack: number = 30,
  limit: number = 10
): Promise<EstimationAccuracy[]>
```

### getSessionPerformance
```typescript
getSessionPerformance(userId: string, sessionId: string): Promise<SessionPerformance|null>
```

### getProductivityMetrics
```typescript
getProductivityMetrics(userId: string, daysBack: number = 30): Promise<ProductivityMetrics>
```

### getStrengthsAndWeaknesses
```typescript
getStrengthsAndWeaknesses(userId: string, daysBack: number = 30): Promise<StrengthsAndWeaknesses>
```

### getProductivityTrend
```typescript
getProductivityTrend(userId: string, daysBack: number = 30): Promise<number>
```
