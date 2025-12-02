/**
 * Review extraction and filtering utilities
 *
 * Parses scraped Chrome Web Store content to extract reviews,
 * filters to negative reviews (≤ 3 stars), and normalizes text.
 */

export interface Review {
  author: string;
  date: string;
  rating: number;
  text: string;
}

export interface ParsedReviews {
  reviews: Review[];
  totalCount: number;
  negativeCount: number;
}

// Maximum reviews to pass to LLM to control token usage
const MAX_REVIEWS_FOR_LLM = 50;

// Minimum text length for a review to be considered meaningful
const MIN_REVIEW_LENGTH = 20;

// UI elements and noise to filter out
const UI_ELEMENT_PATTERNS = [
  /^report\s*(illegal\s*)?content$/i,
  /^copy\s*link$/i,
  /^load\s*more$/i,
  /^show\s*more$/i,
  /^see\s*all$/i,
  /^read\s*more$/i,
  /^helpful$/i,
  /^not\s*helpful$/i,
  /^reply$/i,
  /^report$/i,
  /^\d+\s*(people\s*)?(found\s*this\s*)?(helpful|useful)$/i,
  /^yes$/i,
  /^no$/i,
  /^add\s*to\s*chrome$/i,
  /^remove$/i,
  /^install$/i,
  /^uninstall$/i,
  /^share$/i,
  /^flag$/i,
  /^edit$/i,
  /^delete$/i,
  /^\[.*\]$/, // Markdown links like [text]
  /^!\[.*\]/, // Markdown images
  /^https?:\/\//, // URLs
  /^-\s*report/i, // "- Report illegal content"
  /^-\s*copy/i, // "- Copy link"
  /^-\s*$/,  // Just a dash
  /^thumb/i, // Thumbs up/down
  /^flag\s*as/i,
  /^was\s*this\s*(review\s*)?(helpful|useful)/i,
];

/**
 * Checks if a line is a UI element to filter out
 */
function isUIElement(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;

  // Check against UI patterns
  for (const pattern of UI_ELEMENT_PATTERNS) {
    if (pattern.test(trimmed)) {
      return true;
    }
  }

  // Filter out very short lines that are likely UI
  if (trimmed.length < 3) return true;

  // Filter out lines that are just punctuation or symbols
  if (/^[\-\*\•\|\[\](){}]+$/.test(trimmed)) return true;

  return false;
}

/**
 * Extracts star rating from a line
 */
function extractRating(line: string): number | null {
  // Pattern: filled stars (★) and empty stars (☆)
  const starMatch = line.match(/([★]{1,5}[☆]{0,4})/);
  if (starMatch) {
    return (starMatch[1].match(/★/g) || []).length;
  }

  // Pattern: "X/5" or "X out of 5"
  const numericMatch = line.match(/(\d)\s*(?:out of\s*)?\/?\s*5/i);
  if (numericMatch) {
    const rating = parseInt(numericMatch[1], 10);
    if (rating >= 1 && rating <= 5) return rating;
  }

  // Pattern: "X stars" or "X star"
  const starsMatch = line.match(/(\d)\s*stars?/i);
  if (starsMatch) {
    const rating = parseInt(starsMatch[1], 10);
    if (rating >= 1 && rating <= 5) return rating;
  }

  return null;
}

/**
 * Extracts date from a line
 */
function extractDate(line: string): string | null {
  const patterns = [
    /\b(\w+\s+\d{1,2},?\s+\d{4})\b/, // "January 15, 2024"
    /\b(\d{1,2}\/\d{1,2}\/\d{2,4})\b/, // "1/15/2024"
    /\b(\d{4}-\d{2}-\d{2})\b/, // "2024-01-15"
    /\b(\d{1,2}\s+\w+\s+\d{4})\b/, // "15 January 2024"
  ];

  for (const pattern of patterns) {
    const match = line.match(pattern);
    if (match) return match[1];
  }

  return null;
}

/**
 * Normalizes review text - removes UI elements, markdown artifacts, and cleans up
 */
