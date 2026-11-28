import { useState } from "react";
import {
  ExternalLink,
  Bookmark,
  UserPlus,
  X,
} from "lucide-react";
import { useJudging } from "../../context/JudgingContext";
import { formatHold } from "../../data/mockData";

const JUDGE_STATUS_LABEL: Record<string, string> = {
  assigned: "Waiting",
  in_progress: "At the table",
  done: "Scored",
  team_absent: "Team absent",
  cancelled: "Cancelled",
};

interface TableDetailModalProps {
  tableNumber: number | null;
  onClose: () => void;
}

/**
 * Organizer table inspection & day-of fixes dialog.
 * Mirrors SpotDialog from hackwestern/hackwestern's control-tables-status.tsx.
 */
export function TableDetailModal({
  tableNumber,
  onClose,
}: TableDetailModalProps) {
  const {
    state,
    rubric,
    now,
    addJudgeToTable,
    cancelStop,
    reportJudgeDidntCome,
    markTeamAbsent,
    undoTeamAbsent,
  } = useJudging();
  const [addJudgeId, setAddJudgeId] = useState("");
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error"; text: string } | null>(
    null,
  );

  if (tableNumber === null) return null;

  const spot = state.tables.find((t) => t.number === tableNumber);
  const team = state.teams.find((t) => t.tableNumber === tableNumber);
  const stops = state.stops
    .filter((s) => s.tableNumber === tableNumber && s.status !== "cancelled")
    .sort((a, b) => a.position - b.position);
  const judgeById = new Map(state.judges.map((j) => [j.id, j]));

  const isAbsent = stops.some((s) => s.status === "team_absent");
  const openStop = stops.find(
    (s) => s.status === "assigned" || s.status === "in_progress",
  );
  const assignedJudgeIds = new Set(stops.map((s) => s.judgeId));
  const addableJudges = state.judges.filter(
    (j) => j.type === "organizer" && !j.noShow && !assignedJudgeIds.has(j.id),
  );

  const teamMarks = team
    ? state.marks
        .filter((m) => m.teamId === team.id)
        .sort((a, b) => a.submittedAt - b.submittedAt)
    : [];

  const avgScore =
    teamMarks.length > 0
      ? teamMarks.reduce((acc, m) => acc + m.score, 0) / teamMarks.length
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="spot-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161924]/45 p-4 -[1px]"
      onClick={onClose}
    >
      <div
        className="max-h-[86vh] w-full max-w-xl overflow-y-auto rounded-md border border-[#DFE5EE] bg-[#FCFDFE] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DFE5EE] pb-4">
          <div>
            <h2
              id="spot-dialog-title"
              className="m-0 text-xl font-bold text-[#161924]"
            >
              Table {tableNumber} — {team ? team.name : "No team"}
            </h2>
            <p className="m-0 mt-1 text-sm text-[#6D7487]">
              {spot?.zone ?? "Main Hall"}
              {team ? ` — ${team.track}` : ""}
              {isAbsent ? " — Marked absent" : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex size-9 items-center justify-center rounded-lg text-[#6D7487] hover:bg-[#F4F4F6] hover:text-[#161924]"
          >
            <X className="size-5" />
          </button>
        </div>

        {!team ? (
          <p className="m-0 mt-4 text-sm text-[#6D7487]">
            No team is seated at this spot.
          </p>
        ) : (
          <div className="mt-4 flex flex-col gap-5 text-sm">
            {/* Project info & links */}
            <div className="rounded-xl bg-[#F3F5F8] p-3.5">
              <p className="m-0 font-medium text-[#161924]">{team.tagline}</p>
              <p className="m-0 mt-1.5 text-xs text-[#6D7487]">
                Members: {team.members.join(", ")}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-3">
                {team.github && (
                  <a
                    href={team.github}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#4D247D] hover:underline"
                  >
                    GitHub <ExternalLink className="size-3.5" />
                  </a>
                )}
                {team.devpost && (
                  <a
                    href={team.devpost}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#4D247D] hover:underline"
                  >
                    Devpost <ExternalLink className="size-3.5" />
                  </a>
                )}
                {team.deckUrl && (
                  <a
                    href={team.deckUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#4D247D] hover:underline"
                  >
                    Case Deck <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Assigned Judges & day-of fixes */}
            <section>
              <h3 className="m-0 mb-2 text-base font-bold text-[#161924]">
                Judges assigned ({stops.length})
              </h3>
              {stops.length === 0 ? (
                <p className="m-0 text-[#6D7487]">No judges assigned yet.</p>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {stops.map((s) => {
                    const j = judgeById.get(s.judgeId);
                    const isOpen =
                      s.status === "assigned" || s.status === "in_progress";
                    return (
                      <li
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DFE5EE] px-3 py-2.5"
                      >
                        <div className="flex flex-col">
                          <span className="font-semibold text-[#161924]">
                            {j?.name ?? "Judge"}{" "}
                            <span className="text-xs font-medium text-[#6D7487]">
                              (Round {s.position})
                            </span>
                          </span>
                          <span className="text-xs tabular-nums text-[#6D7487]">
                            {JUDGE_STATUS_LABEL[s.status] ?? s.status}
                            {s.status === "in_progress" && s.startedAt
                              ? ` — ${formatHold(now - s.startedAt)}`
                              : s.status === "assigned" && s.startedAt
                                ? " — started (unfinished)"
                                : s.status === "assigned" && s.missingReportedAt
                                  ? " — team says judge missing"
                                  : ""}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {isOpen && (
                            <button
                              type="button"
                              onClick={() => {
                                reportJudgeDidntCome(s.id);
                                setFeedback({
                                  tone: "ok",
                                  text: `Queued Table ${tableNumber} for a catch-up judge.`,
                                });
                              }}
                              className="rounded-lg border border-[#DFE5EE] bg-[#FCFDFE] px-2.5 py-1.5 text-xs font-semibold text-[#161924] hover:bg-[#F4F4F6]"
                            >
                              Didn&apos;t come
                            </button>
                          )}
                          {isOpen && (
                            <button
                              type="button"
                              onClick={() => {
                                cancelStop(s.id);
                                setFeedback({
                                  tone: "ok",
                                  text: `${j?.name ?? "Judge"} removed from Table ${tableNumber}.`,
                                });
                              }}
                              className="rounded-lg border border-[#e7b4ad] bg-[#FCFDFE] px-2.5 py-1.5 text-xs font-semibold text-[#b42318] hover:bg-[#fdecea]"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Top-up judge */}
              {!isAbsent && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <select
                    aria-label="Choose a judge to add"
                    value={addJudgeId}
                    onChange={(e) => setAddJudgeId(e.target.value)}
                    className="dashboard-field min-w-0 flex-1"
                  >
                    <option value="">Add a judge (top-up / floater)…</option>
                    {addableJudges.map((j) => (
                      <option key={j.id} value={j.id}>
                        J{j.number} — {j.name} ({j.roleTitle})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!addJudgeId}
                    onClick={() => {
                      const err = addJudgeToTable(addJudgeId, tableNumber);
                      if (err) {
                        setFeedback({ tone: "error", text: err });
                      } else {
                        const j = judgeById.get(addJudgeId);
                        setFeedback({
                          tone: "ok",
                          text: `${j?.name ?? "Judge"} added to Table ${tableNumber}.`,
                        });
                        setAddJudgeId("");
                      }
                    }}
                    className="btn-organizer"
                  >
                    <UserPlus className="size-4" />
                    Add judge
                  </button>
                </div>
              )}

              {/* Absent toggle */}
              {(isAbsent || openStop) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {isAbsent ? (
                    <button
                      type="button"
                      onClick={() => {
                        undoTeamAbsent(tableNumber);
                        setFeedback({
                          tone: "ok",
                          text: `${team.name} restored to active judging.`,
                        });
                      }}
                      className="btn-outline"
                    >
                      Undo absent
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        markTeamAbsent(tableNumber);
                        setFeedback({
                          tone: "ok",
                          text: `${team.name} marked absent (removed from ranking).`,
                        });
                      }}
                      className="btn-danger-outline"
                    >
                      Mark team absent
                    </button>
                  )}
                </div>
              )}

              {feedback && (
                <p
                  role="status"
                  className={`m-0 mt-3 rounded-lg px-3 py-2 text-xs font-semibold ${
                    feedback.tone === "ok"
                      ? "bg-[#e3f4e6] text-[#14532d]"
                      : "bg-[#fdecea] text-[#7a1a0f]"
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </section>

            {/* Score history */}
            <section>
              <div className="mb-2 flex items-baseline justify-between">
                <h3 className="m-0 text-base font-bold text-[#161924]">
                  Score history
                </h3>
                {avgScore !== null && (
                  <span className="text-xs font-semibold tabular-nums text-[#4D247D]">
                    Raw avg {avgScore.toFixed(1)} across {teamMarks.length} judge
                    {teamMarks.length === 1 ? "" : "s"}
                  </span>
                )}
              </div>
              {teamMarks.length === 0 ? (
                <p className="m-0 text-[#6D7487]">No scores submitted yet.</p>
              ) : (
                <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
                  {teamMarks.map((m, idx) => {
                    const j = judgeById.get(m.judgeId);
                    return (
                      <li
                        key={m.id}
                        className="rounded-xl border border-[#DFE5EE] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-semibold text-[#161924]">
                            Review {idx + 1} — {j?.name ?? "Judge"}
                            {m.superLike && (
                              <Bookmark className="size-4 fill-[#f6c453] text-[#c78a00]" />
                            )}
                          </span>
                          <span className="text-lg font-bold tabular-nums text-[#4D247D]">
                            {m.score.toFixed(1)}
                          </span>
                        </div>
                        <p className="m-0 mt-1 text-xs tabular-nums text-[#6D7487]">
                          {rubric.criteria
                            .filter((c) => m.ratings[c.id] !== undefined)
                            .map(
                              (c) =>
                                `${c.name} ${Number(m.ratings[c.id]).toFixed(1)}`,
                            )
                            .join(" — ")}
                        </p>
                        {m.notes && (
                          <p className="m-0 mt-1.5 whitespace-pre-wrap text-xs text-[#1c3550]">
                            &ldquo;{m.notes}&rdquo;
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
