import { useState, useEffect } from 'react';
import { Save, Crown, Plus, X, Lock, Wifi, WifiOff, RefreshCw, Smartphone, AlertCircle } from 'lucide-react';
import { supabase, UserSettings } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscriptionTier } from '../../hooks/useSubscriptionTier';
import { subscriptionService } from '../../services/SubscriptionService';
import { focusService } from '../../services/FocusService';
import { useSyncServiceStatus } from '../../hooks/useSyncedState';
import { useOfflineQueue } from '../../hooks/useOfflineQueue';
import { strictFocusDBService } from '../../services/StrictFocusDBService';
import { TimerPresets } from './TimerPresets';
import { StrictFocusStats } from './StrictFocusStats';

export function Settings() {
  const { user } = useAuth();
  const { isPro } = useSubscriptionTier();
  const { isOnline, deviceId, lastSyncTime, isSyncing, manualSync } = useSyncServiceStatus();
  const { pendingCount, refresh: refreshPendingCount } = useOfflineQueue();
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [upgradeLoading, setUpgradeLoading] = useState(false);
  const [strictModeSettings, setStrictModeSettings] = useState(focusService.getStrictModeSettings());
  const [newBlockedSite, setNewBlockedSite] = useState('');

  useEffect(() => {
    if (user) {
      loadSettings();
    }
  }, [user]);

  const loadSettings = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Error loading settings:', error);
      return;
    }

    if (data) {
      setSettings(data);
    }
  };

  const validateSettings = (): string | null => {
    if (!settings) return null;
    const focusMin = Math.floor(settings.timer_focus_duration / 60);
    const shortMin = Math.floor(settings.timer_short_break_duration / 60);
    const longMin = Math.floor(settings.timer_long_break_duration / 60);
    if (focusMin < 1 || focusMin > 120) return 'Focus duration must be between 1 and 120 minutes';
    if (shortMin < 1 || shortMin > 30) return 'Short break must be between 1 and 30 minutes';
    if (longMin < 1 || longMin > 60) return 'Long break must be between 1 and 60 minutes';
    if (settings.daily_goal_sessions < 1 || settings.daily_goal_sessions > 20) return 'Daily goal must be between 1 and 20 sessions';
    return null;
  };

  const saveSettings = async () => {
    if (!user || !settings) return;

    const validationError = validateSettings();
    if (validationError) {
      setSaveError(validationError);
      return;
    }

    setSaving(true);
    setSaved(false);
    setSaveError(null);

    try {
      const { error: settingsError } = await supabase
        .from('user_settings')
        .update({
          timer_focus_duration: settings.timer_focus_duration,
          timer_short_break_duration: settings.timer_short_break_duration,
          timer_long_break_duration: settings.timer_long_break_duration,
          grace_period_seconds: settings.grace_period_seconds,
          notifications_enabled: settings.notifications_enabled,
          daily_goal_sessions: settings.daily_goal_sessions,
          theme: settings.theme,
        })
        .eq('user_id', user.id);

      if (settingsError) {
        setSaveError('Failed to save settings. Please try again.');
        return;
      }

      if (isPro) {
        const { error: strictError } = await strictFocusDBService.updateUserStrictSettings(user.id, {
          strict_focus_enabled: strictModeSettings.enabled,
          strict_focus_grace_period_seconds: strictModeSettings.gracePeriodSeconds,
          strict_focus_penalty_seconds: strictModeSettings.penaltySeconds,
          strict_focus_blocked_domains: strictModeSettings.blockedWebsites,
          strict_focus_allow_emergency_exit: strictModeSettings.allowEmergencyExit,
        });

        if (strictError) {
          console.error('Error saving strict focus settings:', strictError);
        }
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleUpgradeClick = async () => {
    if (!user) return;
    setUpgradeLoading(true);
    try {
      const priceId = import.meta.env.VITE_STRIPE_PRICE_ID || 'price_pro_monthly';
      const url = await subscriptionService.getStripeCheckoutUrl(user.id, priceId);
      window.location.href = url;
    } catch (error) {
      console.error('Error initiating upgrade:', error);
      alert('Failed to start upgrade process. Please try again.');
    } finally {
      setUpgradeLoading(false);
    }
  };

  const updateStrictModeSetting = (updates: Partial<typeof strictModeSettings>) => {
    const newSettings = { ...strictModeSettings, ...updates };
    setStrictModeSettings(newSettings);
    focusService.updateStrictModeSettings(newSettings);
  };

  const addBlockedSite = () => {
    if (!newBlockedSite.trim()) return;
    const domain = newBlockedSite.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (!strictModeSettings.blockedWebsites.includes(domain)) {
      updateStrictModeSetting({
        blockedWebsites: [...strictModeSettings.blockedWebsites, domain]
      });
    }
    setNewBlockedSite('');
  };

  const removeBlockedSite = (site: string) => {
    updateStrictModeSetting({
      blockedWebsites: strictModeSettings.blockedWebsites.filter(s => s !== site)
    });
  };

  const handleManualSync = async () => {
    await manualSync();
    await refreshPendingCount();
  };

  const getTimeSinceSync = (syncTime: Date | null): string => {
    if (!syncTime) return 'Never';

    const now = new Date();
    const diff = Math.floor((now.getTime() - syncTime.getTime()) / 1000);

    if (diff < 10) return 'Just now';
    if (diff < 60) return `${diff} seconds ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)} minutes ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
    return `${Math.floor(diff / 86400)} days ago`;
  };

  if (!settings) {
    return <div className="max-w-2xl mx-auto p-6">Loading...</div>;
  }

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Settings</h2>

      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-6">
        {!isPro && (
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-6">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <Crown size={24} className="text-amber-600 flex-shrink-0 mt-1" />
                <div>
                  <h3 className="font-bold text-gray-900 mb-1">Upgrade to Pro</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Unlock AI-powered adaptive durations, auto-decomposition, strict focus mode, and more.
                  </p>
                  <button
                    onClick={handleUpgradeClick}
                    disabled={upgradeLoading}
                    className="inline-flex items-center gap-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-2 px-4 rounded-lg transition-colors"
                  >
                    <Crown size={18} />
                    {upgradeLoading ? 'Processing...' : 'Upgrade Now'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {isPro && (
          <div className="bg-gradient-to-r from-blue-50 to-cyan-50 border border-blue-200 rounded-xl p-6">
            <div className="flex items-center gap-2">
              <Crown size={20} className="text-blue-600" />
              <span className="font-bold text-gray-900">Pro Member</span>
              <span className="text-sm text-gray-600">All features unlocked</span>
            </div>
          </div>
        )}

        <div>
          <h3 className="text-lg font-bold text-gray-900 mb-4">Timer Settings</h3>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Focus Duration (minutes)
              </label>
              <input
                type="number"
                min="1"
                max="120"
                value={Math.floor(settings.timer_focus_duration / 60)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    timer_focus_duration: parseInt(e.target.value) * 60,
                  })
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Short Break Duration (minutes)
              </label>
              <input
                type="number"
                min="1"
                max="30"
                value={Math.floor(settings.timer_short_break_duration / 60)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    timer_short_break_duration: parseInt(e.target.value) * 60,
                  })
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Long Break Duration (minutes)
              </label>
              <input
                type="number"
                min="1"
                max="60"
                value={Math.floor(settings.timer_long_break_duration / 60)}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    timer_long_break_duration: parseInt(e.target.value) * 60,
                  })
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Grace Period (seconds)
              </label>
              <input
                type="number"
                min="0"
                max="60"
                value={settings.grace_period_seconds}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    grace_period_seconds: parseInt(e.target.value),
                  })
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="mt-1 text-sm text-gray-500">
                Time allowed before auto-pausing when you leave the app
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-200 pt-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Goals</h3>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Daily Session Goal
            </label>
            <input
              type="number"
              min="1"
              max="20"
              value={settings.daily_goal_sessions}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  daily_goal_sessions: parseInt(e.target.value),
                })
              }
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="mt-1 text-sm text-gray-500">
              Number of focus sessions you aim to complete each day
            </p>
          </div>
        </div>

        <div className="border-t border-gray-200 pt-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Preferences</h3>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-900">Notifications</p>
              <p className="text-sm text-gray-500">Get reminders and session alerts</p>
            </div>
            <button
              onClick={() =>
                setSettings({
                  ...settings,
                  notifications_enabled: !settings.notifications_enabled,
                })
              }
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.notifications_enabled ? 'bg-blue-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.notifications_enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="border-t border-gray-200 pt-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-gray-900">Strict Focus Mode</h3>
              {!isPro && <Lock size={16} className="text-amber-600" />}
            </div>
          </div>

          {!isPro ? (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <p className="text-sm text-gray-700 mb-3">
                Strict Focus Mode is a Pro feature. Upgrade to enable website blocking, tab switch warnings, and focus penalties.
              </p>
              <button
                onClick={handleUpgradeClick}
                className="text-sm text-amber-700 font-medium hover:text-amber-800"
              >
                Upgrade to Pro →
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">Enable Strict Mode</p>
                  <p className="text-sm text-gray-500">Enforce focus with penalties for distractions</p>
                </div>
                <button
                  onClick={() => updateStrictModeSetting({ enabled: !strictModeSettings.enabled })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    strictModeSettings.enabled ? 'bg-blue-600' : 'bg-gray-200'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      strictModeSettings.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {strictModeSettings.enabled && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Grace Period (seconds)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={strictModeSettings.gracePeriodSeconds}
                      onChange={(e) => updateStrictModeSetting({ gracePeriodSeconds: parseInt(e.target.value) || 0 })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <p className="mt-1 text-sm text-gray-500">
                      Time allowed before penalty when switching tabs
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Penalty Duration (seconds)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="300"
                      value={strictModeSettings.penaltySeconds}
                      onChange={(e) => updateStrictModeSetting({ penaltySeconds: parseInt(e.target.value) || 0 })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <p className="mt-1 text-sm text-gray-500">
                      Time deducted from session for violations
                    </p>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-gray-900">Allow Emergency Exit</p>
                      <p className="text-sm text-gray-500">Permit leaving during focus sessions</p>
                    </div>
                    <button
                      onClick={() => updateStrictModeSetting({ allowEmergencyExit: !strictModeSettings.allowEmergencyExit })}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        strictModeSettings.allowEmergencyExit ? 'bg-blue-600' : 'bg-gray-200'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          strictModeSettings.allowEmergencyExit ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Blocked Websites
                    </label>
                    <div className="flex gap-2 mb-3">
                      <input
                        type="text"
                        value={newBlockedSite}
                        onChange={(e) => setNewBlockedSite(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && addBlockedSite()}
                        placeholder="e.g., youtube.com"
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      <button
                        onClick={addBlockedSite}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        <Plus size={18} />
                        Add
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {strictModeSettings.blockedWebsites.map((site) => (
                        <div
                          key={site}
                          className="flex items-center gap-2 bg-gray-100 px-3 py-1.5 rounded-lg"
                        >
                          <span className="text-sm text-gray-700">{site}</span>
                          <button
                            onClick={() => removeBlockedSite(site)}
                            className="text-gray-500 hover:text-red-600 transition-colors"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2 text-sm text-gray-500">
                      Note: Web browsers can only warn about blocked sites. Full blocking requires desktop app.
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {isPro && strictModeSettings.enabled && (
          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Focus Statistics</h3>
            <StrictFocusStats />
          </div>
        )}

        <div className="border-t border-gray-200 pt-6 space-y-3">
          {saveError && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle size={16} className="text-red-500 flex-shrink-0" />
              <p className="text-sm text-red-700">{saveError}</p>
            </div>
          )}
          <button
            onClick={saveSettings}
            disabled={saving}
            className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Save size={20} />
            {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Settings'}
          </button>
        </div>

        <div className="border-t border-gray-200 pt-6">
          <TimerPresets />
        </div>

        <div className="border-t border-gray-200 pt-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Cloud Sync Status</h3>

          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  {isOnline ? (
                    <Wifi size={18} className="text-green-600" />
                  ) : (
                    <WifiOff size={18} className="text-red-600" />
                  )}
                  <span className="text-sm font-medium text-gray-700">Connection Status</span>
                </div>
                <p className={`text-lg font-bold ${isOnline ? 'text-green-600' : 'text-red-600'}`}>
                  {isOnline ? 'Online' : 'Offline'}
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <RefreshCw size={18} className="text-blue-600" />
                  <span className="text-sm font-medium text-gray-700">Last Synced</span>
                </div>
                <p className="text-lg font-bold text-gray-900">
                  {getTimeSinceSync(lastSyncTime)}
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Save size={18} className="text-amber-600" />
                  <span className="text-sm font-medium text-gray-700">Pending Changes</span>
                </div>
                <p className="text-lg font-bold text-gray-900">
                  {pendingCount} {pendingCount === 1 ? 'item' : 'items'}
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Smartphone size={18} className="text-blue-600" />
                  <span className="text-sm font-medium text-gray-700">Device ID</span>
                </div>
                <p className="text-xs font-mono text-gray-900 truncate" title={deviceId}>
                  {deviceId}
                </p>
              </div>
            </div>

            <button
              onClick={handleManualSync}
              disabled={isSyncing || !isOnline}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <RefreshCw size={18} className={isSyncing ? 'animate-spin' : ''} />
              {isSyncing ? 'Syncing...' : 'Sync Now'}
            </button>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-gray-700">
                <strong>About Cloud Sync:</strong> All your tasks, sessions, and settings are automatically
                synchronized across devices. Changes made on one device will appear on others within seconds
                when online. If you're offline, changes are queued and synced when your connection is restored.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
