'use client';

import Link from 'next/link';
import HealthBadge from './HealthBadge';

interface ScenarioCardProps {
  scenario: {
    id: string;
    name: string;
    is_active: boolean;
    module_count: number | null;
    last_synced_at: string;
  };
  score: number | null;
}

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

export default function ScenarioCard({ scenario, score }: ScenarioCardProps) {
  return (
    <Link href={`/scenario/${scenario.id}`}>
      <div className="bg-[#221a33] border border-[#6d29d2]/20 rounded-xl p-5 hover:border-[#6d29d2]/50 hover:shadow-lg hover:shadow-[#6d29d2]/10 transition-all duration-200 cursor-pointer group">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold text-white truncate group-hover:text-[#c951ff] transition-colors">
              {scenario.name}
            </h3>
            <div className="flex items-center gap-3 mt-2">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full ${
                  scenario.is_active
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : 'bg-zinc-700/50 text-zinc-400'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    scenario.is_active ? 'bg-emerald-400' : 'bg-zinc-500'
                  }`}
                />
                {scenario.is_active ? 'Active' : 'Inactive'}
              </span>
              {scenario.module_count !== null && (
                <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.429 9.75L2.25 12l4.179 2.25m0-4.5l5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L12 12.75 6.43 9.75m11.14 0l4.179 2.25L12 17.25 2.25 12l4.179-2.25" />
                  </svg>
                  {scenario.module_count}
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-600 mt-2">
              Synced {timeAgo(scenario.last_synced_at)}
            </p>
          </div>
          <HealthBadge score={score} />
        </div>
      </div>
    </Link>
  );
}
