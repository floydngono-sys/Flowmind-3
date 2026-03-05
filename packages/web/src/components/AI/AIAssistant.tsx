import { useState, useEffect, useRef, useMemo } from 'react';
import { Send, X, Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useFeatureGate } from '../../hooks/useFeatureGate';
import { ConversationService } from '../../services/ConversationService';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AIAssistantProps {
  onClose?: () => void;
  context?: string;
}

export function AIAssistant({ onClose, context }: AIAssistantProps) {
  const { user } = useAuth();
  const { hasAccess: hasAccess } = useFeatureGate('conversationalAssistant');
  const conversationService = useMemo(
    () => (user ? new ConversationService(user.id) : null),
    [user]
  );

  const [messages, setMessages] = useState<Message[]>(() => {
    if (conversationService) {
      const history = conversationService.getHistory();
      if (history.length > 0) {
        return history.map(h => ({ role: h.role as 'user' | 'assistant', content: h.content }));
      }
    }
    return [
      {
        role: 'assistant',
        content: 'Hi! I\'m your FlowMind assistant. How can I help you with your productivity today?',
      },
    ];
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || !user || loading || !conversationService) return;

    const userMessage = input.trim();
    setInput('');

    const newUserMessage = { role: 'user' as const, content: userMessage };
    setMessages(prev => [...prev, newUserMessage]);
    conversationService.addMessage('user', userMessage);

    setLoading(true);

    try {
      const contextInfo = context || (await conversationService.buildContext());

      const recentMessages = conversationService.getRecentMessages(6);
      const messagesToSend = recentMessages.map(m => ({
        role: m.role === 'system' ? 'user' : m.role,
        content: m.content,
      }));

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const response = await fetch(`${supabaseUrl}/functions/v1/ai-chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          messages: messagesToSend,
          context: contextInfo,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get response');
      }

      const data = await response.json();
      const assistantMessage = { role: 'assistant' as const, content: data.message };

      setMessages(prev => [...prev, assistantMessage]);
      conversationService.addMessage('assistant', data.message);
    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage = {
        role: 'assistant' as const,
        content: 'Sorry, I encountered an error. Please try again.',
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const clearConversation = () => {
    if (conversationService) {
      conversationService.clearHistory();
      setMessages([
        {
          role: 'assistant',
          content: 'Hi! I\'m your FlowMind assistant. How can I help you with your productivity today?',
        },
      ]);
    }
  };

  if (!hasAccess) {
    return (
      <div className="flex items-center justify-center h-64 md:h-96 bg-gradient-to-br from-blue-50 to-cyan-50 rounded-lg border border-blue-200">
        <div className="text-center p-6">
          <Sparkles size={32} className="mx-auto text-blue-600 mb-3" />
          <p className="text-gray-900 font-semibold mb-2">AI Assistant</p>
          <p className="text-gray-600 text-sm">Upgrade to Pro to access the AI assistant</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen md:h-96 bg-white border border-gray-200 md:rounded-lg overflow-hidden">
      <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-600 to-blue-500 text-white">
        <div className="flex items-center gap-2">
          <Sparkles size={20} />
          <h3 className="font-semibold">FlowMind Assistant</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={clearConversation}
            className="p-1 hover:bg-white/20 rounded transition-colors"
            title="Clear conversation"
          >
            <Trash2 size={18} />
          </button>
          {onClose && (
            <button onClick={onClose} className="p-1 hover:bg-white/20 rounded transition-colors">
              <X size={20} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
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

      <div className="border-t border-gray-200 bg-gray-50">
        <div className="p-2 flex flex-wrap gap-1">
          <button
            onClick={() => setInput('Help me create a plan for today')}
            className="px-2 py-1 bg-white border border-gray-200 rounded text-xs text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Create plan
          </button>
          <button
            onClick={() => setInput('Suggest a break activity')}
            className="px-2 py-1 bg-white border border-gray-200 rounded text-xs text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Suggest break
          </button>
          <button
            onClick={() => setInput('How can I improve my focus?')}
            className="px-2 py-1 bg-white border border-gray-200 rounded text-xs text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Improve focus
          </button>
        </div>
        <div className="px-4 pb-4 pt-2 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyPress={e => e.key === 'Enter' && sendMessage()}
            placeholder="Ask me anything..."
            disabled={loading}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 text-sm"
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || loading}
            className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
