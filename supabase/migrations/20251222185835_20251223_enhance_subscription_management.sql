/*
  # Enhanced Subscription Management & Billing

  1. Overview
    - Add comprehensive subscription management fields
    - Track billing cycles and renewal dates
    - Implement trial period management
    - Add payment method tracking

  2. Schema Changes
    - Enhance `users` table with subscription fields
    - Add trial period tracking
    - Add billing metadata

  3. New Tables
    - `subscription_billing` - Detailed billing cycle information
    - `payment_methods` - Stored payment methods for users
    - `subscription_events` - Audit trail of subscription changes
    - `trial_configurations` - Configurable trial periods per tier
    - `subscription_coupons` - Discount code management

  4. Security
    - Enable RLS on all tables
    - Protect sensitive billing information
    - User-specific access policies

  5. Indexes
    - Indexes for renewal date queries
    - Billing status lookups
    - Event audit trails
*/

-- Enhance users table with comprehensive subscription fields
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'subscription_status') THEN
    ALTER TABLE users ADD COLUMN subscription_status text DEFAULT 'active' CHECK (subscription_status IN ('active', 'trialing', 'past_due', 'cancelled', 'expired', 'suspended'));
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'current_period_start') THEN
    ALTER TABLE users ADD COLUMN current_period_start timestamptz;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'current_period_end') THEN
    ALTER TABLE users ADD COLUMN current_period_end timestamptz;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'trial_started_at') THEN
    ALTER TABLE users ADD COLUMN trial_started_at timestamptz;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'trial_ends_at') THEN
    ALTER TABLE users ADD COLUMN trial_ends_at timestamptz;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'billing_cycle_anchor') THEN
    ALTER TABLE users ADD COLUMN billing_cycle_anchor integer DEFAULT 1 CHECK (billing_cycle_anchor BETWEEN 1 AND 31);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'auto_renew_enabled') THEN
    ALTER TABLE users ADD COLUMN auto_renew_enabled boolean DEFAULT true;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'cancelled_at') THEN
    ALTER TABLE users ADD COLUMN cancelled_at timestamptz;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'cancellation_reason') THEN
    ALTER TABLE users ADD COLUMN cancellation_reason text;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'subscription_currency') THEN
    ALTER TABLE users ADD COLUMN subscription_currency text DEFAULT 'usd';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'last_payment_at') THEN
    ALTER TABLE users ADD COLUMN last_payment_at timestamptz;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'next_renewal_at') THEN
    ALTER TABLE users ADD COLUMN next_renewal_at timestamptz;
  END IF;
END $$;

-- Create subscription_billing table for detailed billing cycles
CREATE TABLE IF NOT EXISTS subscription_billing (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  
  -- Billing cycle details
  billing_cycle_number integer NOT NULL,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  
  -- Amount
  amount_due integer NOT NULL,
  amount_paid integer DEFAULT 0,
  amount_refunded integer DEFAULT 0,
  currency text DEFAULT 'usd',
  
  -- Status
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'partial', 'overdue', 'failed', 'cancelled')),
  
  -- Stripe details
  stripe_invoice_id text,
  stripe_payment_intent_id text,
  
  -- Metadata
  description text,
  notes text,
  
  due_at timestamptz,
  paid_at timestamptz,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE subscription_billing ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS subscription_billing_user_idx ON subscription_billing(user_id);
CREATE INDEX IF NOT EXISTS subscription_billing_status_idx ON subscription_billing(user_id, status);
CREATE INDEX IF NOT EXISTS subscription_billing_period_idx ON subscription_billing(period_start, period_end);
CREATE INDEX IF NOT EXISTS subscription_billing_due_at_idx ON subscription_billing(due_at) WHERE status IN ('pending', 'overdue');

CREATE POLICY "Users can view own subscription billing"
  ON subscription_billing FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Create payment_methods table
CREATE TABLE IF NOT EXISTS payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  
  -- Payment method details
  method_type text NOT NULL CHECK (method_type IN ('card', 'bank_account', 'wallet', 'other')),
  
  -- Card details (encrypted in real usage)
  last_four text,
  brand text,
  expiry_month integer,
  expiry_year integer,
  
  -- Status
  is_default boolean DEFAULT false,
  is_valid boolean DEFAULT true,
  
  -- Stripe details
  stripe_payment_method_id text UNIQUE,
  
  -- Dates
  added_at timestamptz DEFAULT now(),
  last_used_at timestamptz,
  expires_at timestamptz,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE payment_methods ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS payment_methods_user_idx ON payment_methods(user_id);
