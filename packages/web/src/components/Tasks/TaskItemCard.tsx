import { useState } from 'react';
import { Clock, Pencil, Play, X, Save, ChevronDown } from 'lucide-react';
import { Task } from '../../lib/supabase';
import { useDependencyManagement } from '../../hooks/useDependencyManagement';
import { DependencyIndicator } from './DependencyIndicator';
import { DependencyGraph } from './DependencyGraph';
import { TaskDependencyService } from '../../services/TaskDependencyService';

interface TaskItemCardProps {
  task: Task;
  isSession?: boolean;
  isEditing: boolean;
  editTitle: string;
  editDuration: string;
  editPriority: 'high' | 'medium' | 'low';
  onEditStart: (task: Task) => void;
  onEditCancel: () => void;
  onEditSave: (taskId: string) => Promise<void>;
  onTitleChange: (title: string) => void;
  onDurationChange: (duration: string) => void;
  onPriorityChange: (priority: 'high' | 'medium' | 'low') => void;
  onComplete: (taskId: string) => Promise<void>;
  onDelete: (taskId: string) => Promise<void>;
  onStartSession: (task: Task) => void;
  onStatusChange: (taskId: string, status: 'not_started' | 'started' | 'paused' | 'completed') => Promise<void>;
  onSessionToggle?: (taskId: string) => void;
  isSessionExpanded?: boolean;
  userId: string;
}

