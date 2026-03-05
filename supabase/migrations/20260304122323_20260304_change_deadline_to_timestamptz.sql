/*
  # Change Deadline Column from Date to Timestamptz

  ## Summary
  Updates the deadline column on the tasks table from `date` to `timestamptz`
  to preserve both date and time information entered by users.

  ## Changes
  1. Modified Column on `tasks` table
    - `deadline` changed from `date` to `timestamptz` (timestamp with time zone)
    - Preserves existing date values (automatically cast with midnight time)
    - Supports datetime-local input from the Create New Goal form

  ## Important Notes
  - Existing rows with date-only values will be cast to midnight UTC
  - New entries will store full date + time
  - Index on (user_id, deadline) is preserved
*/

ALTER TABLE tasks
  ALTER COLUMN deadline TYPE timestamptz
  USING deadline::timestamptz;
