import { useState, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { conflictDetectionService, ConflictAnalysis, ScheduleConflict } from '../services/ConflictDetectionService';

export function useConflictDetection() {
  const { user } = useAuth();
  const [analysis, setAnalysis] = useState<ConflictAnalysis | null>(null);
  const [conflicts, setConflicts] = useState<ScheduleConflict[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scanConflicts = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const result = await conflictDetectionService.detectConflicts(user.id);
      setAnalysis(result);
      setConflicts(result.conflicts);
    } catch (err) {
      setError('Failed to scan for conflicts');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadExistingConflicts = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await conflictDetectionService.getUnresolvedConflicts(user.id);
      setConflicts(data);
    } catch (err) {
      setError('Failed to load conflicts');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const resolveConflict = useCallback(async (conflictId: string, notes?: string) => {
    await conflictDetectionService.resolveConflict(conflictId, notes);
    setConflicts(prev => prev.filter(c => c.id !== conflictId));
  }, []);

  const dismissAll = useCallback(async () => {
    if (!user) return;
    await conflictDetectionService.dismissAll(user.id);
    setConflicts([]);
    setAnalysis(null);
  }, [user]);

  return {
    analysis,
    conflicts,
    loading,
    error,
    scanConflicts,
    loadExistingConflicts,
    resolveConflict,
    dismissAll,
  };
}
