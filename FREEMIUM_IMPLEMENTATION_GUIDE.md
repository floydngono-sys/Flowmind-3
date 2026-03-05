# Freemium Model Implementation Guide

This guide explains how to implement tier-based feature restrictions using the subscription system.

## Overview

The freemium model is built on several components:

- **SubscriptionService**: Core service managing user tiers and features
- **useFeatureGate**: Hook for checking if user has access to a feature
- **useRateLimitedFeature**: Hook for tracking usage limits
- **useSubscription**: Hook for subscription status
- **UI Components**: Ready-to-use components for pricing, upgrades, and management

## Feature Tiers

### Free Tier
- 1 AI plan per day
- Basic task management and timers
- 3 timer presets
- No cloud sync
- No advanced features

### Pro Tier
- Unlimited AI plans
- Adaptive durations (AI-powered time estimates)
- Auto task decomposition
- Strict focus mode
- Full cloud sync
- Conversational AI assistant
- Advanced analytics
- Priority task ranking
- Unlimited timer presets

## Usage Examples

### 1. Checking Feature Access

```tsx
import { useFeatureGate } from '../hooks/useFeatureGate';

function AIAssistantComponent() {
  const { hasAccess, loading } = useFeatureGate('conversationalAssistant');

  if (loading) return <div>Loading...</div>;

  if (!hasAccess) {
    return (
      <UpgradePrompt
        feature="AI Assistant"
        description="Unlock conversational planning with Pro"
      />
    );
  }

  return <ConversationInterface />;
}
```

### 2. Rate-Limited Features (Free Tier)

```tsx
import { useRateLimitedFeature } from '../hooks/useFeatureGate';

function AIPlansComponent() {
  const { canUse, remaining, resetAt, loading } = useRateLimitedFeature('aiPlan', 1);

  if (loading) return <div>Loading...</div>;

  if (!canUse) {
    return (
      <UpgradePrompt
        feature="AI Plan Generation"
        description="You've used your daily plan. Upgrade to Pro for unlimited."
      />
    );
  }

  return (
    <>
      <PlanGenerationInterface />
      {remaining <= 1 && (
        <div className="text-xs text-orange-600">
          {remaining} plan remaining today
        </div>
      )}
    </>
  );
}
```

### 3. Using Feature Wall Component

```tsx
import { FeatureWall } from '../components/Subscription/FeatureWall';

function AnalyticsPanel() {
  return (
    <FeatureWall
      feature="advancedAnalytics"
      featureName="Advanced Analytics"
      description="Get detailed insights with Pro"
    >
      <AnalyticsContent />
    </FeatureWall>
  );
}
```

### 4. Checking Subscription Status

```tsx
import { useSubscription } from '../hooks/useSubscription';

function SettingsPage() {
  const { isPro, daysRemaining, status } = useSubscription();

  return (
    <div>
      {isPro ? (
        <div>
          Pro member! {daysRemaining} days remaining
        </div>
      ) : (
        <UpgradePrompt feature="Pro" />
      )}
    </div>
  );
}
```

### 5. Showing Pricing Plans

```tsx
import { PricingPage } from '../components/Subscription/PricingPage';

// Display full pricing page
<PricingPage />

// Or use just the plans
import { PricingPlans } from '../components/Subscription/PricingPlans';

<PricingPlans billingCycle="monthly" />
```

### 6. Subscription Management

```tsx
import { SubscriptionManager } from '../components/Subscription/SubscriptionManager';

function AccountSettings() {
  return (
    <div>
      <h2>Your Subscription</h2>
      <SubscriptionManager />
    </div>
  );
}
```

## Key Features

### 1. Automatic Tier Detection
The system automatically detects user tier from the `users` table's `subscription_tier` column.

### 2. Daily Usage Tracking
Free tier features use the `feature_usage` table to track daily limits. Usage resets at midnight UTC.

### 3. Stripe Integration
The `create-checkout-session` edge function handles Stripe checkout. Set `STRIPE_SECRET_KEY` environment variable.

### 4. Subscription History
All tier changes are logged in `user_subscription_history` for audit trails.

## Database Schema