CREATE INDEX IF NOT EXISTS payment_methods_default_idx ON payment_methods(user_id, is_default);
CREATE INDEX IF NOT EXISTS payment_methods_stripe_idx ON payment_methods(stripe_payment_method_id);

CREATE POLICY "Users can view own payment methods"
  ON payment_methods FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own payment methods"
  ON payment_methods FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can add payment methods"
  ON payment_methods FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Create subscription_events table for audit trail
CREATE TABLE IF NOT EXISTS subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  
  -- Event details
  event_type text NOT NULL CHECK (event_type IN (
    'subscription_created',
    'subscription_updated',
    'trial_started',
    'trial_ending',
    'trial_expired',
    'payment_succeeded',
    'payment_failed',
    'invoice_created',
    'invoice_paid',
    'invoice_overdue',
    'subscription_cancelled',
    'subscription_renewed',
    'subscription_reactivated',
    'plan_changed',
    'currency_changed'
  )),
  
  -- Event details
  old_value text,
  new_value text,
  
  -- Metadata
  description text,
  metadata jsonb,
  
  -- External references
  stripe_event_id text,
  
  created_at timestamptz DEFAULT now()
);

ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS subscription_events_user_idx ON subscription_events(user_id);
CREATE INDEX IF NOT EXISTS subscription_events_type_idx ON subscription_events(event_type);
CREATE INDEX IF NOT EXISTS subscription_events_created_at_idx ON subscription_events(created_at DESC);
CREATE INDEX IF NOT EXISTS subscription_events_user_type_idx ON subscription_events(user_id, event_type, created_at DESC);

CREATE POLICY "Users can view own subscription events"
  ON subscription_events FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Create trial_configurations table
CREATE TABLE IF NOT EXISTS trial_configurations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Tier
  subscription_tier text NOT NULL UNIQUE CHECK (subscription_tier IN ('free', 'pro', 'team', 'enterprise')),
  
  -- Trial settings
  trial_duration_days integer NOT NULL DEFAULT 14,
  trial_name text,
  description text,
  
  -- Conversion settings
  auto_convert_to_paid boolean DEFAULT true,
  require_payment_method boolean DEFAULT false,
  
  -- Notifications
  reminder_days_before_end integer[] DEFAULT ARRAY[3, 1],
  
  enabled boolean DEFAULT true,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE trial_configurations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view trial configurations"
  ON trial_configurations FOR SELECT
  TO authenticated
  USING (enabled = true);

-- Create subscription_coupons table
CREATE TABLE IF NOT EXISTS subscription_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Coupon details
  code text NOT NULL UNIQUE,
  description text,
  
  -- Discount
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed', 'free_trial')),
  discount_value numeric(10,2) NOT NULL,
  
  -- Applicability
  applicable_tiers text[] DEFAULT '{"pro","team","enterprise"}',
  max_uses integer,
  current_uses integer DEFAULT 0,
  
  -- Dates
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz,
  
  -- Status
  active boolean DEFAULT true,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE subscription_coupons ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS subscription_coupons_code_idx ON subscription_coupons(code);
CREATE INDEX IF NOT EXISTS subscription_coupons_active_idx ON subscription_coupons(active);

CREATE POLICY "Anyone can view active coupons"
  ON subscription_coupons FOR SELECT
  TO authenticated
  USING (active = true AND valid_from <= now() AND (valid_until IS NULL OR valid_until > now()));

-- Add indexes for subscription fields on users table
CREATE INDEX IF NOT EXISTS users_subscription_status_idx ON users(subscription_status);
CREATE INDEX IF NOT EXISTS users_next_renewal_idx ON users(next_renewal_at) WHERE subscription_status IN ('active', 'trialing');
CREATE INDEX IF NOT EXISTS users_trial_ends_idx ON users(trial_ends_at) WHERE subscription_status = 'trialing';
CREATE INDEX IF NOT EXISTS users_stripe_customer_idx ON users(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
