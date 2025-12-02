/**
 * Firecrawl integration for scraping Chrome Web Store reviews
 *
 * Simple, robust approach:
 * 1. Scrape the main extension page for metadata (name, icon)
 * 2. Scrape the reviews page for markdown content
 * 3. Let the caller parse and filter reviews from the markdown
 *
 * Note: Reviews are returned in Chrome Web Store's default "Recent" sort order.
 * This means we get the most recent reviews, which reflect the current state
 * of the extension and its latest version.
 */

import FirecrawlApp from "@mendable/firecrawl-js";
import { buildExtensionUrl, buildReviewsUrl } from "./extensionId";
import { log } from "./logger";

// Singleton Firecrawl client
let firecrawl: FirecrawlApp | null = null;

function getFirecrawlClient(): FirecrawlApp {
  if (!firecrawl) {
    const apiKey = process.env.FIRECRAWL_API_KEY;

    if (!apiKey) {
      throw new Error(
        "Missing Firecrawl API key. Please set FIRECRAWL_API_KEY environment variable."
      );
    }

    firecrawl = new FirecrawlApp({ apiKey });
  }

  return firecrawl;
}

interface ScrapeResult {
  success: true;
  markdown: string;
  extensionName: string | null;
  extensionIcon: string | null;
}

interface ScrapeError {
  success: false;
  error: string;
}

export type ScrapeExtensionResult = ScrapeResult | ScrapeError;

/**
 * Scrapes the Chrome Web Store page for an extension
 *
 * @param extensionId - The Chrome extension ID
 * @returns Scraped content or error
 */
export async function scrapeExtensionReviews(
  extensionId: string
): Promise<ScrapeExtensionResult> {
  const client = getFirecrawlClient();

  try {
    // Scrape the main extension page for metadata
    const mainUrl = buildExtensionUrl(extensionId);
    log.debug("Firecrawl", `Scraping main page: ${mainUrl}`);

    const mainResult = await client.scrapeUrl(mainUrl, {
      formats: ["markdown"],
      waitFor: 3000,
      timeout: 30000,
    });

    let extensionName: string | null = null;
    let extensionIcon: string | null = null;

    if (mainResult.success) {
      extensionName = extractExtensionName(mainResult.markdown || "");
      extensionIcon = extractExtensionIcon(
        mainResult.metadata as Record<string, unknown> | undefined
      );
    }

    // Scrape the reviews page
    const reviewsUrl = buildReviewsUrl(extensionId);
    log.debug("Firecrawl", `Scraping reviews: ${reviewsUrl}`);

    const reviewsResult = await client.scrapeUrl(reviewsUrl, {
      formats: ["markdown"],
      waitFor: 5000,
      timeout: 60000,
    });

    if (!reviewsResult.success) {
      // If reviews page fails, try using main page content as fallback
      if (mainResult.success && mainResult.markdown) {
        log.debug("Firecrawl", "Reviews page failed, using main page fallback");
        return {
          success: true,
          markdown: mainResult.markdown,
          extensionName,
          extensionIcon,
        };
      }

      return {
        success: false,
        error:
          "Failed to scrape extension page. The extension may not exist or the page structure has changed.",
      };
    }

    const markdown = reviewsResult.markdown || "";

    // If we didn't get extension name from main page, try reviews page
    if (!extensionName) {
      extensionName = extractExtensionName(markdown);
    }
    if (!extensionIcon) {
      extensionIcon = extractExtensionIcon(
        reviewsResult.metadata as Record<string, unknown> | undefined
      );
    }

    if (!markdown || markdown.trim().length < 50) {
      return {
        success: false,
        error:
          "Could not retrieve enough content from the extension page. The extension may have no reviews.",
      };
    }

    log.info("Firecrawl", `Scraped ${markdown.length} chars of content`);

    return {
      success: true,
      markdown,
      extensionName,
      extensionIcon,
    };
  } catch (error) {
    log.error("Firecrawl", "Scraping error", error);

    // Handle specific error types
    if (error instanceof Error) {
      if (error.message.includes("rate limit")) {
        return {
          success: false,
          error: "Rate limit exceeded. Please try again in a few minutes.",
        };
      }
      if (error.message.includes("timeout")) {
        return {
          success: false,
          error:
            "Request timed out. The Chrome Web Store may be slow to respond.",
        };
      }
    }

    return {
      success: false,
      error: "Failed to scrape extension reviews. Please try again later.",
    };
  }
}

/**
 * Extracts extension name from scraped markdown
 */
function extractExtensionName(markdown: string): string | null {
  const lines = markdown.split("\n");

  // Look for markdown headings first
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("# ")) {
      const name = trimmed.slice(2).trim();
      if (name && !name.toLowerCase().includes("chrome web store")) {
        return name;
      }
    }
  }

  // Try to extract from first non-empty line that looks like a title
  for (const line of lines) {
    const trimmed = line.trim();
    if (
      trimmed &&
      !trimmed.startsWith("[") &&
      !trimmed.startsWith("!") &&
      !trimmed.startsWith("#") &&
      !trimmed.startsWith("http") &&
      trimmed.length > 3 &&
      trimmed.length < 100 &&
      !trimmed.includes(". ") &&
      /[A-Z]/.test(trimmed)
    ) {
      return trimmed;
    }
  }

  return null;
}

/**
 * Extracts extension icon URL from metadata
 */
function extractExtensionIcon(
  metadata: Record<string, unknown> | undefined
): string | null {
  if (!metadata) return null;

  const iconField = metadata.ogImage || metadata.image || metadata.icon;

  if (typeof iconField === "string") {
    return iconField;
  }

  return null;
}
