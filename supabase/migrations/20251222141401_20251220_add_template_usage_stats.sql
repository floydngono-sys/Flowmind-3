/*
  # Add Template Usage Statistics

  1. Modified Tables
    - `decomposition_templates`
      - Add `usage_count` (integer, default 0) - Number of times template was used
      - Add `last_used_at` (timestamptz, nullable) - Last time template was used

  2. Notes
    - Tracks how popular templates are
    - Helps users identify their most useful templates
    - Can be used for sorting/filtering
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'decomposition_templates' AND column_name = 'usage_count'
  ) THEN
    ALTER TABLE decomposition_templates ADD COLUMN usage_count integer DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'decomposition_templates' AND column_name = 'last_used_at'
  ) THEN
    ALTER TABLE decomposition_templates ADD COLUMN last_used_at timestamptz;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_decomposition_templates_usage_count ON decomposition_templates(usage_count DESC);
CREATE INDEX IF NOT EXISTS idx_decomposition_templates_last_used ON decomposition_templates(last_used_at DESC);