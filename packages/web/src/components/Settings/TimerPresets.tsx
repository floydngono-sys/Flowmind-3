import { useState, useEffect } from 'react';
import { Plus, Check, X, Crown, Lock } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscriptionTier } from '../../hooks/useSubscriptionTier';

type Preset = {
  id: string;
  name: string;
  focus_duration: number;
  short_break_duration: number;
  long_break_duration: number;
  is_active: boolean;
};

export function TimerPresets() {
  const { user } = useAuth();
  const { tier, isPro, features } = useSubscriptionTier();
  const [presets, setPresets] = useState<Preset[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newPreset, setNewPreset] = useState({
    name: '',
    focus: 25,
    shortBreak: 5,
    longBreak: 15,
  });

  const maxPresets = features?.maxTimerPresets || 3;

  useEffect(() => {
    if (user) {
      loadPresets();
    }
  }, [user]);

  const loadPresets = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('timer_presets')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error loading presets:', error);
      return;
    }

    setPresets(data || []);
  };

  const addPreset = async () => {
    if (!user || !newPreset.name.trim()) return;

    if (presets.length >= maxPresets) {
      alert(`Maximum ${maxPresets} presets allowed for ${tier === 'free' ? 'Free' : 'Pro'} tier. ${tier === 'free' ? 'Upgrade to Pro for unlimited presets.' : ''}`);
      return;
    }

    const { error } = await supabase
      .from('timer_presets')
      .insert({
        user_id: user.id,
        name: newPreset.name.trim(),
        focus_duration: newPreset.focus * 60,
        short_break_duration: newPreset.shortBreak * 60,
        long_break_duration: newPreset.longBreak * 60,
        is_active: false,
      });

    if (error) {
      console.error('Error adding preset:', error);
      return;
    }

    setNewPreset({ name: '', focus: 25, shortBreak: 5, longBreak: 15 });
    setShowAdd(false);
    loadPresets();
  };

  const activatePreset = async (presetId: string) => {
    if (!user) return;

    await supabase
      .from('timer_presets')
      .update({ is_active: false })
      .eq('user_id', user.id);

    await supabase
      .from('timer_presets')
      .update({ is_active: true })
      .eq('id', presetId);

    const preset = presets.find((p) => p.id === presetId);
    if (preset) {
      await supabase
        .from('user_settings')
        .update({
          timer_focus_duration: preset.focus_duration,
          timer_short_break_duration: preset.short_break_duration,
          timer_long_break_duration: preset.long_break_duration,
        })
        .eq('user_id', user.id);
    }

    loadPresets();
  };

  const deletePreset = async (presetId: string) => {
    await supabase
      .from('timer_presets')
      .delete()
      .eq('id', presetId);

    loadPresets();
  };

  const canAddMore = presets.length < maxPresets;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-bold text-gray-900">Timer Presets</h3>
          {!isPro && <Lock size={16} className="text-amber-600" />}
        </div>
        {canAddMore && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            <Plus size={16} />
            Add Preset
          </button>
        )}
      </div>

      {!canAddMore && !isPro && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
          <div className="flex items-start gap-2">
            <Crown size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-gray-700">
                You've reached the limit of {maxPresets} presets on the Free plan. Upgrade to Pro for unlimited presets.
              </p>
            </div>
          </div>
        </div>
      )}

      {showAdd && (
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg space-y-3">
          <input
            type="text"
            value={newPreset.name}
            onChange={(e) => setNewPreset({ ...newPreset, name: e.target.value })}
            placeholder="Preset name (e.g., Deep Work)"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Focus (min)</label>
              <input
                type="number"
                min="1"
                max="120"
                value={newPreset.focus}
                onChange={(e) => setNewPreset({ ...newPreset, focus: parseInt(e.target.value) || 25 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Short (min)</label>
              <input
                type="number"
                min="1"
                max="30"
                value={newPreset.shortBreak}
                onChange={(e) => setNewPreset({ ...newPreset, shortBreak: parseInt(e.target.value) || 5 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Long (min)</label>
              <input
                type="number"
                min="1"
                max="60"
                value={newPreset.longBreak}
                onChange={(e) => setNewPreset({ ...newPreset, longBreak: parseInt(e.target.value) || 15 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={addPreset}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              Save
            </button>
            <button
              onClick={() => {
                setShowAdd(false);
                setNewPreset({ name: '', focus: 25, shortBreak: 5, longBreak: 15 });
              }}
              className="px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="mb-3 text-sm text-gray-600">
        {presets.length} / {isPro ? '∞' : maxPresets} presets used
      </div>

      <div className="space-y-2">
        {presets.length === 0 ? (
          <p className="text-center py-8 text-gray-500 text-sm">
            No presets yet. Create one to quickly switch between different timer configurations.
          </p>
        ) : (
          presets.map((preset) => (
            <div
              key={preset.id}
              className={`flex items-center gap-3 p-4 rounded-lg border-2 transition-all ${
                preset.is_active
                  ? 'border-blue-600 bg-blue-50'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <button
                onClick={() => activatePreset(preset.id)}
                className={`flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                  preset.is_active
                    ? 'border-blue-600 bg-blue-600'
                    : 'border-gray-300 hover:border-blue-600'
                }`}
              >
                {preset.is_active && <Check size={16} className="text-white" />}
              </button>
              <div className="flex-1">
                <p className="font-medium text-gray-900">{preset.name}</p>
                <p className="text-sm text-gray-600">
                  {Math.floor(preset.focus_duration / 60)}m ·{' '}
                  {Math.floor(preset.short_break_duration / 60)}m ·{' '}
                  {Math.floor(preset.long_break_duration / 60)}m
                </p>
              </div>
              <button
                onClick={() => deletePreset(preset.id)}
                className="p-2 text-gray-400 hover:text-red-600 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
