#!/usr/bin/env npx tsx

/**
 * Script to clear all cached analyses from Redis
 *
 * Usage: npm run clear-cache
 */

import * as dotenv from "dotenv";
import { Redis } from "@upstash/redis";

// Load .env.local
dotenv.config({ path: ".env.local" });

const CACHE_PREFIX = "ext-gaps:extension:";

async function clearAllCache() {
  if (
    !process.env.UPSTASH_REDIS_REST_URL ||
    !process.env.UPSTASH_REDIS_REST_TOKEN
  ) {
    console.error(
      "❌ Missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN in .env.local"
    );
    process.exit(1);
  }

  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });

  console.log("Flushing all keys from Redis...");

  // Just flush the entire database - simpler and faster
  await redis.flushdb();

  console.log("✅ Cache cleared!");
}

clearAllCache().catch(console.error);
