import { callAI, MAKE_REFERENCE } from './ai-analyzer';
import { Finding } from './supabase';

export interface ChangeDescription {
  moduleId: number | null;
  moduleName: string;
  action: 'added' | 'modified' | 'removed' | 'restructured';
  description: string;
  findingTitle: string;
}

export interface FixResult {
  fixedBlueprint: Record<string, unknown>;
  changes: ChangeDescription[];
  summary: string;
}

function buildFixPrompt(input: {
  name: string;
  blueprint: Record<string, unknown>;
  findings: Finding[];
}): string {
  const blueprintJson = JSON.stringify(input.blueprint, null, 2);
  const findingsJson = JSON.stringify(
    input.findings.map((f) => ({
      severity: f.severity,
      category: f.category,
      title: f.title,
      description: f.description,
      recommendation: f.recommendation,
      affected_modules: f.affected_modules,
    })),
    null,
    2
  );

  return `You are a Make.com blueprint correction engine. You receive a scenario blueprint and a list of findings (issues). Your job is to generate a CORRECTED blueprint that fixes all identified issues.

${MAKE_REFERENCE}

## Rules
1. Return the COMPLETE corrected blueprint as valid JSON — not a partial diff.
2. Preserve ALL module IDs, connection IDs (parameters.connection), and designer positions (metadata.designer).
3. Preserve webhook/trigger configuration exactly — the same webhook URL must work.
4. Only make changes that directly address the findings listed below.
5. Do NOT remove modules unless the finding explicitly says to.
6. For error handlers: add an "onerror" array to the module. Each item is a flat module object with ONLY these properties: "module" (e.g. "builtin:Break"), "version" (1), "mapper" (e.g. {"count":"3","retry":true,"interval":"15"}), "metadata" (with expect+designer), "parameters" ({}). Example:
   "onerror": [{"id":900,"module":"builtin:Break","version":1,"mapper":{"count":"3","retry":true,"interval":"15"},"metadata":{"expect":[{"name":"retry","type":"boolean","label":"Automatically complete execution","required":true},{"name":"count","type":"uinteger","label":"Number of attempts","required":true},{"name":"interval","type":"uinteger","label":"Interval between attempts","required":true}],"designer":{"x":0,"y":0}},"parameters":{}}]
   Each onerror item MUST have a unique "id" (integer). Use IDs starting from 900 to avoid collisions. Do NOT add "route", "routes", "flow", or "type" properties to onerror items — Make.com rejects them.
7. For naming: update the module's metadata to include a descriptive "name" field.
8. For filters: add or reorder filter conditions on router routes.
9. For missing aggregators: add builtin:BasicAggregator after iterators.
10. NEVER add "routes" to non-router modules. Only "builtin:BasicRouter" modules can have "routes". HTTP, webhook, iterator, aggregator, and all other modules must NOT have "routes".
11. Do NOT add new modules that weren't in the original blueprint. Only modify existing modules (add onerror, rename, fix mapper values). If a webhook response is needed, the correct module name is "gateway:WebhookRespond" (NOT "gateway:WebHookResponse").
12. Use ONLY module names that appear in the original blueprint. Do not invent new module names.
13. The blueprint must have ONLY these top-level properties: "name", "flow", "metadata". Do NOT put "scenario", "scheduling", or other properties at the blueprint top level. The scenario config belongs inside "metadata.scenario", not at the root.

## Current Blueprint for "${input.name}":
${blueprintJson}

## Findings to Fix:
${findingsJson}

## Response Format (JSON only, no markdown wrapper):
{
  "fixedBlueprint": { ... the complete corrected blueprint with all fixes applied ... },
  "changes": [
    {
      "moduleId": 3,
      "moduleName": "HTTP Request",
      "action": "modified",
      "description": "Added error handler route with Break type for automatic retry on failure",
      "findingTitle": "Missing error handler on HTTP module"
    }
  ],
  "summary": "Fixed N issues: [brief list of what changed]"
}

Return ONLY valid JSON. No markdown code blocks, no explanation text outside the JSON.`;
}

function parseFixResponse(raw: string): FixResult {
  let parsed: FixResult;

  // Strip markdown code fences if present
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
  }

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error(`AI returned non-JSON response: ${cleaned.slice(0, 200)}`);
    }
    try {
      parsed = JSON.parse(jsonMatch[0]);
    } catch {
      throw new Error(`Failed to extract JSON from AI response: ${cleaned.slice(0, 200)}`);
    }
  }

  if (!parsed.fixedBlueprint || typeof parsed.fixedBlueprint !== 'object') {
    // AI might return the blueprint directly without the expected wrapper
    const obj = parsed as unknown as Record<string, unknown>;
    if (obj.flow && Array.isArray(obj.flow)) {
      console.log('[fix] AI returned unwrapped blueprint — wrapping it');
      return {
        fixedBlueprint: obj as Record<string, unknown>,
        changes: Array.isArray(obj.changes) ? obj.changes as ChangeDescription[] : [],
        summary: typeof obj.summary === 'string' ? obj.summary : 'Applied fixes',
      };
    }
    console.error('[fix] AI response structure:', Object.keys(obj).join(', '));
    throw new Error(`AI response missing fixedBlueprint object (keys: ${Object.keys(obj).join(', ')})`);
  }

  if (!Array.isArray(parsed.changes)) {
    parsed.changes = [];
  }

  if (!parsed.summary) {
    parsed.summary = `Applied ${parsed.changes.length} fix${parsed.changes.length !== 1 ? 'es' : ''}`;
  }

  return parsed;
}

