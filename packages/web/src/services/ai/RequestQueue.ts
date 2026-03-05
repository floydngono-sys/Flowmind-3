import type { AIRequest, RequestQueueItem } from './types';

export class RequestQueue {
  private queue: Map<string, RequestQueueItem> = new Map();
  private processing = false;
  private maxConcurrent = 3;
  private activeRequests = 0;
  private totalProcessed = 0;
  private totalFailed = 0;

  private requestHandlers: Map<string, (item: RequestQueueItem) => Promise<void>> = new Map();
  private priorityComparator = (a: RequestQueueItem, b: RequestQueueItem): number => {
    if (a.priority !== b.priority) {
      return b.priority - a.priority;
    }
    return a.timestamp - b.timestamp;
  };

  enqueue(request: AIRequest, priority: number = 5, maxRetries: number = 3): string {
    const id = this.generateId();
    const item: RequestQueueItem = {
      id,
      request,
      priority,
      timestamp: Date.now(),
      retries: 0,
      maxRetries,
    };

    this.queue.set(id, item);
    this.processQueue();

    return id;
  }

  async dequeue(): Promise<RequestQueueItem | null> {
    if (this.queue.size === 0) return null;

    const sorted = Array.from(this.queue.values()).sort(this.priorityComparator);
    const item = sorted[0];

    this.queue.delete(item.id);
    return item;
  }

  registerHandler(operation: string, handler: (item: RequestQueueItem) => Promise<void>): void {
    this.requestHandlers.set(operation, handler);
  }

  async processQueue(): Promise<void> {
    if (this.processing || this.activeRequests >= this.maxConcurrent) {
      return;
    }

    this.processing = true;

    try {
      while (this.queue.size > 0 && this.activeRequests < this.maxConcurrent) {
        const item = await this.dequeue();
        if (!item) break;

        this.activeRequests++;

        this.processItem(item).finally(() => {
          this.activeRequests--;
          this.processQueue();
        });
      }
    } finally {
      this.processing = false;
    }
  }

  private async processItem(item: RequestQueueItem): Promise<void> {
    try {
      const handler = this.requestHandlers.get(item.request.operation);
      if (!handler) {
        console.warn(`No handler for operation: ${item.request.operation}`);
        return;
      }

      await handler(item);
      this.totalProcessed++;
    } catch (error) {
      item.retries++;

      if (item.retries < item.maxRetries) {
        const backoffMs = Math.min(1000 * Math.pow(2, item.retries), 30000);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));

        this.queue.set(item.id, item);
        this.processQueue();
      } else {
        this.totalFailed++;
        console.error(`Failed to process request ${item.id} after ${item.maxRetries} retries:`, error);
      }
    }
  }

  cancel(id: string): boolean {
    return this.queue.delete(id);
  }

  clear(): void {
    this.queue.clear();
  }

  getSize(): number {
    return this.queue.size;
  }

  getStats(): {
    queueSize: number;
    activeRequests: number;
    totalProcessed: number;
    totalFailed: number;
    failureRate: number;
  } {
    const total = this.totalProcessed + this.totalFailed;
    return {
      queueSize: this.queue.size,
      activeRequests: this.activeRequests,
      totalProcessed: this.totalProcessed,
      totalFailed: this.totalFailed,
      failureRate: total > 0 ? this.totalFailed / total : 0,
    };
  }

  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
