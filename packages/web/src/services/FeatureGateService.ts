import { subscriptionService, type SubscriptionTier } from './SubscriptionService';
import type { TierFeatures } from './SubscriptionService';

export type FeatureName = keyof TierFeatures | string;

export interface FeatureGate {
  name: FeatureName;
  requiredTier: SubscriptionTier;
  enabled: boolean;
  rateLimit?: number;
  description?: string;
}

export interface FeatureAccessResult {
  allowed: boolean;
  reason?: string;
  tier?: SubscriptionTier;
  requiredTier?: SubscriptionTier;
  remaining?: number;
  resetAt?: Date;
}

export interface FeatureWithAccess extends FeatureGate {
  hasAccess: boolean;
  rateLimitUsage?: {
    used: number;
    limit: number;
    percentage: number;
  };
}

export class FeatureGateService {
  private features: Map<FeatureName, FeatureGate> = new Map();
  private defaultTier: SubscriptionTier = 'free';

  constructor() {
    this.initializeFeatures();
  }

  private initializeFeatures(): void {
    const features: FeatureGate[] = [
      {
        name: 'aiPlansPerDay',
        requiredTier: 'free',
        enabled: true,
        rateLimit: 1,
        description: 'Generate AI plans per day',
      },
      {
        name: 'adaptiveDurations',
        requiredTier: 'pro',
        enabled: true,
        description: 'Get adaptive task duration recommendations',
      },
      {
        name: 'autoDecomposition',
        requiredTier: 'pro',
        enabled: true,
        description: 'Automatically decompose goals into subtasks',
      },
      {
        name: 'strictFocusMode',
        requiredTier: 'pro',
        enabled: true,
        description: 'Enable strict focus mode with website blocking',
      },
      {
        name: 'fullCloudSync',
        requiredTier: 'pro',
        enabled: true,
        description: 'Full cloud synchronization across devices',
      },
      {
        name: 'conversationalAssistant',
        requiredTier: 'pro',
        enabled: true,
        description: 'Interactive AI conversational assistant',
      },
      {
        name: 'priorityRanking',
        requiredTier: 'pro',
        enabled: true,
        description: 'AI-powered task prioritization',
      },
      {
        name: 'advancedAnalytics',
        requiredTier: 'pro',
        enabled: true,
        description: 'Advanced analytics and insights',
      },
      {
        name: 'teamFeatures',
        requiredTier: 'team',
        enabled: true,
        description: 'Collaboration and team management',
      },
      {
        name: 'apiAccess',
        requiredTier: 'team',
        enabled: true,
        description: 'REST API access',
      },
      {
        name: 'customBranding',
        requiredTier: 'enterprise',
        enabled: true,
        description: 'Custom branding and white-label options',
      },
    ];

    features.forEach((feature) => {
      this.features.set(feature.name, feature);
    });
  }

  async hasAccess(userId: string, featureName: FeatureName): Promise<FeatureAccessResult> {
    const feature = this.features.get(featureName);

    if (!feature || !feature.enabled) {
      return {
        allowed: false,
        reason: 'Feature not found or disabled',
      };
    }

    const userTier = await subscriptionService.getUserTier(userId);
    const tierHierarchy: Record<SubscriptionTier, number> = {
      free: 0,
      pro: 1,
      team: 2,
      enterprise: 3,
    };

    if (tierHierarchy[userTier] < tierHierarchy[feature.requiredTier]) {
      return {
        allowed: false,
        reason: `${feature.name} requires ${feature.requiredTier} subscription`,
        tier: userTier,
        requiredTier: feature.requiredTier,
      };
    }

    if (feature.rateLimit) {
      const usage = await subscriptionService.canUseFeature(userId, String(featureName), feature.rateLimit);

      if (!usage.canUse) {
        return {
          allowed: false,
          reason: `Rate limit exceeded for ${featureName}`,
          remaining: usage.remaining,
          resetAt: usage.resetAt || undefined,
        };
      }

      return {
        allowed: true,
        remaining: usage.remaining,
        resetAt: usage.resetAt || undefined,
      };
    }

    return {
      allowed: true,
      tier: userTier,
    };
  }

