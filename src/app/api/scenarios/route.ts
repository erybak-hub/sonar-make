import { NextResponse } from 'next/server';
import { listScenarios, getScenarioBlueprint, getScenarioLogs, countModules } from '@/lib/make-api';
import { supabase } from '@/lib/supabase';

export async function GET() {
  try {
    // 1. Fetch scenarios from Make.com API
    const makeScenarios = await listScenarios();

    // 2. For each scenario, fetch blueprint and logs, then upsert to Supabase
    for (const scenario of makeScenarios) {
      const [blueprint, logs] = await Promise.all([
        getScenarioBlueprint(scenario.id),
        getScenarioLogs(scenario.id),
      ]);

      const moduleCount = countModules(blueprint);

      const { data: upserted } = await supabase
        .from('scenarios')
        .upsert(
          {
            make_id: String(scenario.id),
            name: scenario.name,
            team_id: String(scenario.teamId),
            is_active: scenario.isActive,
            module_count: moduleCount,
            blueprint: blueprint as Record<string, unknown> | null,
            last_synced_at: new Date().toISOString(),
          },
          { onConflict: 'make_id' }
        )
        .select('id')
        .single();

      // Upsert execution logs if we have the scenario ID
      if (upserted) {
        await supabase
          .from('execution_logs')
          .upsert(
            {
              scenario_id: upserted.id,
              total_executions: logs.total,
              success_count: logs.success,
              error_count: logs.error,
              synced_at: new Date().toISOString(),
            },
            { onConflict: 'scenario_id' }
          );
      }
    }

    // 3. Return all scenarios from Supabase ordered by name, with latest analysis
    const { data: scenarios, error } = await supabase
      .from('scenarios')
      .select('*, analyses(id, score, created_at)')
      .order('name');

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Flatten: pick latest analysis score for each scenario
    const result = (scenarios || []).map((s: Record<string, unknown>) => {
      const analyses = (s.analyses as Array<{ id: string; score: number; created_at: string }>) || [];
      const latest = analyses.sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      return { ...s, analyses: undefined, latest_score: latest?.score ?? null };
    });

    return NextResponse.json({ scenarios: result });
  } catch (err) {
    // If Make API fails (rate limit, etc.), return cached data from Supabase
    const { data: cached } = await supabase
      .from('scenarios')
      .select('*')
      .order('name');

    if (cached && cached.length > 0) {
      return NextResponse.json({ scenarios: cached, cached: true });
    }

    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
