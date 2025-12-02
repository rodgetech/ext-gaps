Great — thank you. I now have everything I need.
Here is a clean, startup-style **PRD for ext-gaps (MVP)** — written to be clear, actionable, and aligned with your tech stack and constraints.

---

# 🚀 **PRD: ext-gaps (MVP)**

_A tool that reveals gaps in Chrome extensions by analyzing real user complaints._

---

# 1. **Product Overview**

**ext-gaps** is a competitive research tool for founders and builders.
Given the URL or ID of a Chrome extension, the system automatically scrapes its publicly available user reviews, extracts the negative feedback, and summarizes the top pain points so builders can identify gaps and potential opportunities for creating better alternatives.

The MVP focuses on **one extension at a time**, with a **simple text-based insights summary**.

---

# 2. **Target Users**

Primary target user groups:

- **Indie builders** exploring product ideas
- **SaaS founders** doing competitive research
- **Chrome extension developers** wanting to understand weaknesses in competitors
- **General product researchers** analyzing market gaps

These users want **fast, actionable insight** without manually reading hundreds of reviews.

---

# 3. **Problem Statement**

When exploring a new product idea—especially in the Chrome extension ecosystem—builders must sift through large volumes of user reviews to understand what users dislike about existing tools.
This process is:

- tedious
- time-consuming
- easy to misinterpret or miss patterns
- frustrating when multiple extensions are involved

There is **no existing tool** that provides a breakdown of real user pain points based on aggregated negative reviews.

---

# 4. **Solution (MVP)**

ext-gaps will:

1. Accept a **single Chrome extension URL or ID**
2. Scrape its reviews (using Firecrawl with click actions for “Load more”)
3. Filter reviews to **negative-only** (≤ 3 stars)
4. Pass the cleaned reviews to an LLM
5. Produce a **clear, concise text summary** of:

   - major recurring complaints
   - potential product gaps
   - themes emerging from user frustrations

This will serve as a “quick clarity report” for builders.

---

# 5. **Key Features (MVP)**

### **5.1 Input**

- Single field where the user enters a Chrome Web Store URL or extension ID
- Basic validation (check for valid domain / extension structure)

### **5.2 Scraping Layer**

- Firecrawl job with:

  - click automation for “Load more”
  - limited number of clicks (e.g., 10–20)
  - extraction into raw HTML or markdown

### **5.3 Review Processing**

- Extract user reviews from scraped content
- Classify by star rating
- Keep only **reviews ≤ 3 stars**
- Normalize text (clean line breaks, remove noise)

### **5.4 LLM Summary**

Generate text-only summary including:

- What users complain about most
- Why these issues matter
- What patterns may indicate unmet needs
- Opportunities a builder could explore

(For MVP: one consolidated summary, no breakdown or categories yet.)

### **5.5 Caching Layer**

- Use **Upstash Redis** as cache
- Cache key = extension ID
- Cache stored values include:

  - scraped reviews
  - LLM summary
  - timestamp

### **5.6 Cache Strategy**

- **TTL-based** (e.g., 7 days by default)
- If cache exists → return immediately
- If cache is expired or missing → recompute and refresh

No dynamic diffing or “incremental update” logic for MVP.

### **5.7 UI**

Using **Next.js + ShadCN**:

- Clean input page
- Loading state (“Analyzing user feedback…”)
- Results page with:

  - extension name / icon (if easily scraped)
  - summary section (text block)
  - timestamp (“Last analyzed X days ago” if cached)

No accounts, no dashboards, no history for MVP.

---

# 6. **Tech Stack & Architecture**

### **Frontend**

- **Next.js** (App Router)
- ShadCN UI for components
- Basic pages:

  - `/` input form
  - `/results` analysis output

### **Backend**

- Next.js API routes
- **Vercel AI SDK** for LLM calls
- Firecrawl API for scraping

### **Caching**

- **Upstash Redis**

  - Keys per extension ID
  - Stores summaries + raw data
  - TTL-based invalidation

### **LLM**

- OpenAI / Vercel AI SDK
- Single prompt to generate summary
- No embedding or vector search in MVP

---

# 7. **Limitations (Accepted for MVP)**

- Only 1 extension at a time
- No cross-extension comparisons
- Summary only — no categorized breakdowns
- No fine-grained error handling for scraping failures
- No UI for past runs or history
- Scraping is not continuous — only user-triggered
- Only negative review analysis

These limit scope but deliver high value fast.

---

# 8. **Success Metrics (MVP)**

### **Quantitative**

- Time-to-insight < 20 seconds (with cache hit < 1 second)
- Successful scrape rate > 80%
- Summary usefulness rating ≥ 70% (via feedback form)

### **Qualitative**

- Users report: “saves me time,” “helps me see patterns quickly”
- First-time users understand the value within minutes

---

# 9. **Future Enhancements (Post-MVP)**

- Multi-extension comparison
- Breakdown by theme (UX, bugs, missing features, performance, etc.)
- Sentiment clusters
- Install count + rating scraping for each extension
- “Opportunity score” system
- Export to PDF
- Saved analysis history
- Paid tier with unlimited lookups
- Workspace / team features
- Automatic weekly or monthly re-analysis

---

# 10. **Risks & Mitigations**

### **Technical Risks**

- Firecrawl scraping failures due to UI changes
  → Mitigation: implement fallback selectors, retry logic
- LLM costs if caching misconfigured
  → Mitigation: aggressive TTL caching via Upstash

### **Operational Risks**

- Overuse / abuse in a free public tool
  → Mitigation: rate limiting per IP
- Potential traffic spikes
  → Mitigation: Vercel auto-scaling, lightweight API routes

### **Product Risks**

- Users want deeper insights than a summary
  → Future: add structured breakdowns and comparisons

---
