# ConversationService & Multi-Turn Chat Context Guide

Advanced multi-turn chat context management system for maintaining conversation state, extracting context, and managing planning discussions.

## Overview

The ConversationService provides:
- **Multi-Turn Context Management**: Maintain conversation history and context across turns
- **Context Extraction**: Automatically extract and store context from messages
- **Token Management**: Optimize context window usage for LLM calls
- **Conversation Metrics**: Analyze conversation quality and engagement
- **Suggestion Management**: Track and manage AI suggestions
- **Archive & Search**: Organize and search past conversations
- **Message Clustering**: Group related messages by topic
- **Confidence Scoring**: Track confidence levels of extracted context

## Core Service

### ConversationService (`services/ConversationService.ts`)

Main service for managing multi-turn conversations:

```typescript
// Local conversation history
addMessage(role, content): void
getHistory(): Message[]
clearHistory(): void
getRecentMessages(count?): Message[]
getRecentConversationHistory(count?, startFromTurns?): Message[]

// Build context from user data
buildContext(): Promise<string>
buildSystemPromptContext(context): string
formatMessageForContext(message): string

// Planning conversations (persistent)
createPlanningConversation(title, type, goalPlanningStateId?): Promise<PlanningConversation>
getPlanningConversation(id): Promise<PlanningConversation>
updateConversationTitle(id, newTitle): Promise<boolean>
completePlanningConversation(id): Promise<boolean>
archiveConversation(id): Promise<boolean>
getActivePlanningConversations(): Promise<PlanningConversation[]>
getArchivedConversations(): Promise<PlanningConversation[]>
searchConversations(query): Promise<PlanningConversation[]>

// Messages
savePlanningMessage(conversationId, message): Promise<boolean>
getPlanningMessages(conversationId): Promise<Message[]>

// Context management
extractAndSaveContext(conversationId, key, value, confidence?): Promise<boolean>
updateContextValue(conversationId, key, value, confidence?): Promise<boolean>
getContextHistory(conversationId): Promise<ExtractedContext[]>
getRecentContext(conversationId, limit?): Promise<ExtractedContext[]>

// Suggestions
getSuggestions(conversationId): Promise<Suggestion[]>
acceptSuggestion(id): Promise<boolean>
rejectSuggestion(id): Promise<boolean>

// Advanced features
getConversationMetrics(conversationId): Promise<ConversationMetrics>
getContextWindow(messages, maxTokens?, includeSystemContext?): ContextWindow
estimateTokenCount(text): number

// Decision tracking
recordPlanningDecision(conversationId, type, details, messageId?): Promise<boolean>
```

## React Hooks

### Core Hooks (`hooks/useConversation.ts`)

**useConversationHistory(userId?)**
Manage local conversation history:
```typescript
const { messages, addMessage, clearHistory } = useConversationHistory();

// Add message
addMessage('user', 'What should I work on today?');

// View messages
console.log(messages); // Array of messages

// Clear all
clearHistory();
```

**useConversationContext()**
Build user context from data:
```typescript
const { context, buildContext, loading } = useConversationContext();

await buildContext();
console.log(context?.raw);
// "Current time: 10:30 AM
// Pending tasks: 5
// Completed focus sessions today: 2/4
// Top tasks: Design UI (45min), ..."
```

### Planning Conversations

**usePlanningConversation(conversationId?)**
Manage a specific planning conversation:
```typescript
const { conversation, loading, error, updateTitle, archive, complete } =
  usePlanningConversation(convId);

// Access conversation data
console.log(conversation?.title);
console.log(conversation?.conversationType); // 'goal_planning'|'task_refinement'...
console.log(conversation?.status); // 'active'|'completed'|'archived'

// Manage conversation
await updateTitle('New Title');
await archive();
await complete();
```

**usePlanningMessages(conversationId?)**
Manage messages in a conversation:
```typescript
const { messages, loading, addMessage } = usePlanningMessages(convId);

// Add message
await addMessage('user', 'Break this down for me');
await addMessage('assistant', 'Here are the steps...');

// Access messages
messages.forEach(msg => {
  console.log(msg.role, msg.content);
  console.log(msg.messageType); // 'text'|'suggestion'|'question'|'clarification'
  console.log(msg.planningIntent); // Extracted intent
});
```

### Conversation Discovery

