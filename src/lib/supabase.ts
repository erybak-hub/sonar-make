import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Types
export interface Scenario {
  id: string;
  make_id: string;
  name: string;
  team_id: string | null;
  is_active: boolean;
  module_count: number | null;
  blueprint: Record<string, unknown> | null;
  last_synced_at: string;
}

export interface Analysis {
  id: string;
  scenario_id: string;
  findings: Finding[];
  score: number;
  model: string;
  created_at: string;
}

export interface Finding {
  severity: 'critical' | 'warning' | 'info';
  category: 'error_handling' | 'performance' | 'security' | 'best_practices' | 'reliability';
  title: string;
  description: string;
  recommendation: string;
  affected_modules: string[];
  impact: 'low' | 'medium' | 'high';
  break_risk: 'unlikely' | 'possible' | 'review_needed';
}

export interface ExecutionLog {
  id: string;
  scenario_id: string;
  total_executions: number;
  success_count: number;
  error_count: number;
  avg_duration_ms: number;
  period_start: string;
  period_end: string;
  synced_at: string;
}
