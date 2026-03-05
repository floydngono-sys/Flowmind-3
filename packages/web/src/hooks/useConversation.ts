import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { ConversationService } from '../services/ConversationService';
import type {
  Message,
  PlanningConversation,
  ExtractedContext,
  ConversationMetrics,
  ContextWindow,
  Suggestion,
} from '../services/ConversationService';

let conversationServiceInstance: ConversationService | null = null;

function getConversationService(userId: string | undefined): ConversationService | null {
  if (!userId) return null;
  if (conversationServiceInstance && userId === conversationServiceInstance['userId']) {
    return conversationServiceInstance;
  }
  conversationServiceInstance = new ConversationService(userId);
  return conversationServiceInstance;
}

export function useConversationHistory(userId?: string) {
  const { user: authUser } = useAuth();
  const targetUserId = userId || authUser?.id;
  const [messages, setMessages] = useState<Message[]>([]);

  useEffect(() => {
    const service = getConversationService(targetUserId);
    if (!service) return;

    setMessages(service.getHistory());
  }, [targetUserId]);

  const addMessage = useCallback((role: 'user' | 'assistant', content: string) => {
    const service = getConversationService(targetUserId);
    if (!service) return;

    service.addMessage(role, content);
    setMessages(service.getHistory());
  }, [targetUserId]);

  const clearHistory = useCallback(() => {
    const service = getConversationService(targetUserId);
    if (!service) return;

    service.clearHistory();
    setMessages([]);
  }, [targetUserId]);

  return { messages, addMessage, clearHistory };
}

