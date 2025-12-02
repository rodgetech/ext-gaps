/**
 * Feedback API Route
 * 
 * POST /api/feedback
 * 
 * Records user feedback on analysis usefulness for metrics.
 */

import { NextRequest, NextResponse } from "next/server";
import { getRedisClient } from "@/lib/redis";

interface FeedbackRequest {
  extensionId: string;
  useful: boolean;
}

interface FeedbackResponse {
  success: boolean;
}

// Feedback storage key prefix
const FEEDBACK_PREFIX = "ext-gaps:feedback:";

export async function POST(request: NextRequest): Promise<NextResponse<FeedbackResponse>> {
  try {
    const body = await request.json() as FeedbackRequest;
    const { extensionId, useful } = body;

    if (!extensionId || typeof useful !== "boolean") {
      return NextResponse.json({ success: false }, { status: 400 });
    }

    // Store feedback in Redis
    const redis = getRedisClient();
    const key = `${FEEDBACK_PREFIX}${extensionId}`;
    
    // Increment the appropriate counter
    const field = useful ? "useful" : "not_useful";
    await redis.hincrby(key, field, 1);
    
    // Also track total feedback count
    await redis.hincrby(key, "total", 1);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Feedback API error:", error);
    // Return success anyway - feedback is not critical
    return NextResponse.json({ success: true });
  }
}

