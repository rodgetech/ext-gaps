/**
 * Chrome Extension ID utilities
 * 
 * Handles parsing and validation of Chrome Web Store URLs and extension IDs.
 * Extension IDs are 32-character strings containing only lowercase letters a-p.
 */

// Chrome extension IDs are 32 lowercase letters from a-p (base-16 encoded)
const EXTENSION_ID_REGEX = /^[a-p]{32}$/;

// Chrome Web Store URL patterns
const CHROME_WEBSTORE_PATTERNS = [
  // https://chrome.google.com/webstore/detail/extension-name/extensionid
  /^https?:\/\/chrome\.google\.com\/webstore\/detail\/[^/]+\/([a-p]{32})/,
  // https://chrome.google.com/webstore/detail/extensionid
  /^https?:\/\/chrome\.google\.com\/webstore\/detail\/([a-p]{32})/,
  // https://chromewebstore.google.com/detail/extension-name/extensionid
  /^https?:\/\/chromewebstore\.google\.com\/detail\/[^/]+\/([a-p]{32})/,
  // https://chromewebstore.google.com/detail/extensionid
  /^https?:\/\/chromewebstore\.google\.com\/detail\/([a-p]{32})/,
];

export interface ExtensionIdResult {
  success: true;
  extensionId: string;
}

export interface ExtensionIdError {
  success: false;
  error: string;
}

export type ParseExtensionIdResult = ExtensionIdResult | ExtensionIdError;

/**
 * Validates if a string is a valid Chrome extension ID
 */
export function isValidExtensionId(id: string): boolean {
  return EXTENSION_ID_REGEX.test(id);
}

/**
 * Extracts extension ID from a Chrome Web Store URL
 */
function extractFromUrl(url: string): string | null {
  for (const pattern of CHROME_WEBSTORE_PATTERNS) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

/**
 * Parses user input (URL or raw ID) and returns a normalized extension ID
 * 
 * @param input - Chrome Web Store URL or raw extension ID
 * @returns ParseExtensionIdResult with either the extension ID or an error
 */
export function parseExtensionInput(input: string): ParseExtensionIdResult {
  const trimmed = input.trim();

  if (!trimmed) {
    return {
      success: false,
      error: "Please enter a Chrome extension URL or ID",
    };
  }

  // Check if it's a URL
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    // Validate it's a Chrome Web Store URL
    const isChrome = trimmed.includes("chrome.google.com/webstore") || 
                     trimmed.includes("chromewebstore.google.com");
    
    if (!isChrome) {
      return {
        success: false,
        error: "Please enter a valid Chrome Web Store URL (chrome.google.com/webstore or chromewebstore.google.com)",
      };
    }

    const extensionId = extractFromUrl(trimmed);
    
    if (!extensionId) {
      return {
        success: false,
        error: "Could not extract extension ID from the URL. Please check the URL format.",
      };
    }

    return {
      success: true,
      extensionId,
    };
  }

  // Check if it's a raw extension ID
  const lowercased = trimmed.toLowerCase();
  
  if (isValidExtensionId(lowercased)) {
    return {
      success: true,
      extensionId: lowercased,
    };
  }

  // Provide helpful error message
  if (trimmed.length !== 32) {
    return {
      success: false,
      error: `Invalid extension ID: expected 32 characters, got ${trimmed.length}. Extension IDs are 32 lowercase letters (a-p).`,
    };
  }

  return {
    success: false,
    error: "Invalid extension ID format. Extension IDs contain only lowercase letters a-p.",
  };
}

/**
 * Builds the Chrome Web Store URL for an extension
 */
export function buildExtensionUrl(extensionId: string): string {
  return `https://chromewebstore.google.com/detail/${extensionId}`;
}

/**
 * Builds the Chrome Web Store reviews URL for an extension
 */
export function buildReviewsUrl(extensionId: string): string {
  return `https://chromewebstore.google.com/detail/${extensionId}/reviews`;
}

