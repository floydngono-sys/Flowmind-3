import { Lock, Zap } from 'lucide-react';
import { UpgradePrompt } from './UpgradePrompt';

interface FeatureLockedProps {
  feature: string;
  description?: string;
  showUpgradePrompt?: boolean;
  children?: React.ReactNode;
}

export function FeatureLocked({
  feature,
  description,
  showUpgradePrompt = true,
  children,
}: FeatureLockedProps) {
  return (
    <div className="relative">
      {children && (
        <div className="opacity-50 pointer-events-none select-none blur-sm">
          {children}
        </div>
      )}

      <div className="absolute inset-0 flex items-center justify-center bg-black/5 rounded-lg backdrop-blur-xs">
        <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm text-center">
          <div className="mb-4 inline-block p-3 bg-blue-100 rounded-full">
            <Lock size={28} className="text-blue-600" />
          </div>

          <h3 className="text-lg font-bold text-gray-900 mb-2">{feature}</h3>

          {description && <p className="text-gray-600 text-sm mb-4">{description}</p>}

          {showUpgradePrompt && (
            <div className="mt-6 flex flex-col gap-3">
              <button className="px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-lg font-bold hover:shadow-lg transition-all flex items-center justify-center gap-2">
                <Zap size={16} />
                Upgrade to Pro
              </button>
              <p className="text-xs text-gray-500">Get unlimited access to all Pro features</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface FreePlanLimitProps {
  feature: string;
  limit: number;
  current: number;
  resetDate?: Date;
}

export function FreePlanLimit({ feature, limit, current, resetDate }: FreePlanLimitProps) {
  const remaining = Math.max(0, limit - current);
  const percentage = Math.round((current / limit) * 100);
  const isLimitReached = current >= limit;

  return (
    <div className={`border rounded-lg p-4 ${isLimitReached ? 'border-orange-200 bg-orange-50' : 'border-blue-200 bg-blue-50'}`}>
      <div className="flex items-start justify-between mb-2">
        <p className="font-medium text-gray-900">{feature}</p>
        <span className={`text-sm font-bold ${isLimitReached ? 'text-orange-600' : 'text-blue-600'}`}>
          {current}/{limit}
        </span>
      </div>

      <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden mb-2">
        <div
          className={`h-full transition-all ${isLimitReached ? 'bg-orange-500' : 'bg-blue-500'}`}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>

      <p className={`text-xs ${isLimitReached ? 'text-orange-700' : 'text-blue-700'}`}>
        {isLimitReached ? (
          <>
            Limit reached. Upgrade to Pro for unlimited access.
            {resetDate && <span className="block mt-1">Resets {resetDate.toLocaleDateString()}</span>}
          </>
        ) : (
          <>
            {remaining} of {limit} remaining
            {resetDate && <span className="block mt-1">Resets {resetDate.toLocaleDateString()}</span>}
          </>
        )}
      </p>
    </div>
  );
}
