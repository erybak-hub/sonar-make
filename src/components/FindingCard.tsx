'use client';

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

interface FindingCardProps {
  finding: Finding;
}

const severityStyles: Record<string, { border: string; badge: string; label: string }> = {
  critical: {
    border: 'border-l-red-400',
    badge: 'bg-red-500/10 text-red-400',
    label: 'Critical',
  },
  warning: {
    border: 'border-l-amber-400',
    badge: 'bg-amber-500/10 text-amber-400',
    label: 'Warning',
  },
  info: {
    border: 'border-l-blue-400',
    badge: 'bg-blue-500/10 text-blue-400',
    label: 'Info',
  },
};

const categoryLabels: Record<string, string> = {
  error_handling: 'Error Handling',
  performance: 'Performance',
  security: 'Security',
  best_practices: 'Best Practices',
  reliability: 'Reliability',
};

const impactStyles: Record<string, { badge: string; label: string }> = {
  low: { badge: 'bg-emerald-500/10 text-emerald-400', label: 'Low Impact' },
  medium: { badge: 'bg-amber-500/10 text-amber-400', label: 'Medium Impact' },
  high: { badge: 'bg-red-500/10 text-red-400', label: 'High Impact' },
};

const breakRiskStyles: Record<string, { badge: string; label: string }> = {
  unlikely: { badge: 'bg-emerald-500/10 text-emerald-400', label: 'Safe to fix' },
  possible: { badge: 'bg-amber-500/10 text-amber-400', label: 'Test after fix' },
  review_needed: { badge: 'bg-red-500/10 text-red-400', label: 'Review needed' },
};

export default function FindingCard({ finding }: FindingCardProps) {
  const style = severityStyles[finding.severity] || severityStyles.info;

  return (
    <div className={`bg-[#221a33] border border-[#6d29d2]/15 border-l-4 ${style.border} rounded-lg p-4`}>
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${style.badge}`}>
          {style.label}
        </span>
        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#6d29d2]/10 text-[#c951ff]">
          {categoryLabels[finding.category] || finding.category}
        </span>
        {finding.impact && impactStyles[finding.impact] && (
          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${impactStyles[finding.impact].badge}`}>
            {impactStyles[finding.impact].label}
          </span>
        )}
        {finding.break_risk && breakRiskStyles[finding.break_risk] && (
          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${breakRiskStyles[finding.break_risk].badge}`}>
            {breakRiskStyles[finding.break_risk].label}
          </span>
        )}
      </div>
      <h4 className="text-sm font-semibold text-white mb-1">{finding.title}</h4>
      <p className="text-xs text-zinc-400 mb-3 leading-relaxed">{finding.description}</p>
      <div className="bg-[#1a1128] border border-[#6d29d2]/10 rounded-md p-3 mb-2">
        <p className="text-xs text-[#c951ff]/80">
          <span className="font-semibold text-[#c951ff]">Recommendation: </span>
          {finding.recommendation}
        </p>
      </div>
      {finding.affected_modules.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-zinc-500">Modules:</span>
          {finding.affected_modules.map((mod, i) => (
            <span
              key={i}
              className="text-[11px] px-1.5 py-0.5 rounded bg-[#2d1a4e] text-zinc-300 font-mono"
            >
              {mod}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
