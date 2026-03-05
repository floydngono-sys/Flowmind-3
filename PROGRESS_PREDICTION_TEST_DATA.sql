-- Progress Prediction Feature - Sample Test Data Setup
-- Use these queries to populate test data for comprehensive testing

-- NOTE: Replace 'YOUR_USER_ID' with your actual user ID from auth.users
-- You can find it in the browser console or database directly

-- ============================================================================
-- SCENARIO 1: Fresh Task with No Historical Data
-- ============================================================================

-- Create a simple, new task (should show default 70% likelihood)
INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  status, is_goal, created_at
) VALUES (
  'YOUR_USER_ID',
  'Write API Documentation',
  'Documentation',
  'medium',
  7200,  -- 2 hours in seconds
  'not_started',
  true,
  NOW()
) ON CONFLICT DO NOTHING;


-- ============================================================================
-- SCENARIO 2: Large Complex Task (Triggers Complexity Risk)
-- ============================================================================

INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  status, is_goal, created_at
) VALUES (
  'YOUR_USER_ID',
  'Redesign Entire Dashboard',
  'UI/UX',
  'high',
  21600,  -- 6 hours in seconds (triggers complexity risk)
  'not_started',
  true,
  NOW()
) ON CONFLICT DO NOTHING;


-- ============================================================================
-- SCENARIO 3: Old/Aging Task (Triggers Task Aging Risk)
-- ============================================================================

INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  status, is_goal, created_at
) VALUES (
  'YOUR_USER_ID',
  'Complete Annual Report',
  'Reports',
  'medium',
  14400,  -- 4 hours
  'not_started',
  true,
  -- Create 15 days ago to trigger aging risk
  NOW() - INTERVAL '15 days'
) ON CONFLICT DO NOTHING;


-- ============================================================================
-- SCENARIO 4: Goal with Subtasks (For Subtask Progress Analysis)
-- ============================================================================

-- First, create parent goal
WITH parent_goal AS (
  INSERT INTO tasks (
    user_id, title, category, priority, estimated_duration,
    status, is_goal, created_at
  ) VALUES (
    'YOUR_USER_ID',
    'Launch Mobile App',
    'Development',
    'high',
    86400,  -- 24 hours
    'not_started',
    true,
    NOW() - INTERVAL '10 days'
  )
  RETURNING id
)
-- Create subtasks
INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  status, goal_parent_id, created_at
)
SELECT
  'YOUR_USER_ID' as user_id,
  title,
  'Development' as category,
  'medium' as priority,
  3600 as estimated_duration,  -- 1 hour each
  status,
  (SELECT id FROM parent_goal) as goal_parent_id,
  NOW() - INTERVAL '10 days' as created_at
FROM (
  SELECT 'Design UI' as title, 'completed' as status
  UNION ALL
  SELECT 'Build Backend API', 'not_started'
  UNION ALL
  SELECT 'Connect to Database', 'not_started'
  UNION ALL
  SELECT 'Testing', 'not_started'
  UNION ALL
  SELECT 'Deployment', 'not_started'
) subtasks
ON CONFLICT DO NOTHING;


-- ============================================================================
-- SCENARIO 5: Historical Data - Multiple Completed Tasks
-- ============================================================================

-- This creates a pattern of completed tasks for time estimation analysis
-- Task 1: Estimated 30 min, took 50 min (67% over estimate)
INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  actual_duration, status, completed, created_at
) VALUES (
  'YOUR_USER_ID',
  'Review PR #101',
  'Code Review',
  'medium',
  1800,    -- 30 minutes estimated
  3000,    -- 50 minutes actual (167% of estimate)
  'completed',
  true,
  NOW() - INTERVAL '20 days'
) ON CONFLICT DO NOTHING;

-- Task 2: Estimated 30 min, took 45 min
INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  actual_duration, status, completed, created_at
) VALUES (
  'YOUR_USER_ID',
  'Review PR #102',
  'Code Review',
  'medium',
  1800,
  2700,
  'completed',
  true,
  NOW() - INTERVAL '19 days'
) ON CONFLICT DO NOTHING;

-- Task 3: Estimated 30 min, took 60 min (2x estimate)
INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  actual_duration, status, completed, created_at
) VALUES (
  'YOUR_USER_ID',
  'Review PR #103',
  'Code Review',
  'medium',
  1800,
  3600,
  'completed',
  true,
  NOW() - INTERVAL '18 days'
) ON CONFLICT DO NOTHING;

-- Task 4: Estimated 30 min, took 40 min
INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  actual_duration, status, completed, created_at
) VALUES (
  'YOUR_USER_ID',
  'Review PR #104',
  'Code Review',
  'medium',
  1800,
  2400,
  'completed',
  true,
  NOW() - INTERVAL '17 days'
) ON CONFLICT DO NOTHING;

-- Task 5: Estimated 30 min, took 55 min
INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  actual_duration, status, completed, created_at
) VALUES (
  'YOUR_USER_ID',
  'Review PR #105',
  'Code Review',
  'medium',
  1800,
  3300,
  'completed',
  true,
  NOW() - INTERVAL '16 days'
) ON CONFLICT DO NOTHING;

-- Now create a new task in the same category
-- This should trigger Time Estimation Risk if historical pattern exists
INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  status, created_at
) VALUES (
  'YOUR_USER_ID',
  'Review PR #245',
  'Code Review',
  'medium',
  1800,  -- 30 min estimate
  'not_started',
  NOW()
) ON CONFLICT DO NOTHING;