// Make.com has 4 distinct schema levels, each with different allowed properties.
// Blueprint (top level):
const BLUEPRINT_ALLOWED_KEYS = new Set(['name', 'flow', 'metadata']);
// Flow modules (in flow[] or routes[].flow[]):
const FLOW_MODULE_ALLOWED_KEYS = new Set([
  'id', 'module', 'version', 'mapper', 'metadata', 'parameters',
  'routes', 'onerror', 'flags',
]);
// Route objects (inside router's routes[]):
const ROUTE_OBJECT_ALLOWED_KEYS = new Set(['flow', 'filter', 'label']);
// Onerror handler items:
const ONERROR_ALLOWED_KEYS = new Set(['id', 'module', 'version', 'mapper', 'metadata', 'parameters']);

// Common AI module name hallucinations → correct names
const MODULE_NAME_FIXES: Record<string, string> = {
  'gateway:WebHookResponse': 'gateway:WebhookRespond',
  'gateway:webhookResponse': 'gateway:WebhookRespond',
  'gateway:WebhookResponse': 'gateway:WebhookRespond',
};

// Sanitize a single flow module (used in flow[] and routes[].flow[])
function sanitizeFlowModule(record: Record<string, unknown>): Record<string, unknown> {
  // Fix hallucinated module names
  if (typeof record.module === 'string' && MODULE_NAME_FIXES[record.module]) {
    record.module = MODULE_NAME_FIXES[record.module];
  }

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    // Whitelist: strip unknown top-level properties
    if (!FLOW_MODULE_ALLOWED_KEYS.has(key)) continue;
    // Strip "routes" from non-router modules
    if (key === 'routes' && record.module !== 'builtin:BasicRouter') continue;

    if (key === 'routes' && Array.isArray(value)) {
      // Sanitize each route object inside the router
      result[key] = value.map((route: unknown) => {
        if (route && typeof route === 'object') {
          return sanitizeRouteObject(route as Record<string, unknown>);
        }
        return route;
      });
    } else if (key === 'onerror' && Array.isArray(value)) {
      // Sanitize each onerror handler
      result[key] = value.map((handler: unknown, idx: number) => {
        if (handler && typeof handler === 'object') {
          const h = handler as Record<string, unknown>;
          const clean: Record<string, unknown> = {};
          for (const [hKey, hValue] of Object.entries(h)) {
            if (ONERROR_ALLOWED_KEYS.has(hKey)) {
              clean[hKey] = hKey === 'metadata' || hKey === 'mapper'
                ? sanitizeGeneric(hValue) : hValue;
            }
          }
          if (clean.id === undefined || clean.id === null) {
            clean.id = 900 + idx;
          }
          return clean;
        }
        return handler;
      });
    } else {
      result[key] = sanitizeGeneric(value);
    }
  }
  return result;
}

// Sanitize a route object (inside router's routes[])
function sanitizeRouteObject(record: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (!ROUTE_OBJECT_ALLOWED_KEYS.has(key)) continue;

    if (key === 'flow' && Array.isArray(value)) {
      // Recurse into the route's flow modules
      result[key] = value.map((mod: unknown) => {
        if (mod && typeof mod === 'object' && typeof (mod as Record<string, unknown>).module === 'string') {
          return sanitizeFlowModule(mod as Record<string, unknown>);
        }
        return sanitizeGeneric(mod);
      });
    } else {
      result[key] = sanitizeGeneric(value);
    }
  }
  return result;
}

// Generic recursive sanitization for nested objects (mapper, metadata, etc.)
// No whitelist filtering — just recurse to fix module names if nested
function sanitizeGeneric(obj: unknown): unknown {
  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeGeneric(item));
  }
  if (obj && typeof obj === 'object') {
    const record = obj as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(record)) {
      result[key] = sanitizeGeneric(value);
    }
    return result;
  }
  return obj;
}

// Entry point: sanitize the entire blueprint
function sanitizeBlueprint(blueprint: unknown): unknown {
  if (!blueprint || typeof blueprint !== 'object') return blueprint;
  const bp = blueprint as Record<string, unknown>;
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(bp)) {
    if (!BLUEPRINT_ALLOWED_KEYS.has(key)) continue;
    if (key === 'flow' && Array.isArray(value)) {
      result[key] = value.map((mod: unknown) => {
        if (mod && typeof mod === 'object' && typeof (mod as Record<string, unknown>).module === 'string') {
          return sanitizeFlowModule(mod as Record<string, unknown>);
        }
        return sanitizeGeneric(mod);
      });
    } else {
      result[key] = sanitizeGeneric(value);
    }
  }
  return result;
}

export async function generateFix(input: {
  name: string;
  blueprint: Record<string, unknown>;
  findings: Finding[];
}): Promise<FixResult> {
  const prompt = buildFixPrompt(input);
  const raw = await callAI(prompt);
  console.log(`[fix] AI response length: ${raw.length}, starts with: ${raw.slice(0, 100)}`);
  const result = parseFixResponse(raw);
  result.fixedBlueprint = sanitizeBlueprint(result.fixedBlueprint) as Record<string, unknown>;
  return result;
}
