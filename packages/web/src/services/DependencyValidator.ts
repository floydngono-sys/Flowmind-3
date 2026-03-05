import { supabase } from '../lib/supabase';

export class DependencyValidator {
  static async detectCycle(
    userId: string,
    dependentTaskId: string,
    prerequisiteTaskId: string
  ): Promise<boolean> {
    try {
      const { data: dependencies } = await supabase
        .from('task_dependencies')
        .select('dependent_task_id, prerequisite_task_id')
        .eq('user_id', userId);

      if (!dependencies) {
        return false;
      }

      const graph = new Map<string, Set<string>>();

      dependencies.forEach((dep) => {
        if (!graph.has(dep.prerequisite_task_id)) {
          graph.set(dep.prerequisite_task_id, new Set());
        }
        graph.get(dep.prerequisite_task_id)!.add(dep.dependent_task_id);
      });

      if (!graph.has(prerequisiteTaskId)) {
        graph.set(prerequisiteTaskId, new Set());
      }
      graph.get(prerequisiteTaskId)!.add(dependentTaskId);

      return this.hasCycleInGraph(graph, dependentTaskId);
    } catch {
      return false;
    }
  }

  private static hasCycleInGraph(graph: Map<string, Set<string>>, startNode: string): boolean {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const hasCycleDFS = (node: string): boolean => {
      visited.add(node);
      recursionStack.add(node);

      const neighbors = graph.get(node) || new Set();
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          if (hasCycleDFS(neighbor)) {
            return true;
          }
        } else if (recursionStack.has(neighbor)) {
          return true;
        }
      }

      recursionStack.delete(node);
      return false;
    };

    return hasCycleDFS(startNode);
  }

  static validateNoSelfDependencies(taskId: string, dependencyIds: string[]): boolean {
    return !dependencyIds.includes(taskId);
  }

  static async getTransitiveDependencies(
    userId: string,
    taskId: string
  ): Promise<Set<string>> {
    try {
      const { data: dependencies } = await supabase
        .from('task_dependencies')
        .select('dependent_task_id, prerequisite_task_id')
        .eq('user_id', userId);

      if (!dependencies) {
        return new Set();
      }

      const graph = new Map<string, Set<string>>();

      dependencies.forEach((dep) => {
        if (!graph.has(dep.prerequisite_task_id)) {
          graph.set(dep.prerequisite_task_id, new Set());
        }
        graph.get(dep.prerequisite_task_id)!.add(dep.dependent_task_id);
      });

      const transitiveDeps = new Set<string>();
      const visited = new Set<string>();

      const dfs = (node: string) => {
        if (visited.has(node)) return;
        visited.add(node);

        const neighbors = graph.get(node) || new Set();
        neighbors.forEach((neighbor) => {
          transitiveDeps.add(neighbor);
          dfs(neighbor);
        });
      };

      dfs(taskId);
      return transitiveDeps;
    } catch {
      return new Set();
    }
  }

  static async validatePlanDependencies(
    userId: string,
    planId: string
  ): Promise<{
    valid: boolean;
    hasCycle: boolean;
    message?: string;
  }> {
    try {
      const { data: tasks } = await supabase
        .from('tasks')
        .select('id')
        .eq('user_id', userId)
        .eq('plan_id', planId);

      if (!tasks || tasks.length === 0) {
        return { valid: true, hasCycle: false };
      }

      const { data: dependencies } = await supabase
        .from('task_dependencies')
        .select('dependent_task_id, prerequisite_task_id')
        .eq('user_id', userId);

      if (!dependencies || dependencies.length === 0) {
        return { valid: true, hasCycle: false };
      }

      const taskIds = new Set(tasks.map((t) => t.id));
      const planDeps = dependencies.filter(
        (dep) => taskIds.has(dep.dependent_task_id) && taskIds.has(dep.prerequisite_task_id)
      );

      const graph = new Map<string, Set<string>>();

      planDeps.forEach((dep) => {
        if (!graph.has(dep.prerequisite_task_id)) {
          graph.set(dep.prerequisite_task_id, new Set());
        }
        graph.get(dep.prerequisite_task_id)!.add(dep.dependent_task_id);
      });

      const visited = new Set<string>();
      const recursionStack = new Set<string>();

      const hasCycleDFS = (node: string): boolean => {
        visited.add(node);
        recursionStack.add(node);

        const neighbors = graph.get(node) || new Set();
        for (const neighbor of neighbors) {
          if (!visited.has(neighbor)) {
            if (hasCycleDFS(neighbor)) {
              return true;
            }
          } else if (recursionStack.has(neighbor)) {
            return true;
          }
        }

        recursionStack.delete(node);
        return false;
      };

      const hasCycle = Array.from(taskIds).some((taskId) => {
        if (!visited.has(taskId)) {
          return hasCycleDFS(taskId);
        }
        return false;
      });

      return {
        valid: !hasCycle,
        hasCycle,
        message: hasCycle ? 'Circular dependency detected in plan' : undefined,
      };
    } catch (err) {
      return {
        valid: false,
        hasCycle: false,
        message: String(err),
      };
    }
  }
}