**useActivePlanningConversations()**
List active conversations:
```typescript
const { conversations, loading, createConversation } =
  useActivePlanningConversations();

// Create new
const conv = await createConversation(
  'Weekly Planning',
  'goal_planning'
);

// Browse
conversations.forEach(c => {
  console.log(c.title);
  console.log(c.conversationType);
  console.log(c.createdAt);
});
```

**useArchivedConversations()**
Access archived conversations:
```typescript
const { conversations, loading } = useArchivedConversations();

conversations.forEach(c => {
  console.log(c.title, c.completedAt);
});
```

**useSearchConversations()**
Search past conversations:
```typescript
const { results, loading, search } = useSearchConversations();

const results = await search('project planning');
console.log(results); // Matching conversations
```

### Context Management

**useConversationContext(conversationId?)**
Extract and manage conversation context:
```typescript
const { context, loading, addContext, updateContext, getRecent } =
  useConversationContext(convId);

// Extract context from messages
await addContext('deadline', new Date('2024-02-01'), 0.95);
await addContext('priority', 'high', 0.85);
await addContext('resources', ['team A', 'budget $5K'], 0.75);

// Update existing
await updateContext('deadline', new Date('2024-02-15'), 0.90);

// View extracted context
console.log(context); // Array of ExtractedContext
context.forEach(c => {
  console.log(c.key, c.value);
  console.log(c.confidence); // 0-1 score
  console.log(c.timestamp);
  console.log(c.source); // 'message'|'explicit'|'inferred'
});

// Get recent
const recent = await getRecent(3);
```

### Metrics & Analysis

**useConversationMetrics(conversationId?)**
Analyze conversation quality:
```typescript
const { metrics, loading } = useConversationMetrics(convId);

console.log(metrics?.messageCount);           // 24
console.log(metrics?.userMessages);           // 12
console.log(metrics?.assistantMessages);      // 12
console.log(metrics?.averageMessageLength);   // 145 chars
console.log(metrics?.topicDiversity);         // 0-1 score
console.log(metrics?.contextExtractionRate);  // 0-1 percentage
console.log(metrics?.averageConfidence);      // 0-1 confidence
console.log(metrics?.conversationDuration);   // milliseconds
```

**useContextWindow(messages, maxTokens?)**
Optimize LLM context:
```typescript
const window = useContextWindow(messages, 4000);

console.log(window?.messages);           // Messages that fit in window
console.log(window?.contextTokens);      // Actual tokens used
console.log(window?.utilization);        // 0-1 utilization %
console.log(window?.includesSummary);    // Has summary included
console.log(window?.summaryTokenCount);  // Summary token budget
```

### Suggestions & Decisions

**useSuggestions(conversationId?)**
Track AI suggestions:
```typescript
const { suggestions, loading, accept, reject } = useSuggestions(convId);

// Browse suggestions
suggestions.forEach(s => {
  console.log(s.type); // 'task_breakdown'|'timeline_adjustment'...
  console.log(s.text);
  console.log(s.reasoning);
  console.log(s.accepted); // true|false|undefined
});

// Respond to suggestion
await accept(suggestionId);   // Accept suggestion
await reject(suggestionId);   // Reject suggestion
```

## Data Models

### Message
```typescript
{
  id?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  messageType?: 'text' | 'suggestion' | 'question' | 'clarification';
  planningIntent?: string;
}
```

### PlanningConversation
```typescript
{
  id: string;
  title: string;
  conversationType: 'goal_planning' | 'task_refinement' |
                    'dependency_mapping' | 'schedule_optimization';
  status: 'active' | 'completed' | 'archived';
  contextSummary: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  messageCount?: number;
  lastMessageAt?: Date;
}
```

### ExtractedContext
```typescript
{
  key: string;                          // Context key
  value: any;                           // Context value
  confidence: number;                   // 0-1 confidence score
  timestamp?: Date;                     // When extracted
  source?: 'message'|'explicit'|'inferred';
}
```

### ConversationMetrics
```typescript
{
  messageCount: number;                 // Total messages
  userMessages: number;
  assistantMessages: number;
  averageMessageLength: number;         // Characters
  topicDiversity: number;               // 0-1 score
  contextExtractionRate: number;        // 0-1 percentage
  averageConfidence: number;            // 0-1 average confidence
  conversationDuration: number;         // Milliseconds
}
```

### ContextWindow
```typescript
{
  messages: Message[];                  // Messages in window
  contextTokens: number;                // Tokens used
  maxTokens: number;                    // Token limit
  utilization: number;                  // 0-1 utilization
  includesSummary: boolean;
  summaryTokenCount: number;
}
```

