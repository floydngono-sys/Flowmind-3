import { useCallback, useEffect, useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { subscriptionService, type SubscriptionTier, type TierFeatures } from '../services/SubscriptionService';
import { featureGateService, type FeatureName, type FeatureWithAccess } from '../services/FeatureGateService';

interface FeatureAccessDetails {
  allowed: boolean;
  tier: SubscriptionTier | null;
  reason: string;
  requiredTier?: SubscriptionTier;
  remaining?: number;
  resetAt?: Date;
  isRolledOut?: boolean;
  rolloutPercentage?: number;
}

interface UseFeatureGateOptions {
  cacheDuration?: number;
  onAccessDenied?: (details: FeatureAccessDetails) => void;
  enableCaching?: boolean;
}

const featureAccessCache = new Map<string, { data: FeatureAccessDetails; timestamp: number }>();

export function useFeatureGate(
  featureKey: keyof TierFeatures | FeatureName,
  options: UseFeatureGateOptions = {}
) {
  const { user } = useAuth();
  const [details, setDetails] = useState<FeatureAccessDetails>({
    allowed: false,
    tier: null,
    reason: 'Not authenticated',
  });
  const [loading, setLoading] = useState(true);
  const cacheKeyRef = useRef(`${user?.id}_${featureKey}`);

  const { cacheDuration = 5 * 60 * 1000, onAccessDenied, enableCaching = true } = options;

  const checkAccess = useCallback(async () => {
    if (!user) {
      setDetails({
        allowed: false,
        tier: null,
        reason: 'Not authenticated',
      });
      setLoading(false);
      return;
    }

    const cacheKey = `${user.id}_${featureKey}`;
    cacheKeyRef.current = cacheKey;

    if (enableCaching) {
      const cached = featureAccessCache.get(cacheKey);
      if (cached && new Date().getTime() - cached.timestamp < cacheDuration) {
        setDetails(cached.data);
        setLoading(false);
        return;
      }
    }

    try {
      const result = await featureGateService.hasAccess(user.id, featureKey);
      const userTier = await subscriptionService.getUserTier(user.id);

      const accessDetails: FeatureAccessDetails = {
        allowed: result.allowed,
        tier: userTier,
        reason: result.reason || (result.allowed ? 'Feature available' : 'Feature not available in tier'),
        requiredTier: result.requiredTier,
        remaining: result.remaining,
        resetAt: result.resetAt,
      };

      if (enableCaching) {
        featureAccessCache.set(cacheKey, {
          data: accessDetails,
          timestamp: new Date().getTime(),
        });
      }

      setDetails(accessDetails);

      if (!result.allowed && onAccessDenied) {
        onAccessDenied(accessDetails);
      }
    } catch (error) {
      console.error('Error checking feature access:', error);
      setDetails({
        allowed: false,
        tier: null,
        reason: 'Error checking access',
      });
    } finally {
      setLoading(false);
    }
  }, [user, featureKey, cacheDuration, onAccessDenied, enableCaching]);

  useEffect(() => {
    checkAccess();
  }, [checkAccess]);

  const clearCache = useCallback(() => {
    featureAccessCache.delete(cacheKeyRef.current);
  }, []);

  return {
    hasAccess: details.allowed,
    tier: details.tier,
    loading,
    reason: details.reason,
    requiredTier: details.requiredTier,
    remaining: details.remaining,
    resetAt: details.resetAt,
    refresh: checkAccess,
    clearCache,
  };
}

export function useRateLimitedFeature(featureKey: string, limit: number) {
  const { user } = useAuth();
  const [canUse, setCanUse] = useState(false);
  const [remaining, setRemaining] = useState(limit);
  const [resetAt, setResetAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [percentage, setPercentage] = useState(0);

  const checkLimit = useCallback(async () => {
    if (!user) {
      setCanUse(false);
      setLoading(false);
      return;
    }

    try {
      const result = await subscriptionService.canUseFeature(user.id, featureKey, limit);
      setCanUse(result.canUse);
      setRemaining(result.remaining);
      setResetAt(result.resetAt);
      setPercentage(result.percentage);
    } catch (error) {
      console.error('Error checking rate limit:', error);
      setCanUse(false);
    } finally {
      setLoading(false);
    }
  }, [user, featureKey, limit]);

  useEffect(() => {
    checkLimit();
  }, [checkLimit]);

  return {
    canUse,
    remaining,
    resetAt,
    loading,
    percentage,
    refresh: checkLimit,
  };
}

export function useSubscriptionTier() {
  const { user } = useAuth();
  const [tier, setTier] = useState<SubscriptionTier>('free');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setTier('free');
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const userTier = await subscriptionService.getUserTier(user.id);
        setTier(userTier);
      } catch (error) {
        console.error('Error fetching subscription tier:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  return { tier, loading };
}

export function useUserFeatures() {
  const { user } = useAuth();
  const [features, setFeatures] = useState<FeatureWithAccess[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setFeatures([]);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const userFeatures = await featureGateService.getUserFeatures(user.id);
        setFeatures(userFeatures);
      } catch (error) {
        console.error('Error fetching user features:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  return { features, loading };
}

export function useFeatureStatus(featureName: FeatureName) {
  const { user } = useAuth();
  const [feature, setFeature] = useState<FeatureWithAccess | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setFeature(null);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const featureStatus = await featureGateService.getFeatureStatus(user.id, featureName);
        setFeature(featureStatus);
      } catch (error) {
        console.error('Error fetching feature status:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, featureName]);

  return { feature, loading };
}

export function useRequiredFeature(
  featureKey: keyof TierFeatures | FeatureName,
  fallback?: React.ReactNode
) {
  const { hasAccess, loading, reason, requiredTier } = useFeatureGate(featureKey);

  return {
    hasAccess,
    loading,
    shouldShow: hasAccess,
    fallback,
    reason,
    requiredTier,
  };
}

export function useFeatureLocked(
  featureKey: keyof TierFeatures | FeatureName,
  onFeatureLocked?: (reason: string) => void
) {
  const { hasAccess, loading, reason, requiredTier } = useFeatureGate(featureKey, {
    onAccessDenied: (details) => {
      if (onFeatureLocked) {
        onFeatureLocked(details.reason);
      }
    },
  });

  return {
    isLocked: !hasAccess,
    loading,
    reason,
    requiredTier,
  };
}

export function useFeatureWarning(
  featureKey: keyof TierFeatures | FeatureName,
  warningThreshold: number = 0.8
) {
  const { remaining, limit = 0, loading } = useRateLimitedFeature(featureKey, limit || 1);

  const usage = remaining !== undefined && limit ? remaining / limit : 0;
  const shouldWarn = usage > warningThreshold;

  return {
    shouldWarn,
    remaining,
    limit,
    usage: 1 - usage,
    loading,
  };
}
