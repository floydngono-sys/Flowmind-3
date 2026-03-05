import { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LoginForm } from './components/Auth/LoginForm';
import { SignUpForm } from './components/Auth/SignUpForm';
import { Timer } from './components/Timer/Timer';
import { TaskList } from './components/Tasks/TaskList';
import { Settings } from './components/Settings/Settings';
import { Analytics } from './components/Analytics/Analytics';
import { SessionHistory } from './components/History/SessionHistory';
import { Planner } from './components/Planner/Planner';
import { AIAssistant } from './components/AI/AIAssistant';
import { UpdateNotification } from './components/UpdateNotification';
import { CheckSquare, BarChart3, Settings as SettingsIcon, LogOut, Clock, TrendingUp, MessageCircle, X, Calendar, Activity } from 'lucide-react';

type View = 'timer' | 'tasks' | 'planner' | 'history' | 'analytics' | 'settings';

function AuthScreen() {
  const [showLogin, setShowLogin] = useState(true);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl">
        {showLogin ? (
          <LoginForm onToggle={() => setShowLogin(false)} />
        ) : (
          <SignUpForm onToggle={() => setShowLogin(true)} />
        )}
      </div>
    </div>
  );
}

function AppContent() {
  const { user, userProfile, signOut } = useAuth();
  const [currentView, setCurrentView] = useState<View>('timer');
  const [activeTask, setActiveTask] = useState<{ id: string; title: string; duration: number; remainingSeconds?: number } | null>(null);
  const [showAIAssistant, setShowAIAssistant] = useState(false);

  if (!user || !userProfile) {
    return <AuthScreen />;
  }

  const startTaskTimer = (taskId: string, taskTitle: string, duration: number, remainingSeconds?: number) => {
    setActiveTask({ id: taskId, title: taskTitle, duration, remainingSeconds });
    setCurrentView('timer');
  };

  const clearActiveTask = () => {
    setActiveTask(null);
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 safe-area-inset">
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-8">
              <h1 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                FlowMind
              </h1>

              <div className="hidden md:flex gap-1">
                <button
                  onClick={() => setCurrentView('timer')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                    currentView === 'timer'
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <BarChart3 size={20} />
                  Focus
                </button>

                <button
                  onClick={() => setCurrentView('tasks')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                    currentView === 'tasks'
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <CheckSquare size={20} />
                  Goals
                </button>

                <button
                  onClick={() => setCurrentView('planner')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                    currentView === 'planner'
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Calendar size={20} />
                  Planner
                </button>

                <button
                  onClick={() => setCurrentView('history')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                    currentView === 'history'
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Clock size={20} />
                  History
                </button>

                <button
                  onClick={() => setCurrentView('analytics')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                    currentView === 'analytics'
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <TrendingUp size={20} />
                  Analytics
                </button>

                <button
                  onClick={() => setCurrentView('settings')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                    currentView === 'settings'
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <SettingsIcon size={20} />
                  Settings
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4">
              <span className="hidden sm:inline text-sm text-gray-600">{userProfile.email}</span>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 text-gray-600 hover:bg-gray-50 rounded-lg font-medium transition-colors"
              >
                <LogOut size={20} />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="py-4 sm:py-8 pb-20 md:pb-8">
        {currentView === 'timer' && <Timer activeTask={activeTask} onTaskComplete={clearActiveTask} />}
        {currentView === 'tasks' && <TaskList onStartTask={startTaskTimer} />}
        {currentView === 'planner' && <Planner />}
        {currentView === 'history' && <SessionHistory />}
        {currentView === 'analytics' && <Analytics />}
        {currentView === 'settings' && <Settings />}
      </main>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40 safe-area-bottom">
        <div className="grid grid-cols-6 gap-0.5 px-1 py-2">
          <button
            onClick={() => setCurrentView('timer')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg transition-colors ${
              currentView === 'timer' ? 'text-blue-600' : 'text-gray-500'
            }`}
          >
            <BarChart3 size={18} />
            <span className="text-[10px] font-medium">Focus</span>
          </button>
          <button
            onClick={() => setCurrentView('tasks')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg transition-colors ${
              currentView === 'tasks' ? 'text-blue-600' : 'text-gray-500'
            }`}
          >
            <CheckSquare size={18} />
            <span className="text-[10px] font-medium">Goals</span>
          </button>
          <button
            onClick={() => setCurrentView('planner')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg transition-colors ${
              currentView === 'planner' ? 'text-blue-600' : 'text-gray-500'
            }`}
          >
            <Calendar size={18} />
            <span className="text-[10px] font-medium">Planner</span>
          </button>
          <button
            onClick={() => setCurrentView('history')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg transition-colors ${
              currentView === 'history' ? 'text-blue-600' : 'text-gray-500'
            }`}
          >
            <Clock size={18} />
            <span className="text-[10px] font-medium">History</span>
          </button>
          <button
            onClick={() => setCurrentView('analytics')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg transition-colors ${
              currentView === 'analytics' ? 'text-blue-600' : 'text-gray-500'
            }`}
          >
            <Activity size={18} />
            <span className="text-[10px] font-medium">Stats</span>
          </button>
          <button
            onClick={() => setCurrentView('settings')}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg transition-colors ${
              currentView === 'settings' ? 'text-blue-600' : 'text-gray-500'
            }`}
          >
            <SettingsIcon size={18} />
            <span className="text-[10px] font-medium">Settings</span>
          </button>
        </div>
      </nav>

      <button
        onClick={() => setShowAIAssistant(!showAIAssistant)}
        className="fixed bottom-20 md:bottom-6 right-6 z-50 p-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-full shadow-lg hover:shadow-xl transition-all hover:scale-105"
        aria-label="AI Assistant"
      >
        {showAIAssistant ? <X size={24} /> : <MessageCircle size={24} />}
      </button>

      {showAIAssistant && (
        <>
          <div
            className="fixed inset-0 bg-black/20 z-40 md:hidden"
            onClick={() => setShowAIAssistant(false)}
          />

          <div className={`fixed z-50 transition-transform duration-300 ${
            showAIAssistant ? 'translate-x-0' : 'translate-x-full'
          } md:bottom-24 md:right-6 md:w-96 md:rounded-lg md:shadow-2xl bottom-0 left-0 right-0 md:left-auto md:top-auto top-0`}>
            <AIAssistant onClose={() => setShowAIAssistant(false)} />
          </div>
        </>
      )}

      <UpdateNotification />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