-- ============================================================================
-- SCENARIO 6: Low Completion Rate Category
-- ============================================================================

-- Create several UNCOMPLETED tasks in a category to show low completion rate
INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  status, completed, created_at
) VALUES
  ('YOUR_USER_ID', 'Write Blog Post #1', 'Writing', 'medium', 7200, 'not_started', false, NOW() - INTERVAL '30 days'),
  ('YOUR_USER_ID', 'Write Blog Post #2', 'Writing', 'medium', 7200, 'not_started', false, NOW() - INTERVAL '28 days'),
  ('YOUR_USER_ID', 'Write Blog Post #3', 'Writing', 'medium', 7200, 'not_started', false, NOW() - INTERVAL '25 days'),
  ('YOUR_USER_ID', 'Write Blog Post #4', 'Writing', 'medium', 7200, 'completed', true, NOW() - INTERVAL '20 days'),
  ('YOUR_USER_ID', 'Write Blog Post #5', 'Writing', 'medium', 7200, 'not_started', false, NOW() - INTERVAL '15 days')
ON CONFLICT DO NOTHING;


-- ============================================================================
-- SCENARIO 7: Manually Create Historical Pattern (if not auto-generated)
-- ============================================================================

-- If the historical_task_patterns table needs seeding:
INSERT INTO historical_task_patterns (
  user_id, pattern_key, category, task_title_pattern,
  total_tasks, completed_tasks, completion_rate,
  avg_estimated_duration, avg_actual_duration,
  duration_accuracy, typical_deadline_miss_days,
  created_at, last_updated
) VALUES (
  'YOUR_USER_ID',
  'code review',
  'Code Review',
  'Review PR',
  5,     -- 5 total Code Review tasks
  5,     -- 5 completed (100% completion rate)
  100,   -- 100% completion rate
  1800,  -- 30 min average estimate
  2760,  -- 46 min average actual (153% of estimate)
  153,   -- duration_accuracy
  1,     -- typically misses by 1 day
  NOW() - INTERVAL '30 days',
  NOW()
) ON CONFLICT (user_id, pattern_key) DO UPDATE SET
  total_tasks = 5,
  completed_tasks = 5,
  completion_rate = 100,
  avg_estimated_duration = 1800,
  avg_actual_duration = 2760,
  last_updated = NOW();


-- ============================================================================
-- SCENARIO 8: Very Old Task (30+ days - triggers high severity)
-- ============================================================================

INSERT INTO tasks (
  user_id, title, category, priority, estimated_duration,
  status, is_goal, created_at
) VALUES (
  'YOUR_USER_ID',
  'Restructure Database Schema',
  'Database',
  'high',
  28800,  -- 8 hours
  'not_started',
  true,
  NOW() - INTERVAL '45 days'  -- 45 days old = HIGH severity aging risk
) ON CONFLICT DO NOTHING;


-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- After inserting data, verify it exists:

-- Check all new tasks created
SELECT id, title, category, estimated_duration, created_at, status
FROM tasks
WHERE user_id = 'YOUR_USER_ID'
ORDER BY created_at DESC
LIMIT 10;

-- Check for historical patterns
SELECT *
FROM historical_task_patterns
WHERE user_id = 'YOUR_USER_ID';

-- Check predictions after generating them (manual action in UI required)
SELECT id, task_id, completion_likelihood, confidence_score, created_at
FROM progress_predictions
WHERE user_id = 'YOUR_USER_ID'
ORDER BY created_at DESC;

-- Check risk factors
SELECT pf.*, pp.completion_likelihood
FROM risk_factors pf
JOIN progress_predictions pp ON pf.prediction_id = pp.id
WHERE pp.user_id = 'YOUR_USER_ID'
ORDER BY pf.created_at DESC;


-- ============================================================================
-- CLEANUP (Use if you want to reset test data)
-- ============================================================================

-- WARNING: This deletes test data. Use only if needed.
/*
DELETE FROM risk_factors
WHERE user_id = 'YOUR_USER_ID'
AND created_at > NOW() - INTERVAL '1 day';

DELETE FROM progress_predictions
WHERE user_id = 'YOUR_USER_ID'
AND created_at > NOW() - INTERVAL '1 day';

DELETE FROM tasks
WHERE user_id = 'YOUR_USER_ID'
AND created_at > NOW() - INTERVAL '1 day';

DELETE FROM historical_task_patterns
WHERE user_id = 'YOUR_USER_ID'
AND created_at > NOW() - INTERVAL '1 day';
*/


-- ============================================================================
-- NOTES FOR TESTING
-- ============================================================================

-- 1. Replace 'YOUR_USER_ID' with your actual user ID
--    Find it: SELECT id FROM auth.users WHERE email = 'your-email@example.com';

-- 2. After inserting tasks, manually interact with them in the UI:
--    - Click each task to view predictions
--    - Click refresh to generate new predictions
--    - Mark some as completed to build history

-- 3. Historical patterns auto-generate over time, but can be manually seeded
--    using the queries in SCENARIO 7

-- 4. All timestamps use relative dates (NOW() - INTERVAL)
--    Adjust as needed for your testing timeline

-- 5. Task durations are in seconds:
--    - 1800 sec = 30 min
--    - 3600 sec = 1 hour
--    - 7200 sec = 2 hours
--    - 14400 sec = 4 hours
--    - 21600 sec = 6 hours
--    - 28800 sec = 8 hours
