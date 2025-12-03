/**
 * LLM Summarization service
 *
 * Uses Vercel AI SDK with OpenAI to generate summaries
 * of negative Chrome extension reviews.
 */

import { generateObject, NoObjectGeneratedError } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";
import { Review, formatReviewsForLLM } from "./reviews";

// Zod schema for structured summary sections
const SummarySectionsSchema = z.object({
  majorRecurringComplaints: z
    .array(z.string())
    .describe(
      "List of the most frequent user complaints. Each item should be a distinct complaint."
    ),
  whyTheseIssuesMatter: z
    .array(z.string())
    .describe(
      "List of impacts these problems have on users. Each item should explain one impact."
    ),
  patternsAndUnmetNeeds: z
    .array(z.string())
    .describe("List of patterns and unmet needs that indicate opportunities."),
  potentialOpportunities: z
    .array(z.string())
    .describe(
      "List of actionable opportunities for a builder to create a better alternative."
    ),
});

export type SummarySections = z.infer<typeof SummarySectionsSchema>;

export interface SummaryResult {
  summaryText: string;
  generatedAt: string;
  structured?: SummarySections;
}

interface SummaryError {
  success: false;
  error: string;
}

type GenerateSummaryResult =
  | { success: true; summary: SummaryResult }
  | SummaryError;

const SYSTEM_PROMPT = `You are an expert product analyst helping entrepreneurs and builders identify opportunities in the Chrome extension market.

Your task is to analyze negative user reviews (≤ 3 stars) from a Chrome extension and provide actionable insights.

Guidelines:
- Focus on recurring complaints and patterns, not one-off issues
- Identify the root causes behind user frustrations
- Highlight unmet needs that represent market opportunities
- Be specific and concrete in your analysis
- Keep each section concise but comprehensive
- Write in a professional, analytical tone
- Do not make up issues - only report what's in the reviews`;

/**
 * Generates a summary of negative reviews using the LLM
 *
 * @param reviews - Array of negative reviews to summarize
 * @param extensionName - Optional name of the extension for context
 * @returns Summary result or error
 */
export async function generateReviewSummary(
  reviews: Review[],
  extensionName?: string | null
): Promise<GenerateSummaryResult> {
  if (reviews.length === 0) {
    return {
      success: false,
      error:
        "No negative reviews to analyze. This extension appears to have mostly positive feedback!",
    };
  }

  try {
    const formattedReviews = formatReviewsForLLM(reviews);

    // Build a simple prompt with the reviews - the schema describes what to generate
    const userPrompt = extensionName
      ? `Extension: "${extensionName}"\n\nAnalyze these negative reviews:\n\n${formattedReviews}`
      : `Analyze these negative reviews:\n\n${formattedReviews}`;

    const { object } = await generateObject({
      model: openai.chat("gpt-4o-mini"),
      schema: SummarySectionsSchema,
      schemaName: "ReviewAnalysis",
      schemaDescription:
        "Analysis of negative Chrome extension reviews with four sections",
      providerOptions: {
        openai: {
          structuredOutputs: true, // Enable OpenAI's native structured outputs
        },
      },
      system: SYSTEM_PROMPT,
      prompt: userPrompt,
      maxOutputTokens: 2500,
      temperature: 0.3,
    });

    // Helper function to format arrays as bullet lists
    const formatAsList = (items: string[]) =>
      items.map((item) => `- ${item}`).join("\n");

    // Compose markdown from structured sections
    const summaryText = [
      "## 1. Major Recurring Complaints",
      "",
      formatAsList(object.majorRecurringComplaints),
      "",
      "## 2. Why These Issues Matter",
      "",
      formatAsList(object.whyTheseIssuesMatter),
      "",
      "## 3. Patterns & Unmet Needs",
      "",
      formatAsList(object.patternsAndUnmetNeeds),
      "",
      "## 4. Potential Opportunities",
      "",
      formatAsList(object.potentialOpportunities),
    ].join("\n");

    return {
      success: true,
      summary: {
        summaryText,
        generatedAt: new Date().toISOString(),
        structured: object,
      },
    };
  } catch (error) {
    console.error("LLM summarization error:", error);

    // Handle structured output generation errors
    if (NoObjectGeneratedError.isInstance(error)) {
      console.error("Failed to generate structured object:", {
        cause: error.cause,
        text: error.text,
        response: error.response,
        usage: error.usage,
      });
      return {
        success: false,
        error:
          "Failed to generate structured summary. The model may have produced invalid output. Please try again.",
      };
    }

    if (error instanceof Error) {
      if (
        error.message.includes("rate limit") ||
        error.message.includes("429")
      ) {
        return {
          success: false,
          error:
            "AI service rate limit exceeded. Please try again in a few minutes.",
        };
      }
      if (error.message.includes("timeout")) {
        return {
          success: false,
          error: "AI service timed out. Please try again.",
        };
      }
      if (
        error.message.includes("API key") ||
        error.message.includes("authentication")
      ) {
        return {
          success: false,
          error: "AI service configuration error. Please contact support.",
        };
      }
    }

    return {
      success: false,
      error: "Failed to generate summary. Please try again later.",
    };
  }
}