export function TaskItemCard({
  task,
  isSession,
  isEditing,
  editTitle,
  editDuration,
  editPriority,
  onEditStart,
  onEditCancel,
  onEditSave,
  onTitleChange,
  onDurationChange,
  onPriorityChange,
  onComplete,
  onDelete,
  onStartSession,
  onStatusChange,
  onSessionToggle,
  isSessionExpanded,
  userId,
}: TaskItemCardProps) {
  const { isBlocked, blockingTasks, dependents } = useDependencyManagement(userId, task.id);
  const [showGraph, setShowGraph] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-700';
      case 'medium':
        return 'bg-yellow-100 text-yellow-700';
      case 'low':
        return 'bg-green-100 text-green-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'not_started':
        return 'bg-gray-100 text-gray-700 border-gray-300';
      case 'started':
        return 'bg-green-100 text-green-700 border-green-300';
      case 'paused':
        return 'bg-orange-100 text-orange-700 border-orange-300';
      case 'completed':
        return 'bg-blue-100 text-blue-700 border-blue-300';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-300';
    }
  };

  const handleDeleteTask = async () => {
    await TaskDependencyService.removeDependenciesForTask(userId, task.id);
    await onDelete(task.id);
  };

  return (
    <>
      <div className="p-4 bg-white border border-gray-200 rounded-lg hover:border-gray-300 transition-colors">
        {isEditing ? (
          <div className="space-y-3">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => onTitleChange(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && onEditSave(task.id)}
              placeholder="Task name"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              autoFocus
            />
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-gray-400" />
              <input
                type="number"
                value={editDuration}
                onChange={(e) => onDurationChange(e.target.value)}
                placeholder="Duration (optional)"
                min="1"
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <span className="text-sm text-gray-500">minutes</span>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700">Priority:</label>
              <select
                value={editPriority}
                onChange={(e) => onPriorityChange(e.target.value as 'high' | 'medium' | 'low')}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => onEditSave(task.id)}
                className="flex items-center gap-1 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors"
              >
                <Save size={16} />
                Save
              </button>
              <button
                onClick={onEditCancel}
                className="px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div>
            {isSession && !isSessionExpanded ? (
              <div className="flex items-center gap-3">
                {onSessionToggle && (
                  <button
                    onClick={() => onSessionToggle(task.id)}
                    className="p-1 hover:bg-gray-100 rounded transition-colors"
                    title="Expand"
                  >
                    <ChevronDown size={20} className="text-gray-600" />
                  </button>
                )}
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-gray-900">{task.title}</span>
                    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${getPriorityColor(task.priority)}`}>
                      {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
                    </span>
                  </div>
                </div>
                {task.estimated_duration && (
                  <div className="flex items-center gap-1 text-sm text-gray-500">
                    <Clock size={14} />
                    <span>{task.estimated_duration} min</span>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 mb-3">
                  {isSession && onSessionToggle && (
                    <button
                      onClick={() => onSessionToggle(task.id)}
                      className="p-1 hover:bg-gray-100 rounded transition-colors"
                      title="Collapse"
                    >
                      <ChevronDown size={20} className="text-gray-600 rotate-180" />
                    </button>
                  )}
                  <button
                    onClick={() => onComplete(task.id)}
                    disabled={isBlocked}
                    className={`flex-shrink-0 w-6 h-6 border-2 border-gray-300 rounded-full transition-colors ${
                      isBlocked
                        ? 'opacity-50 cursor-not-allowed'
                        : 'hover:border-green-500 hover:bg-green-50'
                    }`}
                    title={isBlocked ? 'Cannot complete task while dependencies are incomplete' : 'Mark complete'}
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-gray-900">{task.title}</span>
                      <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${getPriorityColor(task.priority)}`}>
                        {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
                      </span>
                      <DependencyIndicator
                        isBlocked={isBlocked}
                        blockingCount={blockingTasks?.length || 0}
                        dependentCount={dependents?.length || 0}
                        blockingTasks={blockingTasks}
                        onViewDependencies={() => setShowGraph(true)}
                      />
                    </div>
                    {task.estimated_duration && (
                      <div className="flex items-center gap-4 text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <span className="font-medium">Duration:</span>
                          <span>{task.estimated_duration}m</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="font-medium">Remaining:</span>
                          <span>
                            {(task.status === 'started' || task.status === 'paused') && task.remaining_seconds
                              ? `${Math.ceil(task.remaining_seconds / 60)}m`
                              : '-'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => onEditStart(task)}
                      className="p-1.5 text-gray-400 hover:text-blue-600 transition-colors"
                      title="Edit task"
                    >
                      <Pencil size={18} />
                    </button>
                    <button
                      onClick={() => onStartSession(task)}
                      disabled={isBlocked}
                      className={`flex items-center gap-1 px-3 py-1.5 text-white rounded-lg text-sm font-medium transition-colors ${
                        isBlocked
                          ? 'bg-gray-400 cursor-not-allowed'
                          : 'bg-blue-600 hover:bg-blue-700'
                      }`}
                      title={isBlocked ? 'Cannot start task while dependencies are incomplete' : 'Start session'}
                    >
                      <Play size={16} />
                      {task.status === 'started' || task.status === 'paused' ? 'Resume' : 'Start'}
                    </button>
                    <button
                      onClick={() => handleDeleteTask()}
                      className="p-1.5 text-gray-400 hover:text-red-600 transition-colors"
                      title="Delete task"
                    >
                      <X size={20} />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">Status:</span>
                  <div className="flex gap-2">
                    {['not_started', 'started', 'paused', 'completed'].map((status) => (
                      <button
                        key={status}
                        onClick={() => onStatusChange(task.id, status as any)}
                        className={`px-3 py-1 text-xs font-medium rounded-full border transition-all ${
                          task.status === status
                            ? getStatusColor(status)
                            : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        {status === 'not_started'
                          ? 'Not Started'
                          : status === 'completed'
                            ? 'Completed'
                            : status.charAt(0).toUpperCase() + status.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
                {(task as any).micro_instructions && (
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <button
                      onClick={() => setShowInstructions(!showInstructions)}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700"
                    >
                      {showInstructions ? '▼ Hide instructions' : '▶ View instructions'}
                    </button>
                    {showInstructions && (
                      <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded text-xs text-gray-700 leading-relaxed">
                        {(task as any).micro_instructions}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {showGraph && (
        <DependencyGraph
          userId={userId}
          planId={task.plan_id}
          onClose={() => setShowGraph(false)}
          onTaskSelect={(taskId) => {
            console.log('Selected task:', taskId);
          }}
        />
      )}
    </>
  );
}