  async canUseFeature(userId: string, featureName: FeatureName, increment: boolean = true): Promise<FeatureAccessResult> {
    const feature = this.features.get(featureName);

    if (!feature) {
      return {
        allowed: false,
        reason: 'Feature not found',
      };
    }

    if (!feature.enabled) {
      return {
        allowed: false,
        reason: 'Feature is disabled',
      };
    }

    const userTier = await subscriptionService.getUserTier(userId);
    const tierHierarchy: Record<SubscriptionTier, number> = {
      free: 0,
      pro: 1,
      team: 2,
      enterprise: 3,
    };

    if (tierHierarchy[userTier] < tierHierarchy[feature.requiredTier]) {
      return {
        allowed: false,
        reason: `Feature requires ${feature.requiredTier} subscription or higher`,
        tier: userTier,
        requiredTier: feature.requiredTier,
      };
    }

    if (!increment) {
      return {
        allowed: true,
        tier: userTier,
      };
    }

    if (feature.rateLimit) {
      const usage = await subscriptionService.canUseFeature(userId, String(featureName), feature.rateLimit);

      return {
        allowed: usage.canUse,
        reason: usage.canUse ? undefined : 'Rate limit exceeded',
        remaining: usage.remaining,
        resetAt: usage.resetAt || undefined,
      };
    }

    return {
      allowed: true,
      tier: userTier,
    };
  }

  async getFeaturesForTier(tier: SubscriptionTier): Promise<FeatureWithAccess[]> {
    const tierHierarchy: Record<SubscriptionTier, number> = {
      free: 0,
      pro: 1,
      team: 2,
      enterprise: 3,
    };

    return Array.from(this.features.values()).map((feature) => {
      const hasAccess = tierHierarchy[tier] >= tierHierarchy[feature.requiredTier];

      return {
        ...feature,
        hasAccess,
      };
    });
  }

  async getUserFeatures(userId: string): Promise<FeatureWithAccess[]> {
    const userTier = await subscriptionService.getUserTier(userId);
    return this.getFeaturesForTier(userTier);
  }

  async getFeatureStatus(userId: string, featureName: FeatureName): Promise<FeatureWithAccess | null> {
    const feature = this.features.get(featureName);

    if (!feature) {
      return null;
    }

    const userTier = await subscriptionService.getUserTier(userId);
    const tierHierarchy: Record<SubscriptionTier, number> = {
      free: 0,
      pro: 1,
      team: 2,
      enterprise: 3,
    };

    const hasAccess = tierHierarchy[userTier] >= tierHierarchy[feature.requiredTier];

    const result: FeatureWithAccess = {
      ...feature,
      hasAccess,
    };

    if (feature.rateLimit && hasAccess) {
      const usage = await subscriptionService.canUseFeature(userId, String(featureName), feature.rateLimit);
      result.rateLimitUsage = {
        used: feature.rateLimit - usage.remaining,
        limit: feature.rateLimit,
        percentage: usage.percentage,
      };
    }

    return result;
  }

  registerFeature(feature: FeatureGate): void {
    this.features.set(feature.name, feature);
  }

  unregisterFeature(featureName: FeatureName): void {
    this.features.delete(featureName);
  }

  getFeature(featureName: FeatureName): FeatureGate | undefined {
    return this.features.get(featureName);
  }

  getAllFeatures(): FeatureGate[] {
    return Array.from(this.features.values());
  }

  async validateFeatureAccess(userId: string, requiredFeatures: FeatureName[]): Promise<{
    allAllowed: boolean;
    allowed: FeatureName[];
    denied: FeatureName[];
  }> {
    const results = await Promise.all(
      requiredFeatures.map(async (feature) => ({
        feature,
        allowed: (await this.hasAccess(userId, feature)).allowed,
      }))
    );

    const allowed = results.filter((r) => r.allowed).map((r) => r.feature);
    const denied = results.filter((r) => !r.allowed).map((r) => r.feature);

    return {
      allAllowed: denied.length === 0,
      allowed,
      denied,
    };
  }

  async getUpgradeRecommendation(userId: string, featureName: FeatureName): Promise<{
    currentTier: SubscriptionTier;
    requiredTier: SubscriptionTier;
    features: FeatureWithAccess[];
  } | null> {
    const feature = this.features.get(featureName);

    if (!feature) {
      return null;
    }

    const currentTier = await subscriptionService.getUserTier(userId);
    const tierHierarchy: Record<SubscriptionTier, number> = {
      free: 0,
      pro: 1,
      team: 2,
      enterprise: 3,
    };

    if (tierHierarchy[currentTier] >= tierHierarchy[feature.requiredTier]) {
      return null;
    }

    const targetTierFeatures = await this.getFeaturesForTier(feature.requiredTier);

    return {
      currentTier,
      requiredTier: feature.requiredTier,
      features: targetTierFeatures,
    };
  }
}

export const featureGateService = new FeatureGateService();