/**
 * Generates a "no negative reviews" message
 */
export function generatePositiveMessage(extensionName?: string | null): string {
  const name = extensionName || "This extension";
  return `Great news! ${name} appears to have overwhelmingly positive reviews. 

We couldn't find enough negative feedback (≤ 3 stars) to identify significant pain points. This could mean:

- The extension is well-built and meets user expectations
- It has a strong product-market fit
- Users are generally satisfied with its features and performance

**Tip for builders**: If you're looking for opportunities in this space, consider:
- Analyzing extensions with more mixed reviews
- Looking at feature requests in positive reviews
- Checking if there are underserved niches this extension doesn't address`;
}

// ============================================================================
// Opportunity Score Calculation
// ============================================================================

/**
 * Opportunity Score schema
 * Represents a 0-100 score indicating market opportunity based on user complaints
 */
const OpportunityScoreSchema = z.object({
  score: z
    .number()
    .min(0)
    .max(100)
    .describe("Overall opportunity score from 0-100"),
  label: z
    .enum(["low", "medium", "high"])
    .describe("Opportunity level label"),
  painDensity: z
    .number()
    .min(0)
    .max(100)
    .describe("Pain density score: ratio of negative to total reviews (0-100)"),
  severity: z
    .number()
    .min(0)
    .max(100)
    .describe("Severity score: how bad the complaints are (0-100)"),
  recency: z
    .number()
    .min(0)
    .max(100)
    .describe("Recency score: how recent the complaints are (0-100)"),
  volume: z
    .number()
    .min(0)
    .max(100)
    .describe("Volume score: how much data we have (0-100)"),
  confidence: z
    .number()
    .min(0)
    .max(100)
    .describe("Confidence in the score based on data quality (0-100)"),
  explanation: z
    .string()
    .describe("Brief explanation of the opportunity score"),
});

export type OpportunityScore = z.infer<typeof OpportunityScoreSchema>;

interface OpportunityScoreError {
  success: false;
  error: string;
}

type GenerateOpportunityScoreResult =
  | { success: true; opportunity: OpportunityScore }
  | OpportunityScoreError;

/**
 * Computes pain density score (0-100) from review counts
 */
function computePainDensity(
  negativeReviewCount: number,
  totalReviewCount: number
): number {
  if (totalReviewCount === 0) return 0;
  const ratio = negativeReviewCount / totalReviewCount;
  // Clamp to [0, 1] and scale to 0-100
  return Math.min(100, Math.max(0, ratio * 100));
}

/**
 * Computes volume score (0-100) based on review count
 * More reviews = higher score, with diminishing returns
 */
