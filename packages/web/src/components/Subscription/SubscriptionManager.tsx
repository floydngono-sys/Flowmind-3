import { useEffect, useState } from 'react';
import { Crown, CheckCircle, Calendar, Settings } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { subscriptionService, type SubscriptionTier } from '../../services/SubscriptionService';
import { supabase } from '../../lib/supabase';
import { PricingPlans } from './PricingPlans';

export function SubscriptionManager() {
  const { user } = useAuth();
  const [tier, setTier] = useState<SubscriptionTier | null>(null);
  const [proExpiresAt, setProExpiresAt] = useState<Date | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPlans, setShowPlans] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      if (!user) return;

      const userTier = await subscriptionService.getUserTier(user.id);
      setTier(userTier);

      const { data: userData } = await supabase
        .from('users')
        .select('pro_expires_at')
        .eq('id', user.id)
        .maybeSingle();

      if (userData?.pro_expires_at) {
        setProExpiresAt(new Date(userData.pro_expires_at));
      }

      const subHistory = await subscriptionService.getSubscriptionHistory(user.id, 5);
      setHistory(subHistory);

      setLoading(false);
    };

    loadData();
  }, [user]);

  if (loading) {
    return <div className="text-center py-8 text-gray-500">Loading subscription info...</div>;
  }

  if (!tier) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <p className="text-gray-600">Unable to load subscription information.</p>
      </div>
    );
  }

  const daysUntilExpire = proExpiresAt
    ? Math.max(0, Math.ceil((proExpiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className={`p-6 ${tier === 'pro' ? 'bg-gradient-to-r from-blue-50 to-cyan-50 border-b border-blue-200' : 'bg-gray-50'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-lg ${tier === 'pro' ? 'bg-blue-100' : 'bg-gray-200'}`}>
                <Crown size={24} className={tier === 'pro' ? 'text-blue-600' : 'text-gray-600'} />
              </div>
              <div>
                <p className="text-sm text-gray-600 uppercase tracking-wider font-semibold">Current Plan</p>
                <p className="text-2xl font-bold text-gray-900 capitalize">{tier}</p>
              </div>
            </div>

            {tier === 'pro' && daysUntilExpire !== null && (
              <div className="text-right">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Calendar size={16} />
                  <span>{daysUntilExpire} days remaining</span>
                </div>
                {daysUntilExpire <= 7 && (
                  <p className="text-xs text-orange-600 font-medium mt-1">Renews soon</p>
                )}
              </div>
            )}
          </div>
        </div>

        {tier === 'pro' && proExpiresAt && (
          <div className="px-6 py-4 bg-blue-50 border-t border-blue-100">
            <p className="text-sm text-gray-700">
              Your Pro subscription renews on{' '}
              <span className="font-semibold">{proExpiresAt.toLocaleDateString()}</span>
            </p>
          </div>
        )}

        <div className="px-6 py-4 flex gap-3">
          {tier === 'free' && (
            <button
              onClick={() => setShowPlans(!showPlans)}
              className="flex-1 px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg font-medium hover:shadow-lg transition-all"
            >
              Upgrade to Pro
            </button>
          )}
          <button className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-colors flex items-center gap-2">
            <Settings size={16} />
            Manage Subscription
          </button>
        </div>
      </div>

      {showPlans && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-6">Choose Your Plan</h3>
          <PricingPlans />
        </div>
      )}

      {history.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Subscription History</h3>
          <div className="space-y-3">
            {history.map((entry) => (
              <div key={entry.id} className="flex items-start justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">
                    {entry.old_tier === null ? 'Started' : 'Changed'} to {' '}
                    <span className="capitalize">{entry.new_tier}</span>
                  </p>
                  <p className="text-xs text-gray-600 mt-1">
                    {new Date(entry.created_at).toLocaleDateString()} at{' '}
                    {new Date(entry.created_at).toLocaleTimeString()}
                  </p>
                  {entry.reason && (
                    <p className="text-sm text-gray-700 mt-1">Reason: {entry.reason}</p>
                  )}
                </div>
                <CheckCircle size={20} className="text-green-500 flex-shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
        <p className="text-sm text-amber-900">
          Have questions about Pro? Contact support at{' '}
          <a href="mailto:support@flowmind.app" className="font-medium text-amber-700 hover:underline">
            support@flowmind.app
          </a>
        </p>
      </div>
    </div>
  );
}
