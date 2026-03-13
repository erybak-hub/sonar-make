import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Fetch scenario by Supabase UUID
    const { data: scenario, error: scenarioError } = await supabase
      .from('scenarios')
      .select('*')
      .eq('id', id)
      .single();

    if (scenarioError || !scenario) {
      return NextResponse.json(
        { error: 'Scenario not found' },
        { status: 404 }
      );
    }

    // Fetch latest analysis
    const { data: analysis } = await supabase
      .from('analyses')
      .select('*')
      .eq('scenario_id', id)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    // Fetch execution logs
    const { data: executionLogs } = await supabase
      .from('execution_logs')
      .select('*')
      .eq('scenario_id', id)
      .order('synced_at', { ascending: false });

    return NextResponse.json({
      scenario,
      analysis: analysis || null,
      executionLogs: executionLogs || [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
