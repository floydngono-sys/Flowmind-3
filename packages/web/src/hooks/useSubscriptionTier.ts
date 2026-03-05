import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  subscriptionService,
  type SubscriptionPlan,
  type SubscriptionTier,
  type UserSubscription,
} from '../services/SubscriptionService';

export function useSubscription() {
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refreshSubscription = useCallback(async () => {
    if (!user) {
      setSubscription(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const userSub = await subscriptionService.getUserSubscription(user.id);
      setSubscription(userSub);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch subscription'));
      setSubscription(null);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshSubscription();
  }, [refreshSubscription]);

  return { subscription, loading, error, refresh: refreshSubscription };
}

export function useSubscriptionPlans() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const allPlans = await subscriptionService.getAllPlans();
        setPlans(allPlans);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch plans'));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return { plans, loading, error };
}

export function useSubscriptionPlan(tier: SubscriptionTier) {
  const [plan, setPlan] = useState<SubscriptionPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const tierPlan = await subscriptionService.getPlanByTier(tier);
        setPlan(tierPlan);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch plan'));
      } finally {
        setLoading(false);
      }
    })();
  }, [tier]);

  return { plan, loading, error };
}

export function useUpgrade() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const createCheckoutSession = useCallback(
    async (priceId: string) => {
      if (!user) {
        setError(new Error('Not authenticated'));
        return null;
      }

      try {
        setLoading(true);
        setError(null);
        const checkoutUrl = await subscriptionService.getStripeCheckoutUrl(user.id, priceId);
        window.location.href = checkoutUrl;
        return checkoutUrl;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to create checkout session');
        setError(error);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  const upgradeToTier = useCallback(
    async (tier: SubscriptionTier) => {
      if (!user) {
        setError(new Error('Not authenticated'));
        return null;
      }

      const plan = await subscriptionService.getPlanByTier(tier);

      if (!plan || !plan.stripePriceIdMonthly) {
        setError(new Error(`No checkout available for ${tier} tier`));
        return null;
      }

      return createCheckoutSession(plan.stripePriceIdMonthly);
    },
    [user, createCheckoutSession]
  );

  return {
    loading,
    error,
    createCheckoutSession,
    upgradeToTier,
  };
}

export function useSubscriptionHistory() {
  const { user } = useAuth();
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      setHistory([]);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const subHistory = await subscriptionService.getSubscriptionHistory(user.id);
        setHistory(subHistory);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch history'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  return { history, loading, error };
}

export function useIsPro() {
  const { user } = useAuth();
  const [isPro, setIsPro] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setIsPro(false);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const result = await subscriptionService.isProUser(user.id);
        setIsPro(result);
      } catch (error) {
        console.error('Error checking pro status:', error);
        setIsPro(false);
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  return { isPro, loading };
}

interface SubscriptionTierInfo {
  tier: SubscriptionTier;
  isPro: boolean;
  status: UserSubscription['status'] | null;
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  daysUntilExpiry: number | null;
}

export function useSubscriptionTier(options: { cacheDuration?: number } = {}) {
  const { user } = useAuth();
  const [tierInfo, setTierInfo] = useState<SubscriptionTierInfo>({
    tier: 'free',
    isPro: false,
    status: null,
    trialEndsAt: null,
    currentPeriodEnd: null,
    daysUntilExpiry: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const { cacheDuration = 5 * 60 * 1000 } = options;

  useEffect(() => {
    if (!user) {
      setTierInfo({
        tier: 'free',
        isPro: false,
        status: null,
        trialEndsAt: null,
        currentPeriodEnd: null,
        daysUntilExpiry: null,
      });
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const userTier = await subscriptionService.getUserTier(user.id);
        const subscription = await subscriptionService.getUserSubscription(user.id);
        const isPro = await subscriptionService.isProUser(user.id);

        let daysUntilExpiry: number | null = null;
        if (subscription?.currentPeriodEnd) {
          const now = new Date();
          const expiryDate = new Date(subscription.currentPeriodEnd);
          daysUntilExpiry = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        }

        setTierInfo({
          tier: userTier,
          isPro,
          status: subscription?.status || null,
          trialEndsAt: subscription?.trialEndsAt || null,
          currentPeriodEnd: subscription?.currentPeriodEnd || null,
          daysUntilExpiry,
        });
        setError(null);
      } catch (err) {
        console.error('Error fetching subscription tier:', err);
        setError(err instanceof Error ? err : new Error('Failed to fetch tier'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  return { ...tierInfo, loading, error };
}

export function useHasTierAccess(requiredTier: SubscriptionTier) {
  const { user } = useAuth();
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setHasAccess(false);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const result = await subscriptionService.hasTierAccess(user.id, requiredTier);
        setHasAccess(result);
      } catch (error) {
        console.error('Error checking tier access:', error);
        setHasAccess(false);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, requiredTier]);

  return { hasAccess, loading };
}

export function useTrialStatus() {
  const { trialEndsAt, loading } = useSubscriptionTier();
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);
  const [isTrialing, setIsTrialing] = useState(false);

  useEffect(() => {
    if (!trialEndsAt) {
      setIsTrialing(false);
      setDaysRemaining(null);
      return;
    }

    const now = new Date();
    const trialEnd = new Date(trialEndsAt);
    const daysLeft = Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    setIsTrialing(daysLeft > 0);
    setDaysRemaining(Math.max(0, daysLeft));
  }, [trialEndsAt]);

  return {
    isTrialing,
    daysRemaining,
    trialEndsAt,
    loading,
    urgentWarning: daysRemaining !== null && daysRemaining <= 3,
  };
}

export function useSubscriptionStatus() {
  const { status, daysUntilExpiry, currentPeriodEnd, loading } = useSubscriptionTier();

  const isActive = status === 'active';
  const isPastDue = status === 'pending';
  const isCancelled = status === 'cancelled';
  const isExpired = status === 'expired';

  return {
    status,
    isActive,
    isPastDue,
    isCancelled,
    isExpired,
    daysUntilExpiry,
    currentPeriodEnd,
    renewsAt: isActive ? currentPeriodEnd : null,
    loading,
  };
}

export function useCanUpgradeTier() {
  const { tier } = useSubscriptionTier();

  const tierHierarchy: SubscriptionTier[] = ['free', 'pro', 'team', 'enterprise'];
  const currentIndex = tierHierarchy.indexOf(tier);

  const canUpgrade = currentIndex < tierHierarchy.length - 1;
  const availableUpgrades = canUpgrade ? tierHierarchy.slice(currentIndex + 1) : [];
  const nextTier = availableUpgrades[0] || null;

  return {
    canUpgrade,
    nextTier,
    availableUpgrades,
    currentTier: tier,
  };
}

export function useFeatureLimits(tier: SubscriptionTier = 'free') {
  const [limits, setLimits] = useState<{ feature: string; limit: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const plan = await subscriptionService.getPlanByTier(tier);
        if (plan?.features) {
          const extractedLimits = Object.entries(plan.features)
            .filter(([, value]) => typeof value === 'number')
            .map(([key, value]) => ({
              feature: key,
              limit: value as number,
            }));
          setLimits(extractedLimits);
        }
      } catch (error) {
        console.error('Error fetching feature limits:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [tier]);

  return { limits, loading };
}

export function useSubscriptionComparison(compareTo: SubscriptionTier[] = ['free', 'pro', 'team', 'enterprise']) {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const allPlans = await subscriptionService.getAllPlans();
        const filtered = allPlans.filter(p => compareTo.includes(p.tier));
        setPlans(filtered.sort((a, b) => compareTo.indexOf(a.tier) - compareTo.indexOf(b.tier)));
      } catch (error) {
        console.error('Error fetching plans:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [compareTo]);

  return { plans, loading };
}
