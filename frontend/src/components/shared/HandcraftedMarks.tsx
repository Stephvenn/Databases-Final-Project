/**
 * Subtle hand-drawn SVG squiggle underline for organic human emphasis.
 */
export function HandSquiggle({ className = "w-24 h-2 text-[#4D247D]/60" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 10"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="none"
      className={className}
    >
      <path
        d="M2 6.5C18 2.2 34 8.6 52 4.8C70 1.2 88 8.2 104 4.5C110 3.2 115 4.1 118 5.4"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Handcrafted minimal floor skeleton shown briefly during state refreshes.
 */
export function FloorSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Refreshing floor layout"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
    >
      {Array.from({ length: 8 }, (_, idx) => (
        <div
          key={idx}
          className="flex h-[94px] overflow-hidden rounded-[12px] border border-[#161924]/[0.06] bg-[#FCFDFE]"
        >
          <div className="flex flex-1 flex-col gap-2 border-r border-[#161924]/[0.05] p-3">
            <div className="skeleton-paper h-3 w-7 rounded" />
            <div className="skeleton-paper h-3.5 w-3/4 rounded" />
            <div className="skeleton-paper mt-auto h-2.5 w-10 rounded" />
          </div>
          <div className="flex flex-1 flex-col gap-2 p-3">
            <div className="skeleton-paper h-3 w-7 rounded" />
            <div className="skeleton-paper h-3.5 w-2/3 rounded" />
            <div className="skeleton-paper mt-auto h-2.5 w-10 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Calm editorial empty-state illustration when filters match no rows.
 */
export function EmptyStatePanel({
  title,
  detail,
  actionLabel,
  onAction,
}: {
  title: string;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[#161924]/[0.14] bg-[#F3F5F8]/60 px-6 py-12 text-center">
      <svg
        width="44"
        height="44"
        viewBox="0 0 44 44"
        fill="none"
        aria-hidden="true"
        className="mb-3 text-[#6D7487]"
      >
        <rect
          x="7"
          y="9"
          width="30"
          height="26"
          rx="5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
        <path
          d="M15 21.5C18.5 19.5 25.5 23.5 29 21.5"
          stroke="#4D247D"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <p className="m-0 font-display text-lg font-medium text-[#161924]">
        {title}
      </p>
      <p className="m-0 mt-1 max-w-xs text-xs leading-relaxed text-[#6D7487]">
        {detail}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="btn-outline mt-4 min-h-8 h-8 px-3 text-xs"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
