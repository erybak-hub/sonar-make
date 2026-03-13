'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import HealthBadge from '@/components/HealthBadge';
import FindingCard from '@/components/FindingCard';
import FixPreview from '@/components/FixPreview';

interface Scenario {
  id: string;
  make_id: string;
  name: string;
  team_id: string | null;
  is_active: boolean;
  module_count: number | null;
  blueprint: Record<string, unknown> | null;
  last_synced_at: string;
}

interface Finding {
  severity: 'critical' | 'warning' | 'info';
  category: string;
  title: string;
  description: string;
  recommendation: string;
  affected_modules: string[];
  impact?: 'low' | 'medium' | 'high';
  break_risk?: 'unlikely' | 'possible' | 'review_needed';
}

interface Analysis {
  id: string;
  scenario_id: string;
  findings: Finding[];
  score: number;
  model: string;
  created_at: string;
}

interface BlueprintModule {
  name?: string;
  module?: string;
  type?: string;
  id?: number;
}

function extractModules(blueprint: Record<string, unknown> | null): BlueprintModule[] {
  if (!blueprint) return [];
  const modules: BlueprintModule[] = [];
  function walk(obj: unknown) {
    if (Array.isArray(obj)) {
      obj.forEach(walk);
    } else if (obj && typeof obj === 'object') {
      const record = obj as Record<string, unknown>;
      if (record.module && typeof record.module === 'string') {
        modules.push({
          name: (record.name as string) || undefined,
          module: record.module as string,
          type: (record.type as string) || undefined,
          id: (record.id as number) || undefined,
        });
      }
      Object.values(record).forEach(walk);
    }
  }
  walk(blueprint);
  return modules;
}

function getMakeUrl(makeId: string, teamId: string | null): string {
  const tid = teamId || process.env.NEXT_PUBLIC_MAKE_TEAM_ID || '';
  return `https://eu2.make.com/${tid}/scenarios/${makeId}/edit`;
}