function normalizeText(text: string): string {
  let cleaned = text
    // Remove markdown headers (### Header)
    .replace(/^#{1,6}\s*/gm, "")
    // Remove common UI patterns inline
    .replace(/Report illegal content/gi, "")
    .replace(/Copy link/gi, "")
    .replace(/\d+\s*(people\s*)?(found this|out of \d+\s*found this)\s*helpful/gi, "")
    .replace(/Was this review helpful\?/gi, "")
    .replace(/Yes\s*No/gi, "")
    .replace(/Helpful\s*Not helpful/gi, "")
    // Remove star symbols
    .replace(/[★☆]/g, "")
    // Remove rating patterns
    .replace(/\d\s*(?:out of\s*)?\/?\s*5\s*(?:stars?)?/gi, "")
    // Remove markdown bold/italic
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    // Remove markdown links [text](url)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    // Collapse whitespace
    .replace(/\s+/g, " ")
    // Remove leading/trailing dashes and bullets
    .replace(/^[\-\*\•]+\s*/gm, "")
    .replace(/\s*[\-\*\•]+$/gm, "")
    .trim();

  // Limit length
  return cleaned.slice(0, 2000);
}

/**
 * Parses reviews from scraped markdown content
 */
export function parseReviewsFromMarkdown(markdown: string): ParsedReviews {
  const reviews: Review[] = [];
  const lines = markdown.split("\n");

  let currentReview: Partial<Review> | null = null;
  let reviewTextLines: string[] = [];

  const saveCurrentReview = () => {
    if (currentReview && reviewTextLines.length > 0) {
      // Filter out UI elements from collected text
      const filteredLines = reviewTextLines.filter((l) => !isUIElement(l));
      const text = normalizeText(filteredLines.join(" "));

      if (text.length >= MIN_REVIEW_LENGTH) {
        currentReview.text = text;
        if (
          typeof currentReview.rating === "number" &&
          currentReview.rating >= 1 &&
          currentReview.rating <= 5
        ) {
          reviews.push({
            author: currentReview.author || "Anonymous",
            date: currentReview.date || "",
            rating: currentReview.rating,
            text: currentReview.text,
          });
        }
      }
    }
    currentReview = null;
    reviewTextLines = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip empty lines but don't end review yet
    if (!trimmed) {
      continue;
    }

    // Look for star rating patterns - this indicates a new review
    const rating = extractRating(trimmed);
    if (rating !== null) {
      // Save previous review
      saveCurrentReview();

      // Start new review
      currentReview = {
        rating,
        author: "Anonymous",
        date: "",
      };
      reviewTextLines = [];

      // Check if there's more content on the same line after stars
      const afterStars = trimmed
        .replace(/[★☆]+/, "")
        .replace(/\d\s*stars?/i, "")
        .trim();
      if (afterStars && !isUIElement(afterStars)) {
        reviewTextLines.push(afterStars);
      }
      continue;
    }

    // If we're in a review, collect text
    if (currentReview) {
      // Try to extract date
      const date = extractDate(trimmed);
      if (date && !currentReview.date) {
        currentReview.date = date;
        // Remove date from line and keep rest if any
        const afterDate = trimmed.replace(date, "").trim();
        if (afterDate && !isUIElement(afterDate)) {
          reviewTextLines.push(afterDate);
        }
        continue;
      }

      // Skip UI elements
      if (isUIElement(trimmed)) {
        continue;
      }

      // Add to review text
      reviewTextLines.push(trimmed);
    }
  }

  // Don't forget the last review
  saveCurrentReview();

  // If we found very few reviews, try alternative parsing
  if (reviews.length < 3) {
    const altReviews = extractReviewsAlternative(markdown);
    if (altReviews.length > reviews.length) {
      return {
        reviews: altReviews,
        totalCount: altReviews.length,
        negativeCount: altReviews.filter((r) => r.rating <= 3).length,
      };
    }
  }

  return {
    reviews,
    totalCount: reviews.length,
    negativeCount: reviews.filter((r) => r.rating <= 3).length,
  };
}

/**
 * Alternative extraction - splits by star patterns and extracts text blocks
 */
function extractReviewsAlternative(markdown: string): Review[] {
  const reviews: Review[] = [];

  // Split by star rating patterns
  const starPattern = /([★]{1,5}[☆]{0,4})/g;
  const parts = markdown.split(starPattern);

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];

    // Check if this part is a star rating
    const starMatch = part.match(/^[★]{1,5}[☆]{0,4}$/);
    if (starMatch) {
      const rating = (part.match(/★/g) || []).length;

      // Get the text that follows (next part)
      if (i + 1 < parts.length) {
        const textPart = parts[i + 1];

        // Split into lines and filter
        const lines = textPart.split("\n");
        const filteredLines = lines.filter((l) => !isUIElement(l.trim()));
        const text = normalizeText(filteredLines.join(" "));

        if (text.length >= MIN_REVIEW_LENGTH && rating >= 1 && rating <= 5) {
          const date = extractDate(textPart);
          reviews.push({
            author: "User",
            date: date || "",
            rating,
            text,
          });
        }
      }
    }
  }

  return reviews;
}

/**
 * Filters reviews to only negative ones (≤ 3 stars)
 * and limits count for LLM processing
 */
export function filterNegativeReviews(reviews: Review[]): Review[] {
  return reviews
    .filter((review) => review.rating <= 3)
    .filter((review) => review.text.length >= MIN_REVIEW_LENGTH)
    .filter((review) => {
      // Extra filter: make sure it's not just UI garbage
      const lowerText = review.text.toLowerCase();
      return (
        !lowerText.includes("report illegal") &&
        !lowerText.includes("copy link") &&
        !lowerText.includes("was this review helpful")
      );
    })
    .slice(0, MAX_REVIEWS_FOR_LLM);
}

/**
 * Formats reviews for LLM input
 */
export function formatReviewsForLLM(reviews: Review[]): string {
  return reviews
    .map((review, index) => {
      return `Review ${index + 1} (${review.rating} star${review.rating !== 1 ? "s" : ""}):
${review.text}`;
    })
    .join("\n\n");
}
