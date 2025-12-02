# ext-gaps

A competitive research tool that reveals gaps in Chrome extensions by analyzing real user complaints. By Me.

## Overview

Given the URL or ID of a Chrome extension, ext-gaps automatically scrapes its publicly available user reviews, extracts the negative feedback (≤ 3 stars), and summarizes the top pain points so builders can identify gaps and potential opportunities for creating better alternatives.

## Tech Stack

- **Frontend**: Next.js 16 (App Router) + ShadCN UI
- **Backend**: Next.js API Routes
- **LLM**: Vercel AI SDK with OpenAI
- **Scraping**: Chrome Web Store internal API (primary) + Firecrawl (fallback)
- **Caching**: Upstash Redis

## Getting Started

### Prerequisites

- Node.js 20+
- npm or pnpm

### Environment Variables

Create a `.env.local` file in the root directory with the following variables:

```bash
# Firecrawl API Key (https://firecrawl.dev)
FIRECRAWL_API_KEY=your_firecrawl_api_key

# OpenAI API Key (https://platform.openai.com)
OPENAI_API_KEY=your_openai_api_key

# Upstash Redis (https://upstash.com)
UPSTASH_REDIS_REST_URL=your_upstash_redis_url
UPSTASH_REDIS_REST_TOKEN=your_upstash_redis_token

# Optional: Enable Chrome Web Store internal API (experimental)
# This uses an undocumented Google API that may break without notice.
# If enabled and the API fails, it will fall back to Firecrawl scraping.
# USE_CWS_INTERNAL_API=true

# Optional: Enable verbose debug logging
# DEBUG_EXT_GAPS=true
```

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

### Build

```bash
npm run build
```

### Production

```bash
npm start
```

### Cache Management

Clear all cached analyses:

```bash
npm run clear-cache
```

## Features (MVP)

- Single Chrome extension analysis
- Negative review extraction (≤ 3 stars)
- AI-powered pain point summarization
- 7-day cache with Upstash Redis
- Rate limiting per IP

## License

MIT
