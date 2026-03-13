# SONAR — Scenario Optimizer Native AI Review

> AI-powered scenario analysis for Make.com — the next step after Maia

SONAR analyzes existing Make.com scenarios across 5 categories (error handling, performance, security, best practices, reliability) and provides actionable recommendations with impact assessment.

## Key Features

- **AI-Powered Analysis** — Gemini analyzes scenario blueprints using Make.com-specific knowledge (module types, error handler patterns, 7 platform gotchas)
- **Health Scoring** — 0-100 score per scenario: `100 - (critical×15) - (warning×5) - (info×1)`
- **Impact Assessment** — Each finding includes impact level (Low/Medium/High) and break risk (Unlikely/Possible/Review Needed)
- **Auto-Fix Engine** — AI generates corrected blueprints and creates optimized copies via Make.com API
- **Make.com Integration** — Syncs 25+ live scenarios via REST API, direct "Open in Make.com" links
- **Export & Safety** — Export findings as Markdown, read-only analysis (never modifies original scenarios)
- **Universal AI Adapter** — Switch between Gemini, OpenAI, Claude, or OpenRouter via environment variables

## Architecture

```
Next.js App Router → API Routes → Make.com REST API
                         ↓
                    Supabase (cache + analysis history)
                         ↓
                    Gemini AI (analysis engine)
```

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Frontend | Next.js 16, React 19, Tailwind CSS |
| Database | Supabase (PostgreSQL + Row Level Security) |
| AI | Gemini 2.5 Flash (free tier) via universal adapter |
| Integration | Make.com REST API v2 |
| Deployment | Vercel |

## Quick Start

```bash
git clone https://github.com/erybak-hub/sonar-make.git
cd sonar-make
npm install
cp .env.example .env.local  # Fill in your credentials
npm run dev                  # http://localhost:3000
```

## Environment Variables

Create `.env.local` with:

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_MAKE_ORG_ID=your_make_org_id
MAKE_API_BASE=https://eu2.make.com/api/v2
MAKE_API_TOKEN=your_make_api_token
MAKE_TEAM_ID=your_team_id
AI_PROVIDER=gemini
AI_API_KEY=your_gemini_api_key
AI_MODEL=gemini-2.5-flash
```

## Product Context

Make.com has **Maia** — an AI assistant that helps users *build* new scenarios from natural language. But once scenarios are live, there's no tool to answer: *"Are my scenarios healthy? What should I fix?"*

**SONAR fills this gap.** Maia helps users *build* → SONAR helps users *optimize*. Together, they form a complete AI strategy — analogous to GitHub Copilot (build) + SonarQube (analyze).

## Analysis Categories

1. **Error Handling** — Missing error handlers, no retry logic, no fallback paths
2. **Performance** — Filter placement, operations count, sub-scenario opportunities
3. **Security** — Hardcoded credentials, webhook validation, input sanitization
4. **Best Practices** — Module naming, orphan modules, sandbox limitations
5. **Reliability** — Iterator/Aggregator pairing, idempotency, data size management

## Documentation

- [Product Requirements Document](docs/PRD.md) — Full PRD with analysis framework, architecture, and metrics

---
