/*
  # AI Planning Conversations Schema
  
  1. New Tables
    - `planning_conversations` - Main conversation sessions for planning
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `goal_planning_state_id` (uuid, optional link to goal being planned)
      - `title` (text) - Summary of what's being planned
      - `conversation_type` ('goal_planning' | 'task_refinement' | 'dependency_mapping' | 'schedule_optimization')
      - `status` ('active' | 'completed' | 'archived')
      - `context_summary` (jsonb) - Key facts extracted from conversation
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
      - `completed_at` (timestamptz, nullable)
    
    - `planning_messages` - Individual messages in conversations
      - `id` (uuid, primary key)
      - `planning_conversation_id` (uuid, foreign key)
      - `user_id` (uuid)
      - `role` ('user' | 'assistant' | 'system')
      - `content` (text)
      - `message_type` ('text' | 'suggestion' | 'question' | 'clarification')
      - `planning_intent` (text, nullable) - What planning decision this message relates to
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `planning_context` - Extracted context and decisions from conversations
      - `id` (uuid, primary key)
      - `planning_conversation_id` (uuid)
      - `user_id` (uuid)
      - `context_key` (text) - Category of context (e.g., 'timeline', 'resources', 'constraints')
      - `context_value` (jsonb) - Structured data
      - `confidence_score` (float, 0-1) - How confident the extraction is
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `planning_decisions` - Decisions made during planning
      - `id` (uuid, primary key)
      - `planning_conversation_id` (uuid)
      - `user_id` (uuid)
      - `decision_type` ('task_created' | 'dependency_added' | 'timeline_set' | 'priority_set' | 'resource_allocated')
      - `decision_details` (jsonb) - What was decided
      - `message_id` (uuid, foreign key) - Which message triggered this
      - `created_at` (timestamptz)
    
    - `planning_suggestions` - AI suggestions offered during planning
      - `id` (uuid, primary key)
      - `planning_conversation_id` (uuid)
      - `user_id` (uuid)
      - `suggestion_type` ('task_breakdown' | 'timeline_adjustment' | 'risk_mitigation' | 'resource_optimization')
      - `suggestion_text` (text)
      - `reasoning` (text) - Why this suggestion was made
      - `accepted` (boolean, nullable)
      - `created_at` (timestamptz)
  
  2. Security
    - Enable RLS on all tables
    - Users can only access their own conversations, messages, and context
    - Service role can read for analytics
  
  3. Indexes
    - planning_conversations (user_id, status, created_at)
    - planning_messages (planning_conversation_id, created_at)
    - planning_context (planning_conversation_id, context_key)
    - planning_decisions (planning_conversation_id, decision_type)
*/

CREATE TABLE IF NOT EXISTS planning_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_planning_state_id uuid REFERENCES goal_planning_state(id) ON DELETE SET NULL,
  title text NOT NULL,
  conversation_type text NOT NULL CHECK (conversation_type IN ('goal_planning', 'task_refinement', 'dependency_mapping', 'schedule_optimization')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  context_summary jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS planning_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  planning_conversation_id uuid NOT NULL REFERENCES planning_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  message_type text NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'suggestion', 'question', 'clarification')),
  planning_intent text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS planning_context (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  planning_conversation_id uuid NOT NULL REFERENCES planning_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  context_key text NOT NULL,
  context_value jsonb NOT NULL,
  confidence_score float NOT NULL DEFAULT 0.5 CHECK (confidence_score >= 0 AND confidence_score <= 1),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS planning_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  planning_conversation_id uuid NOT NULL REFERENCES planning_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  decision_type text NOT NULL CHECK (decision_type IN ('task_created', 'dependency_added', 'timeline_set', 'priority_set', 'resource_allocated')),
  decision_details jsonb NOT NULL,
  message_id uuid REFERENCES planning_messages(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS planning_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  planning_conversation_id uuid NOT NULL REFERENCES planning_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  suggestion_type text NOT NULL CHECK (suggestion_type IN ('task_breakdown', 'timeline_adjustment', 'risk_mitigation', 'resource_optimization')),
  suggestion_text text NOT NULL,
  reasoning text NOT NULL,
  accepted boolean,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE planning_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE planning_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE planning_context ENABLE ROW LEVEL SECURITY;
ALTER TABLE planning_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE planning_suggestions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own conversations"
  ON planning_conversations FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create conversations"
  ON planning_conversations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own conversations"
  ON planning_conversations FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own messages"
  ON planning_messages FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create messages"
  ON planning_messages FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own context"
  ON planning_context FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create context"
  ON planning_context FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own decisions"
  ON planning_decisions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create decisions"
  ON planning_decisions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own suggestions"
  ON planning_suggestions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create suggestions"
  ON planning_suggestions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_planning_conversations_user_status ON planning_conversations(user_id, status, created_at);
CREATE INDEX idx_planning_messages_conversation ON planning_messages(planning_conversation_id, created_at);
CREATE INDEX idx_planning_context_conversation ON planning_context(planning_conversation_id, context_key);
CREATE INDEX idx_planning_decisions_conversation ON planning_decisions(planning_conversation_id, decision_type);
CREATE INDEX idx_planning_suggestions_conversation ON planning_suggestions(planning_conversation_id, created_at);
