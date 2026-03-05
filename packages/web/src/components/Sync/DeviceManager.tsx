import { useState } from 'react';
import { Smartphone, Trash2, Star, Plus } from 'lucide-react';
import { useDeviceSync } from '../../hooks/useDeviceSync';

export function DeviceManager() {
  const { devices, primaryDevice, registerDevice, removeDevice, setPrimaryDevice, loading } = useDeviceSync();
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [newDeviceName, setNewDeviceName] = useState('');
  const [newDeviceType, setNewDeviceType] = useState<'web' | 'ios' | 'android'>('web');

  const handleRegister = async () => {
    if (!newDeviceName.trim()) return;

    await registerDevice(newDeviceName, newDeviceType);
    setNewDeviceName('');
    setShowRegisterForm(false);
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  const getDeviceIcon = (type: string) => {
    switch (type) {
      case 'ios':
        return '📱 iPhone';
      case 'android':
        return '🤖 Android';
      default:
        return '💻 Web';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-gray-900">Your Devices</h3>
        <button
          onClick={() => setShowRegisterForm(!showRegisterForm)}
          className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
        >
          <Plus size={16} />
          Add Device
        </button>
      </div>

      {showRegisterForm && (
        <div className="p-4 border border-blue-200 rounded-lg bg-blue-50">
          <div className="space-y-3">
            <input
              type="text"
              value={newDeviceName}
              onChange={(e) => setNewDeviceName(e.target.value)}
              placeholder="Device name (e.g., iPhone 14, MacBook Pro)"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />

            <select
              value={newDeviceType}
              onChange={(e) => setNewDeviceType(e.target.value as 'web' | 'ios' | 'android')}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="web">Web Browser</option>
              <option value="ios">iPhone/iPad</option>
              <option value="android">Android</option>
            </select>

            <div className="flex gap-2">
              <button
                onClick={handleRegister}
                disabled={loading || !newDeviceName.trim()}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {loading ? 'Registering...' : 'Register'}
              </button>
              <button
                onClick={() => setShowRegisterForm(false)}
                className="flex-1 px-4 py-2 bg-gray-200 text-gray-900 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {devices.length === 0 ? (
        <div className="p-4 text-center bg-gray-50 rounded-lg">
          <Smartphone size={32} className="mx-auto text-gray-300 mb-2" />
          <p className="text-gray-600">No devices registered yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {devices.map((device) => (
            <div
              key={device.id}
              className="p-4 border border-gray-200 rounded-lg hover:border-gray-300 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">{getDeviceIcon(device.device_type)}</span>
                    <h4 className="font-semibold text-gray-900">{device.device_name}</h4>
                    {device.is_primary && (
                      <div className="flex items-center gap-1 px-2 py-1 bg-yellow-100 rounded-full">
                        <Star size={12} className="text-yellow-600" />
                        <span className="text-xs font-medium text-yellow-700">Primary</span>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-gray-500">Last seen: {formatTime(device.last_seen_at)}</p>
                </div>

                <div className="flex gap-2">
                  {!device.is_primary && (
                    <button
                      onClick={() => setPrimaryDevice(device.id)}
                      disabled={loading}
                      className="flex items-center gap-1 px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 transition-colors"
                    >
                      <Star size={14} />
                      Set Primary
                    </button>
                  )}

                  <button
                    onClick={() => removeDevice(device.device_id)}
                    disabled={loading}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50 transition-colors"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
