import { supabase, Task } from '../lib/supabase';

export class TaskDependencyService {
  static async addDependency(
    userId: string,
    dependentTaskId: string,
    prerequisiteTaskId: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const { error } = await supabase
        .from('task_dependencies')
        .insert({
          user_id: userId,
          dependent_task_id: dependentTaskId,
          prerequisite_task_id: prerequisiteTaskId,
        });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  static async removeDependency(
    userId: string,
    dependentTaskId: string,
    prerequisiteTaskId: string
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('task_dependencies')
        .delete()
        .eq('user_id', userId)
        .eq('dependent_task_id', dependentTaskId)
        .eq('prerequisite_task_id', prerequisiteTaskId);

      return !error;
    } catch {
      return false;
    }
  }

  static async getTaskDependencies(
    userId: string,
    taskId: string
  ): Promise<{
    prerequisites: Task[];
    dependents: Task[];
  }> {
    try {
      const [prerequisites, dependents] = await Promise.all([
        this.getPrerequisiteTasks(userId, taskId),
        this.getDependentTasks(userId, taskId),
      ]);

      return { prerequisites, dependents };
    } catch {
      return { prerequisites: [], dependents: [] };
    }
  }

  static async getPrerequisiteTasks(userId: string, taskId: string): Promise<Task[]> {
    try {
      const { data: dependencies } = await supabase
        .from('task_dependencies')
        .select('prerequisite_task_id')
        .eq('user_id', userId)
        .eq('dependent_task_id', taskId);

      if (!dependencies || dependencies.length === 0) {
        return [];
      }

      const prerequisiteIds = dependencies.map((d) => d.prerequisite_task_id);
      const { data: tasks } = await supabase
        .from('tasks')
        .select('*')
        .in('id', prerequisiteIds);

      return tasks || [];
    } catch {
      return [];
    }
  }

  static async getDependentTasks(userId: string, taskId: string): Promise<Task[]> {
    try {
      const { data: dependencies } = await supabase
        .from('task_dependencies')
        .select('dependent_task_id')
        .eq('user_id', userId)
        .eq('prerequisite_task_id', taskId);

      if (!dependencies || dependencies.length === 0) {
        return [];
      }

      const dependentIds = dependencies.map((d) => d.dependent_task_id);
      const { data: tasks } = await supabase
        .from('tasks')
        .select('*')
        .in('id', dependentIds);

      return tasks || [];
    } catch {
      return [];
    }
  }

  static async isTaskBlocked(userId: string, taskId: string): Promise<boolean> {
    try {
      const prerequisites = await this.getPrerequisiteTasks(userId, taskId);

      if (prerequisites.length === 0) {
        return false;
      }

      const incompletePrerequisites = prerequisites.filter((t) => !t.completed);
      return incompletePrerequisites.length > 0;
    } catch {
      return false;
    }
  }

  static async getBlockingTasks(userId: string, taskId: string): Promise<Task[]> {
    try {
      const prerequisites = await this.getPrerequisiteTasks(userId, taskId);
      return prerequisites.filter((t) => !t.completed);
    } catch {
      return [];
    }
  }

  static async getDependencyGraph(
    userId: string,
    planId?: string
  ): Promise<{
    nodes: Array<{ id: string; title: string; completed: boolean }>;
    edges: Array<{ from: string; to: string }>;
  }> {
    try {
      let tasksQuery = supabase.from('tasks').select('id, title, completed').eq('user_id', userId);

      if (planId) {
        tasksQuery = tasksQuery.eq('plan_id', planId);
      }

      const { data: tasks } = await tasksQuery;

      if (!tasks) {
        return { nodes: [], edges: [] };
      }

      const { data: dependencies } = await supabase
        .from('task_dependencies')
        .select('dependent_task_id, prerequisite_task_id')
        .eq('user_id', userId);

      const nodes = tasks.map((task) => ({
        id: task.id,
        title: task.title,
        completed: task.completed,
      }));

      const edges = (dependencies || []).map((dep) => ({
        from: dep.prerequisite_task_id,
        to: dep.dependent_task_id,
      }));

      return { nodes, edges };
    } catch {
      return { nodes: [], edges: [] };
    }
  }

  static async validateNoDependencies(userId: string, taskId: string): Promise<boolean> {
    try {
      const { data: dependencies } = await supabase
        .from('task_dependencies')
        .select('id')
        .eq('user_id', userId)
        .or(`dependent_task_id.eq.${taskId},prerequisite_task_id.eq.${taskId}`)
        .limit(1);

      return !dependencies || dependencies.length === 0;
    } catch {
      return true;
    }
  }

  static async getTasksInOrder(userId: string, taskIds: string[]): Promise<string[]> {
    try {
      const { data: dependencies } = await supabase
        .from('task_dependencies')
        .select('dependent_task_id, prerequisite_task_id')
        .eq('user_id', userId)
        .or(
          taskIds
            .map((id) => `dependent_task_id.eq.${id},prerequisite_task_id.eq.${id}`)
            .join(',')
        );

      if (!dependencies || dependencies.length === 0) {
        return taskIds;
      }

      const graph = new Map<string, Set<string>>();
      const inDegree = new Map<string, number>();

      taskIds.forEach((id) => {
        graph.set(id, new Set());
        inDegree.set(id, 0);
      });

      dependencies.forEach((dep) => {
        if (taskIds.includes(dep.dependent_task_id) && taskIds.includes(dep.prerequisite_task_id)) {
          graph.get(dep.prerequisite_task_id)!.add(dep.dependent_task_id);
          inDegree.set(dep.dependent_task_id, (inDegree.get(dep.dependent_task_id) || 0) + 1);
        }
      });

      const queue: string[] = [];
      const result: string[] = [];

      inDegree.forEach((degree, taskId) => {
        if (degree === 0) {
          queue.push(taskId);
        }
      });

      while (queue.length > 0) {
        const taskId = queue.shift()!;
        result.push(taskId);

        graph.get(taskId)!.forEach((dependent) => {
          const degree = inDegree.get(dependent)! - 1;
          inDegree.set(dependent, degree);
          if (degree === 0) {
            queue.push(dependent);
          }
        });
      }

      return result.length === taskIds.length ? result : taskIds;
    } catch {
      return taskIds;
    }
  }

  static async removeDependenciesForTask(userId: string, taskId: string): Promise<void> {
    try {
      await supabase
        .from('task_dependencies')
        .delete()
        .eq('user_id', userId)
        .or(`dependent_task_id.eq.${taskId},prerequisite_task_id.eq.${taskId}`);
    } catch {
      console.error('Failed to remove dependencies for task');
    }
  }
}
