import { useState, useCallback } from 'react';
import { autoDecompositionService, AutoDecompositionResult } from '../services/AutoDecompositionService';
import { useAuth } from '../contexts/AuthContext';

export function useAutoDecompositionFlow() {
  const { user } = useAuth();
  const [isDecomposing, setIsDecomposing] = useState(false);
  const [decompositionProgress, setDecompositionProgress] = useState(0);
  const [decompositionResult, setDecompositionResult] = useState<AutoDecompositionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [steps, setSteps] = useState<Array<{ name: string; completed: boolean }>>([
    { name: 'Analyzing goal', completed: false },
    { name: 'Generating subtasks', completed: false },
    { name: 'Optimizing for Pomodoro', completed: false },
    { name: 'Detecting dependencies', completed: false },
    { name: 'Validating quality', completed: false },
  ]);

  const startAutoDecomposition = useCallback(
    async (goal: string, goalId: string, deadline?: Date) => {
      if (!user) {
        setError('User not authenticated');
        return null;
      }

      setIsDecomposing(true);
      setError(null);
      setDecompositionProgress(0);
      setSteps((prevSteps) => prevSteps.map((s) => ({ ...s, completed: false })));

      try {
        const updateProgress = (index: number) => {
          setSteps((prevSteps) => {
            const newSteps = [...prevSteps];
            newSteps[index].completed = true;
            return newSteps;
          });
          setDecompositionProgress(((index + 1) / 5) * 100);
        };

        updateProgress(0);
        await new Promise((r) => setTimeout(r, 300));

        updateProgress(1);
        const result = await autoDecompositionService.performAutoDecomposition(
          {
            userId: user.id,
            goal,
            deadline,
            workStyle: 'steady',
          },
          goalId
        );
        await new Promise((r) => setTimeout(r, 300));

        updateProgress(2);
        await new Promise((r) => setTimeout(r, 200));

        updateProgress(3);
        await new Promise((r) => setTimeout(r, 200));

        updateProgress(4);
        await autoDecompositionService.storeDecomposition(goalId, user.id, result);

        setDecompositionResult(result);
        setDecompositionProgress(100);

        return result;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Decomposition failed';
        setError(errorMessage);
        console.error('Decomposition error:', err);
        return null;
      } finally {
        setIsDecomposing(false);
      }
    },
    [user]
  );

  const resetDecomposition = useCallback(() => {
    setIsDecomposing(false);
    setDecompositionProgress(0);
    setDecompositionResult(null);
    setError(null);
    setSteps((prevSteps) => prevSteps.map((s) => ({ ...s, completed: false })));
  }, []);

  return {
    isDecomposing,
    decompositionProgress,
    decompositionResult,
    error,
    steps,
    startAutoDecomposition,
    resetDecomposition,
  };
}
