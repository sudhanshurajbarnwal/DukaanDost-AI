const VARIANT_CLASSES = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  danger: 'border-red-200 bg-red-50 text-red-800',
  info: 'border-teal-200 bg-teal-50 text-teal-800',
  neutral: 'border-slate-200 bg-slate-100 text-slate-700',
};

export default function StatusBadge({ children, variant = 'neutral' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral
      }`}
    >
      {children}
    </span>
  );
}
