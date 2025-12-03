"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search,
  Sparkles,
  TrendingUp,
  Zap,
  AlertCircle,
  Clock,
  Twitter,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

// Example extensions for quick testing
// Using local icons from /public folder
const EXAMPLE_EXTENSIONS = [
  {
    name: "Grammarly",
    url: "https://chromewebstore.google.com/detail/grammarly-grammar-checker/kbfnbcaeplbcioakkpcpgfkobkghlhen",
    icon: "/grammarly.png",
  },
  {
    name: "WhatFont",
    url: "https://chromewebstore.google.com/detail/whatfont/jabopobgcpjmedljpbcaablpmlmfcogm",
    icon: "/whatfont.png",
  },
  {
    name: "HTML to PDF",
    url: "https://chromewebstore.google.com/detail/html-to-pdf/ljbonnllckbdpfpjncfaoiakjjgjfmde",
    icon: "/html2pdf.png",
  },
];

export interface RecentExtension {
  extensionId: string;
  extensionName: string | null;
  extensionIcon: string | null;
  reviewCount: number;
  negativeReviewCount: number;
  analyzedAt: string;
}

interface HomeClientProps {
  recentExtensions: RecentExtension[];
}

export function HomeClient({ recentExtensions }: HomeClientProps) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleExampleClick = (url: string) => {
    setInput(url);
    setError("");
  };

  const handleRecentClick = (extensionId: string) => {
    router.push(`/results?extension=${encodeURIComponent(extensionId)}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const trimmed = input.trim();
    if (!trimmed) {
      setError("Please enter a Chrome extension URL or ID");
      return;
    }

    setIsLoading(true);

    // Navigate to results page with the input
    router.push(`/results?extension=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="min-h-screen grid-bg flex flex-col">
      {/* Gradient overlay */}
      <div className="fixed inset-0 bg-gradient-to-br from-background via-background to-primary/5 pointer-events-none" />

      {/* Theme toggle and X link */}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <a
          href="https://x.com/rodgetch"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
          aria-label="Follow @rodgetch on X"
        >
          <Twitter className="h-5 w-5" />
        </a>
        <ThemeToggle />
      </div>

      <main className="relative z-10 flex flex-col items-center justify-center flex-1 px-4 py-16">
        {/* Hero Section */}
        <div className="max-w-2xl mx-auto text-center space-y-8">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-sm text-primary">
            <Sparkles className="w-4 h-4" />
            <span className="font-mono">Extension Insights</span>
          </div>

          {/* Title */}
          <h1 className="text-5xl md:text-6xl lg:text-7xl font-normal tracking-tight leading-tight">
            Find the <span className="gradient-text italic">gaps</span>
            <br />
            in Chrome
            <span className="inline-block mx-2 md:mx-3 align-[-0.15em]">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 72 72"
                className="w-[0.9em] h-[0.9em] opacity-90 dark:opacity-80"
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
            </span>
            extensions
          </h1>

          {/* Subtitle */}
          <p className="text-lg md:text-xl text-muted-foreground max-w-lg mx-auto leading-relaxed">
            Analyze real user complaints to discover product opportunities. Turn
            negative reviews into your next startup idea.
          </p>

          {/* Search Form */}
          <form onSubmit={handleSubmit} className="mt-12 space-y-4">
            <div className="relative max-w-xl mx-auto">
              <div className="absolute inset-0 bg-primary/20 blur-xl rounded-2xl opacity-50" />
              <div className="relative flex gap-3 p-2 bg-card border border-border rounded-2xl glow">
                <div className="flex-1 relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Paste Chrome extension URL or ID..."
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      setError("");
                    }}
                    className="pl-12 h-14 text-base bg-transparent border-0 focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-muted-foreground/60"
                    disabled={isLoading}
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  className="h-14 px-8 text-base font-medium rounded-xl"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-2" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      Analyze
                      <Zap className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div className="flex items-center justify-center gap-2 text-destructive text-sm">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}

            {/* Example extensions */}
            <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
              <span>Try:</span>
              <div className="flex items-center gap-4">
                {EXAMPLE_EXTENSIONS.map((ext) => (
                  <button
                    key={ext.name}
                    type="button"
                    onClick={() => handleExampleClick(ext.url)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted/50 hover:bg-muted border border-transparent hover:border-border transition-all"
                  >
                    <img
                      src={ext.icon}
                      alt={ext.name}
                      className="w-5 h-5 rounded"
                    />
                    <span className="font-medium text-foreground/80 hover:text-foreground">
                      {ext.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Recently analyzed extensions */}
            {recentExtensions.length > 0 && (
              <div className="mt-8 space-y-3">
                <div className="flex items-center justify-center gap-2 text-sm font-medium text-foreground">
                  <Clock className="w-4 h-4 text-primary" />
                  <span>Recently analyzed</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto">
                  {recentExtensions.map((ext) => (
                    <button
                      key={ext.extensionId}
                      type="button"
                      onClick={() => handleRecentClick(ext.extensionId)}
                      className="group w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-card border-2 border-border hover:border-primary/50 hover:bg-primary/5 transition-all shadow-sm hover:shadow-md"
                    >
                      {ext.extensionIcon ? (
                        <img
                          src={ext.extensionIcon}
                          alt={ext.extensionName || ext.extensionId}
                          className="w-8 h-8 rounded-lg flex-shrink-0"
                          onError={(e) => {
                            // Fallback to a placeholder if image fails to load
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
                          <span className="text-sm font-semibold text-primary">
                            ?
                          </span>
                        </div>
                      )}
                      <div className="flex flex-col items-start min-w-0 flex-1">
                        <span className="font-semibold text-base text-foreground group-hover:text-primary transition-colors line-clamp-1">
                          {ext.extensionName ||
                            `Extension ${ext.extensionId.slice(0, 8)}...`}
                        </span>
                        {ext.negativeReviewCount > 0 && (
                          <span className="text-xs font-medium text-primary mt-0.5">
                            {ext.negativeReviewCount}{" "}
                            {ext.negativeReviewCount === 1 ? "issue" : "issues"}{" "}
                            found
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>

          {/* Features */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-20 pt-12 border-t border-border/50">
            <div className="text-left space-y-4 p-6">
              <div className="w-14 h-14 rounded-lg bg-primary/10 flex items-center justify-center">
                <Search className="w-7 h-7 text-primary" />
              </div>
              <h3 className="font-semibold text-lg">Scrape Reviews</h3>
              <p className="text-base text-muted-foreground leading-relaxed">
                Automatically collect user reviews from the Chrome Web Store
              </p>
            </div>
            <div className="text-left space-y-4 p-6">
              <div className="w-14 h-14 rounded-lg bg-primary/10 flex items-center justify-center">
                <Sparkles className="w-7 h-7 text-primary" />
              </div>
              <h3 className="font-semibold text-lg">AI Analysis</h3>
              <p className="text-base text-muted-foreground leading-relaxed">
                Extract pain points and patterns from negative feedback
              </p>
            </div>
            <div className="text-left space-y-4 p-6">
              <div className="w-14 h-14 rounded-lg bg-primary/10 flex items-center justify-center">
                <TrendingUp className="w-7 h-7 text-primary" />
              </div>
              <h3 className="font-semibold text-lg">Find Opportunities</h3>
              <p className="text-base text-muted-foreground leading-relaxed">
                Discover gaps you can exploit to build something better
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
