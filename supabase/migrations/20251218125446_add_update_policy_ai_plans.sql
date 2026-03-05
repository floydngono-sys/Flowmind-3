/*
  # Add UPDATE policy to ai_plans table

  Allows users to update their own AI plans
*/

CREATE POLICY "Users can update own plans"
  ON ai_plans FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
