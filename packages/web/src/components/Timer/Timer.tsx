import { useState, useEffect, useRef, useCallback } from 'react';
import { Play, RotateCcw, SkipForward, Plus, RefreshCw, Sparkles, Coffee, Pause } from 'lucide-react';
import { supabase, Session, UserSettings } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useFeatureGate } from '../../hooks/useFeatureGate';
import { useAdaptiveDuration } from '../../hooks/useAdaptiveDuration';
import { focusService } from '../../services/FocusService';
import { goalProgressService } from '../../services/GoalProgressService';
import { SessionReflectionModal } from './SessionReflectionModal';
import { TimerExpirationModal } from './TimerExpirationModal';

type TimerMode = 'focus' | 'break';
type TimerRunState = 'idle' | 'running' | 'paused' | 'grace';

interface TimerProps {
  activeTask?: { id: string; title: string; duration: number; remainingSeconds?: number } | null;
  onTaskComplete?: () => void;
  goalPlanningStateId?: string | null;
  onGoalProgress?: () => void;
}

interface PersistedTimerState {
  runState: TimerRunState;
  mode: TimerMode;
  endTime: number;
  sessionType: 'focus' | 'short_break' | 'long_break';
  currentSessionId: string | null;
  startTime: number;
  savedFocusTimeLeft: number;
}

