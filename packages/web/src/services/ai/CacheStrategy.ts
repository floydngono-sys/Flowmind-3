import type { CacheEntry, AIOperation } from './types';

export interface ICacheStrategy {
  get<T>(key: string): T | null;
  set<T>(key: string, value: T, ttl?: number): void;
  has(key: string): boolean;
  delete(key: string): void;
  clear(): void;
  getStats(): CacheStats;
}

export interface CacheStats {
  hitCount: number;
  missCount: number;
  hitRate: number;
  size: number;
  memoryUsed: number;
}

export class LRUCache<T> implements ICacheStrategy {
  private cache: Map<string, CacheEntry<T>> = new Map();
  private maxSize: number;
  private defaultTTL: number;
  private hitCount = 0;
  private missCount = 0;

  constructor(maxSize: number = 100, defaultTTL: number = 5 * 60 * 1000) {
    this.maxSize = maxSize;
    this.defaultTTL = defaultTTL;
  }

  get<U>(key: string): U | null {
    const entry = this.cache.get(key) as CacheEntry<U> | undefined;

    if (!entry) {
      this.missCount++;
      return null;
    }

    if (Date.now() - entry.timestamp > this.defaultTTL) {
      this.cache.delete(key);
      this.missCount++;
      return null;
    }

    entry.hits++;
    this.hitCount++;

    this.cache.delete(key);
    this.cache.set(key, entry);

    return entry.data;
  }

  set<U>(key: string, value: U, ttl: number = this.defaultTTL): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    const entry: CacheEntry<U> = {
      data: value,
      timestamp: Date.now(),
      hits: 0,
      model: '',
      endpoint: '',
    };

    this.cache.set(key, entry);

    if (this.cache.size > this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }
  }

  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;

    if (Date.now() - entry.timestamp > this.defaultTTL) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
    this.hitCount = 0;
    this.missCount = 0;
  }

  getStats(): CacheStats {
    const total = this.hitCount + this.missCount;
    let memoryUsed = 0;

    for (const entry of this.cache.values()) {
      if (typeof entry.data === 'object') {
        memoryUsed += JSON.stringify(entry.data).length;
      }
    }

    return {
      hitCount: this.hitCount,
      missCount: this.missCount,
      hitRate: total > 0 ? this.hitCount / total : 0,
      size: this.cache.size,
      memoryUsed,
    };
  }
}

export class OperationAwareCacheStrategy implements ICacheStrategy {
  private caches: Map<AIOperation, LRUCache<unknown>> = new Map();
  private operationTTLs: Map<AIOperation, number> = new Map();
  private hitCount = 0;
  private missCount = 0;

  constructor() {
    this.operationTTLs.set('generate_plan', 30 * 60 * 1000);
    this.operationTTLs.set('adaptive_duration', 5 * 60 * 1000);
    this.operationTTLs.set('task_ranking', 2 * 60 * 1000);
    this.operationTTLs.set('natural_language', 10 * 60 * 1000);
    this.operationTTLs.set('work_style', 60 * 60 * 1000);
    this.operationTTLs.set('goal_breakdown', 30 * 60 * 1000);
    this.operationTTLs.set('session_analysis', 15 * 60 * 1000);
    this.operationTTLs.set('deadline_estimation', 5 * 60 * 1000);
  }

  private extractOperation(key: string): AIOperation | null {
    const match = key.match(/^(\w+)_/);
    if (match) {
      return match[1] as AIOperation;
    }
    return null;
  }

  private getOrCreateCache(operation: AIOperation): LRUCache<unknown> {
    if (!this.caches.has(operation)) {
      this.caches.set(operation, new LRUCache(50));
    }
    return this.caches.get(operation)!;
  }

  get<T>(key: string): T | null {
    const operation = this.extractOperation(key);
    if (!operation) {
      this.missCount++;
      return null;
    }

    const cache = this.getOrCreateCache(operation);
    const result = cache.get<T>(key);

    if (result !== null) {
      this.hitCount++;
    } else {
      this.missCount++;
    }

    return result;
  }

  set<T>(key: string, value: T, ttl?: number): void {
    const operation = this.extractOperation(key);
    if (!operation) return;

    const cache = this.getOrCreateCache(operation);
    const operationTTL = this.operationTTLs.get(operation) || 5 * 60 * 1000;

    cache.set(key, value, ttl || operationTTL);
  }

  has(key: string): boolean {
    const operation = this.extractOperation(key);
    if (!operation) return false;

    const cache = this.getOrCreateCache(operation);
    return cache.has(key);
  }

  delete(key: string): void {
    const operation = this.extractOperation(key);
    if (!operation) return;

    const cache = this.caches.get(operation);
    if (cache) {
      cache.delete(key);
    }
  }

  clear(): void {
    this.caches.forEach((cache) => cache.clear());
    this.hitCount = 0;
    this.missCount = 0;
  }

  getStats(): CacheStats {
    let totalSize = 0;
    let totalMemory = 0;

    this.caches.forEach((cache) => {
      const stats = cache.getStats();
      totalSize += stats.size;
      totalMemory += stats.memoryUsed;
    });

    const total = this.hitCount + this.missCount;

    return {
      hitCount: this.hitCount,
      missCount: this.missCount,
      hitRate: total > 0 ? this.hitCount / total : 0,
      size: totalSize,
      memoryUsed: totalMemory,
    };
  }

  getOperationStats(operation: AIOperation): CacheStats {
    const cache = this.caches.get(operation);
    if (!cache) {
      return { hitCount: 0, missCount: 0, hitRate: 0, size: 0, memoryUsed: 0 };
    }

    return cache.getStats();
  }
}
