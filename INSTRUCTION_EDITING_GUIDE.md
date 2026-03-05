# Micro-Instructions Feature - Complete Implementation Guide

## Overview
The micro-instructions feature allows users to add, view, and edit step-by-step instructions for tasks throughout the application. This provides actionable guidance for completing tasks and subtasks within goals.

---

## Database Schema

### Tables Modified
**`tasks` table** - Added two new columns:
- `micro_instructions` (text, nullable) - Stores step-by-step instructions for the task
- `micro_instructions_editable` (boolean, default: true) - Tracks whether user has modified the instructions

### Migration File
- Location: `supabase/migrations/20260211224617_20260211_add_micro_instructions_to_tasks.sql`
- Status: ✅ Applied successfully

---

## Front-End Implementation

### 1. AI Plan Modal (`AIPlanModal.tsx`)
**Location**: Used when creating AI-generated plans before accepting them

**Features**:
- View AI-generated instructions for each subtask
- Edit instructions before accepting the plan
- Add instructions to subtasks that don't have them
- Delete instructions by saving empty text

**How to Use**:
1. Generate an AI plan for a goal
2. Each subtask shows "View instructions" or "Add instructions" button
3. Click to expand and view/add instructions
4. Click "Edit" to modify existing instructions
5. Changes save to local state immediately
6. All changes persist to database when you click "Accept Plan"

**UI Elements**:
- ▶ View instructions / ▼ Hide instructions toggle
- Edit button (with Edit2 icon)
- Add instructions button (with Plus icon)
- Save button (green, with Save icon)
- Cancel button (gray, with X icon)

---

### 2. Goal Pipeline Board (`GoalPipelineBoard.tsx`)
**Location**: Main Goals page showing goal progress and subtasks

**Features**:
- View instructions for completed and in-progress subtasks
- Edit instructions for any subtask in the goal
- Add instructions to subtasks that don't have them
- Real-time database updates when editing

**How to Use**:
1. Navigate to Goals page
2. View active goal and its subtasks
3. Click "▶ View instructions" on any subtask
4. Click "Edit" to modify instructions
5. Changes save immediately to database

**UI Elements**:
- ▶ View instructions / ▼ Hide instructions toggle
- Edit button (appears when instructions are expanded)
- Add instructions button (with Plus icon)
- Priority badge display (high/medium/low)
- Save/Cancel buttons with loading states

---

### 3. Decomposition Panel (`DecompositionPanel.tsx`)
**Location**: Used for managing subtasks within goals

**Features**:
- View instructions for each subtask
- Edit instructions inline
- Add new instructions to subtasks
- Respects read-only mode (when applicable)

**How to Use**:
1. Open a goal's decomposition panel
2. Each subtask shows instruction controls
3. Click "▶ View instructions" to expand
4. Click "Edit" to modify or "Add instructions" to create new
5. Changes save to database immediately

**UI Elements**:
- Instructions toggle button
- Edit/Add buttons (shown unless in read-only mode)
- Save/Cancel buttons with disabled states during saving
- Multi-line textarea for editing

---

### 4. Task Item Card (`TaskItemCard.tsx`)
**Location**: Individual task cards in task list

**Features**:
- View-only display of instructions
- Expandable/collapsible instruction display

**Note**: Editing is intentionally not included here to keep the component focused. Users can edit instructions through the Goals page or AI Plan Modal.

---

## Technical Details

### State Management

**In AIPlanModal**:
```typescript
const [expandedMicroInstructions, setExpandedMicroInstructions] = useState<number | null>(null);
const [editingInstructionsIndex, setEditingInstructionsIndex] = useState<number | null>(null);
const [editingInstructionsText, setEditingInstructionsText] = useState('');
```

**In GoalPipelineBoard**:
```typescript
const [expandedInstructions, setExpandedInstructions] = useState<string | null>(null);
const [editingInstructionsId, setEditingInstructionsId] = useState<string | null>(null);
const [editingInstructionsText, setEditingInstructionsText] = useState('');
const [savingInstructions, setSavingInstructions] = useState(false);
```

