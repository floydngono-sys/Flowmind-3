import { useState, useEffect, useRef } from 'react';
import { Send, X, ChevronRight, CheckCircle2, Lightbulb } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { ConversationService } from '../../services/ConversationService';

interface PlanningWizardProps {
  goalId?: string;
  onComplete?: (context: Record<string, any>) => void;
  onClose?: () => void;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface PlanningStep {
  id: string;
  title: string;
  completed: boolean;
  question: string;
  contextKey: string;
}

export function PlanningWizard({ goalId, onComplete, onClose }: PlanningWizardProps) {
  const { user } = useAuth();
  const conversationService = user ? new ConversationService(user.id) : null;

  const [planningSteps, setPlanningSteps] = useState<PlanningStep[]>([
    {
      id: 'timeline',
      title: 'Timeline',
      completed: false,
      question: 'When do you want to complete this? (e.g., today, this week, by Friday)',
      contextKey: 'timeline',
    },
    {
      id: 'resources',
      title: 'Resources',
      completed: false,
      question: 'What resources or tools do you need to complete this?',
      contextKey: 'resources',
    },
    {
      id: 'constraints',
      title: 'Constraints',
      completed: false,
      question: 'Are there any constraints or blockers to consider?',
      contextKey: 'constraints',
    },
    {
      id: 'deliverables',
      title: 'Deliverables',
      completed: false,
      question: 'What are the key deliverables or milestones?',
      contextKey: 'deliverables',
    },
  ]);

  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Great! I\'ll help you plan this step by step. Let me ask you a few questions to create a solid plan.',
      timestamp: new Date(),
    },
  ]);

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [collectedContext, setCollectedContext] = useState<Record<string, string>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    const initializeConversation = async () => {
      if (conversationService) {
        const conversation = await conversationService.createPlanningConversation(
          'Planning Session',
          'goal_planning',
          goalId
        );
        if (conversation) {
          setConversationId(conversation.id);
        }
      }
    };
    initializeConversation();
  }, [conversationService, goalId]);

  const currentStep = planningSteps[currentStepIndex];
  const isLastStep = currentStepIndex === planningSteps.length - 1;
  const allStepsCompleted = planningSteps.every((s) => s.completed);

  const handleSendMessage = async () => {
    if (!input.trim() || !conversationId) return;

    const userMessage = input.trim();
    setInput('');

    const newMessage: Message = {
      role: 'user',
      content: userMessage,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, newMessage]);

    if (conversationService) {
      await conversationService.savePlanningMessage(conversationId, {
        role: 'user',
        content: userMessage,
        timestamp: new Date(),
        planningIntent: currentStep?.contextKey,
      });

      await conversationService.extractAndSaveContext(conversationId, currentStep?.contextKey || '', userMessage, 0.8);
    }

    setCollectedContext((prev) => ({
      ...prev,
      [currentStep?.contextKey || '']: userMessage,
    }));

    setLoading(true);

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const response = await fetch(`${supabaseUrl}/functions/v1/ai-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          messages: [
            {
              role: 'user',
              content: `Planning context: ${currentStep?.title}. User response: "${userMessage}". Acknowledge their response and provide one brief insight or follow-up if needed.`,
            },
          ],
          context: `Current planning step: ${currentStep?.title}`,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const assistantMessage: Message = {
          role: 'assistant',
          content: data.message,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, assistantMessage]);

        if (conversationService) {
          await conversationService.savePlanningMessage(conversationId, {
            role: 'assistant',
            content: data.message,
            timestamp: new Date(),
            messageType: 'suggestion',
          });
        }

        if (!isLastStep) {
          setTimeout(() => {
            setPlanningSteps((prev) =>
              prev.map((step, i) => (i === currentStepIndex ? { ...step, completed: true } : step))
            );
            setCurrentStepIndex((prev) => prev + 1);
          }, 1000);
        } else {
          setPlanningSteps((prev) =>
            prev.map((step, i) => (i === currentStepIndex ? { ...step, completed: true } : step))
          );
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async () => {
    if (conversationId && conversationService) {
      await conversationService.completePlanningConversation(conversationId);
    }
    onComplete?.(collectedContext);
    onClose?.();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900">Planning Assistant</h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-xs px-4 py-2 rounded-lg ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white rounded-br-none'
                      : 'bg-gray-100 text-gray-900 rounded-bl-none'
                  }`}
                >
                  <p className="text-sm">{msg.content}</p>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-gray-100 text-gray-900 px-4 py-2 rounded-lg rounded-bl-none">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-gray-200 p-6 bg-gray-50">
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex gap-2">
              <Lightbulb size={18} className="text-blue-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-blue-900 mb-1">{currentStep?.title}</p>
                <p className="text-sm text-blue-700">{currentStep?.question}</p>
              </div>
            </div>

            <div className="flex gap-2 mb-4">
              {planningSteps.map((step, index) => (
                <div
                  key={step.id}
                  className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${
                    step.completed
                      ? 'bg-green-100 text-green-700'
                      : index === currentStepIndex
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {step.completed ? <CheckCircle2 size={12} /> : <span className="w-3 h-3 rounded-full bg-current" />}
                  {step.title}
                </div>
              ))}
            </div>

            {!allStepsCompleted ? (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Your answer..."
                  disabled={loading}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 text-sm"
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!input.trim() || loading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                >
                  <Send size={16} />
                  <span className="hidden sm:inline">Next</span>
                </button>
              </div>
            ) : (
              <button
                onClick={handleComplete}
                className="w-full px-4 py-2 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={18} />
                Complete Planning
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
