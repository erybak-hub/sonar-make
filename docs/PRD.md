# PRD: SONAR — AI-Powered Scenario Analysis for Make.com

**SONAR Native AI Review**

**Date**: March 2026 | **Status**: Prototype
**Positioning**: Feature prototype for Make.com platform
**Built with**: Next.js + Supabase + Gemini API

---

## 1. Context & Problem

### Why This Product

Competitive analysis of Make vs. Zapier, n8n, and Power Automate reveals a critical AI-related gap: Make lacks AI-powered scenario analysis and governance tools, while n8n ships 70+ AI nodes, native RAG, and agentic workflows.

Make already has **Maia** — an AI assistant that helps **build** new scenarios from natural language. But once scenarios are built and running, there's no AI tool to answer: *"Are my scenarios healthy? What should I fix?"*

This is the natural **next step after Maia** in Make's AI strategy:

| Stage | Tool | What it does |
|-------|------|-------------|
| **Build** | Maia | "Create a scenario that classifies emails and routes to Slack" |
| **Optimize** | **SONAR** | "Analyze my scenarios — which ones are fragile? What should I fix?" |

Analogy: **Maia is GitHub Copilot** (writes code). **SONAR is SonarQube** (analyzes code quality). Both are essential — they serve different stages of the automation lifecycle.

### Evidence of the Problem

- **Community demand**: Make Community forum has hundreds of posts requesting scenario optimization help, with users paying consultants $50-100/hr for manual audits
- **No automated quality assessment**: Make has execution logs and error counts, but no proactive AI analysis of blueprint structure
- **Competitive pressure**: n8n's AI-first positioning (70+ AI nodes, $2.5B valuation) attracts power users who outgrow Make's tooling
- **AI Gateway alignment**: Make's vision of secure AI middleware connecting AI to 1,500+ business systems. SONAR demonstrates this — AI analyzing business logic through Make's own API

### What Exists Today in Make

| Feature | What it does | Gap |
|---------|-------------|-----|
| **Maia** (early access) | Builds new scenarios from NL | Doesn't analyze existing scenarios |
| **Reasoning Panel** | Shows AI Agent decision-making in real-time | Only for AI Agent scenarios, not general debugging |
| **Scenario Run Replay** | Re-runs scenarios with historical data | Reactive (after errors), not proactive |
| **Execution Logs** | Shows success/error per execution | Raw data, no AI interpretation or recommendations |
| **Error Handlers** | Manual error routes in scenarios | Must be configured by user — no guidance on what's missing |

**None of these provide**: health scoring, anti-pattern detection, optimization recommendations, or cross-scenario analysis.

---

## 2. Target Users

| Persona | Profile | Job to Be Done | How They Find Value |
|---------|---------|----------------|---------------------|
| **Power User** | 20+ scenarios, SMB ops/marketing | "Which of my scenarios are fragile?" | Sees health scores, fixes critical issues first |
| **Agency / Consultant** | Manages multiple Make accounts | "Audit client scenarios fast, show what to fix" | Exports analysis as report for client |
| **Make PM (internal)** | Evaluating AI feature roadmap | "What would an AI optimization layer look like?" | This prototype demonstrates the UX and value |

### Primary Persona

**Power User** — Tested with 25+ real production scenarios to validate against authentic problems and real recommendations, not contrived test data.

---

## 3. Solution: SONAR

A web application that connects to a Make.com account via API, pulls scenario blueprints and execution history, and uses AI to analyze quality, detect anti-patterns, and recommend improvements.

### Core Features (MVP)

| # | Feature | User Story | Priority |
|---|---------|-----------|----------|
| 1 | **Scenario Sync** | "I connect my Make account and see all my scenarios at a glance" | P0 |
| 2 | **AI Health Analysis** | "I click 'Analyze' and AI tells me what's wrong and how to fix it" | P0 |
| 3 | **Health Score (0-100)** | "I instantly see which scenarios need attention" | P0 |
| 4 | **Findings Dashboard** | "I see issues grouped by severity: critical → warning → info" | P0 |
| 5 | **Analysis History** | "I can track if my score improved after fixing issues" | P1 |
| 6 | **Re-analyze** | "After fixing something, I re-run analysis and see the improvement" | P1 |
| 7 | **Auto-Fix** | "I click 'Create Optimized Copy' and get a fixed scenario in Make.com" | P1 |

### Out of Scope (MVP)

- Multi-account / multi-org support
- User authentication (single-user demo)
- Real-time monitoring / alerting
- Scenario comparison (diff between versions)

---

## 4. AI Analysis Framework

The AI analyzes each scenario across 5 dimensions:

