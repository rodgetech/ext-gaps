#!/usr/bin/env npx tsx

/**
 * Script to clear all cached analyses from Redis
 *
 * Usage: npm run clear-cache
 */

import * as dotenv from "dotenv";

// Load .env.local before importing cache module
dotenv.config({ path: ".env.local" });

// Import after env is loaded
import { deleteAllCachedAnalyses } from "../lib/cache";

async function main() {
  if (
    !process.env.UPSTASH_REDIS_REST_URL ||
    !process.env.UPSTASH_REDIS_REST_TOKEN
  ) {
    console.error(
      "❌ Missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN in .env.local"
    );
    process.exit(1);
  }

  console.log("Clearing cached analyses...");
  const count = await deleteAllCachedAnalyses();
  console.log(`✅ Cleared ${count} cached analyses`);
}

main().catch(console.error);
