"use client";

import { useEffect, useState, Suspense, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import type {
  AnalyzeResponse,
  AnalyzeErrorResponse,
} from "@/app/api/analyze/route";
import { getTimeAgo } from "@/lib/cache";
import { buildExtensionUrl } from "@/lib/extensionId";
import { FeedbackForm } from "@/components/feedback-form";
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

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="fixed top-4 right-4 z-20">
          <ThemeToggle />
        </div>
        <div className="max-w-5xl mx-auto px-4 py-12">
          {/* Back button */}
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to search
          </Link>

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
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to search
          </Link>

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
                <Button onClick={() => router.push("/")} variant="ghost">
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
        <div className="max-w-5xl mx-auto px-4 py-12">
          {/* Back button */}
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to search
          </Link>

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
                    onClick={() => router.push("/")}
                    variant="ghost"
                    className="w-full text-muted-foreground hover:text-foreground"
                  >
                    Analyze Another Extension
                  </Button>
                </CardContent>
              </Card>

              <div className="hidden lg:block">
                <FeedbackForm extensionId={data.extensionId} />
              </div>
            </div>

            {/* Main Content - Report */}
            <div className="space-y-6">
              {/* Opportunities Highlight - Executive Summary Style */}
              {opportunitiesHighlight && (
                <div className="p-8 bg-card border border-primary/20 rounded-xl shadow-sm relative overflow-hidden ring-1 ring-primary/10">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -translate-y-32 translate-x-32" />

                  <div className="mb-8 pb-6 border-b border-primary/10">
                    <h2 className="text-2xl font-serif font-medium text-foreground">
                      Market Gaps You Can Exploit
                    </h2>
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

              <div className="lg:hidden">
                <FeedbackForm extensionId={data.extensionId} />
              </div>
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
