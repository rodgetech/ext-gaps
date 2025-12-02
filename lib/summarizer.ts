/**
 * LLM Summarization service
 * 
 * Uses Vercel AI SDK with OpenAI to generate summaries
 * of negative Chrome extension reviews.
 */

import { generateText } from "ai";
import { openai } from "@ai-sdk/openai";
import { Review, formatReviewsForLLM } from "./reviews";

export interface SummaryResult {
  summaryText: string;
  generatedAt: string;
}

export interface SummaryError {
  success: false;
  error: string;
}

export type GenerateSummaryResult = 
  | { success: true; summary: SummaryResult }
  | SummaryError;

const SYSTEM_PROMPT = `You are an expert product analyst helping entrepreneurs and builders identify opportunities in the Chrome extension market.

Your task is to analyze negative user reviews (≤ 3 stars) from a Chrome extension and provide actionable insights.

Guidelines:
- Focus on recurring complaints and patterns, not one-off issues
- Identify the root causes behind user frustrations
- Highlight unmet needs that represent market opportunities
- Be specific and concrete in your analysis
- Keep the summary concise but comprehensive
- Write in a professional, analytical tone
- Do not make up issues - only report what's in the reviews`;

const USER_PROMPT_TEMPLATE = `Analyze these negative reviews from a Chrome extension and provide a summary of:

1. **Major Recurring Complaints**: What are users complaining about most frequently?

2. **Why These Issues Matter**: What impact do these problems have on users?

3. **Patterns & Unmet Needs**: What patterns emerge that indicate opportunities?

4. **Potential Opportunities**: What could a builder do to create a better alternative?

Here are the negative reviews:

{reviews}

Provide a clear, actionable summary that would help a builder understand the gaps in this extension.`;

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
      error: "No negative reviews to analyze. This extension appears to have mostly positive feedback!",
    };
  }

  try {
    const formattedReviews = formatReviewsForLLM(reviews);
    
    let userPrompt = USER_PROMPT_TEMPLATE.replace("{reviews}", formattedReviews);
    
    if (extensionName) {
      userPrompt = `Extension: "${extensionName}"\n\n${userPrompt}`;
    }

    const { text } = await generateText({
      model: openai("gpt-4o-mini"),
      system: SYSTEM_PROMPT,
      prompt: userPrompt,
      maxOutputTokens: 1500,
      temperature: 0.3, // Lower temperature for more consistent, analytical output
    });

    return {
      success: true,
      summary: {
        summaryText: text,
        generatedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    console.error("LLM summarization error:", error);

    if (error instanceof Error) {
      if (error.message.includes("rate limit") || error.message.includes("429")) {
        return {
          success: false,
          error: "AI service rate limit exceeded. Please try again in a few minutes.",
        };
      }
      if (error.message.includes("timeout")) {
        return {
          success: false,
          error: "AI service timed out. Please try again.",
        };
      }
      if (error.message.includes("API key") || error.message.includes("authentication")) {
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

