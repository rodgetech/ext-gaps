/**
 * Chrome Web Store Internal API Client
 *
 * WARNING: This module uses an undocumented, internal Google API endpoint.
 * Google may change or disable this endpoint at any time without notice.
 * Always have a fallback mechanism in place.
 *
 * The Chrome Web Store uses Google's batchexecute RPC system.
 * We discovered the endpoint and RPC ID through browser network inspection.
 */

export interface CWSReview {
  reviewId: string;
  author: string;
  rating: number; // 1-5
  date: string; // ISO date string
  text: string;
  language?: string;
  helpfulCount?: number;
  userImage?: string;
}

export interface CWSReviewsResult {
  success: true;
  reviews: CWSReview[];
  nextPageToken?: string;
  totalCount?: number;
}

export interface CWSReviewsError {
  success: false;
  error: string;
  code: "API_ERROR" | "PARSE_ERROR" | "NETWORK_ERROR" | "UNKNOWN_ERROR";
}

export type FetchReviewsResult = CWSReviewsResult | CWSReviewsError;

// Chrome Web Store batchexecute configuration
const CWS_HOST = "chromewebstore.google.com";
const CWS_APP = "ChromeWebStoreConsumerFeUi";

// RPC IDs discovered through network inspection
// xY2Ddd - Extension details (confirmed working)
// x1DgCd - Reviews (needs correct parameter format)
const RPC_ID_EXTENSION_DETAILS = "xY2Ddd";
const RPC_ID_REVIEWS = "x1DgCd";

/**
 * Generate a random request ID (required by batchexecute)
 */
function generateReqId(): number {
  return Math.floor(Math.random() * 900000) + 100000;
}

/**
 * Build the f.req payload for batchexecute
 */
function buildFreqPayload(rpcId: string, args: unknown[]): string {
  const envelope = [rpcId, JSON.stringify(args), null, "generic"];
  return JSON.stringify([[envelope]]);
}

/**
 * Parse the batchexecute response format
 * Response format:
 * )]}' (garbage prefix)
 * <length>
 * <json array>
 * ...
 */
function parseBatchExecuteResponse(raw: string): unknown[] {
  const results: unknown[] = [];

  // Split by newlines and skip the )]}' prefix
  const lines = raw.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Skip empty lines, the )]}' prefix, and length indicators
    if (!line || line === ")]}'") continue;
    if (/^\d+$/.test(line)) continue;

    try {
      const parsed = JSON.parse(line);
      if (Array.isArray(parsed)) {
        // Look for wrb.fr envelopes (RPC responses)
        for (const item of parsed) {
          if (Array.isArray(item) && item[0] === "wrb.fr") {
            const rpcId = item[1];
            const data = item[2] ? JSON.parse(item[2]) : null;
            results.push({ rpcId, data });
          }
        }
      }
    } catch {
      // Skip non-JSON lines
    }
  }

  return results;
}

/**
 * Make a batchexecute request to Chrome Web Store
 */
