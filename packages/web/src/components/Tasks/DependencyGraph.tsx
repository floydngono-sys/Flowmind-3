import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { TaskDependencyService } from '../../services/TaskDependencyService';

interface DependencyGraphProps {
  userId: string;
  planId?: string;
  onClose: () => void;
  onTaskSelect?: (taskId: string) => void;
}

interface GraphNode {
  id: string;
  title: string;
  completed: boolean;
}

interface GraphEdge {
  from: string;
  to: string;
}

export function DependencyGraph({ userId, planId, onClose, onTaskSelect }: DependencyGraphProps) {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  useEffect(() => {
    const loadGraph = async () => {
      setIsLoading(true);
      const graph = await TaskDependencyService.getDependencyGraph(userId, planId);
      setNodes(graph.nodes);
      setEdges(graph.edges);
      setIsLoading(false);
    };

    loadGraph();
  }, [userId, planId]);

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-8 max-w-2xl w-full mx-4">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Dependency Graph</h2>
            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex justify-center items-center h-64">
            <div className="text-slate-500">Loading...</div>
          </div>
        </div>
      </div>
    );
  }

  const getNodeDependents = (nodeId: string): string[] => {
    return edges.filter((e) => e.from === nodeId).map((e) => e.to);
  };

  const getNodePrerequisites = (nodeId: string): string[] => {
    return edges.filter((e) => e.to === nodeId).map((e) => e.from);
  };

  const getTopLevelNodes = (): GraphNode[] => {
    const nodesWithPrerequisites = new Set(edges.map((e) => e.to));
    return nodes.filter((n) => !nodesWithPrerequisites.has(n.id));
  };

  const renderNodeTree = (nodeId: string, depth: number = 0, visited: Set<string> = new Set()) => {
    if (visited.has(nodeId)) return null;
    visited.add(nodeId);

    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return null;

    const dependents = getNodeDependents(nodeId);

    return (
      <div key={nodeId} className="mb-2">
        <div
          className={`flex items-center gap-2 p-3 rounded-lg cursor-pointer transition-colors ${
            selectedNode === nodeId
              ? 'bg-blue-100 border border-blue-300'
              : 'bg-slate-50 hover:bg-slate-100 border border-slate-200'
          } ${node.completed ? 'opacity-75' : ''}`}
          style={{ marginLeft: `${depth * 24}px` }}
          onClick={() => {
            setSelectedNode(nodeId);
            onTaskSelect?.(nodeId);
          }}
        >
          <div
            className={`w-4 h-4 rounded-full border-2 flex-shrink-0 ${
              node.completed
                ? 'bg-green-500 border-green-600'
                : 'border-slate-300 bg-white'
            }`}
          />
          <span className={`flex-1 ${node.completed ? 'line-through text-slate-500' : ''}`}>
            {node.title}
          </span>
          {dependents.length > 0 && (
            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
              {dependents.length}
            </span>
          )}
        </div>

        {dependents.length > 0 && (
          <div>
            {dependents.map((dependentId) => renderNodeTree(dependentId, depth + 1, new Set(visited)))}
          </div>
        )}
      </div>
    );
  };

  const topLevelNodes = getTopLevelNodes();

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-8 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold">Dependency Graph</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {topLevelNodes.length === 0 && nodes.length === 0 ? (
          <div className="text-center py-12 text-slate-500">
            No tasks with dependencies found
          </div>
        ) : (
          <div className="space-y-1">
            {topLevelNodes.length > 0 ? (
              topLevelNodes.map((node) => renderNodeTree(node.id))
            ) : (
              <div className="text-slate-600 mb-4">Tasks in dependency order:</div>
            )}

            {topLevelNodes.length === 0 &&
              nodes.map((node) => {
                const prerequisiteCount = getNodePrerequisites(node.id).length;
                const dependentCount = getNodeDependents(node.id).length;

                return (
                  <div
                    key={node.id}
                    className={`flex items-center gap-2 p-3 rounded-lg cursor-pointer transition-colors ${
                      selectedNode === node.id
                        ? 'bg-blue-100 border border-blue-300'
                        : 'bg-slate-50 hover:bg-slate-100 border border-slate-200'
                    } ${node.completed ? 'opacity-75' : ''}`}
                    onClick={() => {
                      setSelectedNode(node.id);
                      onTaskSelect?.(node.id);
                    }}
                  >
                    <div
                      className={`w-4 h-4 rounded-full border-2 flex-shrink-0 ${
                        node.completed
                          ? 'bg-green-500 border-green-600'
                          : 'border-slate-300 bg-white'
                      }`}
                    />
                    <span className={`flex-1 ${node.completed ? 'line-through text-slate-500' : ''}`}>
                      {node.title}
                    </span>
                    <div className="flex gap-2 text-xs">
                      {prerequisiteCount > 0 && (
                        <span className="bg-amber-100 text-amber-700 px-2 py-1 rounded">
                          {prerequisiteCount} req
                        </span>
                      )}
                      {dependentCount > 0 && (
                        <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded">
                          {dependentCount} blocks
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-slate-200">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