export function useConversationContext() {
  const { user } = useAuth();
  const [context, setContext] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(false);

  const buildContext = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    const service = getConversationService(user.id);
    if (!service) {
      setLoading(false);
      return;
    }

    try {
      const contextString = await service.buildContext();
      setContext({ raw: contextString });
    } catch (error) {
      console.error('Failed to build context:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  return { context, buildContext, loading };
}

export function usePlanningConversation(conversationId?: string) {
  const { user } = useAuth();
  const [conversation, setConversation] = useState<PlanningConversation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user || !conversationId) {
      setConversation(null);
      return;
    }

    (async () => {
      setLoading(true);
      const service = getConversationService(user.id);
      if (!service) {
        setLoading(false);
        return;
      }

      try {
        const conv = await service.getPlanningConversation(conversationId);
        setConversation(conv);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch conversation'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user, conversationId]);

  const updateTitle = useCallback(
    async (newTitle: string) => {
      if (!user || !conversationId) return false;

      const service = getConversationService(user.id);
      if (!service) return false;

      const success = await service.updateConversationTitle(conversationId, newTitle);
      if (success && conversation) {
        setConversation({ ...conversation, title: newTitle });
      }
      return success;
    },
    [user, conversationId, conversation]
  );

  const archive = useCallback(async () => {
    if (!user || !conversationId) return false;

    const service = getConversationService(user.id);
    if (!service) return false;

    return await service.archiveConversation(conversationId);
  }, [user, conversationId]);

  const complete = useCallback(async () => {
    if (!user || !conversationId) return false;

    const service = getConversationService(user.id);
    if (!service) return false;

    return await service.completePlanningConversation(conversationId);
  }, [user, conversationId]);

  return { conversation, loading, error, updateTitle, archive, complete };
}

export function usePlanningMessages(conversationId?: string) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user || !conversationId) {
      setMessages([]);
      return;
    }

    (async () => {
      setLoading(true);
      const service = getConversationService(user.id);
      if (!service) {
        setLoading(false);
        return;
      }

      try {
        const msgs = await service.getPlanningMessages(conversationId);
        setMessages(msgs);
      } catch (error) {
        console.error('Failed to fetch messages:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, conversationId]);

  const addMessage = useCallback(
    async (role: 'user' | 'assistant' | 'system', content: string) => {
      if (!user || !conversationId) return false;

      const service = getConversationService(user.id);
      if (!service) return false;

      const message: Message = { role, content, timestamp: new Date() };
      const success = await service.savePlanningMessage(conversationId, message);

      if (success) {
        setMessages(prev => [...prev, message]);
      }

      return success;
    },
    [user, conversationId]
  );

  return { messages, loading, addMessage };
}

export function useActivePlanningConversations() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<PlanningConversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setConversations([]);
      setLoading(false);
      return;
    }

    (async () => {
      setLoading(true);
      const service = getConversationService(user.id);
      if (!service) {
        setLoading(false);
        return;
      }

      try {
        const convs = await service.getActivePlanningConversations();
        setConversations(convs);
      } catch (error) {
        console.error('Failed to fetch conversations:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  const createConversation = useCallback(
    async (
      title: string,
      type: 'goal_planning' | 'task_refinement' | 'dependency_mapping' | 'schedule_optimization'
    ) => {
      if (!user) return null;

      const service = getConversationService(user.id);
      if (!service) return null;

      const conv = await service.createPlanningConversation(title, type);
      if (conv) {
        setConversations(prev => [conv, ...prev]);
      }
      return conv;
    },
    [user]
  );

  return { conversations, loading, createConversation };
}

export function useConversationContext(conversationId?: string) {
  const { user } = useAuth();
  const [context, setContext] = useState<ExtractedContext[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user || !conversationId) {
      setContext([]);
      return;
    }

    (async () => {
      setLoading(true);
      const service = getConversationService(user.id);
      if (!service) {
        setLoading(false);
        return;
      }

      try {
        const ctx = await service.getContextHistory(conversationId);
        setContext(ctx);
      } catch (error) {
        console.error('Failed to fetch context:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, conversationId]);

  const addContext = useCallback(
    async (key: string, value: any, confidence?: number) => {
      if (!user || !conversationId) return false;

      const service = getConversationService(user.id);
      if (!service) return false;

      return await service.extractAndSaveContext(conversationId, key, value, confidence);
    },
    [user, conversationId]
  );

  const updateContext = useCallback(
    async (key: string, value: any, confidence?: number) => {
      if (!user || !conversationId) return false;

      const service = getConversationService(user.id);
      if (!service) return false;

      return await service.updateContextValue(conversationId, key, value, confidence);
    },
    [user, conversationId]
  );

  const getRecent = useCallback(
    async (limit: number = 5) => {
      if (!user || !conversationId) return [];

      const service = getConversationService(user.id);
      if (!service) return [];

      return await service.getRecentContext(conversationId, limit);
    },
    [user, conversationId]
  );

  return { context, loading, addContext, updateContext, getRecent };
}

export function useConversationMetrics(conversationId?: string) {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<ConversationMetrics | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user || !conversationId) {
      setMetrics(null);
      return;
    }

    (async () => {
      setLoading(true);
      const service = getConversationService(user.id);
      if (!service) {
        setLoading(false);
        return;
      }

      try {
        const m = await service.getConversationMetrics(conversationId);
        setMetrics(m);
      } catch (error) {
        console.error('Failed to fetch metrics:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, conversationId]);

  return { metrics, loading };
}

export function useContextWindow(messages: Message[], maxTokens: number = 4000) {
  const { user } = useAuth();
  const [window, setWindow] = useState<ContextWindow | null>(null);

  useEffect(() => {
    if (!user) return;

    const service = getConversationService(user.id);
    if (!service) return;

    const ctx = service.getContextWindow(messages, maxTokens, true);
    setWindow(ctx);
  }, [user, messages, maxTokens]);

  return window;
}

export function useSuggestions(conversationId?: string) {
  const { user } = useAuth();
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user || !conversationId) {
      setSuggestions([]);
      return;
    }

    (async () => {
      setLoading(true);
      const service = getConversationService(user.id);
      if (!service) {
        setLoading(false);
        return;
      }

      try {
        const sugg = await service.getSuggestions(conversationId);
        setSuggestions(sugg);
      } catch (error) {
        console.error('Failed to fetch suggestions:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, conversationId]);

  const accept = useCallback(
    async (suggestionId: string) => {
      if (!user) return false;

      const service = getConversationService(user.id);
      if (!service) return false;

      const success = await service.acceptSuggestion(suggestionId);
      if (success) {
        setSuggestions(prev =>
          prev.map(s => (s.id === suggestionId ? { ...s, accepted: true } : s))
        );
      }
      return success;
    },
    [user]
  );

  const reject = useCallback(
    async (suggestionId: string) => {
      if (!user) return false;

      const service = getConversationService(user.id);
      if (!service) return false;

      const success = await service.rejectSuggestion(suggestionId);
      if (success) {
        setSuggestions(prev =>
          prev.map(s => (s.id === suggestionId ? { ...s, accepted: false } : s))
        );
      }
      return success;
    },
    [user]
  );

  return { suggestions, loading, accept, reject };
}

export function useArchivedConversations() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<PlanningConversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setConversations([]);
      setLoading(false);
      return;
    }

    (async () => {
      setLoading(true);
      const service = getConversationService(user.id);
      if (!service) {
        setLoading(false);
        return;
      }

      try {
        const convs = await service.getArchivedConversations();
        setConversations(convs);
      } catch (error) {
        console.error('Failed to fetch archived conversations:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  return { conversations, loading };
}

export function useSearchConversations() {
  const { user } = useAuth();
  const [results, setResults] = useState<PlanningConversation[]>([]);
  const [loading, setLoading] = useState(false);

  const search = useCallback(
    async (query: string) => {
      if (!user || !query.trim()) {
        setResults([]);
        return [];
      }

      setLoading(true);
      const service = getConversationService(user.id);
      if (!service) {
        setLoading(false);
        return [];
      }

      try {
        const convs = await service.searchConversations(query);
        setResults(convs);
        return convs;
      } catch (error) {
        console.error('Failed to search conversations:', error);
        return [];
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  return { results, loading, search };
}
