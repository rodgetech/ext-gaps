"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ThumbsUp, ThumbsDown, CheckCircle2 } from "lucide-react";

interface FeedbackFormProps {
  extensionId: string;
}

export function FeedbackForm({ extensionId }: FeedbackFormProps) {
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFeedback = async (useful: boolean) => {
    setIsSubmitting(true);
    
    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          extensionId,
          useful,
        }),
      });
      
      setSubmitted(true);
    } catch (error) {
      console.error("Failed to submit feedback:", error);
      // Still show success to user - feedback is not critical
      setSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <Card className="border-border/50 bg-muted/30">
        <CardContent className="py-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="w-4 h-4 text-green-500" />
            Thanks for your feedback!
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/50 bg-muted/30">
      <CardContent className="py-4">
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm text-muted-foreground">
            Was this summary useful?
          </span>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleFeedback(true)}
              disabled={isSubmitting}
              className="hover:bg-green-500/10 hover:text-green-500"
            >
              <ThumbsUp className="w-4 h-4 mr-1" />
              Yes
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleFeedback(false)}
              disabled={isSubmitting}
              className="hover:bg-destructive/10 hover:text-destructive"
            >
              <ThumbsDown className="w-4 h-4 mr-1" />
              No
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