### Suggestion
```typescript
{
  id: string;
  conversationId: string;
  type: 'task_breakdown' | 'timeline_adjustment' |
        'risk_mitigation' | 'resource_optimization';
  text: string;
  reasoning: string;
  accepted?: boolean;                   // true|false|undefined
  createdAt: Date;
}
```

### ConversationContext
```typescript
{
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
```

## Usage Examples

### Basic Chat Loop

```typescript
function ChatInterface({ conversationId }: { conversationId: string }) {
  const { messages, addMessage } = usePlanningMessages(conversationId);
  const [input, setInput] = useState('');

  const handleSend = async () => {
    if (!input.trim()) return;

    // Add user message
    await addMessage('user', input);
    setInput('');

    // Get AI response (handled externally)
    // ...
  };

  return (
    <div>
      {messages.map(msg => (
        <div key={msg.id} className={msg.role}>
          {msg.content}
        </div>
      ))}
      <input
        value={input}
        onChange={e => setInput(e.target.value)}
        onKeyPress={e => e.key === 'Enter' && handleSend()}
      />
    </div>
  );
}
```

### Context-Aware Planning

```typescript
function GoalPlanningAssistant() {
  const { conversations, createConversation } = useActivePlanningConversations();
  const [selected, setSelected] = useState<string>();

  const { context, addContext } = useConversationContext(selected);
  const { metrics } = useConversationMetrics(selected);

  const startPlanning = async () => {
    const conv = await createConversation(
      'Q1 Goals Planning',
      'goal_planning'
    );

    if (conv) {
      setSelected(conv.id);

      // Extract planning context
      await addContext('quarter', 'Q1', 0.95);
      await addContext('focus_areas', ['product', 'engineering'], 0.90);
    }
  };

  return (
    <div>
      <button onClick={startPlanning}>Start Planning</button>

      {selected && (
        <div>
          <ConversationMetricsDisplay metrics={metrics} />
          <ContextPanel context={context} />
        </div>
      )}
    </div>
  );
}
```

### Token-Aware Context Window

```typescript
function AIPromptBuilder({ conversationId }: { conversationId: string }) {
  const { messages } = usePlanningMessages(conversationId);
  const window = useContextWindow(messages, 4000);
  const { context, buildContext } = useConversationContext();

  const buildPrompt = async () => {
    await buildContext();

    let prompt = context?.raw || '';
    prompt += '\n\nConversation History:\n';

    window?.messages.forEach(msg => {
      prompt += `${msg.role}: ${msg.content}\n`;
    });

    console.log(`Token usage: ${window?.contextTokens} / ${window?.maxTokens}`);
    return prompt;
  };

  return (
    <div>
      <pre>{window?.messages.map(m => m.content).join('\n')}</pre>
      <p>Context utilization: {((window?.utilization || 0) * 100).toFixed(1)}%</p>
      <button onClick={buildPrompt}>Build Prompt</button>
    </div>
  );
}
```

### Suggestion Handling

```typescript
function SuggestionBoard({ conversationId }: { conversationId: string }) {
  const { suggestions, accept, reject } = useSuggestions(conversationId);

  return (
    <div>
      {suggestions.map(s => (
        <div key={s.id} className={s.accepted === true ? 'accepted' : s.accepted === false ? 'rejected' : ''}>
          <h4>{s.type}</h4>
          <p>{s.text}</p>
          <small>{s.reasoning}</small>
          <button onClick={() => accept(s.id)}>Accept</button>
          <button onClick={() => reject(s.id)}>Reject</button>
        </div>
      ))}
    </div>
  );
}
```

### Conversation Search & Archive

```typescript
function ConversationLibrary() {
  const { results, search } = useSearchConversations();
  const { conversations: archived } = useArchivedConversations();
  const [query, setQuery] = useState('');

  return (
    <div>
      <input
        placeholder="Search conversations..."
        value={query}
        onChange={e => search(e.target.value)}
      />

      <div>
        <h3>Search Results</h3>
        {results.map(c => (
          <ConversationCard key={c.id} conversation={c} />
        ))}
      </div>

      <div>
        <h3>Archived</h3>
        {archived.map(c => (
          <ConversationCard key={c.id} conversation={c} archived />
        ))}
      </div>
    </div>
  );
}
```

## Best Practices