| Category | What AI checks | Example finding |
|----------|---------------|-----------------|
| **Error Handling** | Missing error handlers, no retry, no fallback routes | "Module 'HTTP Request' has no error handler — if the API is down, the entire scenario fails. Add a fallback route with notification." |
| **Performance** | Unnecessary modules, filter placement, data volume | "Filter is placed after the Iterator — processing 500 items when only ~20 match. Move filter before Iterator to save ~480 operations per run." |
| **Security** | Missing webhook auth, hardcoded values | "Webhook has no IP restriction or token validation. Any external request can trigger this scenario." |
| **Best Practices** | Naming, documentation, organization | "Scenario named 'New Scenario (1)' — rename to describe what it does for maintainability." |
| **Reliability** | Single points of failure, missing monitoring | "If the OpenAI module fails, the scenario stops silently. Add error route with Slack notification to alert your team." |

### Scoring Logic

```
score = 100 - (critical_count × 15) - (warning_count × 5) - (info_count × 1)
score = max(0, min(100, score))
```

- **90-100**: Healthy (green)
- **70-89**: Needs attention (yellow)
- **0-69**: At risk (red)

---

## 5. User Journey

```
[Connect] → [Sync] → [Browse] → [Analyze] → [Review] → [Fix] → [Re-analyze]
    │           │          │          │           │          │          │
    ▼           ▼          ▼          ▼           ▼          ▼          ▼
 Enter Make   See all   Click a   AI runs    Read       Fix in    Click
 API token   scenarios  scenario  analysis   findings   Make UI  "Re-analyze"
             + status             (10-15s)   + recs              → new score
```

**Happy path (~2 minutes):**
1. Open app → scenarios synced from Make.com
2. See dashboard with health scores — notice a scenario at 45/100
3. Click → see 2 critical, 1 warning, 1 info finding
4. Read recommendations → go to Make UI → add error handler
5. Come back → click "Re-analyze" → score improves to 72/100

---

## 6. Technical Architecture

```text
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  Next.js UI     │────▶│  API Routes      │────▶│  Make.com API   │
│  (Dashboard)    │     │  /api/scenarios   │     │  eu2.make.com   │
│                 │     │  /api/analyze     │     │  Token auth     │
└─────────────────┘     └────────┬─────────┘     └─────────────────┘
                                 │
                    ┌────────────┼────────────┐
                    │            │            │
              ┌─────▼─────┐ ┌───▼───────┐ ┌──▼──────────┐
              │ Supabase  │ │ Gemini    │ │ Supabase    │
              │ scenarios │ │ 2.5 Flash │ │ analyses    │
              │ (cache)   │ │ (free)    │ │ (results)   │
              └───────────┘ └───────────┘ └─────────────┘
```

### Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | Next.js 14 (App Router) + Tailwind + shadcn/ui | Fast to build, modern DX |
| Backend | Next.js API Routes (serverless) | Single project, no separate backend |
| Database | Supabase (PostgreSQL) | Free tier, RLS, real-time subscriptions |
| AI | **Any LLM** via unified adapter (OpenAI, Gemini, Claude, DeepSeek, etc.) | Provider-agnostic — user chooses their model |
| Deploy | Vercel | Free, native Next.js integration |

### Universal AI Provider (Key Design Decision)

SONAR is **model-agnostic** — it works with any LLM that supports chat completions. The user configures their preferred provider via environment variables:

```
AI_PROVIDER=gemini          # gemini | openai | anthropic | openrouter
AI_API_KEY=your_key_here
AI_MODEL=gemini-2.5-flash   # any model supported by the provider
```

**Supported providers:**

| Provider | Example Models | API Format |
|----------|---------------|------------|
| **Google Gemini** | gemini-2.5-flash, gemini-2.5-pro-exp | Gemini SDK |
| **OpenAI** | gpt-4o, gpt-4o-mini | OpenAI SDK |
| **Anthropic** | claude-sonnet-4-6, claude-haiku-4-5 | Anthropic SDK |
| **OpenRouter** | any model (DeepSeek, Llama, Mistral, Qwen...) | OpenAI-compatible |

**Implementation**: A single `analyzeScenario()` function with a provider adapter pattern. Adding a new provider = adding one adapter file (~30 lines).

**Why this matters for Make**: This aligns with Make's connector philosophy — connect to any service, don't lock users in. Same principle applies to AI: use whatever LLM fits your budget, compliance, or performance needs.

### Make.com API Endpoints

| Endpoint | Purpose |
|----------|---------|
| `GET /v2/scenarios?teamId={id}` | List all scenarios |
| `GET /v2/scenarios/{id}/blueprint` | Get blueprint (modules, connections, flow) |
| `GET /v2/scenarios/{id}/logs` | Execution history (success/error rates) |

Auth: `Token {api_token}` header.

---

## 7. Database Schema (Supabase)

