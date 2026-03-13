import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { generateFix } from '@/lib/ai-fixer';
import { createScenario } from '@/lib/make-api';
import { countModules } from '@/lib/make-api';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { scenarioId } = body;

    if (!scenarioId) {
      return NextResponse.json(
        { error: 'scenarioId is required' },
        { status: 400 }
      );
    }

    // 1. Fetch scenario from Supabase
    console.log(`[fix] Starting fix for scenario ${scenarioId}`);
    const { data: scenario, error: scenarioError } = await supabase
      .from('scenarios')
      .select('*')
      .eq('id', scenarioId)
      .single();

    if (scenarioError || !scenario) {
      return NextResponse.json(
        { error: 'Scenario not found' },
        { status: 404 }
      );
    }

    if (!scenario.blueprint) {
      return NextResponse.json(
        { error: 'Scenario has no blueprint. Sync first.' },
        { status: 400 }
      );
    }

    // 2. Fetch latest analysis (need findings to fix)
    const { data: analysis } = await supabase
      .from('analyses')
      .select('*')
      .eq('scenario_id', scenarioId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (!analysis || !analysis.findings || analysis.findings.length === 0) {
      return NextResponse.json(
        { error: 'No analysis findings to fix. Run analysis first.' },
        { status: 400 }
      );
    }

    // Filter out fallback/error findings that aren't real blueprint issues
    const actionableFindings = analysis.findings.filter(
      (f: { title?: string }) => f.title !== 'AI Analysis Error'
    );
    if (actionableFindings.length === 0) {
      return NextResponse.json(
        { error: 'No actionable findings. The last analysis had errors — please re-analyze first.' },
        { status: 400 }
      );
    }

    // 3. Generate fixed blueprint via AI
    console.log(`[fix] Generating AI fix for "${scenario.name}" with ${actionableFindings.length} findings...`);
    const fix = await generateFix({
      name: scenario.name,
      blueprint: scenario.blueprint,
      findings: actionableFindings,
    });

    // 4. Defense-in-depth: recursively sanitize flow modules at all nesting levels
    const ALLOWED_FLOW_KEYS = new Set(['id', 'module', 'version', 'mapper', 'metadata', 'parameters', 'routes', 'onerror', 'flags']);
    const ALLOWED_ROUTE_KEYS = new Set(['flow', 'filter', 'label']);

    function sanitizeFlowModules(modules: Array<Record<string, unknown>>) {
      for (const mod of modules) {
        // Strip webhook hooks
        const params = mod.parameters as Record<string, unknown> | undefined;
        if (params && 'hook' in params) delete params.hook;
        // Strip routes from non-routers
        if (mod.routes && mod.module !== 'builtin:BasicRouter') {
          delete mod.routes;
        }
        // Strip invalid top-level properties from flow modules
        for (const key of Object.keys(mod)) {
          if (!ALLOWED_FLOW_KEYS.has(key)) delete mod[key];
        }
        // Recurse into router routes
        if (mod.routes && Array.isArray(mod.routes)) {
          for (const route of mod.routes as Array<Record<string, unknown>>) {
            // Strip invalid properties from route objects
            for (const key of Object.keys(route)) {
              if (!ALLOWED_ROUTE_KEYS.has(key)) delete route[key];
            }
            // Recurse into route's flow modules
            if (Array.isArray(route.flow)) {
              sanitizeFlowModules(route.flow as Array<Record<string, unknown>>);
            }
          }
        }
      }
    }

    const blueprint = fix.fixedBlueprint as Record<string, unknown>;
    // Strip invalid top-level blueprint properties (e.g. AI promoting metadata.scenario to top level)
    const ALLOWED_BLUEPRINT_KEYS = new Set(['name', 'flow', 'metadata']);
    for (const key of Object.keys(blueprint)) {
      if (!ALLOWED_BLUEPRINT_KEYS.has(key)) delete blueprint[key];
    }
    const flow = blueprint.flow as Array<Record<string, unknown>> | undefined;
    if (flow) sanitizeFlowModules(flow);

    // 5. Create new scenario in Make.com
    console.log(`[fix] AI fix generated: ${fix.changes.length} changes. Creating scenario in Make.com...`);
    const optimizedName = `[SONAR] ${scenario.name}`;
    const newScenario = await createScenario(
      optimizedName,
      fix.fixedBlueprint,
      scenario.team_id || undefined
    );

    // 6. Save to Supabase so it appears on dashboard
    const moduleCount = countModules(fix.fixedBlueprint as unknown as import('@/lib/make-api').MakeBlueprint);
    await supabase.from('scenarios').upsert({
      make_id: String(newScenario.id),
      name: optimizedName,
      team_id: scenario.team_id,
      is_active: false,
      module_count: moduleCount,
      blueprint: fix.fixedBlueprint,
      last_synced_at: new Date().toISOString(),
    }, { onConflict: 'make_id' });

    // 7. Build Make.com URL for the new scenario
    const tid = scenario.team_id || process.env.NEXT_PUBLIC_MAKE_TEAM_ID || '';
    const makeUrl = `https://eu2.make.com/${tid}/scenarios/${newScenario.id}/edit`;

    console.log(`[fix] Done! New scenario "${optimizedName}" created (Make ID: ${newScenario.id})`);
    return NextResponse.json({
      fix: {
        changes: fix.changes,
        summary: fix.summary,
      },
      newScenario: {
        makeId: newScenario.id,
        name: optimizedName,
        makeUrl,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(`[fix] Error:`, message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
