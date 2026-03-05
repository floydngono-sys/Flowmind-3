import { supabase } from '../lib/supabase';

export type SubscriptionTier = 'free' | 'pro' | 'team' | 'enterprise';

export interface TierFeatures {
  aiPlansPerDay: number;
  adaptiveDurations: boolean;
  autoDecomposition: boolean;
  strictFocusMode: boolean;
  fullCloudSync: boolean;
  conversationalAssistant: boolean;
  priorityRanking: boolean;
  maxTimerPresets: number;
  advancedAnalytics: boolean;
  teamFeatures: boolean;
  apiAccess: boolean;
  customBranding: boolean;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  tier: SubscriptionTier;
  priceMonthly: number;
  priceYearly: number | null;
  description: string;
  stripePriceIdMonthly: string | null;
  stripePriceIdYearly: string | null;
  features: TierFeatures;
  isActive: boolean;
}

export interface UserSubscription {
  userId: string;
  tier: SubscriptionTier;
  status: 'active' | 'cancelled' | 'expired' | 'pending' | 'trialing';
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancelledAt: Date | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  trialEndsAt: Date | null;
  autoRenewEnabled: boolean;
}

export interface FeatureUsageStatus {
  feature: string;
  canUse: boolean;
  remaining: number;
  limit: number;
  resetAt: Date | null;
  percentage: number;
}

export class SubscriptionService {
  private tierFeatures: Record<SubscriptionTier, TierFeatures> = {
    free: {
      aiPlansPerDay: 1,
      adaptiveDurations: false,
      autoDecomposition: false,
      strictFocusMode: false,
      fullCloudSync: false,
      conversationalAssistant: false,
      priorityRanking: false,
      maxTimerPresets: 3,
      advancedAnalytics: false,
      teamFeatures: false,
      apiAccess: false,
      customBranding: false,
    },
    pro: {
      aiPlansPerDay: 100,
      adaptiveDurations: true,
      autoDecomposition: true,
      strictFocusMode: true,
      fullCloudSync: true,
      conversationalAssistant: true,
      priorityRanking: true,
      maxTimerPresets: 50,
      advancedAnalytics: true,
      teamFeatures: false,
      apiAccess: false,
      customBranding: false,
    },
    team: {
      aiPlansPerDay: 500,
      adaptiveDurations: true,
      autoDecomposition: true,
      strictFocusMode: true,
      fullCloudSync: true,
      conversationalAssistant: true,
      priorityRanking: true,
      maxTimerPresets: 100,
      advancedAnalytics: true,
      teamFeatures: true,
      apiAccess: true,
      customBranding: false,
    },
    enterprise: {
      aiPlansPerDay: 10000,
      adaptiveDurations: true,
      autoDecomposition: true,
      strictFocusMode: true,
      fullCloudSync: true,
      conversationalAssistant: true,
      priorityRanking: true,
      maxTimerPresets: 1000,
      advancedAnalytics: true,
      teamFeatures: true,
      apiAccess: true,
      customBranding: true,
    },
  };

  private tierCache: Map<string, { tier: SubscriptionTier; timestamp: number }> = new Map();
  private cacheDuration = 5 * 60 * 1000;

  async getUserTier(userId: string): Promise<SubscriptionTier> {
    const cached = this.tierCache.get(userId);
    if (cached && Date.now() - cached.timestamp < this.cacheDuration) {
      return cached.tier;
    }

    const { data: user } = await supabase
      .from('users')
      .select('subscription_tier')
      .eq('id', userId)
      .maybeSingle();

    const tier = (user?.subscription_tier as SubscriptionTier) || 'free';
    this.tierCache.set(userId, { tier, timestamp: Date.now() });

    return tier;
  }

