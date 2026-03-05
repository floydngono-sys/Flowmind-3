import { Lock, GitBranch } from 'lucide-react';
import { Task } from '../../lib/supabase';

interface DependencyIndicatorProps {
  isBlocked: boolean;
  blockingCount: number;
  dependentCount: number;
  blockingTasks?: Task[];
  onViewDependencies?: () => void;
}

export function DependencyIndicator({
  isBlocked,
  blockingCount,
  dependentCount,
  blockingTasks,
  onViewDependencies,
}: DependencyIndicatorProps) {
  if (blockingCount === 0 && dependentCount === 0) {
    return null;
  }

  const tooltipText = isBlocked
    ? `Blocked by ${blockingCount} task${blockingCount !== 1 ? 's' : ''}`
    : dependentCount > 0
      ? `Blocking ${dependentCount} task${dependentCount !== 1 ? 's' : ''}`
      : 'Has dependencies';

  return (
    <div className="flex items-center gap-2">
      {isBlocked && blockingTasks && blockingTasks.length > 0 && (
        <div
          className="relative group cursor-help"
          onClick={(e) => {
            e.stopPropagation();
            onViewDependencies?.();
          }}
        >
          <Lock className="w-4 h-4 text-red-500" />
          <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-slate-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">
            <div>{tooltipText}</div>
            <div className="text-xs text-slate-300 mt-1">
              {blockingTasks.slice(0, 2).map((t) => t.title).join(', ')}
              {blockingTasks.length > 2 && ` +${blockingTasks.length - 2} more`}
            </div>
          </div>
        </div>
      )}

      {dependentCount > 0 && !isBlocked && (
        <div
          className="relative group cursor-help"
          onClick={(e) => {
            e.stopPropagation();
            onViewDependencies?.();
          }}
        >
          <GitBranch className="w-4 h-4 text-blue-500" />
          <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-slate-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">
            {tooltipText}
          </div>
        </div>
      )}
    </div>
  );
}
