import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type User = {
  id: string;
  email: string;
  subscription_tier: 'free' | 'pro';
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
};

export type UserSettings = {
  id: string;
  user_id: string;
  timer_focus_duration: number;
  timer_short_break_duration: number;
  timer_long_break_duration: number;
  grace_period_seconds: number;
  notifications_enabled: boolean;
  daily_goal_sessions: number;
  theme: 'light' | 'dark';
  strict_focus_enabled?: boolean;
  strict_focus_grace_period_seconds?: number;
  strict_focus_penalty_seconds?: number;
  strict_focus_blocked_domains?: string[];
  strict_focus_allow_emergency_exit?: boolean;
  created_at: string;
  updated_at: string;
};

export type Session = {
  id: string;
  user_id: string;
  type: 'focus' | 'short_break' | 'long_break';
  start_time: string;
  end_time?: string;
  planned_duration: number;
  actual_duration?: number;
  tag?: string;
  notes?: string;
  completed: boolean;
  task_id?: string;
  focus_violations_count?: number;
  total_penalty_seconds?: number;
  created_at: string;
  updated_at: string;
};

export type Task = {
  id: string;
  user_id: string;
  title: string;
  tag?: string;
  category?: string;
  estimated_duration?: number;
  actual_duration: number;
  completed: boolean;
  in_progress: boolean;
  status: 'not_started' | 'started' | 'paused' | 'completed';
  remaining_seconds?: number;
  order_index: number;
  plan_id?: string;
  priority: 'high' | 'medium' | 'low';
  is_goal?: boolean;
  goal_parent_id?: string;
  created_at: string;
  updated_at: string;
  completed_at?: string;
};

export type TaskDependency = {
  id: string;
  user_id: string;
  dependent_task_id: string;
  prerequisite_task_id: string;
  created_at: string;
};

export type TaskWithDependencies = Task & {
  prerequisites?: Task[];
  dependents?: Task[];
  is_blocked?: boolean;
  blocking_tasks?: Task[];
};

export type AIPlan = {
  id: string;
  user_id: string;
  goal_text: string;
  goal_name?: string;
  deadline?: string;
  subtasks_json: {
    title: string;
    estimated_duration: number;
    order: number;
    dependencies?: number[];
  }[];
  total_estimated_minutes: number;
  created_at: string;
};

export type Streak = {
  id: string;
  user_id: string;
  current_streak: number;
  longest_streak: number;
  last_session_date?: string;
  skip_used_this_month: boolean;
  total_sessions: number;
  updated_at: string;
};

export type SyncLog = {
  id: string;
  user_id: string;
  entity_type: string;
  entity_id: string;
  action: 'create' | 'update' | 'delete';
  device_id: string;
  data_snapshot?: Record<string, unknown>;
  synced_at: string;
  created_at: string;
};

export type FeatureUsage = {
  id: string;
  user_id: string;
  feature_key: string;
  usage_count: number;
  usage_limit?: number;
  reset_date: string;
  last_used_at: string;
  created_at: string;
};

export type OfflineQueueItem = {
  id: string;
  user_id: string;
  entity_type: string;
  entity_id?: string;
  action: 'create' | 'update' | 'delete';
  payload: Record<string, unknown>;
  device_id: string;
  synced: boolean;
  sync_error?: string;
  created_at: string;
  synced_at?: string;
};

export type AIUsageLog = {
  id: string;
  user_id: string;
  operation_type: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  model: string;
  cost_usd?: number;
  created_at: string;
};

export type StrictFocusViolation = {
  id: string;
  user_id: string;
  session_id: string;
  violation_type: 'tab_switch' | 'blocked_site' | 'window_blur';
  blocked_domain?: string;
  violation_timestamp: string;
  grace_period_exceeded: boolean;
  penalty_applied: boolean;
  penalty_seconds: number;
  duration_seconds: number;
  created_at: string;
};

export type GoalPlanningState = {
  id: string;
  user_id: string;
  plan_id: string;
  pipeline_state: 'goal_set' | 'decomposing' | 'decomposed' | 'sessions_created' | 'in_progress' | 'completed' | 'abandoned';
  goal_set_at: string;
  decomposition_started_at?: string;
  decomposition_completed_at?: string;
  sessions_created_at?: string;
  in_progress_at?: string;
  completed_at?: string;
  total_subtasks: number;
  completed_subtasks: number;
  total_sessions_planned: number;
  completed_sessions: number;
  goal_title: string;
  goal_description?: string;
  target_date?: string;
  priority: 'high' | 'medium' | 'low';
  sessions_per_subtask: number;
  flexible_session_count: boolean;
  created_at: string;
  updated_at: string;
};

export type SessionPomodoro = {
  id: string;
  user_id: string;
  session_id: string;
  task_id: string;
  goal_planning_state_id: string;
  pomodoro_number: number;
  total_pomodoros_for_task: number;
  subtask_title: string;
  estimated_minutes?: number;
  actual_minutes?: number;
  created_at: string;
  updated_at: string;
};

export type GoalPipelineEvent = {
  id: string;
  user_id: string;
  goal_planning_state_id: string;
  event_type: string;
  event_data?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  created_at: string;
};

export type Device = {
  id: string;
  user_id: string;
  device_id: string;
  device_name: string;
  device_type: 'web' | 'ios' | 'android';
  platform?: 'browser' | 'expo' | 'native' | 'desktop';
  last_seen_at: string;
  is_primary: boolean;
  push_notification_token?: string;
  sync_preferences: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type SyncStateRecord = {
  id: string;
  user_id: string;
  device_id: string;
  entity_type: string;
  entity_id: string;
  state: 'pending' | 'syncing' | 'synced' | 'failed';
  version: number;
  conflict_detected: boolean;
  conflict_resolution_strategy?: string;
  last_sync_attempt?: string;
  last_successful_sync?: string;
  error_message?: string;
  created_at: string;
  updated_at: string;
};

export type SyncHistory = {
  id: string;
  user_id: string;
  device_id: string;
  action: string;
  entity_type?: string;
  entity_id?: string;
  details?: Record<string, unknown>;
  created_at: string;
};
