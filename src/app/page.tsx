'use client';

import { useEffect, useState, useMemo } from 'react';
import ScenarioCard from '@/components/ScenarioCard';

interface Scenario {
  id: string;
  name: string;
  is_active: boolean;
  module_count: number | null;
  last_synced_at: string;
}

interface ScenarioWithScore extends Scenario {
  latest_score: number | null;
}

type FilterType = 'all' | 'active' | 'inactive' | 'analyzed' | 'not_analyzed';
type SortType = 'name_asc' | 'name_desc' | 'modules_desc' | 'modules_asc' | 'score_desc' | 'score_asc' | 'recent' | 'active_first';

function timeAgo(date: string): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function Dashboard() {
  const [scenarios, setScenarios] = useState<ScenarioWithScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterType>('all');
  const [sort, setSort] = useState<SortType>('active_first');

  async function fetchScenarios(sync = false) {
    try {
      if (sync) setSyncing(true);
      else setLoading(true);
      setError(null);

      const res = await fetch('/api/scenarios');
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch scenarios');
      }

      setScenarios(data.scenarios || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }

  useEffect(() => {
    fetchScenarios();
  }, []);

  // Stats
  const stats = useMemo(() => {
    const total = scenarios.length;
    const active = scenarios.filter(s => s.is_active).length;
    const inactive = total - active;
    const analyzed = scenarios.filter(s => s.latest_score !== null).length;
    const scores = scenarios.filter(s => s.latest_score !== null).map(s => s.latest_score!);
    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
    return { total, active, inactive, analyzed, notAnalyzed: total - analyzed, avgScore };
  }, [scenarios]);

  // Filter + Sort
  const filteredScenarios = useMemo(() => {
    let list = [...scenarios];

    // Filter
    switch (filter) {
      case 'active': list = list.filter(s => s.is_active); break;
      case 'inactive': list = list.filter(s => !s.is_active); break;
      case 'analyzed': list = list.filter(s => s.latest_score !== null); break;
      case 'not_analyzed': list = list.filter(s => s.latest_score === null); break;
    }

    // Sort
    switch (sort) {
      case 'name_asc': list.sort((a, b) => a.name.localeCompare(b.name)); break;
      case 'name_desc': list.sort((a, b) => b.name.localeCompare(a.name)); break;
      case 'modules_desc': list.sort((a, b) => (b.module_count ?? 0) - (a.module_count ?? 0)); break;
      case 'modules_asc': list.sort((a, b) => (a.module_count ?? 0) - (b.module_count ?? 0)); break;
      case 'score_desc': list.sort((a, b) => (b.latest_score ?? -1) - (a.latest_score ?? -1)); break;
      case 'score_asc': list.sort((a, b) => (a.latest_score ?? 999) - (b.latest_score ?? 999)); break;
      case 'recent': list.sort((a, b) => new Date(b.last_synced_at).getTime() - new Date(a.last_synced_at).getTime()); break;
      case 'active_first': list.sort((a, b) => {
        if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
        return a.name.localeCompare(b.name);
      }); break;
    }

    return list;
  }, [scenarios, filter, sort]);

  const filters: { key: FilterType; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: stats.total },
    { key: 'active', label: 'Active', count: stats.active },
    { key: 'inactive', label: 'Inactive', count: stats.inactive },
    { key: 'analyzed', label: 'Analyzed', count: stats.analyzed },
    { key: 'not_analyzed', label: 'Not Analyzed', count: stats.notAnalyzed },
  ];

  return (
    <div>
      {/* Header Row */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Scenarios</h1>
          <p className="text-sm text-zinc-500 mt-1">
            {scenarios.length > 0
              ? `${scenarios.length} scenario${scenarios.length !== 1 ? 's' : ''} from Make.com`
              : 'Sync your Make.com scenarios to get started'}
          </p>
        </div>
        <button
          onClick={() => fetchScenarios(true)}
          disabled={syncing}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-gradient-to-r from-[#6d29d2] to-[#c951ff] hover:opacity-90 text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-[#6d29d2]/20"
        >
          {syncing ? (
            <>
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Syncing...
            </>
          ) : (
            <>
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Sync from Make.com
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Stats Summary */}
      {!loading && scenarios.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
          <StatCard label="Total" value={stats.total} />
          <StatCard label="Active" value={stats.active} dotColor="bg-emerald-400" />
          <StatCard label="Inactive" value={stats.inactive} dotColor="bg-zinc-500" />
          <StatCard label="Analyzed" value={stats.analyzed} dotColor="bg-[#c951ff]" />
          <StatCard label="Avg Score" value={stats.avgScore !== null ? `${stats.avgScore}` : '—'} scoreColor={stats.avgScore} />
        </div>
      )}

      {/* Filters + Sort */}
      {!loading && scenarios.length > 0 && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-1 overflow-x-auto">
            {filters.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-all ${
                  filter === f.key
                    ? 'bg-[#6d29d2]/30 text-[#c951ff] border border-[#6d29d2]/50'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#221a33] border border-transparent'
                }`}
              >
                {f.label} <span className="opacity-60">({f.count})</span>
              </button>
            ))}
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortType)}
            className="text-xs bg-[#221a33] border border-[#6d29d2]/20 text-zinc-300 rounded-lg px-3 py-1.5 focus:outline-none focus:border-[#6d29d2]/50"
          >
            <option value="active_first">Active First</option>
            <option value="name_asc">Name A-Z</option>
            <option value="name_desc">Name Z-A</option>
            <option value="modules_desc">Most Modules</option>
            <option value="modules_asc">Fewest Modules</option>
            <option value="score_desc">Best Score</option>
            <option value="score_asc">Worst Score</option>
            <option value="recent">Recently Synced</option>
          </select>
        </div>
      )}

      {/* Scenario Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-[#221a33] border border-[#6d29d2]/10 rounded-xl p-5">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="skeleton h-5 w-48 mb-3" />
                  <div className="skeleton h-4 w-24 mb-2" />
                  <div className="skeleton h-3 w-32" />
                </div>
                <div className="skeleton w-10 h-10 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredScenarios.length === 0 && scenarios.length > 0 ? (
        <div className="text-center py-16">
          <p className="text-sm text-zinc-500">No scenarios match this filter.</p>
          <button onClick={() => setFilter('all')} className="text-sm text-[#c951ff] hover:text-[#6d29d2] mt-2">
            Show all scenarios
          </button>
        </div>
      ) : scenarios.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-full bg-[#6d29d2]/10 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-[#c951ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-zinc-300 mb-2">No scenarios yet</h2>
          <p className="text-sm text-zinc-500 mb-6">
            Click &quot;Sync from Make.com&quot; to import your scenarios.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredScenarios.map((scenario) => (
            <ScenarioCard
              key={scenario.id}
              scenario={scenario}
              score={scenario.latest_score}
            />
          ))}
        </div>
      )}

      {/* Last sync info */}
      {!loading && scenarios.length > 0 && scenarios[0]?.last_synced_at && (
        <p className="text-center text-[11px] text-zinc-600 mt-6">
          Last synced {timeAgo(scenarios[0].last_synced_at)}
        </p>
      )}
    </div>
  );
}

function StatCard({ label, value, dotColor, scoreColor }: {
  label: string;
  value: string | number;
  dotColor?: string;
  scoreColor?: number | null;
}) {
  let valueColor = 'text-white';
  if (scoreColor !== undefined && scoreColor !== null) {
    if (scoreColor >= 90) valueColor = 'text-emerald-400';
    else if (scoreColor >= 70) valueColor = 'text-amber-400';
    else valueColor = 'text-red-400';
  }

  return (
    <div className="bg-[#221a33] border border-[#6d29d2]/15 rounded-xl px-4 py-3">
      <div className="flex items-center gap-1.5 mb-1">
        {dotColor && <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />}
        <span className="text-[11px] text-zinc-500 font-medium">{label}</span>
      </div>
      <span className={`text-lg font-bold ${valueColor}`}>{value}</span>
    </div>
  );
}
