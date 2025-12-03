"use client";

import { useEffect, useState, Suspense, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  MessageSquare,
  Database,
  Download,
  Info,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import type {
  AnalyzeResponse,
  AnalyzeErrorResponse,
  OpportunityScoreData,
} from "@/app/api/analyze/route";
import { getTimeAgo } from "@/lib/cache";
import { buildExtensionUrl } from "@/lib/extensionId";
import { ReviewsModal } from "@/components/reviews-modal";

/** Extension icon with fallback for when external URLs fail to load */
function ExtensionIcon({ icon }: { icon: string | null }) {
  const [hasError, setHasError] = useState(false);

  if (!icon || hasError) {
    return (
      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
        <Sparkles className="w-6 h-6 text-primary" />
      </div>
    );
  }

  return (
    <img
      src={icon}
      alt=""
      className="w-12 h-12 rounded-lg bg-muted object-cover"
      onError={() => setHasError(true)}
      referrerPolicy="no-referrer"
    />
  );
}

/**
 * Opportunity Chart Component
 * Displays the opportunity score and its component drivers
 */
function OpportunityChart({
  opportunity,
}: {
  opportunity: OpportunityScoreData;
}) {
  const getScoreColor = (score: number) => {
    if (score >= 70) return "text-green-600 dark:text-green-400";
    if (score >= 40) return "text-orange-600 dark:text-orange-400";
    return "text-red-600 dark:text-red-400";
  };

  const getLabelColor = (label: string) => {
    if (label === "high") return "text-green-600 dark:text-green-400";
    if (label === "medium") return "text-orange-600 dark:text-orange-400";
    return "text-red-600 dark:text-red-400";
  };

  const getConfidenceLabel = (confidence: number) => {
    if (confidence >= 70) return "High confidence";
    if (confidence >= 40) return "Medium confidence";
    return "Low confidence";
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 70) return "text-green-600 dark:text-green-400";
    if (confidence >= 40) return "text-orange-600 dark:text-orange-400";
    return "text-red-600 dark:text-red-400";
  };

  return (
    <Card className="border-border/50 shadow-sm">
      <CardContent className="p-6 md:p-8">
        <div className="mb-6 pb-6 border-b border-border/50">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-serif font-medium text-foreground mb-1">
                Opportunity Score
              </h2>
              <p className="text-sm text-muted-foreground">
                Derived from user complaints, not installs or revenue
              </p>
            </div>
            <div className="text-right">
              <div
                className={`text-4xl font-bold ${getScoreColor(opportunity.score)}`}
              >
                {Math.round(opportunity.score)}
              </div>
              <div
                className={`text-sm font-medium capitalize ${getLabelColor(opportunity.label)}`}
              >
                {opportunity.label} opportunity
              </div>
            </div>
          </div>
        </div>

        {/* Driver bars */}
        <div className="space-y-4 mb-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-foreground">
                Pain Density
              </span>
              <span className="text-sm text-muted-foreground">
                {opportunity.painDensity}/100
              </span>
            </div>
            <Progress value={opportunity.painDensity} />
            <p className="text-xs text-muted-foreground mt-1">
              Ratio of negative to total reviews
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-foreground">
                Severity
              </span>
              <span className="text-sm text-muted-foreground">
                {opportunity.severity}/100
              </span>
            </div>
            <Progress value={opportunity.severity} />
            <p className="text-xs text-muted-foreground mt-1">
              How badly complaints affect users
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-foreground">
                Recency
              </span>
              <span className="text-sm text-muted-foreground">
                {opportunity.recency}/100
              </span>
            </div>
            <Progress value={opportunity.recency} />
            <p className="text-xs text-muted-foreground mt-1">
              How recent the complaints are
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-foreground">
                Volume
              </span>
              <span className="text-sm text-muted-foreground">
                {opportunity.volume}/100
              </span>
            </div>
            <Progress value={opportunity.volume} />
            <p className="text-xs text-muted-foreground mt-1">
              Amount of review data available
            </p>
          </div>
        </div>

        {/* Confidence and explanation */}
        <div className="pt-4 border-t border-border/50">
          <div className="flex items-start gap-3">
            <Info className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Confidence:
                </span>
                <span
                  className={`text-xs font-medium ${getConfidenceColor(opportunity.confidence)}`}
                >
                  {getConfidenceLabel(opportunity.confidence)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {opportunity.explanation}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SummaryText({ content }: { content: string }) {
  return (
    <>
      {content.split("\n").map((paragraph, index) => {
        // Handle markdown-style headers (any number of #)
        const headerMatch = paragraph.match(/^(#{1,6})\s+(.+)$/);
        if (headerMatch) {
          const level = headerMatch[1].length;
          const text = headerMatch[2];

          if (level <= 2) {
            return (
              <h2
                key={index}
                className="text-lg font-semibold mt-6 mb-3 text-primary break-inside-avoid-column"
              >
                {formatBoldText(text)}
              </h2>
            );
          }
          return (
            <h3
              key={index}
              className="text-base font-semibold mt-5 mb-2 text-primary break-inside-avoid-column"
            >
              {formatBoldText(text)}
            </h3>
          );
        }

        // Handle bold headers like **Header**
        if (
          paragraph.startsWith("**") &&
          paragraph.endsWith("**") &&
          !paragraph.slice(2, -2).includes("**")
        ) {
          return (
            <h3
              key={index}
              className="text-base font-semibold mt-5 mb-2 text-primary break-inside-avoid-column"
            >
              {paragraph.slice(2, -2)}
            </h3>
          );
        }

        // Handle list items
        if (paragraph.startsWith("- ") || paragraph.startsWith("* ")) {
          return (
            <li key={index} className="ml-4 mb-2 list-disc">
              {formatBoldText(paragraph.slice(2))}
            </li>
          );
        }
        if (/^\d+\.\s/.test(paragraph)) {
          return (
            <li key={index} className="ml-4 mb-2 list-decimal">
              {formatBoldText(paragraph.replace(/^\d+\.\s/, ""))}
            </li>
          );
        }

        // Regular paragraphs
        if (paragraph.trim()) {
          return (
            <p
              key={index}
              className="mb-4 leading-relaxed break-inside-avoid-column"
            >
              {formatBoldText(paragraph)}
            </p>
          );
        }
        return null;
      })}
    </>
  );
}

function ResultsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const extensionInput = searchParams.get("extension");

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyzeResponse["data"] | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  /** Shared analyze function used by both initial load and retry */
  const runAnalyze = useCallback(async () => {
    if (!extensionInput) return;

    setIsLoading(true);
    setError(null);
    setData(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extensionInput }),
      });

      const result = (await response.json()) as
        | AnalyzeResponse
        | AnalyzeErrorResponse;

      if (!result.success) {
        setError(result.error);
      } else {
        setData(result.data);
        setFromCache(result.data.fromCache);
      }
    } catch {
      setError("Failed to connect to the server. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, [extensionInput]);

  useEffect(() => {
    if (!extensionInput) {
      router.push("/");
      return;
    }
    runAnalyze();
  }, [extensionInput, router, runAnalyze]);

  const handleRetry = () => runAnalyze();

  const handleDownloadReport = useCallback(() => {
    if (!data || isDownloading) return;

    setIsDownloading(true);

    // Create markdown content with optional header
    let markdownContent = "";

    if (data.extensionName) {
      markdownContent = `# Extension Gap Report: ${data.extensionName}\n\n`;
    } else {
      markdownContent = `# Extension Gap Report\n\n`;
    }

    markdownContent += data.summaryText;

    // Create blob and download
    const blob = new Blob([markdownContent], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;

    // Sanitize extension name for filename
    const sanitizedName = data.extensionName
      ? data.extensionName
          .replace(/[^a-z0-9]/gi, "-")
          .toLowerCase()
          .replace(/-+/g, "-")
          .replace(/^-|-$/g, "")
      : "extension";

    link.download = `${sanitizedName}-gap-report.md`;
    link.style.display = "none";
    document.body.appendChild(link);

    // Use requestAnimationFrame to ensure DOM is ready before clicking
    requestAnimationFrame(() => {
      link.click();
      // Clean up after a short delay to ensure download starts
      setTimeout(() => {
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        setIsDownloading(false);
      }, 200);
    });
  }, [data, isDownloading]);

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="fixed top-4 right-4 z-20">
          <ThemeToggle />
        </div>
        <div className="max-w-5xl mx-auto px-4 py-12">
          {/* Back button */}
          <button
            onClick={() => { window.location.href = "/"; }}
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to search
          </button>

          <div className="grid lg:grid-cols-[280px_1fr] gap-8 items-start">
            {/* Sidebar Skeleton */}
            <div className="space-y-6">
              <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
                <CardContent className="pt-6 space-y-6">
                  <div className="flex items-center gap-4">
                    <Skeleton className="w-12 h-12 rounded-lg" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-5 w-32" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>

                  <div className="space-y-3 border-t border-border/50 pt-4">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                  </div>

                  <div className="border-t border-border/50 pt-4">
                    <Skeleton className="h-16 w-full rounded-lg" />
                  </div>

                  <Skeleton className="h-10 w-full rounded-lg" />
                </CardContent>
              </Card>
            </div>

            {/* Main Content Skeleton */}
            <div className="space-y-6">
              {/* Analyzing indicator */}
              <Card className="border-border/50 shadow-sm">
                <CardContent className="p-8">
                  <div className="flex items-center gap-3 text-primary mb-6">
                    <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                    <span className="text-sm font-medium">
                      Analyzing user feedback...
                    </span>
                  </div>
                  <div className="space-y-3">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                  </div>
                  <p className="text-sm text-muted-foreground mt-6">
                    This may take up to 20 seconds for new extensions...
                  </p>
                </CardContent>
              </Card>

              {/* Report skeleton */}
              <Card className="border-border/50 shadow-sm">
                <CardContent className="p-8 md:p-10">
                  <div className="space-y-4">
                    <Skeleton className="h-6 w-48" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-background">
        <div className="fixed top-4 right-4 z-20">
          <ThemeToggle />
        </div>
        <div className="max-w-3xl mx-auto px-4 py-12">
          {/* Back button */}
          <button
            onClick={() => { window.location.href = "/"; }}
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to search
          </button>

          {/* Error card */}
          <Card className="border-destructive/50">
            <CardContent className="pt-6">
              <Alert variant="destructive" className="mb-6">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>

              <div className="flex gap-3">
                <Button onClick={handleRetry} variant="outline">
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Try Again
                </Button>
                <Button onClick={() => { window.location.href = "/"; }} variant="ghost">
                  Search Another Extension
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Success state
  if (data) {
    const extensionUrl = buildExtensionUrl(data.extensionId);
    const timeAgo = getTimeAgo(data.analyzedAt);

    // Extract content that lives under the "Potential Opportunities" heading
    const lines = data.summaryText.split("\n");

    let opportunitiesHighlight = "";
    let opportunitiesStartIndex = -1;
    let opportunitiesEndIndex = -1;

    // Find the start and end of the Potential Opportunities section
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();

      // Look for the "Potential Opportunities" heading
      if (
        opportunitiesStartIndex === -1 &&
        /Potential Opportunities/i.test(trimmed)
      ) {
        opportunitiesStartIndex = i;
        continue;
      }

      // If we're collecting and hit another numbered section or heading, stop
      if (opportunitiesStartIndex !== -1 && opportunitiesEndIndex === -1) {
        if (/^(?:#{1,6}\s*|\d+\.\s+)\S+/.test(trimmed)) {
          opportunitiesEndIndex = i;
          break;
        }
      }
    }

    // If we found the start but no end, it goes to the end of the document
    if (opportunitiesStartIndex !== -1 && opportunitiesEndIndex === -1) {
      opportunitiesEndIndex = lines.length;
    }

    // Extract the opportunities content (excluding the header line itself)
    if (opportunitiesStartIndex !== -1) {
      const contentLines = lines.slice(
        opportunitiesStartIndex + 1,
        opportunitiesEndIndex
      );
      opportunitiesHighlight = contentLines.join("\n").trim();
    }

    // Build mainSummary WITHOUT the entire Potential Opportunities section
    let mainSummary = "";
    if (opportunitiesStartIndex !== -1) {
      // Take everything before the opportunities section
      const beforeLines = lines.slice(0, opportunitiesStartIndex);
      // Take everything after (if there's a next section)
      const afterLines =
        opportunitiesEndIndex < lines.length
          ? lines.slice(opportunitiesEndIndex)
          : [];

      mainSummary = [...beforeLines, ...afterLines].join("\n").trim();
    } else {
      // No opportunities section found, use the whole summary
      mainSummary = data.summaryText;
    }

    return (
      <div className="min-h-screen bg-background">
        <div className="fixed top-4 right-4 z-20">
          <ThemeToggle />
        </div>

        {/* Chrome logo - bottom left corner */}
        <div className="fixed bottom-0 left-0 z-0 pointer-events-none opacity-15 dark:opacity-10 -translate-x-[30%] translate-y-[30%]">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="200"
            height="200"
            viewBox="0 0 72 72"
            className="drop-shadow-lg"
          >
            <circle cx="36" cy="36" r="28" fill="#b1cc33" />
            <path
              fill="#fcea2b"
              fillRule="evenodd"
              d="m34.312 27.158l.008.047a9 9 0 0 1 9.327 13.369L30.386 63.542C41.828 65.821 53.943 60.74 60.1 50.074c4.21-7.291 4.767-15.688 2.24-23.074H36q-.867.001-1.688.158"
              clipRule="evenodd"
            />
            <path
              fill="#ea5a47"
              fillRule="evenodd"
              d="M27 43.5L8.202 32.617C9.872 18.748 21.681 8 36 8c12.316 0 22.774 7.951 26.522 19H36a9 9 0 0 0-6.914 14.762z"
              clipRule="evenodd"
            />
            <circle cx="36" cy="36" r="9" fill="#61b2e4" />
            <g fill="none" stroke="#000" strokeWidth="2">
              <circle cx="36" cy="36" r="28" />
              <path
                strokeLinecap="round"
                d="M36 26h23M44.66 41l-11.5 19.919M11.081 33.16L31 44.66"
              />
              <circle cx="36" cy="36" r="10" />
            </g>
          </svg>
        </div>

        <div className="max-w-5xl mx-auto px-4 py-12">
          {/* Back button */}
          <button
            onClick={() => { window.location.href = "/"; }}
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to search
          </button>

          <div className="grid lg:grid-cols-[280px_1fr] gap-8 items-start">
            {/* Sidebar - Meta Info */}
            <div className="space-y-6 lg:sticky lg:top-8">
              <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
                <CardContent className="pt-6 space-y-6">
                  <div className="flex items-center gap-4">
                    <ExtensionIcon icon={data.extensionIcon} />
                    <div className="min-w-0">
                      <h1
                        className="font-medium truncate"
                        title={data.extensionName || "Chrome Extension"}
                      >
                        {data.extensionName || "Chrome Extension"}
                      </h1>
                      <a
                        href={extensionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1 truncate max-w-full"
                      >
                        View in Chrome Web Store
                        <ExternalLink className="w-3 h-3 flex-shrink-0" />
                      </a>
                    </div>
                  </div>

                  <div className="space-y-3 text-sm border-t border-border/50 pt-4">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="w-4 h-4 text-primary/60" />
                      <span>Analyzed {timeAgo}</span>
                    </div>
                    {fromCache && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Database className="w-4 h-4 text-primary/60" />
                        <span>From cache</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                      <span>Analysis complete</span>
                    </div>
                  </div>

                  <div className="border-t border-border/50 pt-4">
                    <ReviewsModal
                      reviews={data.reviews}
                      negativeReviewCount={data.negativeReviewCount}
                    >
                      <Button
                        variant="outline"
                        className="w-full justify-start h-auto py-3 px-4"
                      >
                        <div className="flex items-center gap-3">
                          <div className="bg-primary/10 p-2 rounded-full">
                            <MessageSquare className="w-4 h-4 text-primary" />
                          </div>
                          <div className="text-left">
                            <div className="font-medium leading-none">
                              {data.negativeReviewCount} Reviews
                            </div>
                            <div className="text-xs text-muted-foreground mt-1">
                              See analyzed feedback
                            </div>
                          </div>
                        </div>
                      </Button>
                    </ReviewsModal>
                  </div>

                  <Button
                    onClick={() => {
                      // Use hard navigation to force fresh data fetch for recent extensions
                      window.location.href = "/";
                    }}
                    variant="ghost"
                    className="w-full text-muted-foreground hover:text-foreground"
                  >
                    Analyze Another Extension
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Main Content - Report */}
            <div className="space-y-6">
              {/* Opportunity Chart */}
              {data.opportunity && (
                <OpportunityChart opportunity={data.opportunity} />
              )}

              {/* Opportunities Highlight - Executive Summary Style */}
              {opportunitiesHighlight && (
                <div className="p-8 bg-card border border-primary/20 rounded-xl shadow-sm relative overflow-hidden ring-1 ring-primary/10">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -translate-y-32 translate-x-32 pointer-events-none" />

                  <div className="mb-8 pb-6 border-b border-primary/10 flex items-center justify-between gap-4">
                    <h2 className="text-2xl font-serif font-medium text-foreground">
                      Market Gaps You Can Exploit
                    </h2>
                    <Button
                      onClick={handleDownloadReport}
                      variant="outline"
                      size="sm"
                      className="gap-2 shrink-0 pointer-events-auto"
                      disabled={isDownloading}
                      type="button"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {isDownloading ? "Downloading..." : "Download Report"}
                      </span>
                    </Button>
                  </div>

                  <div className="prose-summary text-foreground/90">
                    <SummaryText content={opportunitiesHighlight} />
                  </div>
                </div>
              )}

              {/* Detailed Report Card */}
              <Card className="border-border/50 shadow-sm">
                <CardContent className="p-8 md:p-10">
                  <div className="mb-8 pb-6 border-b border-border/50">
                    <h2 className="text-2xl font-serif font-medium text-foreground">
                      Detailed Analysis
                    </h2>
                    <p className="text-muted-foreground mt-2">
                      Comprehensive breakdown of user feedback and pain points.
                    </p>
                  </div>

                  <div className="prose-summary text-foreground/90 max-w-none">
                    <SummaryText content={mainSummary} />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

// Helper function to format bold text
function formatBoldText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={index} className="font-semibold text-primary">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export default function ResultsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      }
    >
      <ResultsContent />
    </Suspense>
  );
}
