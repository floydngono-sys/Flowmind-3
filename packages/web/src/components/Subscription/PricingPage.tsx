import { useState } from 'react';
import { Sparkles, Shield, Zap, Cloud, Brain, TrendingUp } from 'lucide-react';
import { PricingPlans } from './PricingPlans';
import { SubscriptionManager } from './SubscriptionManager';

export function PricingPage() {
  const [showManager, setShowManager] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">Simple, Transparent Pricing</h1>
          <p className="text-xl text-gray-600 mb-8">Choose the plan that fits your productivity goals</p>

          <div className="flex items-center justify-center gap-4">
            <button
              onClick={() => setBillingCycle('monthly')}
              className={`px-6 py-2 rounded-lg font-medium transition-all ${
                billingCycle === 'monthly'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 border border-gray-300'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingCycle('yearly')}
              className={`px-6 py-2 rounded-lg font-medium transition-all ${
                billingCycle === 'yearly'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 border border-gray-300'
              }`}
            >
              Yearly
              <span className="ml-2 text-xs bg-green-100 text-green-800 px-2 py-1 rounded">Save 17%</span>
            </button>
          </div>
        </div>

        <PricingPlans billingCycle={billingCycle} />

        <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <Brain size={32} className="text-blue-600 mb-4" />
            <h3 className="text-lg font-bold text-gray-900 mb-2">AI-Powered</h3>
            <p className="text-gray-600 text-sm">Get intelligent task recommendations and adaptive durations based on your work patterns.</p>
          </div>

          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <Cloud size={32} className="text-cyan-600 mb-4" />
            <h3 className="text-lg font-bold text-gray-900 mb-2">Sync Everywhere</h3>
            <p className="text-gray-600 text-sm">Work seamlessly across all your devices with real-time cloud synchronization.</p>
          </div>

          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <TrendingUp size={32} className="text-green-600 mb-4" />
            <h3 className="text-lg font-bold text-gray-900 mb-2">Advanced Analytics</h3>
            <p className="text-gray-600 text-sm">Track your productivity with detailed insights and performance metrics.</p>
          </div>
        </div>

        <div className="mt-16 bg-white rounded-lg border border-gray-200 p-8 max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Frequently Asked Questions</h2>

          <div className="space-y-6">
            <div>
              <h3 className="font-bold text-gray-900 mb-2">Can I change my plan anytime?</h3>
              <p className="text-gray-600">Yes! You can upgrade or downgrade your subscription at any time. Changes take effect immediately.</p>
            </div>

            <div>
              <h3 className="font-bold text-gray-900 mb-2">What happens if I downgrade?</h3>
              <p className="text-gray-600">You'll lose access to Pro features, but all your data will remain intact and you can upgrade again anytime.</p>
            </div>

            <div>
              <h3 className="font-bold text-gray-900 mb-2">Do you offer refunds?</h3>
              <p className="text-gray-600">Yes, we offer a 30-day money-back guarantee. If you're not satisfied, we'll refund your subscription.</p>
            </div>

            <div>
              <h3 className="font-bold text-gray-900 mb-2">Is there a free trial?</h3>
              <p className="text-gray-600">You can use all Free features as long as you want. Start with Free and upgrade to Pro when you're ready.</p>
            </div>

            <div>
              <h3 className="font-bold text-gray-900 mb-2">What payment methods do you accept?</h3>
              <p className="text-gray-600">We accept all major credit cards through Stripe. Your payment information is always secure and encrypted.</p>
            </div>
          </div>
        </div>

        <div className="mt-12 text-center">
          <button
            onClick={() => setShowManager(true)}
            className="px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg font-bold hover:shadow-lg transition-all"
          >
            Manage Your Subscription
          </button>
        </div>

        {showManager && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
              <button
                onClick={() => setShowManager(false)}
                className="float-right text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </button>
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Subscription Manager</h2>
              <SubscriptionManager />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
