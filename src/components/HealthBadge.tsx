'use client';

interface HealthBadgeProps {
  score: number | null;
  size?: 'sm' | 'lg';
}

export default function HealthBadge({ score, size = 'sm' }: HealthBadgeProps) {
  if (score === null) {
    const dim = size === 'lg' ? 'w-20 h-20 text-sm' : 'w-10 h-10 text-[10px]';
    return (
      <div className={`${dim} rounded-full bg-[#2d1a4e] flex items-center justify-center text-zinc-500 font-medium`}>
        —
      </div>
    );
  }

  let borderColor = 'border-red-400';
  let textColor = 'text-red-400';
  let bgColor = 'bg-red-500/10';
  let shadow = '';

  if (score >= 90) {
    borderColor = 'border-emerald-400';
    textColor = 'text-emerald-400';
    bgColor = 'bg-emerald-500/10';
    shadow = size === 'lg' ? 'shadow-lg shadow-emerald-500/20' : '';
  } else if (score >= 70) {
    borderColor = 'border-amber-400';
    textColor = 'text-amber-400';
    bgColor = 'bg-amber-500/10';
  }

  const dim = size === 'lg' ? 'w-20 h-20 text-2xl border-[3px]' : 'w-10 h-10 text-sm border-2';

  return (
    <div
      className={`${dim} rounded-full ${borderColor} ${bgColor} flex items-center justify-center ${textColor} font-bold ${shadow}`}
    >
      {score}
    </div>
  );
}