  async getUserSubscription(userId: string): Promise<UserSubscription> {
    const { data: user } = await supabase
      .from('users')
      .select(
        `
        subscription_tier,
        stripe_customer_id,
        stripe_subscription_id,
        pro_started_at,
        pro_expires_at
      `
      )
      .eq('id', userId)
      .maybeSingle();

    if (!user) {
      throw new Error('User not found');
    }

    const tier = (user.subscription_tier as SubscriptionTier) || 'free';
    let status: UserSubscription['status'] = 'active';

    if (tier === 'free') {
      status = 'active';
    } else if (user.pro_expires_at) {
      const expiresAt = new Date(user.pro_expires_at);
      if (expiresAt < new Date()) {
        status = 'expired';
      }
    }

    return {
      userId,
      tier,
      status,
      currentPeriodStart: user.pro_started_at ? new Date(user.pro_started_at) : null,
      currentPeriodEnd: user.pro_expires_at ? new Date(user.pro_expires_at) : null,
      cancelledAt: null,
      stripeCustomerId: user.stripe_customer_id,
      stripeSubscriptionId: user.stripe_subscription_id,
      trialEndsAt: null,
      autoRenewEnabled: !!user.stripe_subscription_id,
    };
  }

  async isProUser(userId: string): Promise<boolean> {
    const tier = await this.getUserTier(userId);
    return ['pro', 'team', 'enterprise'].includes(tier);
  }

  async hasTierAccess(userId: string, requiredTier: SubscriptionTier): Promise<boolean> {
    const tier = await this.getUserTier(userId);
    const tierHierarchy: Record<SubscriptionTier, number> = {
      free: 0,
      pro: 1,
      team: 2,
      enterprise: 3,
    };

    return tierHierarchy[tier] >= tierHierarchy[requiredTier];
  }

  async hasFeatureAccess(userId: string, feature: keyof TierFeatures): Promise<boolean> {
    const tier = await this.getUserTier(userId);
    const features = this.tierFeatures[tier];
    const featureValue = features[feature];

    if (typeof featureValue === 'boolean') {
      return featureValue;
    }

    return false;
  }

  async canUseFeature(
    userId: string,
    feature: string,
    limit?: number
  ): Promise<FeatureUsageStatus> {
    const tier = await this.getUserTier(userId);

    if (['pro', 'team', 'enterprise'].includes(tier)) {
      return {
        feature,
        canUse: true,
        remaining: limit || 1000,
        limit: limit || 1000,
        resetAt: null,
        percentage: 100,
      };
    }

    if (!limit) {
      return {
        feature,
        canUse: false,
        remaining: 0,
        limit: 0,
        resetAt: null,
        percentage: 0,
      };
    }

    const today = new Date().toISOString().split('T')[0];

    const { data: usage } = await supabase
      .from('feature_usage')
      .select('*')
      .eq('user_id', userId)
      .eq('feature_key', feature)
      .eq('reset_date', today)
      .maybeSingle();

    if (!usage) {
      await supabase.from('feature_usage').insert({
        user_id: userId,
        feature_key: feature,
        usage_count: 0,
        usage_limit: limit,
        reset_date: today,
        last_used_at: new Date().toISOString(),
      });

      const resetDate = new Date();
      resetDate.setDate(resetDate.getDate() + 1);
      resetDate.setHours(0, 0, 0, 0);

      return {
        feature,
        canUse: true,
        remaining: limit,
        limit,
        resetAt: resetDate,
        percentage: 0,
      };
    }

    const canUse = usage.usage_count < usage.usage_limit!;
    const remaining = Math.max(0, usage.usage_limit! - usage.usage_count);
    const percentage = Math.round((usage.usage_count / usage.usage_limit!) * 100);

    if (canUse) {
      await supabase
        .from('feature_usage')
        .update({
          usage_count: usage.usage_count + 1,
          last_used_at: new Date().toISOString(),
        })
        .eq('id', usage.id);
    }

    const resetDate = new Date(today);
    resetDate.setDate(resetDate.getDate() + 1);
    resetDate.setHours(0, 0, 0, 0);

    return {
      feature,
      canUse,
      remaining: remaining - (canUse ? 1 : 0),
      limit,
      resetAt: resetDate,
      percentage,
    };
  }

  getTierFeatures(tier: SubscriptionTier): TierFeatures {
    return this.tierFeatures[tier];
  }

