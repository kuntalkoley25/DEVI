import Redis from "ioredis";
import { config } from "../config";

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

class CacheService {
  private redis: Redis | null = null;
  private memory = new Map<string, MemoryEntry>();

  constructor() {
    if (config.redisUrl) {
      try {
        this.redis = new Redis(config.redisUrl, {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
        });
        this.redis.on("error", () => {
          // Gracefully degrade to in-memory cache if Redis is unavailable
        });
      } catch {
        this.redis = null;
      }
    }
  }

  async get<T>(key: string): Promise<T | null> {
    if (this.redis && this.redis.status === "ready") {
      try {
        const raw = await this.redis.get(key);
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        // fallback to memory
      }
    }
    const entry = this.memory.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.memory.delete(key);
      return null;
    }
    return JSON.parse(entry.value) as T;
  }

  async set(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
    const serialized = JSON.stringify(value);
    if (this.redis && this.redis.status === "ready") {
      try {
        await this.redis.set(key, serialized, "EX", ttlSeconds);
        return;
      } catch {
        // fallback to memory
      }
    }
    this.memory.set(key, {
      value: serialized,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async delByPrefix(prefix: string): Promise<void> {
    for (const key of Array.from(this.memory.keys())) {
      if (key.startsWith(prefix)) {
        this.memory.delete(key);
      }
    }
    if (this.redis && this.redis.status === "ready") {
      try {
        const keys = await this.redis.keys(`${prefix}*`);
        if (keys.length > 0) {
          await this.redis.del(...keys);
        }
      } catch {
        // ignore
      }
    }
  }

  async incrementRateLimit(
    key: string,
    windowSeconds: number
  ): Promise<{ count: number; remainingTtl: number }> {
    const now = Date.now();
    const existing = this.memory.get(key);
    if (!existing || now > existing.expiresAt) {
      this.memory.set(key, {
        value: "1",
        expiresAt: now + windowSeconds * 1000,
      });
      return { count: 1, remainingTtl: windowSeconds };
    }
    const nextCount = Number(existing.value) + 1;
    this.memory.set(key, {
      value: String(nextCount),
      expiresAt: existing.expiresAt,
    });
    return {
      count: nextCount,
      remainingTtl: Math.max(1, Math.ceil((existing.expiresAt - now) / 1000)),
    };
  }
}

export const cache = new CacheService();
