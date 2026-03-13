interface ChangeDescription {
  moduleId: number | null;
  moduleName: string;
  action: 'added' | 'modified' | 'removed' | 'restructured';
  description: string;
  findingTitle: string;
}

interface FixPreviewProps {
  changes: ChangeDescription[];
  summary: string;
  newScenario: {
    makeId: number;
    name: string;
    makeUrl: string;
  };
  onAnalyzeOptimized?: () => void;
}

const actionColors: Record<string, { bg: string; text: string; label: string }> = {
  added: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', label: 'Added' },
  modified: { bg: 'bg-amber-500/10', text: 'text-amber-400', label: 'Modified' },
  removed: { bg: 'bg-red-500/10', text: 'text-red-400', label: 'Removed' },
  restructured: { bg: 'bg-blue-500/10', text: 'text-blue-400', label: 'Restructured' },
};

export default function FixPreview({ changes, summary, newScenario, onAnalyzeOptimized }: FixPreviewProps) {
  return (
    <div className="bg-[#221a33] border border-emerald-500/20 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 bg-emerald-500/5 border-b border-emerald-500/10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
            <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-emerald-400">Optimized Copy Created</h3>
            <p className="text-xs text-zinc-400 mt-0.5">{summary}</p>
          </div>
        </div>
      </div>

      {/* Changes list */}
      {changes.length > 0 && (
        <div className="px-6 py-4">
          <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
            Changes ({changes.length})
          </h4>
          <div className="space-y-2">
            {changes.map((change, i) => {
              const actionStyle = actionColors[change.action] || actionColors.modified;
              return (
                <div
                  key={i}
                  className="flex items-start gap-3 p-3 rounded-lg bg-[#1a1128]/50 border border-[#6d29d2]/10"
                >
                  <span className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold uppercase rounded ${actionStyle.bg} ${actionStyle.text} shrink-0 mt-0.5`}>
                    {actionStyle.label}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-white font-medium">
                      {change.moduleName}
                      {change.moduleId !== null && (
                        <span className="text-zinc-600 font-normal ml-1">#{change.moduleId}</span>
                      )}
                    </p>
                    <p className="text-xs text-zinc-400 mt-0.5">{change.description}</p>
                    <p className="text-[10px] text-[#c951ff]/60 mt-1">
                      Fixes: {change.findingTitle}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="px-6 py-4 border-t border-[#6d29d2]/10 flex items-center gap-3">
        <a
          href={newScenario.makeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-gradient-to-r from-emerald-600 to-emerald-500 hover:opacity-90 text-white transition-all shadow-lg shadow-emerald-500/20"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
          </svg>
          Open Optimized in Make.com
        </a>
        {onAnalyzeOptimized && (
          <button
            onClick={onAnalyzeOptimized}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-[#6d29d2]/30 text-[#c951ff] hover:bg-[#6d29d2]/10 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
            </svg>
            Analyze Optimized Copy
          </button>
        )}
      </div>

      {/* Info banner */}
      <div className="px-6 py-3 bg-[#1a1128]/50 border-t border-[#6d29d2]/10">
        <p className="text-[11px] text-zinc-500">
          The optimized copy was created as an <strong className="text-zinc-400">inactive</strong> scenario in Make.com.
          Original scenario was not modified. Same connections and credentials are preserved.
        </p>
      </div>
    </div>
  );
}