  async upgradeToPro(userId: string, stripeCustomerId: string, stripeSubscriptionId: string): Promise<void> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    await supabase
      .from('users')
      .update({
        subscription_tier: 'pro',
        stripe_customer_id: stripeCustomerId,
        stripe_subscription_id: stripeSubscriptionId,
        pro_started_at: now.toISOString(),
        pro_expires_at: expiresAt.toISOString(),
      })
      .eq('id', userId);

    this.tierCache.delete(userId);

    await this.recordSubscriptionChange(userId, 'free', 'pro', 'upgrade', stripeSubscriptionId, stripeCustomerId);
  }

  async downgradeToFree(userId: string): Promise<void> {
    const oldTier = await this.getUserTier(userId);

    await supabase
      .from('users')
      .update({
        subscription_tier: 'free',
        stripe_customer_id: null,
        stripe_subscription_id: null,
        pro_started_at: null,
        pro_expires_at: null,
      })
      .eq('id', userId);

    this.tierCache.delete(userId);

    await this.recordSubscriptionChange(userId, oldTier, 'free', 'downgrade');
  }

  async validateProAccess(userId: string): Promise<boolean> {
    const { data: user } = await supabase
      .from('users')
      .select('subscription_tier, pro_expires_at')
      .eq('id', userId)
      .maybeSingle();

    if (!user || user.subscription_tier === 'free') {
      return false;
    }

    if (user.pro_expires_at) {
      const expiresAt = new Date(user.pro_expires_at);
      if (expiresAt < new Date()) {
        await this.downgradeToFree(userId);
        return false;
      }
    }

    return true;
  }

  async getAllPlans(): Promise<SubscriptionPlan[]> {
    try {
      const { data, error } = await supabase
        .from('subscription_plans')
        .select()
        .eq('is_active', true)
        .order('tier', { ascending: false });

      if (error) throw error;

      return (data || []).map((row) => ({
        id: row.id,
        name: row.name,
        tier: row.tier,
        priceMonthly: row.price_monthly,
        priceYearly: row.price_yearly,
        description: row.description,
        stripePriceIdMonthly: row.stripe_price_id_monthly,
        stripePriceIdYearly: row.stripe_price_id_yearly,
        features: row.features,
        isActive: row.is_active,
      }));
    } catch (error) {
      console.error('Error fetching subscription plans:', error);
      return [];
    }
  }

  async getPlanByTier(tier: SubscriptionTier): Promise<SubscriptionPlan | null> {
    try {
      const { data, error } = await supabase
        .from('subscription_plans')
        .select()
        .eq('tier', tier)
        .eq('is_active', true)
        .maybeSingle();

      if (error || !data) return null;

      return {
        id: data.id,
        name: data.name,
        tier: data.tier,
        priceMonthly: data.price_monthly,
        priceYearly: data.price_yearly,
        description: data.description,
        stripePriceIdMonthly: data.stripe_price_id_monthly,
        stripePriceIdYearly: data.stripe_price_id_yearly,
        features: data.features,
        isActive: data.is_active,
      };
    } catch (error) {
      console.error('Error fetching plan:', error);
      return null;
    }
  }

  async recordSubscriptionChange(
    userId: string,
    oldTier: SubscriptionTier | null,
    newTier: SubscriptionTier,
    reason?: string,
    stripeSubscriptionId?: string,
    stripeCustomerId?: string
  ): Promise<void> {
    try {
      await supabase.from('user_subscription_history').insert({
        user_id: userId,
        old_tier: oldTier,
        new_tier: newTier,
        reason: reason || null,
        stripe_subscription_id: stripeSubscriptionId || null,
        stripe_customer_id: stripeCustomerId || null,
      });
    } catch (error) {
      console.error('Error recording subscription change:', error);
    }
  }

  async getSubscriptionHistory(userId: string, limit: number = 10): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('user_subscription_history')
        .select()
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching subscription history:', error);
      return [];
    }
  }

  async getStripeCheckoutUrl(userId: string, priceId: string): Promise<string> {
    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        user_id: userId,
        price_id: priceId,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to create checkout session');
    }

    const { url } = await response.json();
    return url;
  }

  clearTierCache(userId?: string): void {
    if (userId) {
      this.tierCache.delete(userId);
    } else {
      this.tierCache.clear();
    }
  }
}

export const subscriptionService = new SubscriptionService();
