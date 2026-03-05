import { ReactNode } from 'react';
import { useFeatureGate, useRateLimitedFeature } from '../../hooks/useFeatureGate';
import { UpgradePrompt } from './UpgradePrompt';
import { FreePlanLimit, FeatureLocked } from './FeatureLocked';
import type { TierFeatures } from '../../services/SubscriptionService';

interface FeatureWallProps {
  feature: keyof TierFeatures;
  featureName: string;
  description?: string;
  children: ReactNode;
  fallback?: ReactNode;
}

export function FeatureWall({
  feature,
  featureName,
  description,
  children,
  fallback,
}: FeatureWallProps) {
  const { hasAccess, loading } = useFeatureGate(feature);

  if (loading) {
    return <div className="animate-pulse bg-gray-200 h-32 rounded-lg" />;
  }

  if (!hasAccess) {
    return fallback || <UpgradePrompt feature={featureName} description={description} variant="inline" />;
  }

  return <>{children}</>;
}

interface RateLimitedFeatureProps {
  feature: string;
  limit: number;
  featureName: string;
  description?: string;
  children: ReactNode;
}

export function RateLimitedFeature({
  feature,
  limit,
  featureName,
  description,
  children,
}: RateLimitedFeatureProps) {
  const { canUse, remaining, resetAt, loading } = useRateLimitedFeature(feature, limit);

  if (loading) {
    return <div className="animate-pulse bg-gray-200 h-32 rounded-lg" />;
  }

  if (!canUse) {
    return <UpgradePrompt feature={featureName} description={description} variant="inline" />;
  }

  return (
    <>
      {children}
      {remaining <= 3 && (
        <div className="mt-2 text-xs text-amber-600 bg-amber-50 px-3 py-2 rounded-lg">
          {remaining} of {limit} uses remaining today. Upgrade to Pro for unlimited.
          {resetAt && <div>Resets at {new Date(resetAt).toLocaleTimeString()}</div>}
        </div>
      )}
    </>
  );
}
