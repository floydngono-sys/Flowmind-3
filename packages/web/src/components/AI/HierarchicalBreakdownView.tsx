import { ChevronDown, ChevronRight, AlertCircle, Clock } from 'lucide-react';
import { useState } from 'react';

interface Subtask {
  id?: string;
  title: string;
  description?: string;
  estimated_duration: number;
  hierarchical_level?: number;
  risk_level?: 'low' | 'medium' | 'high';
}

interface HierarchicalLevel {
  level: number;
  title: string;
  subtasks: Subtask[];
}

interface HierarchicalBreakdownViewProps {
  subtasks: Subtask[];
  hierarchyLevels: number;
  totalDuration: number;
}

export function HierarchicalBreakdownView({
  subtasks,
  hierarchyLevels,
  totalDuration,
}: HierarchicalBreakdownViewProps) {
  const [expandedLevels, setExpandedLevels] = useState<number[]>(
    Array.from({ length: hierarchyLevels }, (_, i) => i + 1)
  );

  const toggleLevel = (level: number) => {
    setExpandedLevels((prev) =>
      prev.includes(level) ? prev.filter((l) => l !== level) : [...prev, level]
    );
  };

  const groupByLevel = (): HierarchicalLevel[] => {
    const grouped: { [key: number]: Subtask[] } = {};

    subtasks.forEach((task) => {
      const level = task.hierarchical_level || 3;
      if (!grouped[level]) {
        grouped[level] = [];
      }
      grouped[level].push(task);
    });

    const levelNames = ['Epics', 'Stories', 'Subtasks'];

    return Object.keys(grouped)
      .map((level) => parseInt(level))
      .sort()
      .map((level) => ({
        level,
        title: levelNames[level - 1] || `Level ${level}`,
        subtasks: grouped[level],
      }));
  };

  const getRiskColor = (risk?: string) => {
    switch (risk) {
      case 'high':
        return 'text-red-600 bg-red-50';
      case 'medium':
        return 'text-yellow-600 bg-yellow-50';
      default:
        return 'text-green-600 bg-green-50';
    }
  };

  const levels = groupByLevel();

  return (
    <div className="w-full bg-white rounded-lg border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-lg font-bold text-gray-900">Decomposition Hierarchy</h3>
        <div className="flex gap-3 text-sm">
          <div className="px-3 py-1 bg-blue-50 text-blue-700 font-medium rounded-full">
            {subtasks.length} Tasks
          </div>
          <div className="px-3 py-1 bg-purple-50 text-purple-700 font-medium rounded-full">
            {totalDuration}m Total
          </div>
        </div>
      </div>

      {hierarchyLevels > 1 && (
        <p className="text-sm text-gray-600 mb-4">
          Multi-level breakdown optimized for complex goals
        </p>
      )}

      <div className="space-y-3">
        {levels.map((levelGroup) => (
          <div key={levelGroup.level} className="border border-gray-200 rounded-lg overflow-hidden">
            <button
              onClick={() => toggleLevel(levelGroup.level)}
              className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100 flex items-center justify-between transition-colors border-b border-gray-200"
            >
              <div className="flex items-center gap-3">
                {expandedLevels.includes(levelGroup.level) ? (
                  <ChevronDown size={18} className="text-gray-600" />
                ) : (
                  <ChevronRight size={18} className="text-gray-600" />
                )}
                <div className="text-left">
                  <p className="font-semibold text-gray-900">{levelGroup.title}</p>
                  <p className="text-xs text-gray-500">{levelGroup.subtasks.length} items</p>
                </div>
              </div>
              <div className="text-xs text-gray-600 font-medium">
                {levelGroup.subtasks.reduce((sum, t) => sum + t.estimated_duration, 0)}m
              </div>
            </button>

            {expandedLevels.includes(levelGroup.level) && (
              <div className="divide-y divide-gray-100">
                {levelGroup.subtasks.map((task, index) => (
                  <div key={index} className="p-4 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="font-semibold text-gray-900 flex-1">{task.title}</h4>
                      <div className="flex items-center gap-2 ml-3">
                        <div className="flex items-center gap-1 text-sm font-medium text-gray-600">
                          <Clock size={14} />
                          {task.estimated_duration}m
                        </div>
                        {task.risk_level && (
                          <div
                            className={`px-2 py-1 rounded text-xs font-medium ${getRiskColor(
                              task.risk_level
                            )}`}
                          >
                            {task.risk_level === 'high' && <AlertCircle size={12} className="inline mr-1" />}
                            {task.risk_level}
                          </div>
                        )}
                      </div>
                    </div>

                    {task.description && (
                      <p className="text-sm text-gray-600">{task.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {subtasks.length === 0 && (
        <div className="text-center py-8">
          <p className="text-gray-500">No subtasks generated yet</p>
        </div>
      )}
    </div>
  );
}