```sql
-- Cached scenarios from Make API
CREATE TABLE scenarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  make_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  team_id TEXT,
  is_active BOOLEAN DEFAULT FALSE,
  module_count INT,
  blueprint JSONB,
  last_synced_at TIMESTAMPTZ DEFAULT NOW()
);

-- AI analysis results (one-to-many: scenario → analyses)
CREATE TABLE analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scenario_id UUID REFERENCES scenarios(id) ON DELETE CASCADE,
  findings JSONB NOT NULL,
  score INT CHECK (score >= 0 AND score <= 100),
  model TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Execution summary (aggregated from Make logs)
CREATE TABLE execution_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scenario_id UUID REFERENCES scenarios(id) ON DELETE CASCADE,
  total_executions INT,
  success_count INT,
  error_count INT,
  avg_duration_ms INT,
  period_start TIMESTAMPTZ,
  period_end TIMESTAMPTZ,
  synced_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 8. AI Prompt Design

```text
You are a Make.com scenario optimization expert. Analyze the following scenario
blueprint and provide a structured quality assessment.

## Scenario: "{scenario_name}"
## Active: {is_active}
## Blueprint:
{blueprint_json}

## Execution History (if available):
{execution_summary}

## Analysis Instructions

Analyze this scenario across 5 categories:
1. Error Handling — missing error handlers, no retry logic, no fallback paths
2. Performance — unnecessary modules, filter placement, data volume optimization
3. Security — webhook authentication, hardcoded values, input validation
4. Best Practices — naming, documentation, scenario organization
5. Reliability — single points of failure, monitoring, dead letter handling

Return a JSON object:
{
  "score": <0-100>,
  "summary": "<one sentence overall assessment>",
  "findings": [
    {
      "severity": "critical" | "warning" | "info",
      "category": "error_handling" | "performance" | "security" | "best_practices" | "reliability",
      "title": "<short issue title>",
      "description": "<what the problem is>",
      "recommendation": "<specific, actionable fix>",
      "affected_modules": ["<module names from blueprint>"]
    }
  ]
}

Be specific — reference actual module names from the blueprint.
Return ONLY valid JSON, no markdown wrapper.
```

---

## 9. Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| **Make API rate limits** | Can't sync all scenarios | Cache blueprints in Supabase, sync once |
| **Gemini free tier limits** (2-15 RPM) | Slow analysis if many scenarios | Analyze one at a time, show loading state |
| **Blueprint too large for context** | Gemini truncates, misses modules | Summarize large blueprints before sending |
| **AI hallucinations** | Recommends non-existent features | Validate module names against blueprint |
| **Sensitive data in blueprints** | API keys/credentials visible | Strip credential fields before sending to AI |

---

## 10. Assumptions to Validate

| # | Assumption | How to validate | Status |
|---|-----------|----------------|--------|
| 1 | Make API returns blueprint structure with enough detail for AI analysis | Test with real scenario | Validated |
| 2 | Gemini free tier is sufficient for analyzing 25+ scenarios | Test rate limits during build | Validated |
| 3 | AI can give actionable, specific recommendations (not generic advice) | Review first analysis output | Validated |
| 4 | Health score correlates meaningfully with scenario quality | Compare scores of known-good vs known-bad scenarios | Validated |

---

## 11. Success Metrics

### For Demo (MVP)

| Metric | Target | Measurement |
|--------|--------|-------------|
| Scenarios load from Make API | All scenarios visible | Manual verification |
| AI analysis returns structured results | Valid JSON with specific findings | Check output format |
| Health score is meaningful | Known-fragile scenarios score lower | Compare 3+ scenarios |
| Demo flow time | Sync → Analyze → View < 2 minutes | Time during video |
| Data persists in Supabase | Analysis results survive page reload | Refresh and check |

### For Production (future)

| Metric | Target |
|--------|--------|
| Scenario health improvement | Users who act on recommendations improve score by 20+ points |
| Adoption | 30% of Pro/Teams users run analysis monthly |
| Operations saved | Avg 15% reduction in wasted operations per optimized scenario |

---

## 12. Competitive Context

| Finding | How SONAR Addresses It |
|---------|-------------------------------------|
| No AI-powered debugging/governance in Make | Direct prototype of this missing capability |
| AI Gateway vision | AI analyzing business logic through Make's API — the "secure middleware" concept |
| n8n competitive threat (70+ AI nodes) | Shows Make can compete with AI-powered tooling |
| Intent-driven automation | Demonstrates AI applied to the optimization stage of automation lifecycle |

---

## 13. Timeline

| Hour | Deliverable |
|------|------------|
| **1** | Project setup, Supabase schema, Make API integration |
| **2** | AI analysis engine (Gemini prompt + structured output + Supabase storage) |
| **3** | Dashboard UI (scenario cards, analysis view, health badges) |
| **4** | Polish, deploy to Vercel + GitHub, record demo video |
