# Subscription Service & Feature Gate System

Comprehensive tier-based access control system for managing subscription features, rate limiting, and user permissions.

## Overview

The subscription system provides:
- **Subscription Tiers**: Free, Pro, Team, Enterprise
- **Feature Gates**: Control access to features by tier
- **Rate Limiting**: Per-feature usage limits for free users
- **Tier Caching**: Optimized tier lookups with 5-minute cache
- **Usage Tracking**: Detailed tracking of feature usage per user
- **Upgrade Flow**: Seamless Stripe integration for upgrades

## Architecture

### Core Services

#### SubscriptionService (`services/SubscriptionService.ts`)
Manages user subscriptions and tier information:
```typescript
- getUserTier(userId): Get user's subscription tier
- getUserSubscription(userId): Get full subscription details
- hasFeatureAccess(userId, feature): Check feature access
- canUseFeature(userId, feature, limit): Check with rate limiting
- hasTierAccess(userId, tier): Check if user has tier or higher
- isProUser(userId): Check if user is pro or above
```

#### FeatureGateService (`services/FeatureGateService.ts`)
Controls feature access with detailed checking:
```typescript
- hasAccess(userId, feature): Check if feature is accessible
- canUseFeature(userId, feature, increment?): Check with optional increment
- getFeaturesForTier(tier): Get all features for a tier
- getUserFeatures(userId): Get all features user has access to
- getFeatureStatus(userId, feature): Get detailed feature status
- validateFeatureAccess(userId, features[]): Batch check
- getUpgradeRecommendation(userId, feature): Get upgrade path
```

### React Hooks

#### Feature Access Hooks (`hooks/useFeatureGate.ts`)

**useFeatureGate(featureName)**
Check if user has access to a feature:
```typescript
const { hasAccess, loading, tier, refresh } = useFeatureGate('autoDecomposition');

if (loading) return <Spinner />;
if (!hasAccess) return <UpgradePrompt tier={tier} />;
return <AutoDecompositionUI />;
```

**useRateLimitedFeature(featureName, limit)**
Check rate-limited feature usage:
```typescript
const { canUse, remaining, resetAt, loading, percentage } = useRateLimitedFeature('aiPlansPerDay', 1);

if (!canUse) {
  return <div>Limit reached. Resets at {resetAt?.toLocaleTimeString()}</div>;
}
return <button>Use Plan Generation ({remaining} remaining)</button>;
```

**useUserFeatures()**
Get all user's accessible features:
```typescript
const { features, loading } = useUserFeatures();

return features.map(f => (
  <Feature key={f.name} feature={f} />
));
```

**useFeatureStatus(featureName)**
Get detailed feature status with usage:
```typescript
const { feature, loading } = useFeatureStatus('adaptiveDurations');

if (feature?.rateLimitUsage) {
  console.log(`Used: ${feature.rateLimitUsage.used}/${feature.rateLimitUsage.limit}`);
}
```

#### Subscription Hooks (`hooks/useSubscriptionTier.ts`)

**useSubscription()**
Get full subscription details:
```typescript
const { subscription, loading, error, refresh } = useSubscription();

if (subscription?.status === 'active') {
  console.log(`User is on ${subscription.tier} plan`);
}
```

**useSubscriptionPlans()**
Get all available plans:
```typescript
const { plans, loading } = useSubscriptionPlans();

return plans.map(plan => (
  <PlanCard key={plan.id} plan={plan} />
));
```

**useUpgrade()**
Handle plan upgrades:
```typescript
const { upgradeToTier, loading, error } = useUpgrade();

const handleUpgrade = () => {
  upgradeToTier('pro'); // Redirects to Stripe checkout
};
```

**useIsPro()**
Simple pro check:
```typescript
const { isPro, loading } = useIsPro();

return isPro ? <ProFeatures /> : <FreeFeatures />;
```

**useHasTierAccess(requiredTier)**
Check specific tier requirement:
```typescript
const { hasAccess, loading } = useHasTierAccess('team');

return hasAccess ? <TeamFeatures /> : <UpgradeToTeam />;
```

## Subscription Tiers

### Free Tier
- 1 AI plan per day (rate limited)
- Basic timer presets (max 3)
- Basic task management
- No advanced features

### Pro Tier
- 100 AI plans per day
- Adaptive task durations
- Auto task decomposition
- Strict focus mode
- Full cloud sync
- Conversational AI assistant
- Task priority ranking
- 50 timer presets
- Advanced analytics

### Team Tier
- 500 AI plans per day
- All Pro features
- Team collaboration
- Team management
- 100 timer presets
- API access

### Enterprise Tier
- 10,000 AI plans per day
- All Team features
- Custom branding
- White-label options
- 1,000 timer presets

## Feature Configuration

### Tier Requirements

```typescript
// All tier-required features
const tierFeatures = {
  free: {
    aiPlansPerDay: 1,
    adaptiveDurations: false,
    strictFocusMode: false,
    // ... other features
  },
  pro: {
    aiPlansPerDay: 100,
    adaptiveDurations: true,
    strictFocusMode: true,
    // ... all enabled
  },
  team: {
    // All pro features plus:
    teamFeatures: true,
    apiAccess: true,
  },
  enterprise: {
    // Everything enabled
  }
};
```