function exportFindings(scenario: Scenario, analysis: Analysis): void {
  const lines = [
    `# SONAR Analysis: ${scenario.name}`,
    ``,
    `**Score:** ${analysis.score}/100`,
    `**Date:** ${new Date(analysis.created_at).toLocaleString()}`,
    `**Model:** ${analysis.model}`,
    `**Make ID:** ${scenario.make_id}`,
    ``,
    `---`,
    ``,
  ];

  const grouped = { critical: [] as Finding[], warning: [] as Finding[], info: [] as Finding[] };
  for (const f of analysis.findings) {
    grouped[f.severity]?.push(f);
  }

  for (const [severity, findings] of Object.entries(grouped)) {
    if (findings.length === 0) continue;
    lines.push(`## ${severity.charAt(0).toUpperCase() + severity.slice(1)} (${findings.length})`);
    lines.push('');
    for (const f of findings) {
      lines.push(`### ${f.title}`);
      lines.push(`**Category:** ${f.category} | **Modules:** ${f.affected_modules.join(', ') || 'N/A'}`);
      lines.push('');
      lines.push(f.description);
      lines.push('');
      lines.push(`> **Recommendation:** ${f.recommendation}`);
      lines.push('');
    }
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sonar-${scenario.name.replace(/[^a-zA-Z0-9]/g, '_')}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

const severityOrder: Record<string, number> = { critical: 0, warning: 1, info: 2 };

export default function ScenarioDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [fixResult, setFixResult] = useState<{
    changes: Array<{ moduleId: number | null; moduleName: string; action: string; description: string; findingTitle: string }>;
    summary: string;
    newScenario: { makeId: number; name: string; makeUrl: string };
  } | null>(null);

  async function fetchData() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/scenarios/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch scenario');
      setScenario(data.scenario);
      setAnalysis(data.analysis || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  async function runAnalysis() {
    try {
      setAnalyzing(true);
      setError(null);
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed');
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setAnalyzing(false);
    }
  }

  async function generateOptimizedCopy() {
    try {
      setGenerating(true);
      setError(null);
      setFixResult(null);
      const res = await fetch('/api/fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenarioId: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Fix generation failed');
      setFixResult({
        changes: data.fix.changes,
        summary: data.fix.summary,
        newScenario: data.newScenario,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setGenerating(false);
    }
  }

  useEffect(() => {
    if (id) fetchData();
  }, [id]);

  if (loading) {
    return (
      <div>
        <div className="skeleton h-8 w-64 mb-4" />
        <div className="skeleton h-4 w-40 mb-8" />
        <div className="skeleton h-40 w-full rounded-xl mb-4" />
        <div className="skeleton h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (!scenario) {
    return (
      <div className="text-center py-20">
        <h2 className="text-lg font-semibold text-zinc-300 mb-2">Scenario not found</h2>
        <button onClick={() => router.push('/')} className="text-sm text-[#c951ff] hover:text-[#6d29d2]">
          Back to dashboard
        </button>
      </div>
    );
  }

  const modules = extractModules(scenario.blueprint);
  const sortedFindings = analysis
    ? [...analysis.findings].sort((a, b) => (severityOrder[a.severity] ?? 2) - (severityOrder[b.severity] ?? 2))
    : [];

  const criticalCount = sortedFindings.filter(f => f.severity === 'critical').length;
  const warningCount = sortedFindings.filter(f => f.severity === 'warning').length;
  const infoCount = sortedFindings.filter(f => f.severity === 'info').length;

  return (
    <div>
      {/* Back button */}
      <button
        onClick={() => router.push('/')}
        className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-[#c951ff] transition-colors mb-6"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        Back to scenarios
      </button>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-2">{scenario.name}</h1>
          <div className="flex items-center gap-3 flex-wrap">
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full ${
              scenario.is_active ? 'bg-emerald-500/10 text-emerald-400' : 'bg-zinc-700/50 text-zinc-400'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${scenario.is_active ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
              {scenario.is_active ? 'Active' : 'Inactive'}
            </span>
            {scenario.module_count !== null && (
              <span className="text-xs text-zinc-500">{scenario.module_count} modules</span>
            )}
            <span className="text-xs text-zinc-600">Make ID: {scenario.make_id}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={getMakeUrl(scenario.make_id, scenario.team_id)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#6d29d2]/30 text-[#c951ff] hover:bg-[#6d29d2]/10 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
            </svg>
            Open in Make.com
          </a>
          {analysis && analysis.findings.length > 0 && (
            <button
              onClick={generateOptimizedCopy}
              disabled={generating}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {generating ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Creating optimized copy...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17l-5.57-5.57m0 0L5 8.75m.85.85L11.42 15.17m0 0L17 9.6m-5.58 5.57V3m0 12.17l5.58-5.57" />
                  </svg>
                  Create Optimized Copy
                </>
              )}
            </button>
          )}
          <button
            onClick={runAnalysis}
            disabled={analyzing}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-gradient-to-r from-[#6d29d2] to-[#c951ff] hover:opacity-90 text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-[#6d29d2]/20"
          >
            {analyzing ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Analyzing...
              </>
            ) : analysis ? 'Re-analyze' : 'Analyze'}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Blueprint modules */}
      <section className="mb-8">
        <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-3">
          Blueprint Modules
        </h2>
        {modules.length > 0 ? (
          <div className="bg-[#221a33] border border-[#6d29d2]/15 rounded-xl overflow-hidden">
            <div className="divide-y divide-[#6d29d2]/10">
              {modules.map((mod, i) => (
                <div key={i} className="px-4 py-3 flex items-center gap-3">
                  <span className="w-6 h-6 rounded bg-[#6d29d2]/10 text-[#c951ff] text-[11px] font-bold flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-white truncate">
                      {mod.name || mod.module || 'Unnamed module'}
                    </p>
                    {mod.module && (
                      <p className="text-[11px] text-zinc-500 font-mono truncate">{mod.module}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-sm text-zinc-500">No blueprint data available.</p>
        )}
      </section>

      {/* Analysis results */}
      {analysis && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
                Analysis Results
              </h2>
              <span className="text-[11px] text-zinc-600">
                {new Date(analysis.created_at).toLocaleString()} via {analysis.model}
              </span>
            </div>
            <button
              onClick={() => exportFindings(scenario, analysis)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium rounded-lg border border-[#6d29d2]/30 text-[#c951ff] hover:bg-[#6d29d2]/10 transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
              Export as Markdown
            </button>
          </div>

          {/* Score + Severity Summary */}
          <div className="bg-[#221a33] border border-[#6d29d2]/15 rounded-xl p-6 mb-4 flex items-center gap-6">
            <HealthBadge score={analysis.score} size="lg" />
            <div className="flex-1">
              <p className="text-sm text-zinc-300 font-medium">Health Score</p>
              <p className="text-xs text-zinc-500 mt-1">
                {analysis.findings.length} finding{analysis.findings.length !== 1 ? 's' : ''} detected
              </p>
              <div className="flex items-center gap-3 mt-2">
                {criticalCount > 0 && (
                  <span className="text-[11px] text-red-400">{criticalCount} critical</span>
                )}
                {warningCount > 0 && (
                  <span className="text-[11px] text-amber-400">{warningCount} warning{warningCount > 1 ? 's' : ''}</span>
                )}
                {infoCount > 0 && (
                  <span className="text-[11px] text-blue-400">{infoCount} info</span>
                )}
              </div>
            </div>
          </div>

          {/* Findings */}
          {sortedFindings.length > 0 ? (
            <div className="space-y-3">
              {sortedFindings.map((finding, i) => (
                <FindingCard key={i} finding={finding} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-500">No findings. Your scenario looks great!</p>
          )}
        </section>
      )}

      {/* Fix preview */}
      {fixResult && (
        <section className="mb-8">
          <FixPreview
            changes={fixResult.changes as Array<{ moduleId: number | null; moduleName: string; action: 'added' | 'modified' | 'removed' | 'restructured'; description: string; findingTitle: string }>}
            summary={fixResult.summary}
            newScenario={fixResult.newScenario}
          />
        </section>
      )}

      {!analysis && !analyzing && (
        <div className="text-center py-12 bg-[#221a33] border border-[#6d29d2]/15 rounded-xl">
          <div className="w-14 h-14 rounded-full bg-[#6d29d2]/10 flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-[#c951ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
            </svg>
          </div>
          <h3 className="text-base font-semibold text-zinc-300 mb-1">No analysis yet</h3>
          <p className="text-sm text-zinc-500">
            Click &quot;Analyze&quot; to run an AI-powered health check on this scenario.
          </p>
        </div>
      )}
    </div>
  );
}
