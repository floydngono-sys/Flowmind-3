/*
  # Complete Freemium Subscription Model

  1. Schema Changes
    - Add `subscription_tier` column to users table (default: free)
    - Add subscription metadata columns if missing
    
  2. New Tables
    - `subscription_plans` - Available subscription plans with pricing
    - `user_subscription_history` - Track subscription changes over time
    
  3. Security
    - Enable RLS on new tables
    - Add policies for data access
    
  4. Indexes
    - Add indexes for subscription lookup and history queries
*/

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'subscription_tier') THEN
    ALTER TABLE users ADD COLUMN subscription_tier text DEFAULT 'free' CHECK (subscription_tier IN ('free', 'pro'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  tier text NOT NULL UNIQUE CHECK (tier IN ('free', 'pro')),
  price_monthly integer NOT NULL,
  price_yearly integer,
  description text,
  stripe_price_id_monthly text,
  stripe_price_id_yearly text,
  features jsonb NOT NULL DEFAULT '{}',
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_subscription_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  old_tier text,
  new_tier text NOT NULL,
  reason text,
  stripe_subscription_id text,
  stripe_customer_id text,
  started_at timestamptz DEFAULT now(),
  ended_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_subscription_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active subscription plans"
  ON subscription_plans FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Users can view own subscription history"
  ON user_subscription_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX idx_subscription_plans_tier ON subscription_plans(tier);
CREATE INDEX idx_subscription_plans_active ON subscription_plans(is_active);
CREATE INDEX idx_user_subscription_history_user ON user_subscription_history(user_id, created_at DESC);

INSERT INTO subscription_plans (name, tier, price_monthly, price_yearly, description, features, is_active)
VALUES (
  'Free',
  'free',
  0,
  0,
  'Essential task management and timers',
  jsonb_build_object(
    'aiPlansPerDay', 1,
    'adaptiveDurations', false,
    'autoDecomposition', false,
    'strictFocusMode', false,
    'fullCloudSync', false,
    'conversationalAssistant', false,
    'priorityRanking', false,
    'maxTimerPresets', 3,
    'advancedAnalytics', false
  ),
  true
)
ON CONFLICT (tier) DO NOTHING;

INSERT INTO subscription_plans (name, tier, price_monthly, price_yearly, description, features, is_active)
VALUES (
  'Pro',
  'pro',
  999,
  9990,
  'Unlock all features with unlimited AI and advanced tools',
  jsonb_build_object(
    'aiPlansPerDay', 1000,
    'adaptiveDurations', true,
    'autoDecomposition', true,
    'strictFocusMode', true,
    'fullCloudSync', true,
    'conversationalAssistant', true,
    'priorityRanking', true,
    'maxTimerPresets', 1000,
    'advancedAnalytics', true
  ),
  true
)
ON CONFLICT (tier) DO NOTHING;
