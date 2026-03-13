const MAKE_API_BASE = process.env.MAKE_API_BASE || 'https://eu2.make.com/api/v2';
const MAKE_API_TOKEN = process.env.MAKE_API_TOKEN || '';
const MAKE_TEAM_ID = process.env.MAKE_TEAM_ID || '';

function headers() {
  return {
    'Authorization': `Token ${MAKE_API_TOKEN}`,
    'Content-Type': 'application/json',
  };
}

export interface MakeScenario {
  id: number;
  name: string;
  teamId: number;
  isActive: boolean;
  isPaused: boolean;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MakeBlueprint {
  flow: Array<{
    id: number;
    module: string;
    version: number;
    mapper?: Record<string, unknown>;
    metadata?: {
      designer?: {
        x: number;
        y: number;
      };
      expect?: Array<{
        name: string;
        type: string;
        label: string;
      }>;
    };
    routes?: Array<{
      flow: Array<Record<string, unknown>>;
    }>;
  }>;
  name: string;
  metadata?: Record<string, unknown>;
}

export async function listScenarios(): Promise<MakeScenario[]> {
  const url = `${MAKE_API_BASE}/scenarios?teamId=${MAKE_TEAM_ID}`;
  const res = await fetch(url, { headers: headers() });

  if (!res.ok) {
    throw new Error(`Make API error: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  return data.scenarios || [];
}

export async function getScenarioBlueprint(scenarioId: number): Promise<MakeBlueprint | null> {
  const url = `${MAKE_API_BASE}/scenarios/${scenarioId}/blueprint`;
  const res = await fetch(url, { headers: headers() });

  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`Make API error: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  return data.response?.blueprint || data.blueprint || null;
}

export async function getScenarioLogs(scenarioId: number): Promise<{
  total: number;
  success: number;
  error: number;
}> {
  const url = `${MAKE_API_BASE}/scenarios/${scenarioId}/logs`;
  const res = await fetch(url, { headers: headers() });

  if (!res.ok) {
    return { total: 0, success: 0, error: 0 };
  }

  const data = await res.json();
  const logs = data.scenarioLogs || [];

  let success = 0;
  let error = 0;
  for (const log of logs) {
    if (log.status === 1) success++;
    else error++;
  }

  return { total: logs.length, success, error };
}

export async function createScenario(
  name: string,
  blueprint: Record<string, unknown>,
  teamId?: string
): Promise<{ id: number; name: string }> {
  const url = `${MAKE_API_BASE}/scenarios`;
  const res = await fetch(url, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      teamId: parseInt(teamId || MAKE_TEAM_ID),
      blueprint: JSON.stringify({ ...blueprint, name }),
      scheduling: JSON.stringify({ type: 'indefinitely', interval: 900 }),
    }),
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Make API create error: ${res.status} — ${errBody}`);
  }
  const data = await res.json();
  return { id: data.scenario.id, name: data.scenario.name };
}

export function countModules(blueprint: MakeBlueprint | null): number {
  if (!blueprint?.flow) return 0;

  let count = 0;
  function countFlow(flow: Array<Record<string, unknown>>) {
    for (const node of flow) {
      count++;
      if (node.routes && Array.isArray(node.routes)) {
        for (const route of node.routes as Array<{ flow?: Array<Record<string, unknown>> }>) {
          if (route.flow) countFlow(route.flow);
        }
      }
    }
  }

  countFlow(blueprint.flow as Array<Record<string, unknown>>);
  return count;
}
