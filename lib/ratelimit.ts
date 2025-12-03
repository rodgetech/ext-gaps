/**
 * Rate limiting utilities using Upstash
 * 
 * Provides per-IP rate limiting to prevent abuse.
 * - Development: 10 requests per minute
 * - Production: 3 requests per day (to protect API credits)
 */

import { Ratelimit } from "@upstash/ratelimit";
import { getRedisClient } from "./redis";

// Rate limit configuration based on environment
const IS_DEVELOPMENT = process.env.NODE_ENV === "development";

// Development: 10 requests per minute (for testing)
// Production: 3 requests per day (to protect credits)
const RATE_LIMIT_REQUESTS = IS_DEVELOPMENT ? 10 : 3;
const RATE_LIMIT_WINDOW = IS_DEVELOPMENT ? "1 m" : "1 d";

// Singleton rate limiter
let ratelimit: Ratelimit | null = null;

export function getRateLimiter(): Ratelimit {
  if (!ratelimit) {
    const redis = getRedisClient();
    
    ratelimit = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(RATE_LIMIT_REQUESTS, RATE_LIMIT_WINDOW),
      analytics: true,
      prefix: "ext-gaps:ratelimit:",
    });
  }

  return ratelimit;
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}

/**
 * Check rate limit for an identifier (usually IP address)
 * 
 * @param identifier - Unique identifier for the client (IP address)
 * @returns Rate limit result
 */
export async function checkRateLimit(identifier: string): Promise<RateLimitResult> {
  try {
    const limiter = getRateLimiter();
    const result = await limiter.limit(identifier);
    
    return {
      success: result.success,
      limit: result.limit,
      remaining: result.remaining,
      reset: result.reset,
    };
  } catch (error) {
    console.error("Rate limit check error:", error);
    // On error, allow the request to proceed
    // Use appropriate reset time based on environment
    const resetTime = IS_DEVELOPMENT ? 60000 : 24 * 60 * 60 * 1000; // 1 min or 24 hours
    return {
      success: true,
      limit: RATE_LIMIT_REQUESTS,
      remaining: RATE_LIMIT_REQUESTS,
      reset: Date.now() + resetTime,
    };
  }
}

/**
 * Extracts client IP from request headers
 * 
 * @param request - Next.js request object
 * @returns Client IP address or fallback
 */
export function getClientIp(request: Request): string {
  // Try various headers that might contain the real IP
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    // x-forwarded-for can contain multiple IPs, take the first one
    return forwarded.split(",")[0].trim();
  }
  
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }
  
  // Vercel-specific header
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) {
    return vercelIp.split(",")[0].trim();
  }
  
  // Fallback - not ideal but better than nothing
  return "unknown";
}

