import { supabase } from '../lib/supabase';

export interface Message {
  id?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  messageType?: 'text' | 'suggestion' | 'question' | 'clarification';
  planningIntent?: string;
}

export interface ConversationContext {
  currentTask?: {
    id: string;
    title: string;
    duration: number;
  };
  tasksCount?: number;
  completedToday?: number;
  dailyGoal?: number;
  currentStreak?: number;
  currentTime?: string;
}

export interface PlanningConversation {
  id: string;
  title: string;
  conversationType: 'goal_planning' | 'task_refinement' | 'dependency_mapping' | 'schedule_optimization';
  status: 'active' | 'completed' | 'archived';
  contextSummary: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  messageCount?: number;
  lastMessageAt?: Date;
}

export interface ExtractedContext {
  key: string;
  value: any;
  confidence: number;
  timestamp?: Date;
  source?: 'message' | 'explicit' | 'inferred';
}

export interface ConversationSummary {
  conversationId: string;
  summary: string;
  keyPoints: string[];
  decisions: string[];
  actionItems: string[];
  context: Record<string, any>;
  tokenCount: number;
  generatedAt: Date;
}

export interface MessageCluster {
  role: 'user' | 'assistant';
  messages: Message[];
  topic: string;
  startIndex: number;
  endIndex: number;
  relevanceScore: number;
}

export interface ContextWindow {
  messages: Message[];
  contextTokens: number;
  maxTokens: number;
  utilization: number;
  includesSummary: boolean;
  summaryTokenCount: number;
}

export interface ConversationMetrics {
  messageCount: number;
  userMessages: number;
  assistantMessages: number;
  averageMessageLength: number;
  topicDiversity: number;
  contextExtractionRate: number;
  averageConfidence: number;
  conversationDuration: number;
}

export interface Suggestion {
  id: string;
  conversationId: string;
  type: 'task_breakdown' | 'timeline_adjustment' | 'risk_mitigation' | 'resource_optimization';
  text: string;
  reasoning: string;
  accepted?: boolean;
  createdAt: Date;
}

export class ConversationService {
  private conversationHistory: Message[] = [];
  private readonly MAX_HISTORY = 10;

  constructor(private userId: string) {
    this.loadHistory();
  }

