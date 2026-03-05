import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export function useOfflineQueue() {
  const { user } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchPendingCount = async () => {
    if (!user) {
      setPendingCount(0);
      return;
    }

    try {
      const { count, error } = await supabase
        .from('offline_queue')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('synced', false);

      if (error) throw error;
      setPendingCount(count || 0);
    } catch (error) {
      console.error('Error fetching pending count:', error);
      setPendingCount(0);
    }
  };

  useEffect(() => {
    fetchPendingCount();

    const interval = setInterval(() => {
      fetchPendingCount();
    }, 10000);

    return () => clearInterval(interval);
  }, [user]);

  const refresh = async () => {
    setLoading(true);
    await fetchPendingCount();
    setLoading(false);
  };

  return { pendingCount, loading, refresh };
}