### users table additions
- `subscription_tier`: 'free' or 'pro'
- `stripe_customer_id`: Stripe customer ID
- `stripe_subscription_id`: Stripe subscription ID
- `pro_started_at`: When Pro subscription started
- `pro_expires_at`: When Pro subscription expires

### subscription_plans table
Stores available subscription plans with:
- Tier (free/pro)
- Pricing (monthly/yearly)
- Feature configuration
- Stripe price IDs

### feature_usage table
Tracks daily usage for rate-limited features:
- User ID
- Feature key
- Usage count and limit
- Reset date

### user_subscription_history table
Audit log of all subscription changes

## Implementing Feature Restrictions

### Example: Restrict Advanced Analytics to Pro

```tsx
// In your analytics component
import { useFeatureGate } from '../hooks/useFeatureGate';
import { UpgradePrompt } from '../components/Subscription/UpgradePrompt';

function Analytics() {
  const { hasAccess } = useFeatureGate('advancedAnalytics');

  if (!hasAccess) {
    return (
      <UpgradePrompt
        feature="Advanced Analytics"
        description="Get detailed insights into your productivity patterns"
        variant="banner"
      />
    );
  }

  return <AnalyticsChart />;
}
```

### Example: Rate-Limited AI Feature (Free: 1/day)

```tsx
function AIPlanner() {
  const { canUse, remaining } = useRateLimitedFeature('aiPlan', 1);

  if (!canUse) {
    return (
      <UpgradePrompt
        feature="Daily AI Plan"
        description="Free users get 1 plan per day"
        variant="modal"
      />
    );
  }

  return (
    <div>
      <PlanGenerator />
      <div className="text-sm text-gray-600 mt-2">
        {remaining} plan{remaining !== 1 ? 's' : ''} remaining today
      </div>
    </div>
  );
}
```

## Tier Details

### Free Features
- ✓ Basic task management
- ✓ Timer (Pomodoro)
- ✓ Session history
- ✓ Tags and organization
- ✓ 1 AI plan/day
- ✓ Basic analytics
- ✓ 3 timer presets

### Pro Features (All of Free + )
- ✓ Unlimited AI plans
- ✓ Adaptive durations (smart time estimates)
- ✓ Auto task decomposition
- ✓ Strict focus mode (no distractions)
- ✓ Full cloud sync (all devices)
- ✓ Conversational AI assistant
- ✓ Advanced analytics (detailed insights)
- ✓ Priority task ranking
- ✓ Unlimited timer presets

## Checkout Flow

1. User clicks "Upgrade to Pro"
2. System fetches Pro plan with Stripe price ID
3. Calls edge function with price ID
4. Edge function creates Stripe checkout session
5. User completes payment
6. Stripe webhook updates user tier
7. User is redirected to success page

## Testing

### Test with Free Tier
1. Create new user
2. Verify `subscription_tier` is 'free'
3. Check that rate-limited features show limit warnings
4. Verify non-free features show upgrade prompts

### Test with Pro Tier
1. Manually update user's `subscription_tier` to 'pro'
2. Verify all features are accessible
3. Check that rate limits don't apply

### Test Stripe Integration
1. Set `STRIPE_SECRET_KEY` in environment
2. Use Stripe test credentials
3. Verify checkout creates Stripe session
4. Test webhook updates user tier (requires webhook setup)

## Common Patterns

### Wrap Feature Behind Upgrade
```tsx
{hasAccess ? <Feature /> : <UpgradePrompt ... />}
```

### Show Feature with Usage Warning
```tsx
{canUse && (
  <>
    <Feature />
    {remaining <= 1 && <UsageWarning />}
  </>
)}
```

### Disable Button for Free Users
```tsx
<button disabled={!hasAccess}>
  {hasAccess ? 'Generate Plan' : 'Upgrade to Generate Plans'}
</button>
```

### Show Pricing in Modal
```tsx
{showPricing && (
  <Modal>
    <PricingPlans onSelectPlan={handleUpgrade} />
  </Modal>
)}
```

## Billing & Revenue

Stripe handles all payment processing. Monthly/yearly billing cycles are managed through Stripe subscriptions.

## Support

For questions about implementing features:
1. Check the TierFeatures interface in SubscriptionService
2. Review existing implementations in components
3. Refer to this guide for common patterns
