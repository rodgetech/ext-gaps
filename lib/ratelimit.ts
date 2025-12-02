/**
 * Rate limiting utilities using Upstash
 * 
 * Provides per-IP rate limiting to prevent abuse.
 */

import { Ratelimit } from "@upstash/ratelimit";
import { getRedisClient } from "./redis";

// Rate limit: 10 requests per minute per IP
const RATE_LIMIT_REQUESTS = 10;
const RATE_LIMIT_WINDOW = "1 m";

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
    return {
      success: true,
      limit: RATE_LIMIT_REQUESTS,
      remaining: RATE_LIMIT_REQUESTS,
      reset: Date.now() + 60000,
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