async function batchExecute(
  rpcId: string,
  args: unknown[],
  language = "en-US"
): Promise<{ success: boolean; data: unknown; error?: string }> {
  const reqId = generateReqId();
  const body = `f.req=${encodeURIComponent(buildFreqPayload(rpcId, args))}`;

  const url = `https://${CWS_HOST}/_/${CWS_APP}/data/batchexecute?rpcids=${rpcId}&_reqid=${reqId}&hl=${language}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
      body,
    });

    if (!response.ok) {
      return {
        success: false,
        data: null,
        error: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    const raw = await response.text();
    const results = parseBatchExecuteResponse(raw);

    if (results.length === 0) {
      return {
        success: false,
        data: null,
        error: "No data in response",
      };
    }

    // Find the result for our RPC ID
    const result = results.find(
      (r) => (r as { rpcId: string }).rpcId === rpcId
    ) as { rpcId: string; data: unknown } | undefined;

    if (!result || !result.data) {
      return {
        success: false,
        data: null,
        error: "RPC returned no data",
      };
    }

    return {
      success: true,
      data: result.data,
    };
  } catch (error) {
    return {
      success: false,
      data: null,
      error: error instanceof Error ? error.message : "Network error",
    };
  }
}

/**
 * Fetch extension details using the internal API
 * This is confirmed to work and can be used to get extension metadata
 */
export async function fetchExtensionDetails(extensionId: string): Promise<{
  success: boolean;
  name?: string;
  icon?: string;
  rating?: number;
  ratingCount?: number;
  error?: string;
}> {
  const result = await batchExecute(RPC_ID_EXTENSION_DETAILS, [extensionId]);

  if (!result.success) {
    return { success: false, error: result.error };
  }

  try {
    const data = result.data as unknown[];
    // Parse the extension details response
    // The data is nested: [[id, iconUrl, name, rating, ratingCount, ...], ...]
    // So we need to access data[0] first
    const extInfo = data[0] as unknown[];
    if (Array.isArray(extInfo) && extInfo.length > 4) {
      return {
        success: true,
        name: extInfo[2] as string,
        icon: extInfo[1] as string,
        rating: extInfo[3] as number,
        ratingCount: extInfo[4] as number,
      };
    }
    return { success: false, error: "Unexpected response format" };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Parse error",
    };
  }
}

/**
 * Fetch reviews using the internal Chrome Web Store API
 *
 * The parameter format was discovered through browser network inspection:
 * [extensionId, [pageSize, pageToken], sortBy, null, null, [language]]
 *
 * @param extensionId - The Chrome extension ID
 * @param options - Options for fetching reviews
 * @returns Reviews result or error
 */
export async function fetchReviewsFromAPI(
  extensionId: string,
  options: {
    pageSize?: number;
    pageToken?: string | null;
    sortBy?: "recent" | "helpful";
    language?: string;
  } = {}
): Promise<FetchReviewsResult> {
  const {
    pageSize = 20,
    pageToken = null,
    sortBy = "recent",
    language = "en",
  } = options;

  // Sort mapping (discovered through network inspection)
  // 1 = Most helpful, 2 = Most recent
  const sortValue = sortBy === "helpful" ? 1 : 2;

  // Discovered parameter format:
  // [extensionId, [pageSize, pageToken], sortBy, null, null, [language]]
  const params = [
    extensionId,
    [pageSize, pageToken],
    sortValue,
    null,
    null,
    [language],
  ];

  const result = await batchExecute(RPC_ID_REVIEWS, params, `${language}-US`);

  if (!result.success) {
    console.log(`[CWS API] Request failed: ${result.error}`);
    return {
      success: false,
      error: result.error || "API request failed",
      code: "API_ERROR",
    };
  }

  if (!result.data) {
    return {
      success: false,
      error: "No data in response",
      code: "API_ERROR",
    };
  }

  try {
    const parsed = parseReviewsResponse(result.data);
    console.log(
      `[CWS API] Successfully fetched ${parsed.reviews.length} reviews using internal API`
    );
    return {
      success: true,
      reviews: parsed.reviews,
      nextPageToken: parsed.nextPageToken,
      totalCount: parsed.reviews.length,
    };
  } catch (parseError) {
    console.log(
      `[CWS API] Parse error: ${
        parseError instanceof Error ? parseError.message : "unknown"
      }`
    );
    return {
      success: false,
      error: "Failed to parse reviews response",
      code: "PARSE_ERROR",
    };
  }
}

/**
 * Parse the reviews response from the internal API
 *
 * Response format discovered through network inspection:
 * [
 *   [nextPageToken],
 *   [
 *     [reviewId, [authorName, authorImageUrl], rating, reviewText, [timestamp1, timestamp2], [timestamp3, timestamp4], ...more fields..., language, extensionId],
 *     ...more reviews
 *   ]
 * ]
 */
function parseReviewsResponse(data: unknown): {
  reviews: CWSReview[];
  nextPageToken?: string;
} {
  const reviews: CWSReview[] = [];
  let nextPageToken: string | undefined;

  if (!Array.isArray(data)) {
    return { reviews };
  }

  // First element contains the next page token
  if (Array.isArray(data[0]) && typeof data[0][0] === "string") {
    nextPageToken = data[0][0];
  }

  // Second element contains the reviews array
  const reviewsArray = data[1];
  if (!Array.isArray(reviewsArray)) {
    return { reviews, nextPageToken };
  }

  for (const reviewData of reviewsArray) {
    if (!Array.isArray(reviewData)) continue;

    try {
      // Format: [reviewId, [authorName, authorImageUrl], rating, reviewText, [ts1, ts2], [ts3, ts4], ...more fields..., language, extensionId]
      const reviewId = reviewData[0] as string;
      const authorInfo = reviewData[1] as [string, string] | undefined;
      const rating = reviewData[2] as number;
      const text = reviewData[3] as string;
      const timestamp = reviewData[4] as [number, number] | undefined;
      const language = reviewData[13] as string | undefined;

      // Extract author name and image
      const author = authorInfo?.[0] || "Anonymous";
      const userImage = authorInfo?.[1] || undefined;

      // Convert timestamp to ISO date string
      // The timestamp appears to be in a custom format - first number is seconds since some epoch
      let date = new Date().toISOString();
      if (timestamp && Array.isArray(timestamp) && timestamp[0]) {
        // The timestamp seems to be seconds since Unix epoch
        const seconds = timestamp[0];
        if (seconds > 1000000000 && seconds < 2000000000) {
          date = new Date(seconds * 1000).toISOString();
        }
      }

      if (reviewId && typeof rating === "number" && text) {
        reviews.push({
          reviewId,
          author,
          rating,
          date,
          text,
          language,
          userImage,
        });
      }
    } catch {
      // Skip malformed review entries
      continue;
    }
  }

  return { reviews, nextPageToken };
}

/**
 * Fetch multiple pages of reviews from the internal API
 *
 * @param extensionId - The Chrome extension ID
 * @param options - Options for fetching reviews
 * @returns Combined reviews from all fetched pages
 */
export async function fetchAllReviews(
  extensionId: string,
  options: {
    maxReviews?: number;
    maxPages?: number;
    sortBy?: "recent" | "helpful";
    language?: string;
  } = {}
): Promise<FetchReviewsResult> {
  const {
    maxReviews = 100,
    maxPages = 5,
    sortBy = "recent",
    language = "en",
  } = options;

  const allReviews: CWSReview[] = [];
  let pageToken: string | null = null;
  let pagesLoaded = 0;

  while (pagesLoaded < maxPages && allReviews.length < maxReviews) {
    const pageSize = Math.min(20, maxReviews - allReviews.length);

    const result = await fetchReviewsFromAPI(extensionId, {
      pageSize,
      pageToken,
      sortBy,
      language,
    });

    if (!result.success) {
      // If we already have some reviews, return them
      if (allReviews.length > 0) {
        console.log(
          `[CWS API] Stopped after ${pagesLoaded} pages due to error: ${result.error}`
        );
        return {
          success: true,
          reviews: allReviews,
          totalCount: allReviews.length,
        };
      }
      return result;
    }

    allReviews.push(...result.reviews);
    pagesLoaded++;

    // Check if there's a next page
    if (!result.nextPageToken || result.reviews.length === 0) {
      break;
    }

    pageToken = result.nextPageToken;

    // Small delay to avoid rate limiting
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  console.log(
    `[CWS API] Fetched ${allReviews.length} total reviews from ${pagesLoaded} pages`
  );

  return {
    success: true,
    reviews: allReviews,
    totalCount: allReviews.length,
  };
}

/**
 * Check if the internal API is available and working
 * Uses the extension details endpoint as a health check
 */
export async function checkAPIHealth(extensionId: string): Promise<boolean> {
  try {
    const result = await fetchExtensionDetails(extensionId);
    return result.success;
  } catch {
    return false;
  }
}
