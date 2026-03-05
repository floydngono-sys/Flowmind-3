import { useState } from 'react';
import { Sparkles, X, Wand2 } from 'lucide-react';
import { AIAssistant } from './AIAssistant';
import { PlanningWizard } from './PlanningWizard';
import { ConversationHistory } from './ConversationHistory';

interface EnhancedPlanningAssistantProps {
  isOpen: boolean;
  goalId?: string;
  onClose?: () => void;
  onPlanningComplete?: (context: Record<string, any>) => void;
}

type AssistantView = 'main' | 'planning' | 'chat' | 'history';

export function EnhancedPlanningAssistant({
  isOpen,
  goalId,
  onClose,
  onPlanningComplete,
}: EnhancedPlanningAssistantProps) {
  const [currentView, setCurrentView] = useState<AssistantView>('main');
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleStartPlanning = () => {
    setCurrentView('planning');
  };

  const handleStartChat = () => {
    setCurrentView('chat');
  };

  const handleViewHistory = () => {
    setCurrentView('history');
  };

  const handleSelectConversation = (conversationId: string) => {
    setSelectedConversationId(conversationId);
  };

  const handlePlanningComplete = (context: Record<string, any>) => {
    onPlanningComplete?.(context);
    setCurrentView('main');
  };

  if (currentView === 'planning') {
    return (
      <PlanningWizard
        goalId={goalId}
        onComplete={handlePlanningComplete}
        onClose={() => setCurrentView('main')}
      />
    );
  }

  if (currentView === 'chat') {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
          <AIAssistant
            onClose={() => setCurrentView('main')}
            context={`Planning for goal: ${goalId || 'general planning'}`}
          />
        </div>
      </div>
    );
  }

  if (currentView === 'history') {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h2 className="text-2xl font-bold text-gray-900">Planning History</h2>
            <button
              onClick={() => setCurrentView('main')}
              className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X size={24} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <ConversationHistory onSelectConversation={handleSelectConversation} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full">
        <div className="p-8">
          <div className="flex items-center gap-3 mb-6">
            <Sparkles size={32} className="text-blue-600" />
            <h2 className="text-2xl font-bold text-gray-900">Planning Assistant</h2>
          </div>

          <p className="text-gray-600 mb-8">
            Choose how you'd like to plan your work. Our AI assistant can help you decompose goals, refine tasks, and
            optimize your schedule.
          </p>

          <div className="space-y-3 mb-8">
            <button
              onClick={handleStartPlanning}
              className="w-full p-4 border-2 border-blue-200 rounded-lg hover:bg-blue-50 transition-colors text-left group"
            >
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-bold text-gray-900 flex items-center gap-2">
                  <Wand2 size={20} className="text-blue-600" />
                  Guided Planning Wizard
                </h3>
              </div>
              <p className="text-sm text-gray-600 ml-8">
                Step-by-step guided planning with structured questions about timeline, resources, constraints, and
                deliverables.
              </p>
            </button>

            <button
              onClick={handleStartChat}
              className="w-full p-4 border-2 border-purple-200 rounded-lg hover:bg-purple-50 transition-colors text-left group"
            >
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-bold text-gray-900 flex items-center gap-2">
                  <Sparkles size={20} className="text-purple-600" />
                  Free-form Chat
                </h3>
              </div>
              <p className="text-sm text-gray-600 ml-8">
                Have a natural conversation with the AI about your planning needs, ask questions, and get suggestions.
              </p>
            </button>

            <button
              onClick={handleViewHistory}
              className="w-full p-4 border-2 border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-left group"
            >
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-bold text-gray-900">View Planning History</h3>
              </div>
              <p className="text-sm text-gray-600">Review past planning conversations and decisions.</p>
            </button>
          </div>

          <button
            onClick={onClose}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
