import { useState, useEffect } from 'react';
import { MessageCircle, Archive, Trash2, ChevronRight, Calendar, Sparkles } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { ConversationService, PlanningConversation } from '../../services/ConversationService';

interface ConversationHistoryProps {
  onSelectConversation?: (conversationId: string) => void;
}

export function ConversationHistory({ onSelectConversation }: ConversationHistoryProps) {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<PlanningConversation[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('active');

  useEffect(() => {
    loadConversations();
  }, [user]);

  const loadConversations = async () => {
    if (!user) return;

    setLoading(true);
    const conversationService = new ConversationService(user.id);

    try {
      const active = await conversationService.getActivePlanningConversations();
      setConversations(active);
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'goal_planning':
        return { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Goal Planning' };
      case 'task_refinement':
        return { bg: 'bg-purple-100', text: 'text-purple-700', label: 'Task Refinement' };
      case 'dependency_mapping':
        return { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Dependency Mapping' };
      case 'schedule_optimization':
        return { bg: 'bg-green-100', text: 'text-green-700', label: 'Schedule Optimization' };
      default:
        return { bg: 'bg-gray-100', text: 'text-gray-700', label: 'Conversation' };
    }
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  const filteredConversations = conversations.filter((conv) => {
    if (filter === 'active') return conv.status === 'active';
    if (filter === 'completed') return conv.status === 'completed';
    return true;
  });

  if (loading) {
    return (
      <div className="p-6 text-center">
        <p className="text-gray-500">Loading conversations...</p>
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="p-6 text-center">
        <MessageCircle size={32} className="mx-auto text-gray-400 mb-3" />
        <p className="text-gray-600 font-medium mb-2">No planning conversations yet</p>
        <p className="text-sm text-gray-500">Start a new planning session to see your conversations here.</p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="flex gap-2 px-6 py-4 border-b border-gray-200">
        {['active', 'completed', 'all'].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab as any)}
            className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
              filter === tab
                ? 'bg-blue-100 text-blue-700'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
        {filteredConversations.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-gray-500 text-sm">No {filter} conversations</p>
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const typeInfo = getTypeColor(conv.conversationType);
            return (
              <button
                key={conv.id}
                onClick={() => onSelectConversation?.(conv.id)}
                className="w-full p-4 hover:bg-gray-50 transition-colors text-left group"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-3 flex-1">
                    <Sparkles size={16} className="text-blue-600 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-gray-900 truncate">{conv.title}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${typeInfo.bg} ${typeInfo.text}`}>
                          {typeInfo.label}
                        </span>
                        <span className="text-xs text-gray-500 flex items-center gap-1">
                          <Calendar size={12} />
                          {formatDate(conv.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={20} className="text-gray-400 group-hover:text-gray-600 transition-colors flex-shrink-0" />
                </div>

                {Object.keys(conv.contextSummary).length > 0 && (
                  <div className="ml-7 text-xs text-gray-600">
                    {Object.entries(conv.contextSummary)
                      .slice(0, 2)
                      .map(([key, value]) => (
                        <p key={key}>
                          <span className="font-medium">{key}:</span> {String(value).substring(0, 40)}...
                        </p>
                      ))}
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>

      <div className="px-6 py-4 border-t border-gray-200 flex gap-2">
        <button className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors flex items-center justify-center gap-2">
          <Archive size={16} />
          Archive Selected
        </button>
        <button className="flex-1 px-3 py-2 text-sm border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors flex items-center justify-center gap-2">
          <Trash2 size={16} />
          Delete Selected
        </button>
      </div>
    </div>
  );
}
