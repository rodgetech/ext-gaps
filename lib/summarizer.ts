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