export function Timer({ activeTask, onTaskComplete, goalPlanningStateId, onGoalProgress }: TimerProps) {
  const { user } = useAuth();
  const { hasAccess: strictFocusModeEnabled } = useFeatureGate('strictFocusMode');
  const { suggestion: adaptiveSuggestion, isProUser } = useAdaptiveDuration(activeTask?.title);

  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [timeLeft, setTimeLeft] = useState(1500);
  const [runState, setRunState] = useState<TimerRunState>('idle');
  const [mode, setMode] = useState<TimerMode>('focus');
  const [sessionType, setSessionType] = useState<'focus' | 'short_break' | 'long_break'>('focus');
  const [currentSession, setCurrentSession] = useState<Session | null>(null);
  const [graceTimeLeft, setGraceTimeLeft] = useState(15);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);
  const [showReflection, setShowReflection] = useState(false);
  const [showExpirationModal, setShowExpirationModal] = useState(false);
  const [hasRestoredTimer, setHasRestoredTimer] = useState(false);
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);
  const [violationWarning, setViolationWarning] = useState<string | null>(null);
  const [showBreakMenu, setShowBreakMenu] = useState(false);

  const intervalRef = useRef<number>();
  const graceIntervalRef = useRef<number>();
  const startTimeRef = useRef<number>(0);
  const endTimeRef = useRef<number>(0);
  const savedFocusTimeLeftRef = useRef<number>(0);
  const savedFocusSessionRef = useRef<Session | null>(null);

  useEffect(() => {
    if (user && !hasRestoredTimer) {
      synchronousRestore();
      loadSettings();
      loadSessionsCount();
      asyncRestoreSession();
      setHasRestoredTimer(true);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`user_settings:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'user_settings',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          setSettings(payload.new as UserSettings);
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [user]);

  const handleTimerExpired = () => {
    clearInterval(intervalRef.current);
    setTimeLeft(0);
  };

  const synchronousRestore = () => {
    if (!user) return;

    const stored = localStorage.getItem(`timer_state_${user.id}`);
    if (!stored) return;

    try {
      const stateData: PersistedTimerState = JSON.parse(stored);

      if (stateData.runState === 'running' && stateData.endTime > Date.now()) {
        const remaining = Math.max(0, Math.ceil((stateData.endTime - Date.now()) / 1000));

        endTimeRef.current = stateData.endTime;
        startTimeRef.current = stateData.startTime;
        savedFocusTimeLeftRef.current = stateData.savedFocusTimeLeft || 0;
        setRunState('running');
        setMode(stateData.mode || (stateData.sessionType === 'focus' ? 'focus' : 'break'));
        setSessionType(stateData.sessionType);
        setTimeLeft(remaining);

        intervalRef.current = window.setInterval(() => {
          const now = Date.now();
          const timeRemaining = Math.max(0, Math.ceil((endTimeRef.current - now) / 1000));
          setTimeLeft(timeRemaining);

          if (timeRemaining <= 0) {
            clearInterval(intervalRef.current);
          }
        }, 100);
      } else {
        localStorage.removeItem(`timer_state_${user.id}`);
      }
    } catch (error) {
      console.error('Error restoring timer state:', error);
      localStorage.removeItem(`timer_state_${user.id}`);
    }
  };

  const asyncRestoreSession = async () => {
    if (!user) return;

    const stored = localStorage.getItem(`timer_state_${user.id}`);
    if (!stored) return;

    try {
      const stateData: PersistedTimerState = JSON.parse(stored);

      if (stateData.runState === 'running' && stateData.currentSessionId) {
        const { data: session } = await supabase
          .from('sessions')
          .select('*')
          .eq('id', stateData.currentSessionId)
          .maybeSingle();

        if (session) {
          if (stateData.mode === 'focus' || stateData.sessionType === 'focus') {
            setCurrentSession(session);
          } else {
            savedFocusSessionRef.current = session;
          }
        }
      }
    } catch (error) {
      console.error('Error restoring session:', error);
    }
  };

  useEffect(() => {
    return () => {
      clearInterval(intervalRef.current);
      clearInterval(graceIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showBreakMenu) return;

    const handleClickAway = (event: MouseEvent) => {
      const breakMenuElement = document.querySelector('[data-break-menu]');
      if (breakMenuElement && !breakMenuElement.contains(event.target as Node)) {
        setShowBreakMenu(false);
      }
    };

    document.addEventListener('click', handleClickAway);
    return () => document.removeEventListener('click', handleClickAway);
  }, [showBreakMenu]);

  useEffect(() => {
    if (strictFocusModeEnabled && runState === 'running' && sessionType === 'focus' && user && currentSession) {
      focusService.setCurrentSessionId(currentSession.id);
      focusService.setViolationCallback(async (violation) => {
        const penaltySeconds = focusService.getStrictModeSettings().penaltySeconds;
        setViolationWarning(`Focus violation! ${penaltySeconds}s penalty applied.`);

        endTimeRef.current = Math.max(endTimeRef.current - (penaltySeconds * 1000), Date.now());

        try {
          await focusService.persistViolationToDatabase(user.id, violation);
        } catch (error) {
          console.error('Failed to persist violation:', error);
        }

        setTimeout(() => setViolationWarning(null), 3000);
      });
    } else {
      focusService.clearViolationCallback();
    }

    return () => {
      focusService.clearViolationCallback();
    };
  }, [strictFocusModeEnabled, runState, sessionType, user, currentSession]);

  useEffect(() => {
    if (settings && !activeTask && sessionType === 'focus' && runState === 'idle' && !hasRestoredTimer) {
      setTimeLeft(settings.timer_focus_duration);
    }
  }, [settings, hasRestoredTimer]);

  useEffect(() => {
    if (activeTask && !hasRestoredTimer) {
      clearInterval(intervalRef.current);
      clearInterval(graceIntervalRef.current);
      setRunState('idle');
      setMode('focus');
      setSessionType('focus');
      const initialTime = activeTask.remainingSeconds || activeTask.duration;
      setTimeLeft(initialTime);
      setCurrentSession(null);
    }
  }, [activeTask, hasRestoredTimer]);


  const persistTimerState = useCallback((
    currentRunState: TimerRunState,
    currentMode: TimerMode,
    currentSessionType: 'focus' | 'short_break' | 'long_break',
    sessionId: string | null
  ) => {
    if (!user) return;

    const stateData: PersistedTimerState = {
      runState: currentRunState,
      mode: currentMode,
      endTime: endTimeRef.current,
      sessionType: currentSessionType,
      currentSessionId: sessionId,
      startTime: startTimeRef.current,
      savedFocusTimeLeft: savedFocusTimeLeftRef.current,
    };

    localStorage.setItem(`timer_state_${user.id}`, JSON.stringify(stateData));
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

  const loadSessionsCount = async () => {
    if (!user) return;

    const today = new Date().toISOString().split('T')[0];
    const { count } = await supabase
      .from('sessions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('completed', true)
      .eq('type', 'focus')
      .gte('created_at', today);

    setSessionsCompleted(count || 0);
  };

  const startFocusTimer = async (focusTimeLeft: number, existingSession?: Session | null) => {
    if (!user || !settings) return;

    let session = existingSession || null;

    if (!session) {
      const sessionData: any = {
        user_id: user.id,
        type: 'focus',
        planned_duration: focusTimeLeft,
        start_time: new Date().toISOString(),
      };

      if (activeTask) {
        sessionData.task_id = activeTask.id;
        await supabase
          .from('tasks')
          .update({ status: 'started', in_progress: true })
          .eq('id', activeTask.id);
      }

      const { data, error } = await supabase
        .from('sessions')
        .insert(sessionData)
        .select()
        .single();

      if (error) {
        console.error('Error creating session:', error);
        return;
      }

      session = data;
    } else {
      if (activeTask) {
        await supabase
          .from('tasks')
          .update({ status: 'started', in_progress: true })
          .eq('id', activeTask.id);
      }
    }

    setCurrentSession(session);
    setMode('focus');
    setSessionType('focus');
    startTimeRef.current = Date.now();
    endTimeRef.current = Date.now() + (focusTimeLeft * 1000);

    await loadSessionsCount();

    if (strictFocusModeEnabled) {
      await focusService.enableStrictFocusMode('strict');
      focusService.muteAllSounds();
    }

    setRunState('running');
    setTimeLeft(focusTimeLeft);

    persistTimerState('running', 'focus', 'focus', session?.id || null);

    clearInterval(intervalRef.current);
    intervalRef.current = window.setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - now) / 1000));
      setTimeLeft(remaining);

      if (remaining <= 0) {
        clearInterval(intervalRef.current);
        completeCurrentPhase();
      }
    }, 100);
  };

  const startTimer = async () => {
    if (!user || !settings) return;

    if (runState === 'idle') {
      const focusTimeLeft = timeLeft || settings.timer_focus_duration || 1500;
      await startFocusTimer(focusTimeLeft, null);
    }
  };

  const resumeFromBreak = async () => {
    if (!user || !settings) return;

    clearInterval(intervalRef.current);
    clearInterval(graceIntervalRef.current);

    const focusTimeLeft = savedFocusTimeLeftRef.current > 0
      ? savedFocusTimeLeftRef.current
      : (settings.timer_focus_duration || 1500);

    savedFocusTimeLeftRef.current = 0;

    await startFocusTimer(focusTimeLeft, savedFocusSessionRef.current);
    savedFocusSessionRef.current = null;
  };

  const resumeFromReflection = useCallback(() => {
    if (!user || !settings) return;

    clearInterval(intervalRef.current);
    clearInterval(graceIntervalRef.current);

    const now = Date.now();
    endTimeRef.current = now + (timeLeft * 1000);
    startTimeRef.current = now;

    setRunState('running');

    if (strictFocusModeEnabled) {
      focusService.enableStrictFocusMode('strict');
      focusService.muteAllSounds();
    }

    persistTimerState('running', 'focus', 'focus', currentSession?.id || null);

    intervalRef.current = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setTimeLeft(remaining);

      if (remaining <= 0) {
        clearInterval(intervalRef.current);
        completeCurrentPhase();
      }
    }, 100);
  }, [user, settings, timeLeft, currentSession, strictFocusModeEnabled, persistTimerState]);

  const completeCurrentPhase = async () => {
    clearInterval(intervalRef.current);
    clearInterval(graceIntervalRef.current);

    if (strictFocusModeEnabled && focusService.isFocusModeActive()) {
      await focusService.disableFocusMode();
      focusService.unmuteAllSounds();
    }

    if (user) {
      localStorage.removeItem(`timer_state_${user.id}`);
    }

    if (mode === 'focus') {
      if (sessionType === 'focus') {
        setRunState('idle');
        setShowExpirationModal(true);
        return;
      }
    } else {
      const focusTimeLeft = savedFocusTimeLeftRef.current > 0
        ? savedFocusTimeLeftRef.current
        : (settings?.timer_focus_duration || 1500);
      savedFocusTimeLeftRef.current = 0;

      setMode('focus');
      setSessionType('focus');
      setTimeLeft(focusTimeLeft);
      setRunState('idle');
      setCurrentSession(savedFocusSessionRef.current);
      savedFocusSessionRef.current = null;
      return;
    }
  };

  const completeSession = async (outcome?: 'completed' | 'interrupted', notes?: string, tag?: string) => {
    clearInterval(intervalRef.current);
    clearInterval(graceIntervalRef.current);

    if (strictFocusModeEnabled && focusService.isFocusModeActive()) {
      await focusService.disableFocusMode();
      focusService.unmuteAllSounds();
    }

    if (user) {
      localStorage.removeItem(`timer_state_${user.id}`);
    }

    savedFocusTimeLeftRef.current = 0;
    savedFocusSessionRef.current = null;

    if (mode === 'focus' && sessionType === 'focus' && !outcome) {
      setRunState('idle');
      setMode('focus');
      setSessionType('focus');
      setShowReflection(true);
      return;
    }

    setRunState('idle');
    setMode('focus');
    setSessionType('focus');

    await finalizeSession(outcome || 'completed', notes, tag);
  };

  const finalizeSession = async (outcome: 'completed' | 'interrupted', notes?: string, tag?: string) => {
    const sessionToFinalize = mode === 'focus' ? currentSession : savedFocusSessionRef.current;

    if (sessionToFinalize && user) {
      const actualDuration = Math.floor((Date.now() - startTimeRef.current) / 1000);
      const violations = focusService.getViolations();
      const totalPenalty = violations.reduce((sum, v) => sum + (v.penaltyApplied ? focusService.getStrictModeSettings().penaltySeconds : 0), 0);

      try {
        if (strictFocusModeEnabled && violations.length > 0) {
          await focusService.syncViolationsToDatabase(user.id);
        }
      } catch (error) {
        console.error('Failed to sync violations on session complete:', error);
      }

      const sessionData: any = {
        end_time: new Date().toISOString(),
        actual_duration: actualDuration,
        completed: outcome === 'completed',
        notes: notes || null,
        tag: tag || null,
      };

      if (strictFocusModeEnabled) {
        sessionData.focus_violations_count = violations.length;
        sessionData.total_penalty_seconds = totalPenalty;
      }

      await supabase
        .from('sessions')
        .update(sessionData)
        .eq('id', sessionToFinalize.id);

      focusService.clearViolations();

      if (goalPlanningStateId && activeTask && outcome === 'completed') {
        try {
          await goalProgressService.linkSessionToGoal(sessionToFinalize.id, goalPlanningStateId, activeTask.id);
          await goalProgressService.updateGoalProgressFromSession(user.id, sessionToFinalize.id, goalPlanningStateId);
          if (onGoalProgress) {
            onGoalProgress();
          }
        } catch (error) {
          console.error('Error updating goal progress:', error);
        }
      }

      if (outcome === 'completed') {
        await updateStreak();
        await loadSessionsCount();

        if (activeTask) {
          const actualDurationMinutes = Math.floor((Date.now() - startTimeRef.current) / 60000);
          await supabase
            .from('tasks')
            .update({
              status: 'completed',
              completed: true,
              in_progress: false,
              remaining_seconds: null,
              completed_at: new Date().toISOString(),
              actual_duration: actualDurationMinutes
            })
            .eq('id', activeTask.id);

          await checkAndAutoCompleteGoal(activeTask.id);
        }

        if (onTaskComplete && activeTask) {
          onTaskComplete();
        }

        const newCount = sessionsCompleted + 1;
        if (newCount % 4 === 0) {
          setSessionType('long_break');
          setTimeLeft(settings?.timer_long_break_duration || 900);
        } else {
          setSessionType('short_break');
          setTimeLeft(settings?.timer_short_break_duration || 300);
        }
      } else {
        if (activeTask) {
          await supabase
            .from('tasks')
            .update({
              status: 'paused',
              in_progress: false,
              remaining_seconds: timeLeft
            })
            .eq('id', activeTask.id);
        }

        setSessionType('focus');
        setTimeLeft(settings?.timer_focus_duration || 1500);
      }
    }

    setCurrentSession(null);
    savedFocusSessionRef.current = null;
  };

  const handleAddMoreTime = async (minutes: number) => {
    if (!activeTask || !user) return;

    try {
      const newDurationSeconds = (activeTask.duration || 0) + (minutes * 60);
      const newRemainingSeconds = minutes * 60;

      await supabase
        .from('tasks')
        .update({
          estimated_duration: Math.ceil(newDurationSeconds / 60),
          remaining_seconds: newRemainingSeconds,
          status: 'started',
          in_progress: true
        })
        .eq('id', activeTask.id);

      clearInterval(intervalRef.current);
      clearInterval(graceIntervalRef.current);

      setShowExpirationModal(false);
      setTimeLeft(newRemainingSeconds);
      setRunState('idle');
      setMode('focus');
      setSessionType('focus');
    } catch (error) {
      console.error('Error adding time:', error);
      throw error;
    }
  };

  const checkAndAutoCompleteGoal = async (taskId: string) => {
    if (!user) return;
    const { data: task } = await supabase
      .from('tasks')
      .select('goal_parent_id')
      .eq('id', taskId)
      .maybeSingle();

    if (!task?.goal_parent_id) return;

    const goalId = task.goal_parent_id;
    const { data: subtasks } = await supabase
      .from('tasks')
      .select('id, completed')
      .eq('goal_parent_id', goalId)
      .eq('user_id', user.id);

    if (!subtasks || subtasks.length === 0) return;
    if (subtasks.every(t => t.completed)) {
      await supabase
        .from('tasks')
        .update({
          completed: true,
          status: 'completed',
          completed_at: new Date().toISOString(),
        })
        .eq('id', goalId);
    }
  };

  const handleMarkTaskDone = async () => {
    if (!activeTask || !user) return;

    try {
      const actualDurationMinutes = Math.floor((Date.now() - startTimeRef.current) / 60000);

      await supabase
        .from('tasks')
        .update({
          status: 'completed',
          completed: true,
          in_progress: false,
          remaining_seconds: null,
          completed_at: new Date().toISOString(),
          actual_duration: actualDurationMinutes
        })
        .eq('id', activeTask.id);

      await checkAndAutoCompleteGoal(activeTask.id);

      if (onTaskComplete) {
        onTaskComplete();
      }

      setShowExpirationModal(false);
      setRunState('idle');
      setTimeLeft(settings?.timer_focus_duration || 1500);

      if (currentSession) {
        await finalizeSession('completed');
      }
    } catch (error) {
      console.error('Error marking task complete:', error);
      throw error;
    }
  };

  const startBreak = (breakType: 'short' | 'long' | 'grace') => {
    if (!user || !settings) return;
    setShowBreakMenu(false);

    clearInterval(intervalRef.current);
    clearInterval(graceIntervalRef.current);

    savedFocusTimeLeftRef.current = timeLeft;
    savedFocusSessionRef.current = currentSession;

    const shortBreakSeconds = settings.timer_short_break_duration || 300;
    const longBreakSeconds = settings.timer_long_break_duration || 900;
    const graceSeconds = settings.grace_period_seconds || 15;

    let breakDuration = 0;
    let breakSessionType: 'short_break' | 'long_break' = 'short_break';

    if (breakType === 'short') {
      breakDuration = shortBreakSeconds;
      breakSessionType = 'short_break';
    } else if (breakType === 'long') {
      breakDuration = longBreakSeconds;
      breakSessionType = 'long_break';
    } else if (breakType === 'grace') {
      breakDuration = graceSeconds;
      breakSessionType = 'short_break';
    }

    if (strictFocusModeEnabled && focusService.isFocusModeActive()) {
      focusService.disableFocusMode();
      focusService.unmuteAllSounds();
    }

    if (breakType === 'grace') {
      const now = Date.now();
      endTimeRef.current = now + (breakDuration * 1000);
      startTimeRef.current = now;

      setRunState('grace');
      setMode('break');
      setSessionType(breakSessionType);
      setTimeLeft(breakDuration);
      setGraceTimeLeft(breakDuration);
      setCurrentSession(null);

      graceIntervalRef.current = window.setInterval(() => {
        const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
        setGraceTimeLeft(remaining);
        setTimeLeft(remaining);

        if (remaining <= 0) {
          clearInterval(graceIntervalRef.current);

          if (user && settings) {
            const focusTimeLeft = savedFocusTimeLeftRef.current > 0
              ? savedFocusTimeLeftRef.current
              : (settings.timer_focus_duration || 1500);

            savedFocusTimeLeftRef.current = 0;
            const focusSess = savedFocusSessionRef.current;
            savedFocusSessionRef.current = null;

            setMode('focus');
            setSessionType('focus');
            setTimeLeft(focusTimeLeft);
            setCurrentSession(focusSess);
            setRunState('running');

            const now = Date.now();
            endTimeRef.current = now + (focusTimeLeft * 1000);
            startTimeRef.current = now;

            if (user) {
              localStorage.removeItem(`timer_state_${user.id}`);
            }

            intervalRef.current = window.setInterval(() => {
              const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
              const remaining = Math.max(0, focusTimeLeft - elapsed);

              setTimeLeft(remaining);

              if (remaining <= 0) {
                clearInterval(intervalRef.current);
                completeCurrentPhase();
              }
            }, 100);
          }
        }
      }, 100);
    } else {
      const now = Date.now();
      endTimeRef.current = now + (breakDuration * 1000);
      startTimeRef.current = now;

      setMode('break');
      setSessionType(breakSessionType);
      setTimeLeft(breakDuration);
      setCurrentSession(null);
      setRunState('running');

      persistTimerState('running', 'break', breakSessionType, null);

      intervalRef.current = window.setInterval(() => {
        const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
        setTimeLeft(remaining);

        if (remaining <= 0) {
          clearInterval(intervalRef.current);

          if (user && settings) {
            const focusTimeLeft = savedFocusTimeLeftRef.current > 0
              ? savedFocusTimeLeftRef.current
              : (settings.timer_focus_duration || 1500);

            savedFocusTimeLeftRef.current = 0;
            const focusSess = savedFocusSessionRef.current;
            savedFocusSessionRef.current = null;

            setMode('focus');
            setSessionType('focus');
            setTimeLeft(focusTimeLeft);
            setCurrentSession(focusSess);
            setRunState('running');

            const now = Date.now();
            endTimeRef.current = now + (focusTimeLeft * 1000);
            startTimeRef.current = now;

            if (user) {
              localStorage.removeItem(`timer_state_${user.id}`);
            }

            intervalRef.current = window.setInterval(() => {
              const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
              const remaining = Math.max(0, focusTimeLeft - elapsed);

              setTimeLeft(remaining);

              if (remaining <= 0) {
                clearInterval(intervalRef.current);
                completeCurrentPhase();
              }
            }, 100);
          }
        }
      }, 100);
    }
  };

  const skipBreak = () => {
    clearInterval(intervalRef.current);
    clearInterval(graceIntervalRef.current);

    const resumeTime = savedFocusTimeLeftRef.current > 0
      ? savedFocusTimeLeftRef.current
      : (settings?.timer_focus_duration || 1500);
    const focusSess = savedFocusSessionRef.current;

    savedFocusTimeLeftRef.current = 0;
    savedFocusSessionRef.current = null;

    setMode('focus');
    setSessionType('focus');
    setTimeLeft(resumeTime);
    setCurrentSession(focusSess);
    setRunState('idle');

    if (user) {
      localStorage.removeItem(`timer_state_${user.id}`);
    }
  };

  const extendBreak = () => {
    const extension = 300;
    endTimeRef.current += extension * 1000;
    setTimeLeft((prev) => prev + extension);

    if (runState === 'running') {
      persistTimerState('running', mode, sessionType, currentSession?.id || null);
    }
  };

  const updateStreak = async () => {
    if (!user) return;

    const { data: streak } = await supabase
      .from('streaks')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (streak) {
      const today = new Date().toISOString().split('T')[0];
      const lastDate = streak.last_session_date;
      const newTotalSessions = streak.total_sessions + 1;

      let newStreak = streak.current_streak;

      if (lastDate !== today) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
        if (lastDate === yesterday || !lastDate) {
          newStreak += 1;
        } else {
          newStreak = 1;
        }
      }

      await supabase
        .from('streaks')
        .update({
          current_streak: newStreak,
          longest_streak: Math.max(newStreak, streak.longest_streak),
          last_session_date: today,
          total_sessions: newTotalSessions,
        })
        .eq('user_id', user.id);
    }
  };

  const acceptAdaptiveSuggestion = () => {
    if (adaptiveSuggestion) {
      setTimeLeft(adaptiveSuggestion.recommendedDuration * 60);
      setSuggestionDismissed(true);
    }
  };

  const resetTimer = () => {
    clearInterval(intervalRef.current);
    clearInterval(graceIntervalRef.current);

    savedFocusTimeLeftRef.current = 0;
    savedFocusSessionRef.current = null;

    setRunState('idle');
    setMode('focus');
    setCurrentSession(null);

    if (user) {
      localStorage.removeItem(`timer_state_${user.id}`);
    }

    if (sessionType === 'focus') {
      if (activeTask) {
        setTimeLeft(activeTask.duration);
      } else {
        setTimeLeft(settings?.timer_focus_duration || 1500);
      }
    } else if (sessionType === 'short_break') {
      setTimeLeft(settings?.timer_short_break_duration || 300);
    } else {
      setTimeLeft(settings?.timer_long_break_duration || 900);
    }
  };

  const pauseSession = async () => {
    if (!activeTask || !user) return;

    clearInterval(intervalRef.current);
    clearInterval(graceIntervalRef.current);

    setRunState('paused');

    const timeElapsed = Math.round((Date.now() - startTimeRef.current) / 1000);

    try {
      await supabase
        .from('tasks')
        .update({
          status: 'paused',
          in_progress: false,
          remaining_seconds: Math.max(0, timeLeft)
        })
        .eq('id', activeTask.id);

      if (user) {
        persistTimerState('paused', mode, sessionType, currentSession?.id || null);
      }
    } catch (error) {
      console.error('Error pausing session:', error);
    }
  };

  const resumeSession = async () => {
    if (!activeTask || !user) return;

    try {
      await supabase
        .from('tasks')
        .update({
          status: 'started',
          in_progress: true
        })
        .eq('id', activeTask.id);

      const now = Date.now();
      endTimeRef.current = now + (timeLeft * 1000);
      startTimeRef.current = now;

      setRunState('running');

      persistTimerState('running', 'focus', 'focus', currentSession?.id || null);

      intervalRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        const remaining = Math.max(0, timeLeft - elapsed);

        setTimeLeft(remaining);

        if (remaining <= 0) {
          clearInterval(intervalRef.current);
          completeCurrentPhase();
        }
      }, 100);
    } catch (error) {
      console.error('Error resuming session:', error);
    }
  };

  const resetAll = async () => {
    clearInterval(intervalRef.current);
    clearInterval(graceIntervalRef.current);

    savedFocusTimeLeftRef.current = 0;
    savedFocusSessionRef.current = null;

    setRunState('idle');
    setMode('focus');
    setCurrentSession(null);
    setSessionType('focus');
    setSessionsCompleted(0);
    setTimeLeft(settings?.timer_focus_duration || 1500);

    if (strictFocusModeEnabled && focusService.isFocusModeActive()) {
      await focusService.disableFocusMode();
      focusService.unmuteAllSounds();
    }

    if (user) {
      localStorage.removeItem(`timer_state_${user.id}`);
    }

    if (activeTask) {
      await supabase
        .from('tasks')
        .update({
          status: 'not_started',
          in_progress: false,
          remaining_seconds: null
        })
        .eq('id', activeTask.id);
    }

    if (onTaskComplete) {
      onTaskComplete();
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getSessionTypeLabel = () => {
    if (activeTask && mode === 'focus') {
      return activeTask.title;
    }

    switch (sessionType) {
      case 'focus':
        return 'Focus Session';
      case 'short_break':
        return 'Short Break';
      case 'long_break':
        return 'Long Break';
    }
  };

  const getSessionColor = () => {
    switch (sessionType) {
      case 'focus':
        return 'text-blue-600';
      case 'short_break':
        return 'text-green-600';
      case 'long_break':
        return 'text-teal-600';
    }
  };

  const isOnBreak = mode === 'break';
  const isFocusRunning = mode === 'focus' && runState === 'running';
  const isFocusIdle = mode === 'focus' && runState === 'idle';
  const isFocusPaused = mode === 'focus' && runState === 'paused';
  const isBreakRunning = isOnBreak && runState === 'running';
  const isBreakPaused = isOnBreak && runState === 'paused';

  return (
    <div className="flex flex-col items-center justify-center min-h-[500px] sm:min-h-[600px] p-4 sm:p-8">
      {showReflection && (
        <SessionReflectionModal
          sessionType={sessionType}
          onClose={() => setShowReflection(false)}
          onComplete={(outcome, notes, tag) => {
            setShowReflection(false);
            finalizeSession(outcome, notes, tag);
          }}
          onCancel={resumeFromReflection}
        />
      )}

      {showExpirationModal && activeTask && (
        <TimerExpirationModal
          taskTitle={activeTask.title}
          onAddTime={handleAddMoreTime}
          onComplete={handleMarkTaskDone}
        />
      )}

      {violationWarning && (
        <div className="mb-4 w-full max-w-sm mx-auto bg-red-50 border-2 border-red-500 rounded-xl p-4 animate-pulse">
          <p className="text-sm font-semibold text-red-900 text-center">{violationWarning}</p>
        </div>
      )}

      <div className="text-center space-y-6 sm:space-y-8">
        <div>
          {activeTask && mode === 'focus' ? (
            <>
              <p className="text-sm text-gray-500 mb-2">Focus Session</p>
              <h2 className={`text-2xl sm:text-3xl font-bold mb-3 ${getSessionColor()}`}>
                {activeTask.title}
              </h2>
              <p className="text-sm text-gray-600">
                {Math.floor(activeTask.duration / 60)} minute session
              </p>
            </>
          ) : (
            <p className={`text-xl font-medium mb-2 ${getSessionColor()}`}>
              {getSessionTypeLabel()}
            </p>
          )}
          <p className="text-sm text-gray-500 mt-3">
            Sessions today: {Math.min(sessionsCompleted, settings?.daily_goal_sessions || 4)} / {settings?.daily_goal_sessions || 4}
          </p>
        </div>

        {adaptiveSuggestion && !suggestionDismissed && isProUser && runState === 'idle' && mode === 'focus' && (
          <div className="bg-gradient-to-r from-blue-50 to-cyan-50 border border-blue-200 rounded-xl p-4 max-w-sm mx-auto">
            <div className="flex items-start gap-3">
              <Sparkles size={20} className="text-blue-600 flex-shrink-0 mt-0.5" />
              <div className="text-left">
                <p className="text-sm font-semibold text-gray-900">AI Adaptive Duration</p>
                <p className="text-xs text-gray-600 mt-1">{adaptiveSuggestion.reasoning}</p>
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={acceptAdaptiveSuggestion}
                    className="text-xs font-medium bg-blue-600 text-white px-3 py-1.5 rounded hover:bg-blue-700 transition-colors"
                  >
                    {adaptiveSuggestion.recommendedDuration} min
                  </button>
                  <button
                    onClick={() => setSuggestionDismissed(true)}
                    className="text-xs font-medium text-gray-600 px-3 py-1.5 hover:bg-gray-100 rounded transition-colors"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="text-6xl sm:text-8xl font-bold text-gray-900 tabular-nums">
          {formatTime(timeLeft)}
        </div>

        {runState === 'grace' && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-yellow-800 font-medium">Grace period active</p>
            <p className="text-yellow-600 text-sm">
              Return within {graceTimeLeft}s to continue
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-3 sm:gap-4 justify-center max-w-lg">

          {isFocusIdle && (
            <>
              <button
                onClick={startTimer}
                className="flex items-center gap-2 bg-blue-600 text-white px-6 sm:px-8 py-3 sm:py-4 rounded-full font-medium hover:bg-blue-700 active:scale-95 transition-all touch-manipulation"
              >
                <Play size={24} />
                Start
              </button>

              <button
                onClick={resetTimer}
                className="flex items-center gap-2 bg-gray-600 text-white px-6 sm:px-8 py-3 sm:py-4 rounded-full font-medium hover:bg-gray-700 active:scale-95 transition-all touch-manipulation"
              >
                <RotateCcw size={24} />
                Reset
              </button>
            </>
          )}

          {isFocusRunning && (
            <>
              <div className="relative" data-break-menu>
                <button
                  onClick={() => setShowBreakMenu(!showBreakMenu)}
                  className="flex items-center gap-2 bg-emerald-600 text-white px-6 sm:px-8 py-3 sm:py-4 rounded-full font-medium hover:bg-emerald-700 active:scale-95 transition-all touch-manipulation"
                >
                  <Coffee size={24} />
                  Break
                </button>

                {showBreakMenu && (
                  <div className="absolute top-full left-1/2 transform -translate-x-1/2 mt-2 bg-white border border-gray-300 rounded-lg shadow-lg z-10 min-w-48 overflow-hidden">
                    <button
                      onClick={() => startBreak('short')}
                      className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-200 text-sm font-medium text-gray-900"
                    >
                      Short Break ({Math.floor((settings?.timer_short_break_duration || 300) / 60)} min)
                    </button>
                    <button
                      onClick={() => startBreak('long')}
                      className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-200 text-sm font-medium text-gray-900"
                    >
                      Long Break ({Math.floor((settings?.timer_long_break_duration || 900) / 60)} min)
                    </button>
                    <button
                      onClick={() => startBreak('grace')}
                      className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-200 text-sm font-medium text-gray-900"
                    >
                      Grace Period ({settings?.grace_period_seconds || 15}s)
                    </button>
                    <button
                      onClick={() => setShowBreakMenu(false)}
                      className="w-full text-left px-4 py-3 hover:bg-gray-50 rounded-b-lg text-sm font-medium text-gray-700"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <button
                onClick={pauseSession}
                className="flex items-center gap-2 bg-gray-600 text-white px-6 sm:px-8 py-3 sm:py-4 rounded-full font-medium hover:bg-gray-700 active:scale-95 transition-all touch-manipulation"
              >
                <Pause size={24} />
                Pause
              </button>

              <button
                onClick={() => completeSession()}
                className="px-4 sm:px-6 py-3 sm:py-4 border-2 border-gray-300 rounded-full font-medium hover:bg-gray-50 active:scale-95 transition-all touch-manipulation"
              >
                End Session
              </button>
            </>
          )}

          {isFocusPaused && (
            <>
              <button
                onClick={resumeSession}
                className="flex items-center gap-2 bg-blue-600 text-white px-6 sm:px-8 py-3 sm:py-4 rounded-full font-medium hover:bg-blue-700 active:scale-95 transition-all touch-manipulation"
              >
                <Play size={24} />
                Resume
              </button>

              <button
                onClick={resetTimer}
                className="flex items-center gap-2 bg-gray-600 text-white px-6 sm:px-8 py-3 sm:py-4 rounded-full font-medium hover:bg-gray-700 active:scale-95 transition-all touch-manipulation"
              >
                <RotateCcw size={24} />
                Reset
              </button>

              <button
                onClick={() => completeSession()}
                className="px-4 sm:px-6 py-3 sm:py-4 border-2 border-gray-300 rounded-full font-medium hover:bg-gray-50 active:scale-95 transition-all touch-manipulation"
              >
                End Session
              </button>
            </>
          )}

          {(isBreakRunning || isBreakPaused) && (
            <>
              <button
                onClick={resumeFromBreak}
                className="flex items-center gap-2 bg-blue-600 text-white px-6 sm:px-8 py-3 sm:py-4 rounded-full font-medium hover:bg-blue-700 active:scale-95 transition-all touch-manipulation"
              >
                <Play size={24} />
                Resume
              </button>

              {(isBreakRunning || isBreakPaused) && (
                <button
                  onClick={extendBreak}
                  className="flex items-center gap-2 px-4 sm:px-6 py-3 sm:py-4 border-2 border-green-600 text-green-600 rounded-full font-medium hover:bg-green-50 active:scale-95 transition-all touch-manipulation"
                >
                  <Plus size={20} />
                  +5 Min
                </button>
              )}

              <button
                onClick={() => completeSession()}
                className="px-4 sm:px-6 py-3 sm:py-4 border-2 border-gray-300 rounded-full font-medium hover:bg-gray-50 active:scale-95 transition-all touch-manipulation"
              >
                End Session
              </button>
            </>
          )}
        </div>

        <div className="mt-4 flex justify-center">
          <button
            onClick={resetAll}
            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-all touch-manipulation"
          >
            <RefreshCw size={16} />
            Reset All
          </button>
        </div>
      </div>
    </div>
  );
}
