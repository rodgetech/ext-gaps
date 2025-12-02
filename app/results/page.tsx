"use client";

import { useEffect, useState, Suspense, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
        <div className="max-w-3xl mx-auto px-4 py-12">
          {/* Back button */}
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to search
          </Link>

          {/* Loading card */}
          <Card className="border-border/50">
            <CardHeader className="space-y-4">
              <div className="flex items-center gap-4">
                <Skeleton className="w-12 h-12 rounded-lg" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-6 w-48" />
                  <Skeleton className="h-4 w-32" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center gap-3 text-primary">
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
              <p className="text-sm text-muted-foreground">
                This may take up to 20 seconds for new extensions...
              </p>
            </CardContent>
          </Card>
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

          {/* Results card */}
          <Card className="border-border/50 mb-6">
            <CardHeader className="space-y-4">
              {/* Extension info */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <ExtensionIcon icon={data.extensionIcon} />
                  <div>
                    <h1 className="text-xl font-medium">
                      {data.extensionName || "Chrome Extension"}
                    </h1>
                    <a
                      href={extensionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1"
                    >
                      View in Chrome Web Store
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Meta info */}
              <div className="flex flex-wrap gap-4 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  <span>Analyzed {timeAgo}</span>
                </div>
                {fromCache && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Database className="w-4 h-4" />
                    <span>From cache</span>
                  </div>
                )}
                <ReviewsModal
                  reviews={data.reviews}
                  negativeReviewCount={data.negativeReviewCount}
                >
                  <button className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors cursor-pointer">
                    <MessageSquare className="w-4 h-4" />
                    <span className="underline underline-offset-2 decoration-dashed">
                      {data.negativeReviewCount} negative reviews analyzed
                    </span>
                  </button>
                </ReviewsModal>
              </div>
            </CardHeader>

            <CardContent>
              {/* Success indicator */}
              <div className="flex items-center gap-2 mb-6 text-sm">
                <CheckCircle2 className="w-4 h-4 text-green-500" />
                <span className="text-muted-foreground">Analysis complete</span>
              </div>

              {/* Summary content */}
              <div className="prose-summary text-foreground">
                {data.summaryText.split("\n").map((paragraph, index) => {
                  // Handle markdown-style headers (any number of #)
                  const headerMatch = paragraph.match(/^(#{1,6})\s+(.+)$/);
                  if (headerMatch) {
                    const level = headerMatch[1].length;
                    const text = headerMatch[2];

                    if (level <= 2) {
                      return (
                        <h2
                          key={index}
                          className="text-lg font-semibold mt-6 mb-3 text-primary"
                        >
                          {formatBoldText(text)}
                        </h2>
                      );
                    }
                    return (
                      <h3
                        key={index}
                        className="text-base font-semibold mt-5 mb-2 text-primary"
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
                        className="text-base font-semibold mt-5 mb-2 text-primary"
                      >
                        {paragraph.slice(2, -2)}
                      </h3>
                    );
                  }

                  // Handle list items
                  if (
                    paragraph.startsWith("- ") ||
                    paragraph.startsWith("* ")
                  ) {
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
                      <p key={index} className="mb-4 leading-relaxed">
                        {formatBoldText(paragraph)}
                      </p>
                    );
                  }
                  return null;
                })}
              </div>
            </CardContent>
          </Card>

          {/* Feedback section */}
          <FeedbackForm extensionId={data.extensionId} />

          {/* Action buttons */}
          <div className="flex gap-3 mt-6">
            <Button onClick={() => router.push("/")} variant="outline">
              Analyze Another Extension
            </Button>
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