  private loadHistory(): void {
    try {
      const saved = localStorage.getItem(`conversation_history_${this.userId}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        this.conversationHistory = parsed.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp),
        }));
      }
    } catch (error) {
      console.error('Failed to load conversation history:', error);
      this.conversationHistory = [];
    }
  }

  private saveHistory(): void {
    try {
      localStorage.setItem(
        `conversation_history_${this.userId}`,
        JSON.stringify(this.conversationHistory)
      );
    } catch (error) {
      console.error('Failed to save conversation history:', error);
    }
  }

  addMessage(role: 'user' | 'assistant', content: string): void {
    const message: Message = {
      role,
      content,
      timestamp: new Date(),
    };

    this.conversationHistory.push(message);

    if (this.conversationHistory.length > this.MAX_HISTORY * 2) {
      this.conversationHistory = this.conversationHistory.slice(-this.MAX_HISTORY * 2);
    }

    this.saveHistory();
  }

  getHistory(): Message[] {
    return [...this.conversationHistory];
  }

  clearHistory(): void {
    this.conversationHistory = [];
    try {
      localStorage.removeItem(`conversation_history_${this.userId}`);
    } catch (error) {
      console.error('Failed to clear conversation history:', error);
    }
  }

  async buildContext(): Promise<string> {
    try {
      const [tasksResult, sessionsResult, settingsResult] = await Promise.all([
        supabase
          .from('tasks')
          .select('id, title, status, estimated_duration')
          .eq('user_id', this.userId)
          .eq('status', 'pending')
          .order('priority', { ascending: false })
          .limit(5),
        supabase
          .from('sessions')
          .select('id, type, completed')
          .eq('user_id', this.userId)
          .gte('start_time', new Date(new Date().setHours(0, 0, 0, 0)).toISOString())
          .eq('completed', true),
        supabase
          .from('user_settings')
          .select('daily_goal_sessions')
          .eq('user_id', this.userId)
          .maybeSingle(),
      ]);

      const tasks = tasksResult.data || [];
      const completedSessions = sessionsResult.data?.filter(s => s.type === 'focus').length || 0;
      const dailyGoal = settingsResult.data?.daily_goal_sessions || 4;

      const currentTime = new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });

      const contextParts = [
        `Current time: ${currentTime}`,
        `Pending tasks: ${tasks.length}`,
        `Completed focus sessions today: ${completedSessions}/${dailyGoal}`,
      ];

      if (tasks.length > 0) {
        const taskList = tasks
          .map((t, i) => `${i + 1}. ${t.title} (${Math.floor(t.estimated_duration / 60)}min)`)
          .join(', ');
        contextParts.push(`Top tasks: ${taskList}`);
      }

      return contextParts.join('\n');
    } catch (error) {
      console.error('Error building context:', error);
      return 'Unable to load user context';
    }
  }

  getRecentMessages(count: number = 6): Message[] {
    return this.conversationHistory.slice(-count);
  }

  async createPlanningConversation(
    title: string,
    conversationType: 'goal_planning' | 'task_refinement' | 'dependency_mapping' | 'schedule_optimization',
    goalPlanningStateId?: string
  ): Promise<PlanningConversation | null> {
    try {
      const { data, error } = await supabase
        .from('planning_conversations')
        .insert({
          user_id: this.userId,
          title,
          conversation_type: conversationType,
          goal_planning_state_id: goalPlanningStateId || null,
          status: 'active',
        })
        .select()
        .single();

      if (error) throw error;

      return {
        id: data.id,
        title: data.title,
        conversationType: data.conversation_type,
        status: data.status,
        contextSummary: data.context_summary || {},
        createdAt: new Date(data.created_at),
        updatedAt: new Date(data.updated_at),
        completedAt: data.completed_at ? new Date(data.completed_at) : undefined,
      };
    } catch (error) {
      console.error('Error creating planning conversation:', error);
      return null;
    }
  }

  async savePlanningMessage(
    conversationId: string,
    message: Message
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('planning_messages')
        .insert({
          planning_conversation_id: conversationId,
          user_id: this.userId,
          role: message.role,
          content: message.content,
          message_type: message.messageType || 'text',
          planning_intent: message.planningIntent,
        });

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error saving planning message:', error);
      return false;
    }
  }

  async extractAndSaveContext(
    conversationId: string,
    contextKey: string,
    contextValue: any,
    confidence: number = 0.75
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('planning_context')
        .insert({
          planning_conversation_id: conversationId,
          user_id: this.userId,
          context_key: contextKey,
          context_value: contextValue,
          confidence_score: confidence,
        });

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error saving context:', error);
      return false;
    }
  }

  async recordPlanningDecision(
    conversationId: string,
    decisionType: 'task_created' | 'dependency_added' | 'timeline_set' | 'priority_set' | 'resource_allocated',
    decisionDetails: any,
    messageId?: string
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('planning_decisions')
        .insert({
          planning_conversation_id: conversationId,
          user_id: this.userId,
          decision_type: decisionType,
          decision_details: decisionDetails,
          message_id: messageId,
        });

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error recording decision:', error);
      return false;
    }
  }

  async getPlanningConversation(conversationId: string): Promise<PlanningConversation | null> {
    try {
      const { data, error } = await supabase
        .from('planning_conversations')
        .select()
        .eq('id', conversationId)
        .eq('user_id', this.userId)
        .single();

      if (error || !data) return null;

      return {
        id: data.id,
        title: data.title,
        conversationType: data.conversation_type,
        status: data.status,
        contextSummary: data.context_summary || {},
        createdAt: new Date(data.created_at),
        updatedAt: new Date(data.updated_at),
        completedAt: data.completed_at ? new Date(data.completed_at) : undefined,
      };
    } catch (error) {
      console.error('Error fetching conversation:', error);
      return null;
    }
  }

  async getPlanningMessages(conversationId: string): Promise<Message[]> {
    try {
      const { data, error } = await supabase
        .from('planning_messages')
        .select()
        .eq('planning_conversation_id', conversationId)
        .eq('user_id', this.userId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      return (data || []).map((msg) => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: new Date(msg.created_at),
        messageType: msg.message_type,
        planningIntent: msg.planning_intent,
      }));
    } catch (error) {
      console.error('Error fetching planning messages:', error);
      return [];
    }
  }

  async getActivePlanningConversations(): Promise<PlanningConversation[]> {
    try {
      const { data, error } = await supabase
        .from('planning_conversations')
        .select()
        .eq('user_id', this.userId)
        .eq('status', 'active')
        .order('updated_at', { ascending: false });

      if (error) throw error;

      return (data || []).map((conv) => ({
        id: conv.id,
        title: conv.title,
        conversationType: conv.conversation_type,
        status: conv.status,
        contextSummary: conv.context_summary || {},
        createdAt: new Date(conv.created_at),
        updatedAt: new Date(conv.updated_at),
        completedAt: conv.completed_at ? new Date(conv.completed_at) : undefined,
      }));
    } catch (error) {
      console.error('Error fetching active conversations:', error);
      return [];
    }
  }

  async completePlanningConversation(conversationId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('planning_conversations')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
        })
        .eq('id', conversationId)
        .eq('user_id', this.userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error completing conversation:', error);
      return false;
    }
  }

  async getSuggestions(conversationId: string): Promise<Suggestion[]> {
    try {
      const { data, error } = await supabase
        .from('planning_suggestions')
        .select()
        .eq('planning_conversation_id', conversationId)
        .eq('user_id', this.userId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return (data || []).map((s) => ({
        id: s.id,
        conversationId: s.planning_conversation_id,
        type: s.suggestion_type,
        text: s.suggestion_text,
        reasoning: s.reasoning,
        accepted: s.accepted,
        createdAt: new Date(s.created_at),
      }));
    } catch (error) {
      console.error('Error fetching suggestions:', error);
      return [];
    }
  }

  async acceptSuggestion(suggestionId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('planning_suggestions')
        .update({ accepted: true })
        .eq('id', suggestionId)
        .eq('user_id', this.userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error accepting suggestion:', error);
      return false;
    }
  }

  async rejectSuggestion(suggestionId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('planning_suggestions')
        .update({ accepted: false })
        .eq('id', suggestionId)
        .eq('user_id', this.userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error rejecting suggestion:', error);
      return false;
    }
  }

  estimateTokenCount(text: string): number {
    return Math.ceil(text.length / 4);
  }

  getContextWindow(
    messages: Message[],
    maxTokens: number = 4000,
    includeSystemContext: boolean = true
  ): ContextWindow {
    let totalTokens = 0;
    const contextMessages: Message[] = [];
    const summaryTokenCount = includeSystemContext ? 500 : 0;

    const availableTokens = maxTokens - summaryTokenCount;

    for (let i = messages.length - 1; i >= 0; i--) {
      const msgTokens = this.estimateTokenCount(messages[i].content);
      if (totalTokens + msgTokens <= availableTokens) {
        contextMessages.unshift(messages[i]);
        totalTokens += msgTokens;
      } else {
        break;
      }
    }

    return {
      messages: contextMessages,
      contextTokens: totalTokens,
      maxTokens,
      utilization: (totalTokens + summaryTokenCount) / maxTokens,
      includesSummary: includeSystemContext,
      summaryTokenCount,
    };
  }

  async getConversationMetrics(conversationId: string): Promise<ConversationMetrics> {
    try {
      const messages = await this.getPlanningMessages(conversationId);

      if (messages.length === 0) {
        return {
          messageCount: 0,
          userMessages: 0,
          assistantMessages: 0,
          averageMessageLength: 0,
          topicDiversity: 0,
          contextExtractionRate: 0,
          averageConfidence: 0,
          conversationDuration: 0,
        };
      }

      const userMessages = messages.filter(m => m.role === 'user');
      const assistantMessages = messages.filter(m => m.role === 'assistant');
      const avgLength = messages.reduce((sum, m) => sum + m.content.length, 0) / messages.length;

      const firstMsg = messages[0];
      const lastMsg = messages[messages.length - 1];
      const duration = lastMsg.timestamp.getTime() - firstMsg.timestamp.getTime();

      const { data: contextData } = await supabase
        .from('planning_context')
        .select()
        .eq('planning_conversation_id', conversationId)
        .eq('user_id', this.userId);

      const avgConfidence = contextData && contextData.length > 0
        ? contextData.reduce((sum, c) => sum + c.confidence_score, 0) / contextData.length
        : 0;

      return {
        messageCount: messages.length,
        userMessages: userMessages.length,
        assistantMessages: assistantMessages.length,
        averageMessageLength: Math.round(avgLength),
        topicDiversity: this.calculateTopicDiversity(messages),
        contextExtractionRate: contextData ? (contextData.length / messages.length) : 0,
        averageConfidence: avgConfidence,
        conversationDuration: duration,
      };
    } catch (error) {
      console.error('Error calculating metrics:', error);
      return {
        messageCount: 0,
        userMessages: 0,
        assistantMessages: 0,
        averageMessageLength: 0,
        topicDiversity: 0,
        contextExtractionRate: 0,
        averageConfidence: 0,
        conversationDuration: 0,
      };
    }
  }

  private calculateTopicDiversity(messages: Message[]): number {
    const keywords = new Set<string>();
    const commonWords = new Set(['the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by']);

    messages.forEach(msg => {
      const words = msg.content.toLowerCase().split(/\s+/);
      words.forEach(word => {
        const cleaned = word.replace(/[^\w]/g, '');
        if (cleaned.length > 3 && !commonWords.has(cleaned)) {
          keywords.add(cleaned);
        }
      });
    });

    return Math.min(1, keywords.size / (messages.length * 2));
  }

  async getContextHistory(conversationId: string): Promise<ExtractedContext[]> {
    try {
      const { data, error } = await supabase
        .from('planning_context')
        .select()
        .eq('planning_conversation_id', conversationId)
        .eq('user_id', this.userId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      return (data || []).map((ctx) => ({
        key: ctx.context_key,
        value: ctx.context_value,
        confidence: ctx.confidence_score,
        timestamp: new Date(ctx.created_at),
        source: 'explicit',
      }));
    } catch (error) {
      console.error('Error fetching context history:', error);
      return [];
    }
  }

  async updateContextValue(
    conversationId: string,
    contextKey: string,
    newValue: any,
    confidence: number = 0.75
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('planning_context')
        .update({
          context_value: newValue,
          confidence_score: confidence,
          updated_at: new Date().toISOString(),
        })
        .eq('planning_conversation_id', conversationId)
        .eq('context_key', contextKey)
        .eq('user_id', this.userId);

      if (error && error.code === 'PGRST116') {
        return await this.extractAndSaveContext(conversationId, contextKey, newValue, confidence);
      }

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error updating context:', error);
      return false;
    }
  }

  async getRecentContext(conversationId: string, limit: number = 5): Promise<ExtractedContext[]> {
    try {
      const { data, error } = await supabase
        .from('planning_context')
        .select()
        .eq('planning_conversation_id', conversationId)
        .eq('user_id', this.userId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return (data || []).map((ctx) => ({
        key: ctx.context_key,
        value: ctx.context_value,
        confidence: ctx.confidence_score,
        timestamp: new Date(ctx.created_at),
        source: 'explicit',
      }));
    } catch (error) {
      console.error('Error fetching recent context:', error);
      return [];
    }
  }

  async archiveConversation(conversationId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('planning_conversations')
        .update({ status: 'archived' })
        .eq('id', conversationId)
        .eq('user_id', this.userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error archiving conversation:', error);
      return false;
    }
  }

  async getArchivedConversations(): Promise<PlanningConversation[]> {
    try {
      const { data, error } = await supabase
        .from('planning_conversations')
        .select()
        .eq('user_id', this.userId)
        .eq('status', 'archived')
        .order('updated_at', { ascending: false });

      if (error) throw error;

      return (data || []).map((conv) => ({
        id: conv.id,
        title: conv.title,
        conversationType: conv.conversation_type,
        status: conv.status,
        contextSummary: conv.context_summary || {},
        createdAt: new Date(conv.created_at),
        updatedAt: new Date(conv.updated_at),
        completedAt: conv.completed_at ? new Date(conv.completed_at) : undefined,
      }));
    } catch (error) {
      console.error('Error fetching archived conversations:', error);
      return [];
    }
  }

  async searchConversations(query: string): Promise<PlanningConversation[]> {
    try {
      const { data, error } = await supabase
        .from('planning_conversations')
        .select()
        .eq('user_id', this.userId)
        .ilike('title', `%${query}%`)
        .order('updated_at', { ascending: false });

      if (error) throw error;

      return (data || []).map((conv) => ({
        id: conv.id,
        title: conv.title,
        conversationType: conv.conversation_type,
        status: conv.status,
        contextSummary: conv.context_summary || {},
        createdAt: new Date(conv.created_at),
        updatedAt: new Date(conv.updated_at),
        completedAt: conv.completed_at ? new Date(conv.completed_at) : undefined,
      }));
    } catch (error) {
      console.error('Error searching conversations:', error);
      return [];
    }
  }

  async updateConversationTitle(conversationId: string, newTitle: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('planning_conversations')
        .update({
          title: newTitle,
          updated_at: new Date().toISOString(),
        })
        .eq('id', conversationId)
        .eq('user_id', this.userId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error updating conversation title:', error);
      return false;
    }
  }

  getRecentConversationHistory(count: number = 15, startFromTurns: number = 0): Message[] {
    const start = Math.max(0, this.conversationHistory.length - count - startFromTurns);
    return this.conversationHistory.slice(start, start + count);
  }

  buildSystemPromptContext(context: ConversationContext): string {
    const parts = [
      'You are an AI assistant helping users plan and organize their goals and tasks.',
      '',
      'Current User Context:',
    ];

    if (context.currentTask) {
      parts.push(`- Currently working on: ${context.currentTask.title}`);
      parts.push(`  Duration: ${Math.floor(context.currentTask.duration / 60)} minutes`);
    }

    if (context.tasksCount !== undefined) {
      parts.push(`- Total pending tasks: ${context.tasksCount}`);
    }

    if (context.completedToday !== undefined && context.dailyGoal !== undefined) {
      parts.push(`- Progress today: ${context.completedToday}/${context.dailyGoal} sessions`);
    }

    if (context.currentStreak !== undefined) {
      parts.push(`- Current streak: ${context.currentStreak} days`);
    }

    if (context.currentTime) {
      parts.push(`- Current time: ${context.currentTime}`);
    }

    return parts.join('\n');
  }

  formatMessageForContext(message: Message): string {
    const roleLabel = message.role === 'user' ? 'User' : 'Assistant';
    return `${roleLabel}: ${message.content}`;
  }
}
