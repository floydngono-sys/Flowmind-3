class DeltaSyncService {
  private entityVersions: Map<string, number> = new Map();

  computeDelta(entity: any, lastVersion: number): any {
    if (!entity.id) {
      return entity;
    }

    const currentVersion = (entity.sync_version || 1) as number;

    if (currentVersion <= lastVersion) {
      return null;
    }

    const delta: Record<string, unknown> = {
      id: entity.id,
      sync_version: currentVersion,
    };

    const ignoredFields = ['created_at', 'updated_at', 'user_id', 'id', 'sync_version', 'last_synced_at', 'last_synced_by_device'];

    for (const key in entity) {
      if (!ignoredFields.includes(key) && entity[key] !== undefined) {
        delta[key] = entity[key];
      }
    }

    return delta;
  }

  compressPayload(data: any): { compressed: string; originalSize: number; compressedSize: number } {
    const json = JSON.stringify(data);
    const originalSize = json.length;

    const compressed = this.simpleCompress(json);
    const compressedSize = compressed.length;

    return {
      compressed,
      originalSize,
      compressedSize,
    };
  }

  decompressPayload(compressed: string): any {
    const decompressed = this.simpleDecompress(compressed);
    return JSON.parse(decompressed);
  }

  validateChecksum(data: any, expectedChecksum: string): boolean {
    const checksum = this.calculateChecksum(data);
    return checksum === expectedChecksum;
  }

  calculateChecksum(data: any): string {
    const json = JSON.stringify(data);
    let hash = 0;

    for (let i = 0; i < json.length; i++) {
      const char = json.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }

    return Math.abs(hash).toString(16);
  }

  shouldUseDeltaSync(entity: any, lastVersion: number): boolean {
    const currentVersion = entity.sync_version || 1;
    return currentVersion > lastVersion;
  }

  pruneOldVersions(entityId: string, retentionDays: number = 30): void {
    const versionKey = `version_${entityId}`;
    const stored = localStorage?.getItem(versionKey);

    if (!stored) return;

    try {
      const history = JSON.parse(stored) as Array<{ timestamp: number }>;
      const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
      const retained = history.filter((h) => h.timestamp > cutoff);

      if (retained.length < history.length) {
        localStorage?.setItem(versionKey, JSON.stringify(retained));
      }
    } catch (error) {
      console.error('Error pruning versions:', error);
    }
  }

  getOptimalCompressionThreshold(): number {
    return 1024;
  }

  shouldCompress(data: any): boolean {
    const size = JSON.stringify(data).length;
    return size > this.getOptimalCompressionThreshold();
  }

  calculateBandwidthSavings(original: any, delta: any): number {
    const originalSize = JSON.stringify(original).length;
    const deltaSize = JSON.stringify(delta).length;
    const savings = originalSize - deltaSize;
    return Math.max(0, savings);
  }

  estimateSyncTime(dataSize: number, bandwidth: number = 1): number {
    return Math.ceil((dataSize / bandwidth) * 1000);
  }

  private simpleCompress(str: string): string {
    const tokens = new Map<string, string>();
    let tokenCount = 0;

    let compressed = str.replace(/[a-zA-Z_]\w*/g, (match) => {
      if (!tokens.has(match)) {
        tokens.set(match, String.fromCharCode(256 + tokenCount++));
      }
      return tokens.get(match)!;
    });

    compressed = btoa(compressed);

    return `v1:${tokenCount}:${compressed}`;
  }

  private simpleDecompress(compressed: string): string {
    try {
      const [, tokenCountStr, encodedStr] = compressed.split(':');
      const tokenCount = parseInt(tokenCountStr);
      const decoded = atob(encodedStr);

      let decompressed = '';
      const tokens: string[] = [];

      for (const char of decoded) {
        const code = char.charCodeAt(0);
        if (code >= 256) {
          decompressed += tokens[code - 256];
        } else {
          decompressed += char;
        }
      }

      return decompressed;
    } catch (error) {
      console.error('Decompression failed:', error);
      return compressed;
    }
  }
}

export const deltaSyncService = new DeltaSyncService();
