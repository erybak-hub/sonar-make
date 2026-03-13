import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { Finding } from './supabase';

export interface AnalysisResult {
  score: number;
  summary: string;
  findings: Finding[];
}

interface ScenarioInput {
  name: string;
  isActive: boolean;
  blueprint: Record<string, unknown>;
  executionSummary?: string;
}

type AIProvider = 'gemini' | 'openai' | 'anthropic' | 'openrouter';

export const MAKE_REFERENCE = `## Make.com Platform Reference

### Blueprint Structure
A Make.com blueprint is the JSON representation of a scenario:
{
  "name": "Scenario Name",
  "flow": [
    {
      "id": 1,
      "module": "app:ModuleName",
      "version": 1,
      "parameters": { "connection": 12345 },
      "mapper": { "field": "value" },
      "metadata": { "designer": { "x": 0, "y": 0 } }
    }
  ],
  "metadata": { "version": 1, "scenario": { "roundtrips": 1, "maxErrors": 3, "autoCommit": true } }
}

### Module Types
| Type | Pattern | Example |
| Trigger | app:TriggerName | google-sheets:watchRows |
| Action | app:ActionName | slack:createMessage |
| Search | app:SearchName | airtable:searchRecords |
| Aggregator | builtin:BasicAggregator | Combine multiple items into one |
| Router | builtin:BasicRouter | Conditional branching |
| Iterator | builtin:BasicIterator | Loop through arrays |

### Router with Filters
Routers use "routes" array. Each route can have a "filter" with conditions:
{ "filter": { "name": "High priority", "conditions": [[{ "a": "{{1.priority}}", "b": "high", "o": "text:equal" }]] } }
A route without filter acts as the fallback/else branch.

### Common Patterns
1. Webhook → Process → Respond: Custom Webhook trigger → transform → Webhook Response module
2. Scheduled Polling → Batch: Scheduled trigger → fetch records → Iterator → upsert → Error handler → Slack notification
3. Error Handling Route: [Action] has an error handler route that branches to [Error Handler] → [Alert] → [Log]

### Error Handler Types
- Resume: continue with a default value
- Commit: save partial results, then stop
- Rollback: undo all operations in this execution
- Break: retry the entire scenario later
- Ignore: silently skip the error

### Critical Gotchas
1. Operations vs Executions: Make charges per operation (each module run = 1 op). A 5-module scenario processing 100 items = 500 operations.
2. 15-minute minimum interval: Scheduled scenarios can't run more frequently on free plan.
3. Data store limits: Free plan = 1 data store, 1MB. Design accordingly.
4. Connection expiry: OAuth connections expire. Error handlers should notify on auth failures.
5. Blueprint version mismatch: When updating via API, GET current blueprint first to avoid overwriting.
6. Array aggregation required: Before sending data to single-record modules, aggregate array items first.
7. Make Code sandbox: JavaScript runs in sandbox — no require(), no fetch(). Use HTTP modules for external calls.`;

function buildPrompt(input: ScenarioInput): string {
  const blueprintJson = JSON.stringify(input.blueprint, null, 2);
  const executionSummary = input.executionSummary || 'No execution history available.';

  return `You are a Make.com scenario optimization expert. Analyze the following scenario blueprint and provide a structured quality assessment.

## Scenario: "${input.name}"
## Active: ${input.isActive}
## Blueprint:
${blueprintJson}

## Execution History:
${executionSummary}

${MAKE_REFERENCE}

## Analysis Instructions
Analyze this scenario across 5 categories:
1. Error Handling — missing error handlers, no retry logic, no fallback paths
2. Performance — unnecessary modules, filter placement, data volume optimization
3. Security — webhook authentication, hardcoded values, input validation
4. Best Practices — naming, documentation, scenario organization
5. Reliability — single points of failure, monitoring, dead letter handling

## Make.com Expert Checklist (use these rules to guide your analysis)

### Error Handling Rules
- Every HTTP/API module MUST have an error handler route connected
- Make error handler types: Resume (continue with default), Commit (save partial), Rollback (undo all), Break (retry later), Ignore (skip) — check if the chosen type is appropriate for each module
- Routers SHOULD have a fallback/else branch for unmatched conditions
- OAuth connections can expire — scenarios need auth failure notification handlers
- Webhook scenarios MUST have a Webhook Response module on ALL execution paths (including error paths)

### Performance Rules
- Operations counting: each module execution = 1 operation. A 5-module scenario processing 100 items = 500 operations — flag high-operation scenarios
- Place filters BEFORE expensive API/HTTP modules to reduce wasted operations
- Array aggregation is REQUIRED before sending data to single-record modules (e.g., Slack message, email)
- Scenarios with more than 20 modules should use sub-scenarios for maintainability
- Prefer batch processing over frequent polling (15-min minimum interval on free plan)

### Security Rules
- No hardcoded API keys, tokens, or passwords in module mapper/parameter fields
- Webhook endpoints should validate incoming data structure (check required fields exist)
- Sensitive data should use Make's credential store (connection references), not inline values

### Best Practices Rules
- Module names should be descriptive (not default "HTTP 1", "Router 2", "Google Sheets 3")
- Blueprint should have clear flow — no orphan/disconnected modules
- JavaScript in Make Code module runs in sandbox — no require(), no fetch(), no external imports
- Data store usage: check plan limits (free plan = 1 data store, 1MB max)

### Reliability Rules
- Every Iterator module needs a corresponding Aggregator to collect results
- Idempotency: can the scenario safely re-run without creating duplicate records?
- Large data payloads should be passed via URLs/references, not inline in the workflow
- Check maxErrors in scenario metadata (default: 3) — is it appropriate for the use case?
- Single points of failure: if the only trigger is a webhook, what happens during downtime?

Return a JSON object with score (0-100), summary (one sentence), and findings array.
Each finding must have:
- severity: "critical"|"warning"|"info"
- category: "error_handling"|"performance"|"security"|"best_practices"|"reliability"
- title: short title of the issue
- description: detailed explanation
- recommendation: specific actionable fix
- affected_modules: array of module names from the blueprint
- impact: "low"|"medium"|"high" — how much this affects the scenario's reliability/performance
- break_risk: "unlikely"|"possible"|"review_needed" — likelihood that fixing this could break the scenario

For break_risk: "unlikely" = safe config/naming changes, "possible" = logic changes that need testing, "review_needed" = structural changes to data flow or error handling.
Be specific — reference actual module names from the blueprint.
Return ONLY valid JSON, no markdown wrapper.`;
}

