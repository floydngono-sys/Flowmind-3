import { useEffect, useState } from 'react';
import { Check, Zap, Crown } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { subscriptionService, type SubscriptionPlan } from '../../services/SubscriptionService';

interface PricingPlansProps {
  onSelectPlan?: (plan: SubscriptionPlan) => void;
  billingCycle?: 'monthly' | 'yearly';
}

export function PricingPlans({ onSelectPlan, billingCycle = 'monthly' }: PricingPlansProps) {
  const { user } = useAuth();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [currentTier, setCurrentTier] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPlans = async () => {
      const fetchedPlans = await subscriptionService.getAllPlans();
      setPlans(fetchedPlans);

      if (user) {
        const tier = await subscriptionService.getUserTier(user.id);
        setCurrentTier(tier);
      }

      setLoading(false);
    };

    loadPlans();
  }, [user]);

  if (loading) {
    return <div className="text-center py-8 text-gray-500">Loading pricing plans...</div>;
  }

  const sortedPlans = [...plans].sort((a, b) => {
    if (a.tier === 'free') return -1;
    if (b.tier === 'free') return 1;
    return 0;
  });

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
      {sortedPlans.map((plan) => {
        const price = billingCycle === 'yearly' && plan.priceYearly ? plan.priceYearly : plan.priceMonthly;
        const isCurrent = currentTier === plan.tier;
        const isProPlan = plan.tier === 'pro';

        return (
          <div
            key={plan.id}
            className={`relative border-2 rounded-xl p-6 transition-all ${
              isProPlan
                ? 'border-blue-500 bg-gradient-to-br from-blue-50 to-cyan-50 shadow-lg scale-105'
                : 'border-gray-200 bg-white hover:border-gray-300'
            }`}
          >
            {isProPlan && (
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <span className="bg-gradient-to-r from-blue-600 to-cyan-600 text-white px-3 py-1 rounded-full text-xs font-bold">
                  MOST POPULAR
                </span>
              </div>
            )}

            <div className="flex items-center gap-2 mb-2">
              {isProPlan ? (
                <Crown size={24} className="text-blue-600" />
              ) : (
                <Zap size={24} className="text-gray-600" />
              )}
              <h3 className="text-2xl font-bold text-gray-900">{plan.name}</h3>
            </div>

            <p className="text-gray-600 text-sm mb-4">{plan.description}</p>

            <div className="mb-6">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-gray-900">${(price / 100).toFixed(0)}</span>
                <span className="text-gray-600">/{billingCycle === 'yearly' ? 'year' : 'month'}</span>
              </div>
              {billingCycle === 'yearly' && plan.priceYearly && (
                <p className="text-xs text-green-600 font-medium mt-2">
                  Save {Math.round((1 - plan.priceYearly / (plan.priceMonthly * 12)) * 100)}% annually
                </p>
              )}
            </div>

            {isCurrent && (
              <div className="mb-4 px-3 py-2 bg-green-100 border border-green-300 rounded-lg">
                <p className="text-sm font-medium text-green-800">Current Plan</p>
              </div>
            )}

            <button
              onClick={() => onSelectPlan?.(plan)}
              disabled={isCurrent}
              className={`w-full py-3 rounded-lg font-bold mb-6 transition-all ${
                isCurrent
                  ? 'bg-gray-100 text-gray-600 cursor-default'
                  : isProPlan
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white hover:shadow-lg hover:scale-105'
                    : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
              }`}
            >
              {isCurrent ? 'Current Plan' : isProPlan ? 'Upgrade to Pro' : 'Get Started'}
            </button>

            <div className="space-y-3">
              <p className="text-xs font-semibold text-gray-900 uppercase tracking-wider">Features Included</p>
              {plan.tier === 'free' ? (
                <>
                  <FeatureItem available={plan.features.aiPlansPerDay > 0}>
                    {plan.features.aiPlansPerDay} AI plan/day
                  </FeatureItem>
                  <FeatureItem available={plan.features.maxTimerPresets >= 3}>
                    {plan.features.maxTimerPresets} timer presets
                  </FeatureItem>
                  <FeatureItem available={true}>Basic task management</FeatureItem>
                  <FeatureItem available={false}>Adaptive durations</FeatureItem>
                  <FeatureItem available={false}>Auto-decomposition</FeatureItem>
                  <FeatureItem available={false}>Strict focus mode</FeatureItem>
                  <FeatureItem available={false}>Cloud sync</FeatureItem>
                  <FeatureItem available={false}>AI assistant</FeatureItem>
                </>
              ) : (
                <>
                  <FeatureItem available={true}>{plan.features.aiPlansPerDay}+ AI plans/day</FeatureItem>
                  <FeatureItem available={true}>{plan.features.maxTimerPresets} timer presets</FeatureItem>
                  <FeatureItem available={true}>Adaptive durations</FeatureItem>
                  <FeatureItem available={true}>Auto task decomposition</FeatureItem>
                  <FeatureItem available={true}>Strict focus mode</FeatureItem>
                  <FeatureItem available={true}>Full cloud sync</FeatureItem>
                  <FeatureItem available={true}>Conversational AI assistant</FeatureItem>
                  <FeatureItem available={true}>Advanced analytics</FeatureItem>
                  <FeatureItem available={true}>Priority task ranking</FeatureItem>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface FeatureItemProps {
  available: boolean;
  children: React.ReactNode;
}

function FeatureItem({ available, children }: FeatureItemProps) {
  return (
    <div className="flex items-start gap-3">
      <div className={`pt-0.5 flex-shrink-0 ${available ? 'text-green-500' : 'text-gray-300'}`}>
        <Check size={16} strokeWidth={3} />
      </div>
      <span className={`text-sm ${available ? 'text-gray-700' : 'text-gray-400'}`}>{children}</span>
    </div>
  );
}