### 1. Context Extraction
```typescript
// Extract context with appropriate confidence
await addContext('deadline', dateValue, 0.95);    // High confidence
await addContext('maybe_involved', person, 0.50); // Low confidence
```

### 2. Token Management
```typescript
// Keep context window optimal
const window = useContextWindow(messages, 4000);
if (window.utilization > 0.8) {
  // Remove older messages or summarize
  const recentMessages = messages.slice(-10);
}
```

### 3. Message Types
```typescript
// Use messageType for semantic clarity
await addMessage('assistant', 'Have you considered X?'); // question
await addMessage('system', 'Task created'); // system event
```

### 4. Conversation Organization
```typescript
// Keep conversations focused
// - One conversation per goal/topic
// - Archive when done
// - Use descriptive titles for searchability
```

### 5. Metric Monitoring
```typescript
// Track conversation health
const { metrics } = useConversationMetrics(id);
if (metrics?.topicDiversity < 0.3) {
  // Conversation is too focused on one topic
}
if (metrics?.contextExtractionRate < 0.5) {
  // Not enough context being extracted
}
```

## Database Tables

Persistent conversation data stored in:
- `planning_conversations` - Conversation metadata
- `planning_messages` - Individual messages
- `planning_context` - Extracted context key-value pairs
- `planning_decisions` - Recorded decisions
- `planning_suggestions` - AI suggestions

## Token Estimation

The service estimates tokens using: `tokens ≈ characters / 4`

For more accurate estimation with your AI provider:
```typescript
const service = new ConversationService(userId);
const tokens = service.estimateTokenCount(longText);
// ~25% margin of error on average
```

## Architecture

### Local vs Persistent

- **Local History**: `getHistory()`, `addMessage()` - fast, in-memory
- **Persistent**: Planning conversations, messages, context - database-backed

### Multi-User Safety

Each conversation is scoped to user_id via RLS:
```typescript
// User A can only see their conversations
const service = new ConversationService(userAId);
const convs = await service.getActivePlanningConversations();
// Only returns conversations where user_id = userAId
```

### Message Roles

- `user` - User input
- `assistant` - AI responses
- `system` - Internal events/changes

## Performance Considerations

### Query Optimization
- Conversations indexed by status and updated_at
- Messages indexed by planning_conversation_id
- Context indexed by conversation_id and key

### Pagination
For large conversations:
```typescript
// Fetch messages in batches
const recentMessages = await service.getPlanningMessages(id);
const window = service.getContextWindow(recentMessages.slice(-20));
```

### Caching
Consider caching conversation list:
```typescript
const cache = new Map<string, PlanningConversation[]>();

async function getCachedConversations(userId: string) {
  if (cache.has(userId)) {
    return cache.get(userId)!;
  }
  const convs = await service.getActivePlanningConversations();
  cache.set(userId, convs);
  return convs;
}
```

## Error Handling

```typescript
const { conversation, error } = usePlanningConversation(id);

if (error) {
  // Handle errors
  console.error(error.message);
  // Retry or fallback
}
```

## Type Safety

Full TypeScript support with exported types:
```typescript
import type {
  Message,
  PlanningConversation,
  ExtractedContext,
  ConversationMetrics,
} from '../services/ConversationService';
```

## API Reference

### Core Methods

#### addMessage
```typescript
addMessage(role: 'user'|'assistant'|'system', content: string): void
```

#### buildContext
```typescript
buildContext(): Promise<string>
```

#### createPlanningConversation
```typescript
createPlanningConversation(
  title: string,
  conversationType: ConversationType,
  goalPlanningStateId?: string
): Promise<PlanningConversation|null>
```

#### getPlanningMessages
```typescript
getPlanningMessages(conversationId: string): Promise<Message[]>
```

#### extractAndSaveContext
```typescript
extractAndSaveContext(
  conversationId: string,
  contextKey: string,
  contextValue: any,
  confidence?: number
): Promise<boolean>
```

#### getConversationMetrics
```typescript
getConversationMetrics(conversationId: string): Promise<ConversationMetrics>
```

#### getContextWindow
```typescript
getContextWindow(
  messages: Message[],
  maxTokens?: number,
  includeSystemContext?: boolean
): ContextWindow
```

#### getSuggestions
```typescript
getSuggestions(conversationId: string): Promise<Suggestion[]>
```

#### recordPlanningDecision
```typescript
recordPlanningDecision(
  conversationId: string,
  decisionType: DecisionType,
  decisionDetails: any,
  messageId?: string
): Promise<boolean>
```
