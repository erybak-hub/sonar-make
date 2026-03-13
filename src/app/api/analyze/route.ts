import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { analyzeScenario } from '@/lib/ai-analyzer';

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

    // 2. Verify blueprint exists
    if (!scenario.blueprint) {
      return NextResponse.json(
        { error: 'Scenario has no blueprint. Sync first.' },
        { status: 400 }
      );
    }

    // 3. Build execution summary from logs
    const { data: logs } = await supabase
      .from('execution_logs')
      .select('*')
      .eq('scenario_id', scenarioId)
      .order('synced_at', { ascending: false })
      .limit(1)
      .single();

    let executionSummary: string | undefined;
    if (logs) {
      executionSummary = `Total: ${logs.total_executions}, Success: ${logs.success_count}, Errors: ${logs.error_count}`;
    }

    // 4. Call AI analyzer
    const analysisResult = await analyzeScenario({
      name: scenario.name,
      isActive: scenario.is_active,
      blueprint: scenario.blueprint,
      executionSummary,
    });

    // 5. Save analysis to Supabase
    const { data: analysis, error: insertError } = await supabase
      .from('analyses')
      .insert({
        scenario_id: scenarioId,
        findings: analysisResult.findings,
        score: analysisResult.score,
        model: `${process.env.AI_PROVIDER || 'gemini'}/${process.env.AI_MODEL || 'unknown'}`,
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json(
        { error: insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ analysis });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
