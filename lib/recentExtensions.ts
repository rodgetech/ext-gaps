/**
 * Recent extensions tracking utilities
 *
 * Tracks recently analyzed extensions in Redis using a sorted set.
 * This allows the homepage to show the most recently analyzed extensions.
 */

import { getRedisClient } from "./redis";
import { getCachedAnalysis, CachedAnalysis } from "./cache";
import { log } from "./logger";

// Redis key for the sorted set of recent extensions
const RECENT_EXTENSIONS_KEY = "ext-gaps:recent-extensions";

// Maximum number of recent extensions to keep in the sorted set
// We'll keep more than we display to account for cache misses
const MAX_RECENT_EXTENSIONS = 100;

export interface RecentExtension {
  extensionId: string;
  extensionName: string | null;
  extensionIcon: string | null;
  reviewCount: number;
  negativeReviewCount: number;
  analyzedAt: string;
}

/**
 * Adds an extension to the recent extensions list
 *
 * @param extensionId - The Chrome extension ID to track
 */
export async function addRecentExtension(
  extensionId: string
): Promise<void> {
  try {
    const redis = getRedisClient();
    const score = Date.now();

    // Add to sorted set with current timestamp as score
    await redis.zadd(RECENT_EXTENSIONS_KEY, {
      score,
      member: extensionId,
    });

    // Keep only the most recent MAX_RECENT_EXTENSIONS entries
    // Remove oldest entries if we exceed the limit
    const count = await redis.zcard(RECENT_EXTENSIONS_KEY);
    if (count > MAX_RECENT_EXTENSIONS) {
      // Remove entries beyond the limit (oldest first)
      await redis.zremrangebyrank(
        RECENT_EXTENSIONS_KEY,
        0,
        count - MAX_RECENT_EXTENSIONS - 1
      );
    }
  } catch (error) {
    // Log but don't throw - tracking failures shouldn't break analysis requests
    log.error("RecentExtensions", "Error adding recent extension", error);
  }
}

/**
 * Gets the most recent extensions with their cached analysis data
 *
 * @param limit - Maximum number of recent extensions to return
 * @returns Array of recent extensions with their analysis data
 */
export async function getRecentExtensions(
  limit: number
): Promise<RecentExtension[]> {
  try {
    const redis = getRedisClient();

    // Get the total count first
    const count = await redis.zcard(RECENT_EXTENSIONS_KEY);
    if (count === 0) {
      return [];
    }

    // Calculate start index (we want the most recent, so highest scores)
    // Fetch more than limit to account for cache misses
    const fetchLimit = Math.min(limit * 2, count);
    const start = Math.max(0, count - fetchLimit);

    // Get extension IDs from the sorted set (highest scores = most recent)
    // Using zrange with rev option to get highest scores first
    const extensionIds = await redis.zrange<string[]>(
      RECENT_EXTENSIONS_KEY,
      start,
      count - 1,
      {
        rev: true, // Reverse to get highest scores first (most recent)
      }
    );

    if (extensionIds.length === 0) {
      return [];
    }

    // Fetch cached analysis for each extension ID
    const recentExtensions: RecentExtension[] = [];

    for (const extensionId of extensionIds) {
      const cached = await getCachedAnalysis(extensionId);
      if (cached) {
        recentExtensions.push({
          extensionId: cached.extensionId,
          extensionName: cached.extensionName,
          extensionIcon: cached.extensionIcon,
          reviewCount: cached.reviewCount,
          negativeReviewCount: cached.negativeReviewCount,
          analyzedAt: cached.analyzedAt,
        });

        // Stop once we have enough valid entries
        if (recentExtensions.length >= limit) {
          break;
        }
      }
    }

    return recentExtensions;
  } catch (error) {
    log.error("RecentExtensions", "Error getting recent extensions", error);
    // Return empty array on error so the homepage still works
    return [];
  }
}

