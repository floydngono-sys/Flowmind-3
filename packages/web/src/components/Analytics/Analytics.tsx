import { useState, useEffect } from 'react';
import {
  BarChart3, TrendingUp, TrendingDown, Clock, Calendar, Flame, Target,
  Minus, AlertCircle, RefreshCw, Star, Zap, Award
} from 'lucide-react';
import { supabase, Streak } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { analyticsService } from '../../services/AnalyticsService';
import type { ProductivityMetrics, StrengthsAndWeaknesses } from '../../services/AnalyticsService';

type DailyStats = {
  date: string;
  sessions: number;
  totalMinutes: number;
};

type TagStats = {
  tag: string;
  count: number;
  totalMinutes: number;
};

export function Analytics() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dailyStats, setDailyStats] = useState<DailyStats[]>([]);
  const [tagStats, setTagStats] = useState<TagStats[]>([]);
  const [totalSessions, setTotalSessions] = useState(0);
  const [totalMinutes, setTotalMinutes] = useState(0);
  const [avgSessionLength, setAvgSessionLength] = useState(0);
  const [completionRate, setCompletionRate] = useState(0);
  const [streak, setStreak] = useState<Streak | null>(null);
  const [todaySessions, setTodaySessions] = useState(0);
  const [dailyGoal, setDailyGoal] = useState(4);
  const [weekSessions, setWeekSessions] = useState(0);
  const [monthSessions, setMonthSessions] = useState(0);
  const [productivityMetrics, setProductivityMetrics] = useState<ProductivityMetrics | null>(null);
  const [strengthsWeaknesses, setStrengthsWeaknesses] = useState<StrengthsAndWeaknesses | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadAnalytics();
    }
  }, [user, period]);

  useEffect(() => {
    if (user) {
      loadProductivityInsights();
    }
  }, [user]);

  const loadProductivityInsights = async () => {
    if (!user) return;
    setMetricsLoading(true);
    try {
      const [metrics, sw] = await Promise.all([
        analyticsService.getProductivityMetrics(user.id, 30),
        analyticsService.getStrengthsAndWeaknesses(user.id, 30),
      ]);
      setProductivityMetrics(metrics);
      setStrengthsWeaknesses(sw);
    } catch {
      // insights are non-critical, silently fail
    } finally {
      setMetricsLoading(false);
    }
  };

  const loadAnalytics = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    try {
      const { data: streakData } = await supabase
        .from('streaks')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (streakData) setStreak(streakData);

      const today = new Date().toISOString().split('T')[0];
      const { count: todayCount } = await supabase
        .from('sessions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('completed', true)
        .eq('type', 'focus')
        .gte('created_at', today);

      setTodaySessions(todayCount || 0);

      const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
      const { count: weekCount } = await supabase
        .from('sessions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('completed', true)
        .eq('type', 'focus')
        .gte('created_at', weekAgo);

      setWeekSessions(weekCount || 0);

      const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString();
      const { count: monthCount } = await supabase
        .from('sessions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('completed', true)
        .eq('type', 'focus')
        .gte('created_at', monthAgo);

      setMonthSessions(monthCount || 0);

      const { data: settings } = await supabase
        .from('user_settings')
        .select('daily_goal_sessions')
        .eq('user_id', user.id)
        .maybeSingle();

      if (settings) setDailyGoal(settings.daily_goal_sessions || 4);

      const days = period === 'week' ? 7 : 30;
      const startDate = new Date(Date.now() - days * 86400000).toISOString();

      const { data: sessions, error: sessionsError } = await supabase
        .from('sessions')
        .select('*')
        .eq('user_id', user.id)
        .eq('type', 'focus')
        .gte('start_time', startDate)
        .order('start_time', { ascending: true });

      if (sessionsError) throw new Error(sessionsError.message);
      if (!sessions) return;

      setTotalSessions(sessions.length);

      const completed = sessions.filter((s) => s.completed).length;
      setCompletionRate(sessions.length > 0 ? Math.round((completed / sessions.length) * 100) : 0);

      const minutes = sessions.reduce((sum, s) => sum + Math.floor((s.actual_duration || 0) / 60), 0);
      setTotalMinutes(minutes);
      setAvgSessionLength(sessions.length > 0 ? Math.round(minutes / sessions.length) : 0);

      const dailyMap = new Map<string, DailyStats>();
      for (let i = 0; i < days; i++) {
        const date = new Date(Date.now() - i * 86400000);
        const dateStr = date.toISOString().split('T')[0];
        dailyMap.set(dateStr, { date: dateStr, sessions: 0, totalMinutes: 0 });
      }

      sessions.forEach((session) => {
        const dateStr = session.start_time.split('T')[0];
        const stat = dailyMap.get(dateStr);
        if (stat) {
          stat.sessions += 1;
          stat.totalMinutes += Math.floor((session.actual_duration || 0) / 60);
        }
      });

      setDailyStats(Array.from(dailyMap.values()).reverse());

      const tagMap = new Map<string, TagStats>();
      sessions.forEach((session) => {
        if (session.tag) {
          const existing = tagMap.get(session.tag) || { tag: session.tag, count: 0, totalMinutes: 0 };
          existing.count += 1;
          existing.totalMinutes += Math.floor((session.actual_duration || 0) / 60);
          tagMap.set(session.tag, existing);
        }
      });

      setTagStats(
        Array.from(tagMap.values()).sort((a, b) => b.totalMinutes - a.totalMinutes).slice(0, 5)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  const maxSessions = Math.max(...dailyStats.map((d) => d.sessions), 1);
  const goalProgress = Math.min((todaySessions / dailyGoal) * 100, 100);

  const getTrendIcon = (trend: string) => {
    if (trend === 'improving') return <TrendingUp size={16} className="text-green-500" />;
    if (trend === 'declining') return <TrendingDown size={16} className="text-red-500" />;
    return <Minus size={16} className="text-gray-400" />;
  };

  const getScoreColor = (score: number) => {
    if (score >= 75) return 'text-green-600';
    if (score >= 50) return 'text-amber-600';
    return 'text-red-600';
  };

  const getScoreBg = (score: number) => {
    if (score >= 75) return 'bg-green-100';
    if (score >= 50) return 'bg-amber-100';
    return 'bg-red-100';
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Analytics</h1>
        </div>
        <div className="flex flex-col items-center justify-center py-24 gap-3 text-gray-500">
          <RefreshCw size={32} className="animate-spin text-blue-500" />
          <p className="text-sm">Loading your analytics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto p-6">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Analytics</h1>
        </div>
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3 max-w-md w-full">
            <AlertCircle size={20} className="text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-red-800">Failed to load analytics</p>
              <p className="text-sm text-red-600 mt-1">{error}</p>
            </div>
          </div>
          <button
            onClick={loadAnalytics}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <RefreshCw size={16} />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Analytics</h1>
        <div className="flex items-center gap-3">
          <button
            onClick={loadAnalytics}
            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="Refresh"
          >
            <RefreshCw size={18} />
          </button>
          <div className="flex gap-2">
            <button
              onClick={() => setPeriod('week')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                period === 'week' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Last 7 Days
            </button>
            <button
              onClick={() => setPeriod('month')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                period === 'month' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Last 30 Days
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-500 rounded-lg">
              <BarChart3 className="text-white" size={20} />
            </div>
            <h3 className="text-sm font-medium text-blue-900">Total Sessions</h3>
          </div>
          <p className="text-3xl font-bold text-blue-900">{totalSessions}</p>
          <p className="text-sm text-blue-700 mt-1">{period === 'week' ? 'last 7 days' : 'last 30 days'}</p>
        </div>

        <div className="bg-gradient-to-br from-green-50 to-green-100 border border-green-200 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-green-500 rounded-lg">
              <Clock className="text-white" size={20} />
            </div>
            <h3 className="text-sm font-medium text-green-900">Total Time</h3>
          </div>
          <p className="text-3xl font-bold text-green-900">
            {totalMinutes >= 60 ? `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m` : `${totalMinutes}m`}
          </p>
          <p className="text-sm text-green-700 mt-1">focused work</p>
        </div>

        <div className="bg-gradient-to-br from-cyan-50 to-cyan-100 border border-cyan-200 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-cyan-500 rounded-lg">
              <TrendingUp className="text-white" size={20} />
            </div>
            <h3 className="text-sm font-medium text-cyan-900">Avg Session</h3>
          </div>
          <p className="text-3xl font-bold text-cyan-900">{avgSessionLength}</p>
          <p className="text-sm text-cyan-700 mt-1">minutes</p>
        </div>

        <div className="bg-gradient-to-br from-amber-50 to-amber-100 border border-amber-200 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-amber-500 rounded-lg">
              <Calendar className="text-white" size={20} />
            </div>
            <h3 className="text-sm font-medium text-amber-900">Completion</h3>
          </div>
          <p className="text-3xl font-bold text-amber-900">{completionRate}%</p>
          <div className="mt-2 h-1.5 bg-amber-200 rounded-full overflow-hidden">
            <div className="h-full bg-amber-500 rounded-full" style={{ width: `${completionRate}%` }} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-gradient-to-br from-orange-50 to-orange-100 border border-orange-200 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-orange-500 rounded-lg">
              <Flame className="text-white" size={20} />
            </div>
            <h3 className="text-sm font-medium text-orange-900">Current Streak</h3>
          </div>
          <p className="text-3xl font-bold text-orange-900">{streak?.current_streak || 0}</p>
          <p className="text-sm text-orange-700 mt-1">
            {streak?.longest_streak ? `best: ${streak.longest_streak} days` : 'days'}
          </p>
        </div>

        <div className="bg-gradient-to-br from-sky-50 to-sky-100 border border-sky-200 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-sky-500 rounded-lg">
              <Target className="text-white" size={20} />
            </div>
            <h3 className="text-sm font-medium text-sky-900">Today's Goal</h3>
          </div>
          <p className="text-3xl font-bold text-sky-900">{todaySessions}/{dailyGoal}</p>
          <div className="mt-2">
            <div className="h-2 bg-sky-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-all duration-300"
                style={{ width: `${goalProgress}%` }}
              />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-teal-50 to-teal-100 border border-teal-200 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-teal-500 rounded-lg">
              <Calendar className="text-white" size={20} />
            </div>
            <h3 className="text-sm font-medium text-teal-900">This Week</h3>
          </div>
          <p className="text-3xl font-bold text-teal-900">{weekSessions}</p>
          <p className="text-sm text-teal-700 mt-1">sessions</p>
        </div>

        <div className="bg-gradient-to-br from-rose-50 to-rose-100 border border-rose-200 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-rose-500 rounded-lg">
              <Clock className="text-white" size={20} />
            </div>
            <h3 className="text-sm font-medium text-rose-900">This Month</h3>
          </div>
          <p className="text-3xl font-bold text-rose-900">{monthSessions}</p>
          <p className="text-sm text-rose-700 mt-1">sessions</p>
        </div>
      </div>

      {!metricsLoading && productivityMetrics && productivityMetrics.overallScore > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 mb-6">
          <div className="flex items-center gap-2 mb-6">
            <Zap size={20} className="text-blue-600" />
            <h2 className="text-xl font-bold text-gray-900">Productivity Score</h2>
            <div className={`ml-auto flex items-center gap-1 px-3 py-1 rounded-full text-sm font-semibold ${getScoreBg(productivityMetrics.overallScore)} ${getScoreColor(productivityMetrics.overallScore)}`}>
              {getTrendIcon(productivityMetrics.trend)}
              {Math.round(productivityMetrics.overallScore)}/100
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            {[
              { label: 'Consistency', value: productivityMetrics.consistency, icon: <Award size={16} /> },
              { label: 'Efficiency', value: productivityMetrics.efficiency, icon: <Zap size={16} /> },
              { label: 'Focus', value: productivityMetrics.focus, icon: <Target size={16} /> },
            ].map(({ label, value, icon }) => (
              <div key={label} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 font-medium text-gray-700">
                    <span className={getScoreColor(value)}>{icon}</span>
                    {label}
                  </span>
                  <span className={`font-semibold ${getScoreColor(value)}`}>{Math.round(value)}%</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${value >= 75 ? 'bg-green-500' : value >= 50 ? 'bg-amber-500' : 'bg-red-400'}`}
                    style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {productivityMetrics.recommendations.length > 0 && (
            <div className="border-t border-gray-100 pt-4">
              <p className="text-sm font-semibold text-gray-700 mb-3">Recommendations</p>
              <div className="space-y-2">
                {productivityMetrics.recommendations.map((rec, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />
                    <p className="text-sm text-gray-600">{rec}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!metricsLoading && strengthsWeaknesses && (strengthsWeaknesses.strengths.length > 0 || strengthsWeaknesses.weaknesses.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {strengthsWeaknesses.strengths.length > 0 && (
            <div className="bg-green-50 border border-green-200 rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <Star size={18} className="text-green-600" />
                <h3 className="text-base font-bold text-green-900">Strengths</h3>
              </div>
              <div className="space-y-3">
                {strengthsWeaknesses.strengths.slice(0, 3).map((s) => (
                  <div key={s.category} className="flex items-center justify-between">
                    <span className="text-sm text-green-800">{s.category}</span>
                    <span className="text-sm font-semibold text-green-700">{Math.round(s.score)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {strengthsWeaknesses.weaknesses.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <TrendingDown size={18} className="text-red-600" />
                <h3 className="text-base font-bold text-red-900">Areas to Improve</h3>
              </div>
              <div className="space-y-3">
                {strengthsWeaknesses.weaknesses.slice(0, 3).map((w) => (
                  <div key={w.category} className="flex items-center justify-between">
                    <span className="text-sm text-red-800">{w.category}</span>
                    <span className="text-sm font-semibold text-red-700">{Math.round(w.score)}%</span>
                  </div>
                ))}
              </div>
              {strengthsWeaknesses.improvements.length > 0 && (
                <div className="mt-4 pt-4 border-t border-red-200 space-y-1.5">
                  {strengthsWeaknesses.improvements.map((imp, i) => (
                    <p key={i} className="text-xs text-red-700">{imp}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6">Daily Activity</h2>
          {dailyStats.every(d => d.sessions === 0) ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400 gap-2">
              <BarChart3 size={32} />
              <p className="text-sm">No sessions recorded in this period</p>
            </div>
          ) : (
            <div className="space-y-2">
              {dailyStats.map((day) => (
                <div key={day.date} className="flex items-center gap-3">
                  <span className="text-sm text-gray-500 w-20 flex-shrink-0">
                    {new Date(day.date + 'T00:00:00').toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </span>
                  <div className="flex-1 flex items-center gap-2">
                    <div className="flex-1 h-7 bg-gray-100 rounded relative overflow-hidden">
                      {day.sessions > 0 && (
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded transition-all"
                          style={{ width: `${(day.sessions / maxSessions) * 100}%` }}
                        />
                      )}
                    </div>
                    <span className="text-sm font-medium text-gray-700 w-6 text-right">{day.sessions}</span>
                  </div>
                  <span className="text-xs text-gray-400 w-14 text-right flex-shrink-0">
                    {day.totalMinutes > 0 ? `${day.totalMinutes}m` : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6">Top Tags</h2>
          {tagStats.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400 gap-2">
              <Target size={28} />
              <p className="text-center text-sm">No tagged sessions yet. Add tags to your sessions to see breakdowns here.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {tagStats.map((tag, index) => (
                <div key={tag.tag} className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="flex-shrink-0 w-5 h-5 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center text-xs font-bold">
                      {index + 1}
                    </div>
                    <span className="flex-1 text-sm font-medium text-gray-900 truncate">{tag.tag}</span>
                    <span className="text-xs text-gray-500">{tag.totalMinutes}m</span>
                  </div>
                  <div className="ml-7 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-400 rounded-full"
                      style={{ width: `${(tag.totalMinutes / tagStats[0].totalMinutes) * 100}%` }}
                    />
                  </div>
                  <p className="ml-7 text-xs text-gray-400">{tag.count} sessions</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
