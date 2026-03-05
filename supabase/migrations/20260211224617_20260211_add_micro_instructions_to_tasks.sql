/*
  # Add micro-instructions to tasks table

  1. New Columns
    - `micro_instructions` (text, nullable) - Step-by-step instructions for completing the task
    - `micro_instructions_editable` (boolean, default true) - Whether the user has edited the instructions

  2. Purpose
    - Store AI-generated micro-instructions for each task/subtask
    - Allow users to modify and customize the instructions
    - Provide actionable guidance for task completion
*/

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS micro_instructions text;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS micro_instructions_editable boolean DEFAULT true;
