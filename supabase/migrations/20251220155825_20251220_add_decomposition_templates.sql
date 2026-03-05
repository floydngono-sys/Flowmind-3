/*
  # Add Decomposition Templates

  1. New Tables
    - `decomposition_templates`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
      - `name` (text) - Template name
      - `description` (text, nullable) - Optional description
      - `subtasks_json` (jsonb) - Array of subtask objects
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `decomposition_templates` table
    - Add policies for users to manage their own templates

  3. Notes
    - Allows users to save and reuse task decomposition patterns
    - Templates can be created from existing plans or manually
    - Each user has their own set of templates
*/

CREATE TABLE IF NOT EXISTS decomposition_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  description text,
  subtasks_json jsonb NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE decomposition_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own templates"
  ON decomposition_templates FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create templates"
  ON decomposition_templates FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own templates"
  ON decomposition_templates FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own templates"
  ON decomposition_templates FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_decomposition_templates_user_id ON decomposition_templates(user_id);
CREATE INDEX IF NOT EXISTS idx_decomposition_templates_created ON decomposition_templates(created_at DESC);

CREATE TRIGGER update_decomposition_templates_updated_at BEFORE UPDATE ON decomposition_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();