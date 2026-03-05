import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { subscriptionService, type SubscriptionTier } from '../services/SubscriptionService';
import { supabase } from '../lib/supabase';

interface SubscriptionStatus {
  tier: SubscriptionTier;
  isPro: boolean;
  proExpiresAt: Date | null;
  daysRemaining: number | null;
}

export function useSubscription() {
  const { user } = useAuth();
  const [status, setStatus] = useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadStatus = async () => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const tier = await subscriptionService.getUserTier(user.id);
        const isPro = tier === 'pro';

        const { data: userData } = await supabase
          .from('users')
          .select('pro_expires_at')
          .eq('id', user.id)
          .maybeSingle();

        let proExpiresAt: Date | null = null;
        let daysRemaining: number | null = null;

        if (isPro && userData?.pro_expires_at) {
          proExpiresAt = new Date(userData.pro_expires_at);
          daysRemaining = Math.max(
            0,
            Math.ceil((proExpiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
          );
        }

        setStatus({
          tier,
          isPro,
          proExpiresAt,
          daysRemaining,
        });
      } catch (error) {
        console.error('Error loading subscription status:', error);
        setStatus({
          tier: 'free',
          isPro: false,
          proExpiresAt: null,
          daysRemaining: null,
        });
      } finally {
        setLoading(false);
      }
    };

    loadStatus();
  }, [user]);

  const upgradeToPro = useCallback(
    async (stripeCustomerId: string, stripeSubscriptionId: string) => {
      if (!user) return;
      await subscriptionService.upgradeToPro(user.id, stripeCustomerId, stripeSubscriptionId);
      const tier = await subscriptionService.getUserTier(user.id);
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              tier,
              isPro: tier === 'pro',
            }
          : null
      );
    },
    [user]
  );

  const downgradeToFree = useCallback(async () => {
    if (!user) return;
    await subscriptionService.downgradeToFree(user.id);
    setStatus((prev) =>
      prev
        ? {
            ...prev,
            tier: 'free',
            isPro: false,
            proExpiresAt: null,
            daysRemaining: null,
          }
        : null
    );
  }, [user]);

  return {
    status,
    loading,
    isPro: status?.isPro ?? false,
    tier: status?.tier ?? 'free',
    upgradeToPro,
    downgradeToFree,
  };
}