### Rate Limiting

Free tier users have daily limits for certain features:
```typescript
// AI plans per day
const status = await subscriptionService.canUseFeature(
  userId,
  'aiPlansPerDay',
  1  // Free users: 1 plan/day
);

console.log(status.canUse);       // Can use?
console.log(status.remaining);    // Plans remaining
console.log(status.resetAt);      // When resets
console.log(status.percentage);   // Usage %
```

### Custom Features

Register custom features at runtime:
```typescript
featureGateService.registerFeature({
  name: 'customAnalytics',
  requiredTier: 'pro',
  enabled: true,
  rateLimit: 1000,
  description: 'Custom analytics dashboard'
});
```

## Usage Examples

### Conditional Feature Rendering

```typescript
function Dashboard() {
  const { hasAccess: hasAnalytics } = useFeatureGate('advancedAnalytics');
  const { hasAccess: hasAPI } = useFeatureGate('apiAccess');

  return (
    <div>
      {hasAnalytics && <AnalyticsDashboard />}
      {hasAPI && <APIKeyManager />}
      {!hasAnalytics && (
        <UpgradePrompt feature="Advanced Analytics" tier="pro" />
      )}
    </div>
  );
}
```

### Rate Limited Features

```typescript
function AIPlanGenerator() {
  const { canUse, remaining, resetAt, refresh } = useRateLimitedFeature(
    'aiPlansPerDay',
    1
  );

  const handleGeneratePlan = async () => {
    if (!canUse) {
      alert(`Limit reached. Try again at ${resetAt?.toLocaleTimeString()}`);
      return;
    }

    // Generate plan...
    refresh(); // Update remaining count
  };

  return (
    <div>
      <button onClick={handleGeneratePlan} disabled={!canUse}>
        Generate Plan
      </button>
      {!canUse && (
        <p className="error">Daily limit reached. Resets at {resetAt?.toLocaleTimeString()}</p>
      )}
    </div>
  );
}
```

### Subscription Management

```typescript
function SubscriptionPanel() {
  const { subscription, loading, refresh } = useSubscription();
  const { isPro } = useIsPro();
  const { upgradeToTier, loading: upgrading } = useUpgrade();

  if (loading) return <Spinner />;

  return (
    <div>
      <h2>Current Plan: {subscription?.tier}</h2>
      <p>Status: {subscription?.status}</p>

      {subscription?.currentPeriodEnd && (
        <p>Renews: {subscription.currentPeriodEnd.toLocaleDateString()}</p>
      )}

      {!isPro && (
        <button onClick={() => upgradeToTier('pro')} disabled={upgrading}>
          Upgrade to Pro
        </button>
      )}

      <button onClick={refresh}>Refresh Subscription</button>
    </div>
  );
}
```

### Feature Gating Component

```typescript
function StrictFocusSection() {
  const { hasAccess, loading, tier } = useFeatureGate('strictFocusMode');
  const { upgradeToTier } = useUpgrade();

  if (loading) return <Skeleton />;

  if (!hasAccess) {
    return (
      <FeatureWall
        feature="Strict Focus Mode"
        description="Lock in with website blocking and timer enforcement"
        currentTier={tier}
        requiredTier="pro"
        onUpgrade={() => upgradeToTier('pro')}
      />
    );
  }

  return <StrictFocusUI />;
}
```

### Feature Status Dashboard

```typescript
function FeaturesOverview() {
  const { features, loading } = useUserFeatures();

  if (loading) return <Spinner />;

  return (
    <div className="features-grid">
      {features.map(feature => (
        <FeatureCard
          key={feature.name}
          feature={feature}
          hasAccess={feature.hasAccess}
          usage={feature.rateLimitUsage}
        />
      ))}
    </div>
  );
}
```

## Database Tables

### users
```sql
subscription_tier   -- Current tier (free|pro|team|enterprise)
stripe_customer_id  -- Stripe customer ID
stripe_subscription_id -- Stripe subscription ID
pro_started_at      -- When pro subscription started
pro_expires_at      -- When pro subscription expires
```

### subscription_plans
```sql
tier              -- Plan tier
name              -- Display name
price_monthly     -- Monthly price in cents
price_yearly      -- Yearly price in cents
features          -- JSONB of features
stripe_price_id_monthly  -- Stripe monthly price
stripe_price_id_yearly   -- Stripe yearly price
is_active         -- Is plan available
```

### feature_usage
```sql
user_id        -- User ID
feature_key    -- Feature name
usage_count    -- Times used today
usage_limit    -- Daily limit
reset_date     -- When counter resets
last_used_at   -- Last usage timestamp
```

### user_subscription_history
```sql
user_id                -- User ID
old_tier              -- Previous tier
new_tier              -- New tier
reason                -- Change reason
stripe_subscription_id -- Associated Stripe ID
stripe_customer_id     -- Customer ID
```

## Rate Limiting Strategy