function computeVolumeScore(
  negativeReviewCount: number,
  totalReviewCount: number
): number {
  // Use negative review count as primary signal, but also consider total
  const signalCount = Math.max(negativeReviewCount, totalReviewCount * 0.3);

  // Logarithmic scale: 10 reviews = ~50, 50 reviews = ~80, 100+ reviews = ~100
  if (signalCount === 0) return 0;
  if (signalCount >= 100) return 100;

  // Logarithmic curve: log10(x/10) * 50 + 50, clamped
  const logScore = Math.log10(signalCount / 10) * 50 + 50;
  return Math.min(100, Math.max(0, logScore));
}

/**
 * Computes recency score (0-100) based on review dates
 * More recent complaints = higher score
 */
function computeRecencyScore(reviews: Review[]): number {
  if (reviews.length === 0) return 0;

  const now = Date.now();
  const oneYearAgo = now - 365 * 24 * 60 * 60 * 1000;
  const sixMonthsAgo = now - 180 * 24 * 60 * 60 * 1000;
  const threeMonthsAgo = now - 90 * 24 * 60 * 60 * 1000;
  const oneMonthAgo = now - 30 * 24 * 60 * 60 * 1000;

  let recentCount = 0;
  let veryRecentCount = 0;
  let totalValidDates = 0;

  for (const review of reviews) {
    if (!review.date) continue;

    try {
      const reviewDate = new Date(review.date);
      if (isNaN(reviewDate.getTime())) continue;

      const reviewTime = reviewDate.getTime();
      totalValidDates++;

      if (reviewTime >= oneMonthAgo) {
        veryRecentCount++;
        recentCount++;
      } else if (reviewTime >= threeMonthsAgo) {
        recentCount++;
      } else if (reviewTime >= sixMonthsAgo) {
        recentCount += 0.5; // Half weight for 3-6 months
      }
      // Older than 6 months gets no weight
    } catch {
      // Invalid date, skip
      continue;
    }
  }

  if (totalValidDates === 0) return 50; // Neutral if no dates

  // Weight: very recent (last month) = 1.0, recent (1-3 months) = 0.7, 3-6 months = 0.3
  const recentRatio = recentCount / totalValidDates;
  const veryRecentRatio = veryRecentCount / totalValidDates;

  // Combine: 70% weight on very recent, 30% on recent
  const recencyRatio = veryRecentRatio * 0.7 + recentRatio * 0.3;

  // Scale to 0-100 with some curve (recent complaints boost score significantly)
  return Math.min(100, Math.max(0, recencyRatio * 100));
}

/**
 * Computes confidence score (0-100) based on data quality
 */
function computeConfidenceScore(
  negativeReviewCount: number,
  totalReviewCount: number,
  reviews: Review[]
): number {
  let confidence = 0;

  // Volume component (40% weight)
  const volumeScore = computeVolumeScore(negativeReviewCount, totalReviewCount);
  confidence += volumeScore * 0.4;

  // Date coverage component (30% weight)
  const reviewsWithDates = reviews.filter((r) => {
    if (!r.date) return false;
    try {
      const d = new Date(r.date);
      return !isNaN(d.getTime());
    } catch {
      return false;
    }
  }).length;
  const dateCoverageScore = reviews.length > 0
    ? (reviewsWithDates / reviews.length) * 100
    : 0;
  confidence += dateCoverageScore * 0.3;

  // Review text quality component (30% weight)
  // Assume reviews with meaningful text (already filtered) are good quality
  const avgTextLength =
    reviews.reduce((sum, r) => sum + r.text.length, 0) / reviews.length || 0;
  const textQualityScore = Math.min(100, (avgTextLength / 100) * 100); // 100 chars = 100 score
  confidence += textQualityScore * 0.3;

  return Math.min(100, Math.max(0, confidence));
}

const OPPORTUNITY_SCORE_SYSTEM_PROMPT = `You are an expert product analyst evaluating market opportunities based on user complaints.

Your task is to assess the severity of complaints from negative Chrome extension reviews and provide an opportunity score.

Guidelines:
- Severity (0-100): How badly do these complaints affect users? Consider:
  * Critical bugs that break functionality = high severity (80-100)
  * Major UX issues that frustrate users = medium-high severity (60-80)
  * Missing features or minor annoyances = medium severity (40-60)
  * Cosmetic issues or edge cases = low severity (20-40)
- Base your assessment on the actual complaints provided, not assumptions
- Consider the impact on user productivity, satisfaction, and willingness to switch`;

