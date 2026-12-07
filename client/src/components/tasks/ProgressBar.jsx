// A thin progress bar with the percentage next to it.
//   value   -> 0 to 100
//   caption -> optional small text before the percentage, e.g. "3/5" steps
//   compact -> an even thinner bar (for board cards)
function ProgressBar({ value = 0, caption = "", compact = false }) {
  const percent = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const done = percent >= 100;

  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className={`flex-1 overflow-hidden rounded-full bg-black/30 ${compact ? "h-1.5" : "h-2.5"}`}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${percent}%`, background: done ? "#22C55E" : "var(--primary)" }}
        />
      </div>

      <span
        className={`flex shrink-0 items-baseline justify-end gap-1.5 text-xs tabular-nums ${
          done ? "text-green-400" : "text-gray-300"
        }`}
      >
        {caption && <span className="text-gray-400">{caption}</span>}
        <span className="min-w-[2.25rem] text-right">{percent}%</span>
      </span>
    </div>
  );
}

export default ProgressBar;
