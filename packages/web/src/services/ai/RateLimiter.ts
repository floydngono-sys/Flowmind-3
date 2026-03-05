import type { RateLimitConfig } from './types';

export class RateLimiter {
  private config: RateLimitConfig;
  private requestTimestamps: number[] = [];
  private tokenBucket: number;
  private lastTokenRefill: number = Date.now();
  private dailyTokenCount = 0;
  private dailyResetTime: number = Date.now() + 24 * 60 * 60 * 1000;

  constructor(config: RateLimitConfig) {
    this.config = config;
    this.tokenBucket = config.burstSize;
  }

  canMakeRequest(tokens: number = 1): boolean {
    this.refillTokenBucket();

    if (this.tokenBucket < tokens) {
      return false;
    }

    if (this.dailyTokenCount + tokens > this.config.tokenLimitPerDay) {
      return false;
    }

    if (!this.checkRateLimit()) {
      return false;
    }

    return true;
  }

  recordRequest(tokens: number = 1): void {
    this.tokenBucket = Math.max(0, this.tokenBucket - tokens);
    this.dailyTokenCount += tokens;
    this.requestTimestamps.push(Date.now());

    this.cleanupOldTimestamps();
  }

  private refillTokenBucket(): void {
    const now = Date.now();
    const timeSinceLastRefill = now - this.lastTokenRefill;
    const secondsSinceRefill = timeSinceLastRefill / 1000;

    const refillRate = this.config.requestsPerMinute / 60;
    const tokensToAdd = secondsSinceRefill * refillRate;

    this.tokenBucket = Math.min(this.config.burstSize, this.tokenBucket + tokensToAdd);
    this.lastTokenRefill = now;

    if (now >= this.dailyResetTime) {
      this.dailyTokenCount = 0;
      this.dailyResetTime = now + 24 * 60 * 60 * 1000;
    }
  }

  private checkRateLimit(): boolean {
    const now = Date.now();
    const oneMinuteAgo = now - 60 * 1000;
    const oneHourAgo = now - 60 * 60 * 1000;

    const requestsInLastMinute = this.requestTimestamps.filter((ts) => ts > oneMinuteAgo).length;
    const requestsInLastHour = this.requestTimestamps.filter((ts) => ts > oneHourAgo).length;

    return (
      requestsInLastMinute < this.config.requestsPerMinute &&
      requestsInLastHour < this.config.requestsPerHour
    );
  }

  private cleanupOldTimestamps(): void {
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    this.requestTimestamps = this.requestTimestamps.filter((ts) => ts > oneDayAgo);
  }

  getWaitTime(): number {
    if (this.canMakeRequest()) {
      return 0;
    }

    const oldestTimestamp = this.requestTimestamps[0];
    if (!oldestTimestamp) {
      return 0;
    }

    const timeToWait = Math.max(
      60 * 1000 - (Date.now() - oldestTimestamp),
      0
    );

    return timeToWait;
  }

  getStatus(): {
    tokensAvailable: number;
    dailyUsed: number;
    dailyLimit: number;
    requestsThisMinute: number;
    requestsThisHour: number;
    canMakeRequest: boolean;
  } {
    this.refillTokenBucket();

    const now = Date.now();
    const oneMinuteAgo = now - 60 * 1000;
    const oneHourAgo = now - 60 * 60 * 1000;

    return {
      tokensAvailable: Math.floor(this.tokenBucket),
      dailyUsed: this.dailyTokenCount,
      dailyLimit: this.config.tokenLimitPerDay,
      requestsThisMinute: this.requestTimestamps.filter((ts) => ts > oneMinuteAgo).length,
      requestsThisHour: this.requestTimestamps.filter((ts) => ts > oneHourAgo).length,
      canMakeRequest: this.canMakeRequest(),
    };
  }

  reset(): void {
    this.requestTimestamps = [];
    this.tokenBucket = this.config.burstSize;
    this.dailyTokenCount = 0;
    this.lastTokenRefill = Date.now();
  }
}
