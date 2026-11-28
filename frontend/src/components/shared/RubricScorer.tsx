import {
  RUBRIC_MAX,
  RUBRIC_MIN,
  RUBRIC_STEP,
  formatScore,
} from "../../data/mockData";
import type { Ratings, Rubric } from "../../types/judging";

const THUMB_PX = 24;

const fillWidth = (value: number) => {
  const pct = (value - RUBRIC_MIN) / (RUBRIC_MAX - RUBRIC_MIN);
  return `calc(${pct * 100}% + ${(0.5 - pct) * THUMB_PX}px)`;
};

const SLIDER_PARTS = [
  "[&::-webkit-slider-runnable-track]:h-6 [&::-webkit-slider-runnable-track]:cursor-pointer [&::-webkit-slider-runnable-track]:bg-transparent",
  "[&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-[#4D247D] [&::-webkit-slider-thumb]:shadow-[0_1px_4px_rgba(24,24,27,0.28)]",
  "[&::-moz-range-track]:h-6 [&::-moz-range-track]:cursor-pointer [&::-moz-range-track]:bg-transparent",
  "[&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-[#4D247D]",
].join(" ");

interface RubricScorerProps {
  rubric: Rubric;
  ratings: Ratings;
  onRate: (criterionId: string, value: number) => void;
  guideOpen: boolean;
  readOnly?: boolean;
}

/**
 * Hand-drawn range slider UI adapted directly from hackwestern/hackwestern's
 * src/components/judging/shared/rubric-scorer.tsx.
 */
export function RubricScorer({
  rubric,
  ratings,
  onRate,
  guideOpen,
  readOnly = false,
}: RubricScorerProps) {
  return (
    <div className="flex flex-col gap-3.5">
      <p className="m-0 text-xs font-medium text-dashboard-text-light">
        5 is average. Most teams should land near it, with few at the extremes.
      </p>
      {rubric.criteria.map((c) => {
        const raw = ratings[c.id];
        const current =
          raw !== undefined && raw >= RUBRIC_MIN && raw <= RUBRIC_MAX
            ? raw
            : undefined;
        const labelId = `rubric-${c.id}`;

        return (
          <div
            key={c.id}
            role="group"
            aria-labelledby={labelId}
            className="flex flex-col gap-1"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col">
                <div className="flex items-center gap-2">
                  <span
                    id={labelId}
                    className="text-sm font-semibold text-dashboard-text-heavy"
                  >
                    {c.name}
                  </span>
                  {rubric.weighted && (
                    <span className="rounded bg-dashboard-bg-inset px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-dashboard-text-light">
                      ×{c.weight.toFixed(1)}
                    </span>
                  )}
                </div>
                {guideOpen && (
                  <span className="mt-0.5 text-xs leading-snug text-dashboard-text-light">
                    {c.description}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="w-[2ch] shrink-0 text-right text-xs font-semibold tabular-nums text-dashboard-text-light"
              >
                {RUBRIC_MIN}
              </span>
              <div
                className={`relative flex h-10 min-w-0 flex-1 items-center ${
                  current === undefined ? "opacity-dashboard-disabled" : ""
                }`}
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 h-1.5 rounded-full bg-dashboard-border-default"
                />
                <div
                  aria-hidden="true"
                  className="absolute left-0 h-1.5 rounded-full bg-[#4D247D] transition-[width] duration-75"
                  style={{ width: fillWidth(current ?? RUBRIC_MIN) }}
                />
                <input
                  type="range"
                  disabled={readOnly}
                  min={RUBRIC_MIN}
                  max={RUBRIC_MAX}
                  step={RUBRIC_STEP}
                  value={current ?? RUBRIC_MIN}
                  aria-labelledby={labelId}
                  onChange={(e) => onRate(c.id, Number(e.target.value))}
                  onPointerUp={(e) =>
                    !readOnly && onRate(c.id, Number(e.currentTarget.value))
                  }
                  className={`relative m-0 h-10 w-full appearance-none bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D247D]/30 ${SLIDER_PARTS}`}
                />
              </div>
              <span
                aria-hidden="true"
                className="w-[2ch] shrink-0 text-xs font-semibold tabular-nums text-dashboard-text-light"
              >
                {RUBRIC_MAX}
              </span>
              <output
                aria-hidden="true"
                className={`min-w-[3.5ch] shrink-0 rounded px-1.5 py-0.5 text-center font-display text-sm font-bold tabular-nums ${
                  current === undefined
                    ? "bg-dashboard-bg-inset text-dashboard-text-disabled"
                    : "bg-[#161924] text-white"
                }`}
              >
                {current === undefined ? "–" : formatScore(current)}
              </output>
            </div>
          </div>
        );
      })}
    </div>
  );
}
