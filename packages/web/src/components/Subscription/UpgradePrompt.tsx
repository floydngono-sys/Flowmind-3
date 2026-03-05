import { Zap, ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { subscriptionService } from '../../services/SubscriptionService';
import { useState } from 'react';

interface UpgradePromptProps {
  feature: string;
  description?: string;
  onUpgradeClick?: () => void;
  variant?: 'inline' | 'modal' | 'banner';
}

export function UpgradePrompt({
  feature,
  description,
  onUpgradeClick,
  variant = 'inline',
}: UpgradePromptProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);

  const handleUpgrade = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const plan = await subscriptionService.getPlanByTier('pro');
      if (!plan?.stripePriceIdMonthly) {
        throw new Error('Pro plan not configured');
      }

      const checkoutUrl = await subscriptionService.getStripeCheckoutUrl(
        user.id,
        plan.stripePriceIdMonthly
      );
      window.location.href = checkoutUrl;
    } catch (error) {
      console.error('Error initiating upgrade:', error);
      alert('Failed to start upgrade. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (variant === 'banner') {
    return (
      <div className="bg-gradient-to-r from-blue-50 to-cyan-50 border border-blue-200 rounded-lg p-4 flex items-center justify-between">
        <div className="flex items-start gap-3">
          <Zap size={20} className="text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold text-gray-900">{feature} is a Pro feature</p>
            {description && <p className="text-sm text-gray-600 mt-1">{description}</p>}
          </div>
        </div>
        <button
          onClick={onUpgradeClick || handleUpgrade}
          disabled={loading}
          className="ml-4 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 flex-shrink-0 flex items-center gap-2"
        >
          {loading ? 'Loading...' : 'Upgrade'} <ArrowRight size={16} />
        </button>
      </div>
    );
  }

  if (variant === 'modal') {
    return (
      <div className="text-center py-8">
        <div className="mb-4 inline-block p-3 bg-blue-100 rounded-full">
          <Zap size={32} className="text-blue-600" />
        </div>
        <h3 className="text-lg font-bold text-gray-900 mb-2">{feature}</h3>
        {description && <p className="text-gray-600 text-sm mb-6">{description}</p>}
        <button
          onClick={onUpgradeClick || handleUpgrade}
          disabled={loading}
          className="px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg font-bold hover:shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2 mx-auto"
        >
          <Zap size={18} />
          {loading ? 'Loading...' : 'Upgrade to Pro'} <ArrowRight size={16} />
        </button>
      </div>
    );
  }

  return (
    <div className="border border-blue-200 bg-blue-50 rounded-lg p-4">
      <div className="flex items-start gap-3">
        <Zap size={20} className="text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-gray-900">{feature}</p>
          {description && <p className="text-sm text-gray-600 mt-1">{description}</p>}
          <button
            onClick={onUpgradeClick || handleUpgrade}
            disabled={loading}
            className="mt-3 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 inline-flex items-center gap-2"
          >
            {loading ? 'Loading...' : 'Upgrade Now'} <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
