import { useState } from "react";
import { ArrowLeftRight, X } from "lucide-react";
import { useJudging } from "../../context/JudgingContext";

interface SwapTablesModalProps {
  open: boolean;
  onClose: () => void;
}

export function SwapTablesModal({ open, onClose }: SwapTablesModalProps) {
  const { state, swapOrMoveTables } = useJudging();
  const [tableA, setTableA] = useState("");
  const [tableB, setTableB] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const activeTables = state.tables.filter((t) => t.isActive);
  const teamAt = (n: number) => state.teams.find((t) => t.tableNumber === n);

  const numA = tableA ? Number(tableA) : null;
  const numB = tableB ? Number(tableB) : null;
  const teamA = numA ? teamAt(numA) : undefined;
  const teamB = numB ? teamAt(numB) : undefined;
  const bothEmpty = numA !== null && numB !== null && !teamA && !teamB;

  const handleClose = () => {
    setTableA("");
    setTableB("");
    setError(null);
    onClose();
  };

  const handleSwap = () => {
    if (numA === null || numB === null) return;
    const err = swapOrMoveTables(numA, numB);
    if (err) {
      setError(err);
    } else {
      handleClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="swap-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b2238]/45 p-4 backdrop-blur-[1px]"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#d6dbe5] bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="swap-dialog-title"
              className="m-0 text-lg font-bold text-[#0b2238]"
            >
              Swap or move tables
            </h2>
            <p className="m-0 mt-1 text-sm text-[#4a5d73]">
              Pick two active spots. Judges stay on their snake table numbers, so
              swapping moves a team into another judge&apos;s lineup.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="flex size-8 items-center justify-center rounded-lg text-[#4a5d73] hover:bg-[#eef1f6]"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3 text-sm">
          <label className="flex flex-col gap-1 font-semibold text-[#4a5d73]">
            First table
            <select
              value={tableA}
              onChange={(e) => {
                setTableA(e.target.value);
                setError(null);
              }}
              className="dashboard-field"
            >
              <option value="">Choose a table…</option>
              {activeTables
                .filter((t) => String(t.number) !== tableB)
                .map((t) => {
                  const tm = teamAt(t.number);
                  return (
                    <option key={t.number} value={t.number}>
                      Table {t.number} · {tm ? tm.name : "empty"}
                    </option>
                  );
                })}
            </select>
          </label>

          <label className="flex flex-col gap-1 font-semibold text-[#4a5d73]">
            Second table
            <select
              value={tableB}
              onChange={(e) => {
                setTableB(e.target.value);
                setError(null);
              }}
              className="dashboard-field"
            >
              <option value="">Choose a table…</option>
              {activeTables
                .filter((t) => String(t.number) !== tableA)
                .map((t) => {
                  const tm = teamAt(t.number);
                  return (
                    <option key={t.number} value={t.number}>
                      Table {t.number} · {tm ? tm.name : "empty"}
                    </option>
                  );
                })}
            </select>
          </label>

          {numA !== null && numB !== null && (
            <div className="rounded-xl bg-[#f3f5f9] p-3 text-xs font-semibold text-[#0b2238]">
              {bothEmpty ? (
                "Both spots are empty — nothing to swap."
              ) : (
                <div className="flex flex-col gap-1">
                  {teamA && (
                    <span>
                      {teamA.name}: Table {numA} → Table {numB}
                    </span>
                  )}
                  {teamB && (
                    <span>
                      {teamB.name}: Table {numB} → Table {numA}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {error && (
            <p className="m-0 rounded-lg bg-[#fdecea] px-3 py-2 text-xs font-semibold text-[#7a1a0f]">
              {error}
            </p>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={handleClose} className="btn-outline">
            Cancel
          </button>
          <button
            type="button"
            disabled={numA === null || numB === null || bothEmpty}
            onClick={handleSwap}
            className="btn-organizer"
          >
            <ArrowLeftRight className="size-4" />
            Swap tables
          </button>
        </div>
      </div>
    </div>
  );
}