/**
 * Generates an opportunity score for an extension based on negative reviews
 *
 * @param reviews - Array of negative reviews
 * @param totalReviewCount - Total number of reviews (all ratings)
 * @param negativeReviewCount - Number of negative reviews
 * @param summarySections - Optional structured summary sections for context
 * @param extensionName - Optional name of the extension
 * @returns Opportunity score result or error
 */
export async function generateOpportunityScore(
  reviews: Review[],
  totalReviewCount: number,
  negativeReviewCount: number,
  summarySections?: SummarySections,
  extensionName?: string | null
): Promise<GenerateOpportunityScoreResult> {
  if (reviews.length === 0) {
    return {
      success: false,
      error: "No negative reviews to score",
    };
  }

  try {
    // Compute deterministic metrics from raw data
    const painDensity = computePainDensity(negativeReviewCount, totalReviewCount);
    const volume = computeVolumeScore(negativeReviewCount, totalReviewCount);
    const recency = computeRecencyScore(reviews);
    const confidence = computeConfidenceScore(
      negativeReviewCount,
      totalReviewCount,
      reviews
    );

    // Prepare context for LLM to assess severity
    const complaintsContext = summarySections?.majorRecurringComplaints
      ? summarySections.majorRecurringComplaints.join("\n")
      : reviews
          .slice(0, 10)
          .map((r) => r.text)
          .join("\n\n");

    const userPrompt = `Extension: ${extensionName || "Unknown"}

Computed metrics:
- Pain density: ${painDensity.toFixed(1)}/100 (${negativeReviewCount} negative out of ${totalReviewCount} total reviews)
- Volume score: ${volume.toFixed(1)}/100
- Recency score: ${recency.toFixed(1)}/100

Major complaints:
${complaintsContext}

Based on these complaints, assess:
1. Severity (0-100): How badly do these issues affect users?
2. Overall opportunity score (0-100): Combine pain density (35%), severity (25%), recency (15%), and volume (25%)
3. Label: "low" (0-39), "medium" (40-69), or "high" (70-100)
4. Brief explanation of why this score was assigned`;

    const { object } = await generateObject({
      model: openai.chat("gpt-4o-mini"),
      schema: OpportunityScoreSchema,
      schemaName: "OpportunityScore",
      schemaDescription: "Opportunity score for a Chrome extension based on user complaints",
      providerOptions: {
        openai: {
          structuredOutputs: true,
        },
      },
      system: OPPORTUNITY_SCORE_SYSTEM_PROMPT,
      prompt: userPrompt,
      maxOutputTokens: 500,
      temperature: 0.2, // Lower temperature for more consistent scoring
    });

    // Override computed values with our deterministic calculations
    // LLM provides severity and overall score calculation
    const finalScore: OpportunityScore = {
      score: object.score,
      label: object.label,
      painDensity: Math.round(painDensity),
      severity: object.severity,
      recency: Math.round(recency),
      volume: Math.round(volume),
      confidence: Math.round(confidence),
      explanation: object.explanation,
    };

    return {
      success: true,
      opportunity: finalScore,
    };
  } catch (error) {
    console.error("Opportunity score generation error:", error);

    if (NoObjectGeneratedError.isInstance(error)) {
      return {
        success: false,
        error:
          "Failed to generate opportunity score. The model may have produced invalid output.",
      };
    }

    if (error instanceof Error) {
      if (
        error.message.includes("rate limit") ||
        error.message.includes("429")
      ) {
        return {
          success: false,
          error:
            "AI service rate limit exceeded. Please try again in a few minutes.",
        };
      }
      if (error.message.includes("timeout")) {
        return {
          success: false,
          error: "AI service timed out. Please try again.",
        };
      }
    }

    return {
      success: false,
      error: "Failed to generate opportunity score. Please try again later.",
    };
  }
}
