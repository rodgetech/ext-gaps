/**
 * Analyze API Route
 *
 * POST /api/analyze
 *
 * Orchestrates the full analysis flow:
 * 1. Validate input (URL or extension ID)
 * 2. Check cache
 * 3. Try Chrome Web Store internal API first (if enabled)
 * 4. Fall back to Firecrawl scraping if API fails
 * 5. Parse and filter negative reviews
 * 6. Generate LLM summary
 * 7. Cache and return results
 */

import { NextRequest, NextResponse } from "next/server";
import { parseExtensionInput } from "@/lib/extensionId";
import {
  getCachedAnalysis,
  setCachedAnalysis,
  CachedAnalysis,
} from "@/lib/cache";
import { scrapeExtensionReviews } from "@/lib/firecrawl";
import {
  parseReviewsFromMarkdown,
  filterNegativeReviews,
  Review,
} from "@/lib/reviews";
import {
  generateReviewSummary,
  generatePositiveMessage,
  generateOpportunityScore,
} from "@/lib/summarizer";
import { checkRateLimit, getClientIp } from "@/lib/ratelimit";
import {
  fetchAllReviews,
  fetchExtensionDetails,
  CWSReview,
} from "@/lib/chromeStoreApi";
import { log } from "@/lib/logger";
import { addRecentExtension } from "@/lib/recentExtensions";

// Feature flag to enable/disable the internal API
// Set USE_CWS_INTERNAL_API=true to enable
const USE_INTERNAL_API = process.env.USE_CWS_INTERNAL_API === "true";

export interface AnalyzeRequest {
  extensionInput: string;
}

export interface ReviewData {
  author: string;
  date: string;
  rating: number;
  text: string;
}

export interface OpportunityScoreData {
  score: number;
  label: "low" | "medium" | "high";
  painDensity: number;
  severity: number;
  recency: number;
  volume: number;
  confidence: number;
  explanation: string;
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
    opportunity?: OpportunityScoreData;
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
      // Track as recent extension (don't await - fire and forget)
      addRecentExtension(extensionId);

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
          opportunity: cached.opportunity,
        },
      });
    }

    // Rate limit check - only enforce for non-cached requests that will make external API calls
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

    // Try to get reviews - first via internal API, then fallback to Firecrawl
    let allReviews: Review[] = [];
    let totalReviewCount = 0;
    let extensionName: string | null = null;
    let extensionIcon: string | null = null;
    let usedInternalAPI = false;

    // Strategy 1: Try Chrome Web Store internal API (if enabled)
    if (USE_INTERNAL_API) {
      log.debug("Analyze", `Trying internal API for ${extensionId}`);

      // First get extension details (this is more reliable)
      const detailsResult = await fetchExtensionDetails(extensionId);
      if (detailsResult.success) {
        extensionName = detailsResult.name || null;
        extensionIcon = detailsResult.icon || null;
        log.debug("Analyze", `Got details: ${extensionName}`);
      }

      // Try to get reviews from internal API (fetch multiple pages)
      const apiResult = await fetchAllReviews(extensionId, {
        maxReviews: 100,
        maxPages: 5,
        sortBy: "recent",
      });

      if (apiResult.success && apiResult.reviews.length > 0) {
        usedInternalAPI = true;
        totalReviewCount = apiResult.totalCount || apiResult.reviews.length;

        // Convert CWSReview to Review format
        allReviews = apiResult.reviews.map((r: CWSReview) => ({
          author: r.author,
          date: r.date,
          rating: r.rating,
          text: r.text,
        }));
      } else {
        log.debug("Analyze", "Internal API failed, falling back to Firecrawl");
      }
    }

    // Strategy 2: Fallback to Firecrawl scraping
    if (!usedInternalAPI) {
      log.debug("Analyze", `Using Firecrawl for ${extensionId}`);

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

      // Use scraped extension metadata if we don't have it from API
      if (!extensionName) {
        extensionName = scrapeResult.extensionName;
      }
      if (!extensionIcon) {
        extensionIcon = scrapeResult.extensionIcon;
      }

      // Parse reviews from scraped markdown
      const parsedReviews = parseReviewsFromMarkdown(scrapeResult.markdown);
      allReviews = parsedReviews.reviews;
      totalReviewCount = parsedReviews.totalCount;
    }

    // Filter to negative reviews only (rating <= 3)
    const negativeReviews = filterNegativeReviews(allReviews);

    let summaryText: string;
    let analyzedAt: string;
    let opportunityScore: OpportunityScoreData | undefined;

    if (negativeReviews.length === 0) {
      // No negative reviews - generate positive message
      summaryText = generatePositiveMessage(extensionName);
      analyzedAt = new Date().toISOString();
      // No opportunity score for extensions with no negative reviews
    } else {
      // Generate LLM summary
      const summaryResult = await generateReviewSummary(
        negativeReviews,
        extensionName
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

      // Generate opportunity score
      const opportunityResult = await generateOpportunityScore(
        negativeReviews,
        totalReviewCount,
        negativeReviews.length,
        summaryResult.summary.structured,
        extensionName
      );

      if (opportunityResult.success) {
        opportunityScore = {
          score: opportunityResult.opportunity.score,
          label: opportunityResult.opportunity.label,
          painDensity: opportunityResult.opportunity.painDensity,
          severity: opportunityResult.opportunity.severity,
          recency: opportunityResult.opportunity.recency,
          volume: opportunityResult.opportunity.volume,
          confidence: opportunityResult.opportunity.confidence,
          explanation: opportunityResult.opportunity.explanation,
        };
      } else {
        // Log error but don't fail the entire request
        log.error("Analyze", "Failed to generate opportunity score", {
          error: opportunityResult.error,
        });
      }
    }

    // Log which method was used (always shown - useful for monitoring)
    log.info(
      "Analyze",
      `${extensionId}: ${negativeReviews.length} negative reviews via ${
        usedInternalAPI ? "API" : "Firecrawl"
      }`
    );

    // Prepare cache data
    const cacheData: CachedAnalysis = {
      extensionId,
      extensionName,
      extensionIcon,
      summaryText,
      reviewCount: totalReviewCount,
      negativeReviewCount: negativeReviews.length,
      reviews: negativeReviews.map((r) => ({
        author: r.author,
        date: r.date,
        rating: r.rating,
        text: r.text,
      })),
      analyzedAt,
      opportunity: opportunityScore,
    };

    // Cache the result (don't await - fire and forget)
    setCachedAnalysis(extensionId, cacheData);

    // Track as recent extension (don't await - fire and forget)
    addRecentExtension(extensionId);

    return NextResponse.json({
      success: true,
      data: {
        extensionId,
        extensionName,
        extensionIcon,
        summaryText,
        reviewCount: totalReviewCount,
        negativeReviewCount: negativeReviews.length,
        reviews: negativeReviews.map((r) => ({
          author: r.author,
          date: r.date,
          rating: r.rating,
          text: r.text,
        })),
        analyzedAt,
        fromCache: false,
        opportunity: opportunityScore,
      },
    });
  } catch (error) {
    log.error("Analyze", "Unexpected error", error);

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