### Daily Resets
Usage counters reset at midnight UTC:
```typescript
const resetDate = new Date();
resetDate.setDate(resetDate.getDate() + 1);
resetDate.setHours(0, 0, 0, 0);

return {
  remaining,
  resetAt: resetDate,
  percentage: (used / limit) * 100
};
```

### Pro/Team/Enterprise Unlimited
Higher tiers get unlimited usage for rate-limited features:
```typescript
if (['pro', 'team', 'enterprise'].includes(tier)) {
  return { canUse: true, remaining: 1000, resetAt: null };
}
```

## Integration Patterns

### Protect Critical Features

```typescript
async function generateAIPlan(userId, goal) {
  const access = await featureGateService.canUseFeature(userId, 'aiPlansPerDay');

  if (!access.allowed) {
    throw new Error('Daily limit reached');
  }

  // Generate plan...
}
```

### Graceful Degradation

```typescript
async function getTaskDuration(userId, task) {
  const hasAccess = await featureGateService.hasAccess(userId, 'adaptiveDurations');

  if (!hasAccess) {
    return 25; // Default Pomodoro duration
  }

  // Use AI to suggest duration...
}
```

### Batch Validation

```typescript
const result = await featureGateService.validateFeatureAccess(userId, [
  'autoDecomposition',
  'conversationalAssistant',
  'advancedAnalytics'
]);

if (!result.allAllowed) {
  console.log('Missing features:', result.denied);
}
```

### Upgrade Recommendations

```typescript
const recommendation = await featureGateService.getUpgradeRecommendation(
  userId,
  'teamFeatures'
);

if (recommendation) {
  console.log(`Upgrade to ${recommendation.requiredTier} to use this feature`);
  console.log('Available features:', recommendation.features);
}
```

## Caching Strategy

### Tier Caching
User tiers are cached for 5 minutes:
```typescript
// First call: DB query
const tier1 = await subscriptionService.getUserTier(userId);

// Next 5 minutes: From cache
const tier2 = await subscriptionService.getUserTier(userId);

// Clear cache when tier changes
subscriptionService.clearTierCache(userId);
```

### Cache Invalidation
Automatically clears when:
- User upgrades/downgrades
- Stripe webhook received
- Admin manually updates tier

## Best Practices

1. **Check Access Early**: Gate UI early in component tree
2. **Use Rate Limits Wisely**: Only for features you want to limit
3. **Graceful Degradation**: Always provide fallbacks
4. **Cache Tier Data**: Use the provided caching
5. **Batch Validations**: Check multiple features at once
6. **Monitor Usage**: Track which features users need
7. **Clear Communication**: Show upgrade paths clearly

## API Reference

### SubscriptionService

```typescript
// Tier management
getUserTier(userId): Promise<SubscriptionTier>
getUserSubscription(userId): Promise<UserSubscription>
isProUser(userId): Promise<boolean>
hasTierAccess(userId, tier): Promise<boolean>

// Feature access
hasFeatureAccess(userId, feature): Promise<boolean>
canUseFeature(userId, feature, limit?): Promise<FeatureUsageStatus>

// Feature data
getTierFeatures(tier): TierFeatures
getAllPlans(): Promise<SubscriptionPlan[]>
getPlanByTier(tier): Promise<SubscriptionPlan|null>

// Management
upgradeToPro(userId, customerId, subId): Promise<void>
downgradeToFree(userId): Promise<void>
recordSubscriptionChange(...): Promise<void>
getSubscriptionHistory(userId): Promise<any[]>

// Stripe
getStripeCheckoutUrl(userId, priceId): Promise<string>

// Caching
clearTierCache(userId?): void
```

### FeatureGateService

```typescript
// Access control
hasAccess(userId, feature): Promise<FeatureAccessResult>
canUseFeature(userId, feature, increment?): Promise<FeatureAccessResult>

// Feature data
getFeaturesForTier(tier): Promise<FeatureWithAccess[]>
getUserFeatures(userId): Promise<FeatureWithAccess[]>
getFeatureStatus(userId, feature): Promise<FeatureWithAccess|null>

// Batch operations
validateFeatureAccess(userId, features[]): Promise<ValidationResult>
getUpgradeRecommendation(userId, feature): Promise<UpgradeInfo|null>

// Configuration
registerFeature(feature): void
unregisterFeature(feature): void
getFeature(feature): FeatureGate|undefined
getAllFeatures(): FeatureGate[]
```

## Troubleshooting

### Cached Tier Not Updating
Clear the cache after tier changes:
```typescript
subscriptionService.clearTierCache(userId);
```

### Rate Limit Not Working
Ensure database entries exist:
```typescript
const usage = await subscriptionService.canUseFeature(userId, 'feature', limit);
// This creates the record if it doesn't exist
```

### Feature Always Denied
Check tier requirements:
```typescript
const feature = featureGateService.getFeature('customBranding');
console.log('Required tier:', feature?.requiredTier);
```

## Migration Notes

When upgrading the subscription system:
1. Existing user tiers are preserved
2. New features default to 'free' tier
3. Custom features can be registered dynamically
4. Upgrade paths are calculated on-the-fly
