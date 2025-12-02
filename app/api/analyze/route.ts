/**
 * Analyze API Route
 *
 * POST /api/analyze
 *
 * Orchestrates the full analysis flow:
 * 1. Validate input (URL or extension ID)
 * 2. Check cache
 * 3. Scrape reviews if cache miss
 * 4. Parse and filter negative reviews
 * 5. Generate LLM summary
 * 6. Cache and return results
 */

import { NextRequest, NextResponse } from "next/server";
import { parseExtensionInput } from "@/lib/extensionId";
import {
  getCachedAnalysis,
  setCachedAnalysis,
  CachedAnalysis,
} from "@/lib/cache";
import { scrapeExtensionReviews } from "@/lib/firecrawl";
import { parseReviewsFromMarkdown, filterNegativeReviews } from "@/lib/reviews";
import {
  generateReviewSummary,
  generatePositiveMessage,
} from "@/lib/summarizer";
import { checkRateLimit, getClientIp } from "@/lib/ratelimit";

export interface AnalyzeRequest {
  extensionInput: string;
}

export interface ReviewData {
  author: string;
  date: string;
  rating: number;
  text: string;
}

export interface AnalyzeResponse {
  success: true;
  data: {
    extensionId: string;
    extensionName: string | null;
    extensionIcon: string | null;
    summaryText: string;
    reviewCount: number;
    negativeReviewCount: number;
    reviews: ReviewData[];
    analyzedAt: string;
    fromCache: boolean;
  };
}

export interface AnalyzeErrorResponse {
  success: false;
  error: string;
  code:
    | "INVALID_INPUT"
    | "SCRAPE_FAILED"
    | "ANALYSIS_FAILED"
    | "RATE_LIMITED"
    | "INTERNAL_ERROR";
}

export type AnalyzeApiResponse = AnalyzeResponse | AnalyzeErrorResponse;

export async function POST(
  request: NextRequest
): Promise<NextResponse<AnalyzeApiResponse>> {
  try {
    // Check rate limit
    const clientIp = getClientIp(request);
    const rateLimitResult = await checkRateLimit(clientIp);

    if (!rateLimitResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: `Rate limit exceeded. Please try again in ${Math.ceil(
            (rateLimitResult.reset - Date.now()) / 1000
          )} seconds.`,
          code: "RATE_LIMITED",
        },
        {
          status: 429,
          headers: {
            "X-RateLimit-Limit": rateLimitResult.limit.toString(),
            "X-RateLimit-Remaining": rateLimitResult.remaining.toString(),
            "X-RateLimit-Reset": rateLimitResult.reset.toString(),
          },
        }
      );
    }

    // Parse request body
    const body = (await request.json()) as AnalyzeRequest;
    const { extensionInput } = body;

    if (!extensionInput || typeof extensionInput !== "string") {
      return NextResponse.json(
        {
          success: false,
          error: "Please provide a Chrome extension URL or ID",
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    // Validate and extract extension ID
    const parseResult = parseExtensionInput(extensionInput);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error,
          code: "INVALID_INPUT",
        },
        { status: 400 }
      );
    }

    const { extensionId } = parseResult;

    // Check cache first
    const cached = await getCachedAnalysis(extensionId);

    if (cached) {
      return NextResponse.json({
        success: true,
        data: {
          extensionId: cached.extensionId,
          extensionName: cached.extensionName,
          extensionIcon: cached.extensionIcon,
          summaryText: cached.summaryText,
          reviewCount: cached.reviewCount,
          negativeReviewCount: cached.negativeReviewCount,
          reviews: cached.reviews,
          analyzedAt: cached.analyzedAt,
          fromCache: true,
        },
      });
    }

    // Scrape extension reviews
    const scrapeResult = await scrapeExtensionReviews(extensionId);

    if (!scrapeResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: scrapeResult.error,
          code: "SCRAPE_FAILED",
        },
        { status: 502 }
      );
    }

    // Parse reviews from scraped markdown
    const parsedReviews = parseReviewsFromMarkdown(scrapeResult.markdown);

    // Filter to negative reviews only (rating <= 3)
    const negativeReviews = filterNegativeReviews(parsedReviews.reviews);

    let summaryText: string;
    let analyzedAt: string;

    if (negativeReviews.length === 0) {
      // No negative reviews - generate positive message
      summaryText = generatePositiveMessage(scrapeResult.extensionName);
      analyzedAt = new Date().toISOString();
    } else {
      // Generate LLM summary
      const summaryResult = await generateReviewSummary(
        negativeReviews,
        scrapeResult.extensionName
      );

      if (!summaryResult.success) {
        return NextResponse.json(
          {
            success: false,
            error: summaryResult.error,
            code: "ANALYSIS_FAILED",
          },
          { status: 500 }
        );
      }

      summaryText = summaryResult.summary.summaryText;
      analyzedAt = summaryResult.summary.generatedAt;
    }

    // Prepare cache data
    const cacheData: CachedAnalysis = {
      extensionId,
      extensionName: scrapeResult.extensionName,
      extensionIcon: scrapeResult.extensionIcon,
      summaryText,
      reviewCount: parsedReviews.totalCount,
      negativeReviewCount: negativeReviews.length,
      reviews: negativeReviews.map((r) => ({
        author: r.author,
        date: r.date,
        rating: r.rating,
        text: r.text,
      })),
      analyzedAt,
    };

    // Cache the result (don't await - fire and forget)
    setCachedAnalysis(extensionId, cacheData);

    return NextResponse.json({
      success: true,
      data: {
        extensionId,
        extensionName: scrapeResult.extensionName,
        extensionIcon: scrapeResult.extensionIcon,
        summaryText,
        reviewCount: parsedReviews.totalCount,
        negativeReviewCount: negativeReviews.length,
        reviews: negativeReviews.map((r) => ({
          author: r.author,
          date: r.date,
          rating: r.rating,
          text: r.text,
        })),
        analyzedAt,
        fromCache: false,
      },
    });
  } catch (error) {
    console.error("Analyze API error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "An unexpected error occurred. Please try again later.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