**In DecompositionPanel**:
```typescript
const [expandedInstructions, setExpandedInstructions] = useState<string | null>(null);
const [editingInstructionsId, setEditingInstructionsId] = useState<string | null>(null);
const [editingInstructionsText, setEditingInstructionsText] = useState('');
```

### Key Functions

**Starting Edit Mode**:
```typescript
const startEditingInstructions = (id: string, currentInstructions: string) => {
  setEditingInstructionsId(id);
  setEditingInstructionsText(currentInstructions || '');
  setExpandedInstructions(id);
};
```

**Saving Instructions**:
```typescript
const saveInstructionsEdit = async (id: string) => {
  const { error } = await supabase
    .from('tasks')
    .update({
      micro_instructions: editingInstructionsText.trim() || null,
      micro_instructions_editable: true,
    })
    .eq('id', id);
  // Update local state...
};
```

**Canceling Edit**:
```typescript
const cancelInstructionsEdit = () => {
  setEditingInstructionsId(null);
  setEditingInstructionsText('');
};
```

### Database Operations

**Insert (via AIService/GoalPlanningService)**:
```typescript
{
  title: subtask.title,
  micro_instructions: subtask.micro_instructions || null,
  micro_instructions_editable: true,
  // ... other fields
}
```

**Update**:
```typescript
await supabase
  .from('tasks')
  .update({
    micro_instructions: text.trim() || null,
    micro_instructions_editable: true,
  })
  .eq('id', taskId);
```

**Select**:
```typescript
// All queries use .select('*') to include micro_instructions
await supabase
  .from('tasks')
  .select('*')
  .eq('user_id', userId);
```

---

## User Experience Flow

### Creating a Goal with Instructions

1. User creates a new goal
2. AI generates subtasks with micro-instructions
3. User reviews plan in AIPlanModal
4. User can edit/add/remove instructions
5. User accepts plan → saves to database
6. Instructions appear in Goals page

### Viewing/Editing in Goals Page

1. Navigate to Goals page
2. View active goal and subtasks
3. Click "View instructions" on any subtask
4. Click "Edit" to modify
5. Make changes and click "Save"
6. Changes persist immediately

### Best Practices for Instructions

- Write clear, actionable steps
- Use line breaks for multiple steps
- Keep instructions concise but complete
- Update instructions as you learn better approaches
- Use instructions to capture context and reasoning

---

## Styling and CSS

**Instruction Display**:
```css
whitespace-pre-line /* Preserves line breaks */
text-xs /* Small text */
text-gray-700 /* Readable color */
leading-relaxed /* Comfortable line spacing */
```

**Container Styling**:
```css
p-3 /* Padding */
bg-white /* White background */
border border-blue-200 /* Blue border */
rounded /* Rounded corners */
```

**Button Styling**:
- Save: `bg-green-600 text-white hover:bg-green-700`
- Cancel: `bg-gray-200 text-gray-700 hover:bg-gray-300`
- View/Edit: `text-blue-600 hover:text-blue-700`

---

## Testing Checklist

### AIPlanModal
- ✅ View instructions expands/collapses
- ✅ Edit button appears when expanded
- ✅ Can edit existing instructions
- ✅ Can add new instructions
- ✅ Save/Cancel buttons work correctly
- ✅ Changes persist when accepting plan

### GoalPipelineBoard
- ✅ Instructions display for subtasks
- ✅ Edit functionality works
- ✅ Add instructions works
- ✅ Database updates immediately
- ✅ Loading states show during save

### DecompositionPanel
- ✅ Instructions viewable for all subtasks
- ✅ Edit mode works correctly
- ✅ Read-only mode respected
- ✅ Changes save to database

### TaskItemCard
- ✅ Instructions display (view-only)
- ✅ Expand/collapse works

---

## Build Status

✅ **Build Successful**
- All components compile without errors
- TypeScript types properly defined
- No runtime errors expected

**Build Output**:
```
Tasks: 2 successful, 2 total
Time: ~16s
```

---

## Future Enhancements (Not Implemented)

- Rich text formatting for instructions
- Instruction templates/snippets
- AI-powered instruction suggestions
- Checklist-style instructions with completion tracking
- Instruction history/versioning
- Collaborative instruction editing