function calculateScore(findings: Finding[]): number {
  const penalties = findings.reduce((sum, f) => {
    if (f.severity === 'critical') return sum + 15;
    if (f.severity === 'warning') return sum + 5;
    return sum + 1;
  }, 0);
  return Math.max(0, Math.min(100, 100 - penalties));
}

function parseAIResponse(raw: string): AnalysisResult {
  let parsed: AnalysisResult;

  try {
    parsed = JSON.parse(raw);
  } catch {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return fallbackResult(`AI returned non-JSON response: ${raw.slice(0, 200)}`);
    }
    try {
      parsed = JSON.parse(jsonMatch[0]);
    } catch {
      return fallbackResult(`Failed to extract JSON from AI response: ${raw.slice(0, 200)}`);
    }
  }

  if (!Array.isArray(parsed.findings)) {
    return fallbackResult('AI response missing findings array');
  }

  const score = calculateScore(parsed.findings);

  return {
    score,
    summary: parsed.summary || 'Analysis completed.',
    findings: parsed.findings,
  };
}

function fallbackResult(error: string): AnalysisResult {
  return {
    score: 50,
    summary: 'Analysis completed with limited results due to AI processing error.',
    findings: [
      {
        severity: 'info',
        category: 'best_practices',
        title: 'AI Analysis Error',
        description: error,
        recommendation: 'Try re-running the analysis or switching AI provider.',
        affected_modules: [],
        impact: 'low',
        break_risk: 'unlikely',
      },
    ],
  };
}

async function analyzeWithGemini(prompt: string): Promise<string> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) throw new Error('AI_API_KEY is not set');

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: process.env.AI_MODEL || 'gemini-2.5-flash',
    generationConfig: {
      maxOutputTokens: 65536,
    },
  });

  const result = await model.generateContent(prompt);
  const response = result.response;
  return response.text();
}

async function analyzeWithOpenAI(prompt: string): Promise<string> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) throw new Error('AI_API_KEY is not set');

  const client = new OpenAI({ apiKey });
  const response = await client.chat.completions.create({
    model: process.env.AI_MODEL || 'gpt-4o',
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
  });

  return response.choices[0]?.message?.content || '';
}

async function analyzeWithAnthropic(prompt: string): Promise<string> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) throw new Error('AI_API_KEY is not set');

  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: process.env.AI_MODEL || 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    messages: [{ role: 'user', content: prompt }],
  });

  const textBlock = response.content.find((block) => block.type === 'text');
  return textBlock ? textBlock.text : '';
}

async function analyzeWithOpenRouter(prompt: string): Promise<string> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) throw new Error('AI_API_KEY is not set');

  const client = new OpenAI({
    apiKey,
    baseURL: 'https://openrouter.ai/api/v1',
  });

  const response = await client.chat.completions.create({
    model: process.env.AI_MODEL || 'google/gemini-2.5-flash',
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
  });

  return response.choices[0]?.message?.content || '';
}

const providers: Record<AIProvider, (prompt: string) => Promise<string>> = {
  gemini: analyzeWithGemini,
  openai: analyzeWithOpenAI,
  anthropic: analyzeWithAnthropic,
  openrouter: analyzeWithOpenRouter,
};

export async function callAI(prompt: string): Promise<string> {
  const provider = (process.env.AI_PROVIDER || 'gemini') as AIProvider;
  const handler = providers[provider];
  if (!handler) {
    throw new Error(`Unknown AI provider: ${provider}. Supported: ${Object.keys(providers).join(', ')}`);
  }
  return handler(prompt);
}

export async function analyzeScenario(input: ScenarioInput): Promise<AnalysisResult> {
  const prompt = buildPrompt(input);

  try {
    const raw = await callAI(prompt);
    return parseAIResponse(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return fallbackResult(`AI provider error: ${message}`);
  }
}
