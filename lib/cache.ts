/**
 * Cache utilities for ext-gaps
 *
 * Handles caching of extension analysis results in Upstash Redis.
 */

import { getRedisClient } from "./redis";
import { log } from "./logger";

// Default TTL: 7 days in seconds
const DEFAULT_TTL_SECONDS = 7 * 24 * 60 * 60;

// Cache key prefix
const CACHE_PREFIX = "ext-gaps:extension:";

export interface CachedReview {
  author: string;
  date: string;
  rating: number;
  text: string;
}

export interface CachedOpportunityScore {
  score: number;
  label: "low" | "medium" | "high";
  painDensity: number;
  severity: number;
  recency: number;
  volume: number;
  confidence: number;
  explanation: string;
}

export interface CachedAnalysis {
  extensionId: string;
  extensionName: string | null;
  extensionIcon: string | null;
  summaryText: string;
  reviewCount: number;
  negativeReviewCount: number;
  reviews: CachedReview[];
  analyzedAt: string; // ISO timestamp
  opportunity?: CachedOpportunityScore; // Optional for backward compatibility
}

/**
 * Builds the cache key for an extension
 */
function buildCacheKey(extensionId: string): string {
  return `${CACHE_PREFIX}${extensionId}`;
}

/**
 * Retrieves cached analysis for an extension
 *
 * @param extensionId - The Chrome extension ID
 * @returns The cached analysis or null if not found/expired
 */
export async function getCachedAnalysis(
  extensionId: string
): Promise<CachedAnalysis | null> {
  try {
    const redis = getRedisClient();
    const key = buildCacheKey(extensionId);
    const data = await redis.get<CachedAnalysis>(key);
    return data;
  } catch (error) {
    log.error("Cache", "Error retrieving cached analysis", error);
    return null;
  }
}

/**
 * Stores analysis result in cache
 *
 * @param extensionId - The Chrome extension ID
 * @param data - The analysis data to cache
 * @param ttlSeconds - Time-to-live in seconds (default: 7 days)
 */
export async function setCachedAnalysis(
  extensionId: string,
  data: CachedAnalysis,
  ttlSeconds: number = DEFAULT_TTL_SECONDS
): Promise<void> {
  try {
    const redis = getRedisClient();
    const key = buildCacheKey(extensionId);
    await redis.set(key, data, { ex: ttlSeconds });
  } catch (error) {
    log.error("Cache", "Error caching analysis", error);
    // Don't throw - caching failure shouldn't break the main flow
  }
}

/**
 * Deletes cached analysis for an extension (useful for testing)
 *
 * @param extensionId - The Chrome extension ID
 */
export async function deleteCachedAnalysis(extensionId: string): Promise<void> {
  try {
    const redis = getRedisClient();
    const key = buildCacheKey(extensionId);
    await redis.del(key);
  } catch (error) {
    log.error("Cache", "Error deleting cached analysis", error);
  }
}

/**
 * Deletes all cached analyses (useful for testing)
 *
 * @returns Number of keys deleted
 */
export async function deleteAllCachedAnalyses(): Promise<number> {
  try {
    const redis = getRedisClient();
    // Scan for all keys with our prefix
    const keys: string[] = [];
    // Upstash Redis uses a string cursor for SCAN
    let cursor = "0";

    do {
      const [nextCursor, pageKeys] = await redis.scan(cursor, {
        match: `${CACHE_PREFIX}*`,
        count: 100,
      });
      cursor = nextCursor;
      keys.push(...pageKeys);
    } while (cursor !== "0");

    if (keys.length === 0) {
      return 0;
    }

    // Delete all found keys
    await redis.del(...keys);
    return keys.length;
  } catch (error) {
    log.error("Cache", "Error deleting all cached analyses", error);
    return 0;
  }
}

/**
 * Calculates how long ago the analysis was performed
 *
 * @param analyzedAt - ISO timestamp of when analysis was performed
 * @returns Human-readable time ago string
 */
export function getTimeAgo(analyzedAt: string): string {
  const now = new Date();
  const analyzed = new Date(analyzedAt);
  const diffMs = now.getTime() - analyzed.getTime();

  const minutes = Math.floor(diffMs / (1000 * 60));
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (minutes < 1) {
    return "just now";
  } else if (minutes < 60) {
    return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  } else if (hours < 24) {
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  } else {
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }
}
