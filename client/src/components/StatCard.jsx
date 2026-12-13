export default function StatCard({ title, value, helper, icon: Icon, tone = 'default' }) {
  const toneStyles = {
    default: 'bg-slate-100 text-slate-700',
    teal: 'bg-teal-50 text-teal-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 sm:text-sm">{title}</p>
          <p className="mt-2 truncate text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
            {value}
          </p>
          {helper && <p className="mt-1.5 text-xs text-slate-600">{helper}</p>}
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${toneStyles[tone] || toneStyles.default}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
}
