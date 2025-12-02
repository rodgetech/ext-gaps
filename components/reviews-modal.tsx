"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Star } from "lucide-react";
import type { ReviewData } from "@/app/api/analyze/route";

interface ReviewsModalProps {
  reviews: ReviewData[];
  negativeReviewCount: number;
  children: React.ReactNode;
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${
            i < rating
              ? "fill-amber-400 text-amber-400"
              : "fill-muted text-muted"
          }`}
        />
      ))}
    </div>
  );
}

/**
 * Cleans up review text for display - removes markdown artifacts
 */
function cleanReviewText(text: string): string {
  return text
    // Remove markdown headers
    .replace(/^#{1,6}\s*/gm, "")
    // Remove author/date prefix patterns like "Name Nov 26, 20"
    .replace(/^[A-Z][a-z]+\s+[A-Z][a-z]+\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},?\s*\d{0,4}/i, "")
    // Remove "X out of Y found this helpful"
    .replace(/\d+\s*out of\s*\d+\s*found this helpful/gi, "")
    .replace(/\d+\s*found this helpful/gi, "")
    // Remove markdown formatting
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    // Clean up whitespace
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts author name from text if present
 */
function extractAuthorFromText(text: string, existingAuthor: string): string {
  if (existingAuthor && existingAuthor !== "Anonymous" && existingAuthor !== "User") {
    return existingAuthor;
  }
  
  // Try to extract name from start of text (pattern: "FirstName LastName Date")
  const nameMatch = text.match(/^#{0,6}\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i);
  if (nameMatch) {
    return nameMatch[1];
  }
  
  return existingAuthor || "Anonymous";
}

/**
 * Extracts date from text if not already present
 */
function extractDateFromText(text: string, existingDate: string): string {
  if (existingDate) return existingDate;
  
  const dateMatch = text.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},?\s*\d{0,4}/i);
  if (dateMatch) {
    return dateMatch[0];
  }
  
  return "";
}

export function ReviewsModal({
  reviews,
  negativeReviewCount,
  children,
}: ReviewsModalProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5" />
            Raw Reviews Data
          </DialogTitle>
          <DialogDescription>
            Showing {reviews.length} negative reviews (≤ 3 stars) that were
            analyzed to generate the summary.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="h-[60vh] pr-4">
          {reviews.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No negative reviews found for this extension.</p>
              <p className="text-sm mt-2">
                This extension appears to have mostly positive feedback!
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((review, index) => {
                const displayAuthor = extractAuthorFromText(review.text, review.author);
                const displayDate = extractDateFromText(review.text, review.date);
                const displayText = cleanReviewText(review.text);
                
                return (
                  <div
                    key={index}
                    className="p-4 rounded-lg border border-border bg-card"
                  >
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <div className="flex items-center gap-3">
                        <StarRating rating={review.rating} />
                        <Badge variant="secondary" className="text-xs">
                          {review.rating} star{review.rating !== 1 ? "s" : ""}
                        </Badge>
                      </div>
                      {displayDate && (
                        <span className="text-xs text-muted-foreground">
                          {displayDate}
                        </span>
                      )}
                    </div>

                    {displayAuthor && displayAuthor !== "Anonymous" && displayAuthor !== "User" && (
                      <p className="text-xs font-medium text-muted-foreground mb-2">
                        — {displayAuthor}
                      </p>
                    )}

                    <p className="text-sm leading-relaxed text-foreground/90">
                      {displayText || <span className="italic text-muted-foreground">No review text available</span>}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>

        <div className="pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground">
            These reviews were scraped from the Chrome Web Store and filtered to
            show only ratings of 3 stars or less. The AI summary above was
            generated by analyzing patterns across all {negativeReviewCount}{" "}
            negative reviews.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
