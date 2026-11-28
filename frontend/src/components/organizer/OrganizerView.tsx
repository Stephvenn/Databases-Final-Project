import { Fragment, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CircleCheck,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Gavel,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Square,
  Bookmark,
  UserX,
} from "lucide-react";
import { useJudging } from "../../context/JudgingContext";
import {
  PHYSICAL_COLS,
  ROOM_PHYSICAL_TABLES,
  RUBRICS,
  SPOTS_PER_PHYSICAL_TABLE,
  computeJudgeBiases,
  computeNormalizedResults,
  formatHold,
  formatTimer,
} from "../../data/mockData";
import type { JudgingStop, StopStatus } from "../../types/judging";
import {
  EmptyStatePanel,
  FloorSkeleton,
  HandSquiggle,
} from "../shared/HandcraftedMarks";
import { SwapTablesModal } from "./SwapTablesModal";
import { TableDetailModal } from "./TableDetailModal";

type OrgTab = "control" | "board" | "results" | "roster";

const ROUND_STATUS_LABEL = {
  idle: "Ready",
  running: "Running",
  paused: "Paused",
  closed: "Round ended",
} as const;

const ROUND_STATUS_TONE = {
  idle: "bg-[#E7ECF2] text-[#464C5E]",
  running: "bg-[#F2ECF8] text-[#4D247D]",
  paused: "bg-[#FBF5E9] text-[#8A4F0E]",
  closed: "bg-[#FDF1F3] text-[#B8253C]",
} as const;

type SpotKind =
  | "judging"
  | "waiting"
  | "finished"
  | "absent"
  | "free"
  | "empty"
  | "off";

const SPOT_STYLES: Record<
  SpotKind,
  { label: string; roundLabel?: string; box: string; dot: string }
> = {
  judging: {
    label: "Judging",
    box: "bg-[#F7F3FB]",
    dot: "bg-[#4D247D]",
  },
  waiting: {
    label: "Waiting",
    roundLabel: "Waiting",
    box: "bg-[#FCF8EF]",
    dot: "bg-[#A86214]",
  },
  finished: {
    label: "Done",
    roundLabel: "Done",
    box: "bg-[#EFF8F4]",
    dot: "bg-[#186646]",
  },
  absent: {
    label: "Absent",
    box: "bg-[#FDF1F3]",
    dot: "bg-[#B8253C]",
  },
  free: {
    label: "Idle",
    box: "bg-[#FCFDFE]",
    dot: "bg-[#C4CDDA]",
  },
  empty: {
    label: "Empty",
    box: "bg-[#FCFDFE]",
    dot: "bg-[#D8E0EB]",
  },
  off: {
    label: "Reserve",
    box: "bg-[#F3F5F8]/70",
    dot: "bg-[#D2DAE6]",
  },
};

type GridCellKind = StopStatus | "missed";
const GRID_CELL: Record<GridCellKind, string> = {
  done: "border-[#186646]/25 bg-[#EFF8F4] text-[#186646]",
  in_progress: "border-[#4D247D]/25 bg-[#F5F0FA] text-[#3A1961]",
  assigned: "border-[#161924]/[0.09] bg-[#FCFDFE] text-[#161924]",
  team_absent: "border-[#B8253C]/25 bg-[#FDF1F3] text-[#B8253C]",
  missed: "border-[#A86214]/30 bg-[#FBF5E9] text-[#8A4F0E]",
  cancelled: "border-dashed border-[#161924]/[0.12] bg-[#F3F5F8] text-[#6D7487]",
};

export function OrganizerView() {
  const {
    state,
    rubric,
    now,
    setFormat,
    toggleBoardVisible,
    startNextRound,
    pauseRound,
    resumeRound,
    endRoundNow,
    resetRoundsToStart,
    setRoundSettings,
    planAndStartCatchUp,
    toggleJudgeNoShow,
    handoffJudgeStops,
    reAutoAssign,
    notify,
  } = useJudging();

  const [tab, setTab] = useState<OrgTab>("control");
  const [controlSurface, setControlSurface] = useState<"floor" | "matrix">("floor");
  const [floorRefreshing, setFloorRefreshing] = useState(false);
  const [selectedTable, setSelectedTable] = useState<number | null>(null);
  const [swapOpen, setSwapOpen] = useState(false);
  const [minutesInput, setMinutesInput] = useState(
    String(state.round.roundSeconds / 60),
  );
  const [sheetExportedAt, setSheetExportedAt] = useState<number | null>(null);

  // Rounds board filters
  const [boardMode, setBoardMode] = useState<"team" | "judge">("team");
  const [boardQuery, setBoardQuery] = useState("");

  // Leaderboard filters
  const [trackFilter, setTrackFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"normalized" | "raw" | "special">(
    "normalized",
  );
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);

  // Handoff state in Roster
  const [handoffFrom, setHandoffFrom] = useState<string | null>(null);
  const [handoffTo, setHandoffTo] = useState("");
  const [handoffError, setHandoffError] = useState<string | null>(null);

  const { round } = state;
  const activeStops = useMemo(
    () => state.stops.filter((s) => s.status !== "cancelled"),
    [state.stops],
  );
  const judgeById = useMemo(
    () => new Map(state.judges.map((j) => [j.id, j])),
    [state.judges],
  );
  const teamByTable = useMemo(
    () =>
      new Map(
        state.teams
          .filter((t) => t.tableNumber !== null)
          .map((t) => [t.tableNumber as number, t]),
      ),
    [state.teams],
  );

  // Live timer calculation
  const timeLeftMs =
    round.status === "running" && round.endsAt
      ? Math.max(0, round.endsAt - now)
      : round.remainingMs;
  const shownStatus =
    round.status === "running" && timeLeftMs === 0 ? "closed" : round.status;
  const roundOpen = shownStatus === "running" || shownStatus === "paused";
  const currentRound = round.enabled && round.round > 0 ? round.round : null;

  // Current round stop statistics
  const currentRoundStops = useMemo(
    () =>
      currentRound !== null
        ? activeStops.filter(
            (s) => s.position === currentRound && s.status !== "team_absent",
          )
        : [],
    [activeStops, currentRound],
  );
  const roundDoneCount = currentRoundStops.filter(
    (s) => s.status === "done",
  ).length;
  const roundInProgressCount = currentRoundStops.filter(
    (s) => s.status === "in_progress",
  ).length;

  // Missed & unfinished counts
  const missedStops = useMemo(
    () =>
      activeStops.filter(
        (s) =>
          s.status === "assigned" &&
          s.startedAt === null &&
          (s.position < round.round ||
            (s.position === round.round && shownStatus === "closed")),
      ),
    [activeStops, round.round, shownStatus],
  );
  const unfinishedStops = useMemo(
    () =>
      activeStops.filter(
        (s) =>
          s.status === "assigned" &&
          s.startedAt !== null &&
          (s.position < round.round ||
            (s.position === round.round && shownStatus === "closed")),
      ),
    [activeStops, round.round, shownStatus],
  );

  // Global KPI stats
  const absentTables = useMemo(
    () =>
      new Set(
        activeStops
          .filter((s) => s.status === "team_absent")
          .map((s) => s.tableNumber),
      ),
    [activeStops],
  );
  const activeTeams = state.teams.filter(
    (t) => t.tableNumber !== null && !absentTables.has(t.tableNumber),
  );
  const fullyJudgedCount = activeTeams.filter((t) => {
    const tStops = activeStops.filter((s) => s.tableNumber === t.tableNumber);
    return tStops.length > 0 && tStops.every((s) => s.status === "done");
  }).length;

  const totalRequiredMarks = activeStops.filter(
    (s) => s.status !== "team_absent",
  ).length;
  const submittedMarksCount = activeStops.filter(
    (s) => s.status === "done",
  ).length;

  const presentJudges = state.judges.filter(
    (j) => j.type === "organizer" && !j.noShow,
  );
  const busyJudgeIds = new Set(
    activeStops
      .filter((s) => s.status === "in_progress")
      .map((s) => s.judgeId),
  );
  const busyJudgesCount = presentJudges.filter((j) =>
    busyJudgeIds.has(j.id),
  ).length;

  // Longest active hold
  let longestHold: { ms: number; judge: string; team: string } | null = null;
  for (const s of activeStops) {
    if (s.status !== "in_progress" || !s.startedAt) continue;
    const ms = Math.max(0, now - s.startedAt);
    if (!longestHold || ms > longestHold.ms) {
      longestHold = {
        ms,
        judge: judgeById.get(s.judgeId)?.name ?? "Judge",
        team: teamByTable.get(s.tableNumber)?.name ?? `Table ${s.tableNumber}`,
      };
    }
  }
  const holdLimitMs = round.enabled ? round.roundSeconds * 1000 : 12 * 60_000;
  const holdTooLong = !!longestHold && longestHold.ms > holdLimitMs;

  // Normalized results & biases
  const results = useMemo(() => computeNormalizedResults(state), [state]);
  const judgeBiases = useMemo(() => computeJudgeBiases(state), [state]);
  const tracks = useMemo(
    () => ["ALL", ...Array.from(new Set(state.teams.map((t) => t.track)))],
    [state.teams],
  );

  // Snake order of physical tables (1..12)
  const physicalOrder = useMemo(() => {
    const order: number[] = [];
    for (let start = 0; start < ROOM_PHYSICAL_TABLES; start += PHYSICAL_COLS) {
      const row = Array.from(
        { length: Math.min(PHYSICAL_COLS, ROOM_PHYSICAL_TABLES - start) },
        (_, i) => start + i + 1,
      );
      order.push(
        ...(Math.floor(start / PHYSICAL_COLS) % 2 === 0 ? row : row.reverse()),
      );
    }
    return order;
  }, []);

  const spotKindOf = (spotNumber: number): SpotKind => {
    const spot = state.tables.find((t) => t.number === spotNumber);
    if (!spot?.isActive) return "off";
    const team = teamByTable.get(spotNumber);
    if (!team) return "empty";
    const tStops = activeStops.filter((s) => s.tableNumber === spotNumber);
    if (tStops.some((s) => s.status === "team_absent")) return "absent";
    if (currentRound !== null) {
      const rStop = tStops.find((s) => s.position === currentRound);
      if (!rStop) return "free";
      if (rStop.status === "in_progress") return "judging";
      return rStop.status === "assigned" ? "waiting" : "finished";
    }
    if (tStops.some((s) => s.status === "in_progress")) return "judging";
    if (tStops.length > 0 && tStops.every((s) => s.status === "done"))
      return "finished";
    return "waiting";
  };

  // Spot counts for map legend
  const spotCounts = useMemo(() => {
    const counts: Record<SpotKind, number> = {
      judging: 0,
      waiting: 0,
      finished: 0,
      absent: 0,
      free: 0,
      empty: 0,
      off: 0,
    };
    for (const t of state.tables) {
      counts[spotKindOf(t.number)]++;
    }
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.tables, activeStops, teamByTable, currentRound]);

  const missingAlertsCount = useMemo(
    () =>
      activeStops.filter(
        (s) =>
          s.position === currentRound &&
          s.status === "assigned" &&
          !s.startedAt &&
          s.missingReportedAt !== null,
      ).length,
    [activeStops, currentRound],
  );

  // CSV export for results mockup
  const exportCsv = () => {
    const headers = [
      "Rank",
      "Team",
      "Table",
      "Track",
      "Marks",
      "Raw Avg",
      "Normalized (0-10)",
      state.format === "hackathon" ? "Adventure Subscore" : "Q&A Boldness",
      "Super Likes",
      "Status",
    ];
    const rows = results.map((r) => [
      r.rank ?? "-",
      `"${r.team.name}"`,
      r.team.tableNumber ?? "-",
      `"${r.team.track}"`,
      `${r.marksCount}/${r.expectedMarks}`,
      r.rawAverage?.toFixed(2) ?? "-",
      r.normalizedScore?.toFixed(2) ?? "-",
      r.specialSubscore?.toFixed(2) ?? "-",
      r.superLikes,
      r.isAbsent ? "Absent" : "Active",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hackwestern-judging-results-${state.format}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Downloaded normalized results CSV.");
  };

  const agoSec = Math.max(0, Math.round((now - state.lastUpdatedAt) / 1000));
  const agoLabel =
    agoSec < 60 ? `${agoSec}s ago` : `${Math.floor(agoSec / 60)}m ago`;

  const nextRoundNum = round.round + 1;
  const noMoreRounds = nextRoundNum > round.totalRounds;
  const timePct = Math.min(
    100,
    (timeLeftMs / Math.max(1, round.roundSeconds * 1000)) * 100,
  );
  const timerUrgent =
    shownStatus === "closed" || (roundOpen && timeLeftMs <= 60_000);

  const triggerFloorRefresh = (cb: () => void) => {
    setFloorRefreshing(true);
    setTimeout(() => {
      cb();
      setFloorRefreshing(false);
    }, 340);
  };

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F3F5F8] text-[#161924]">
      {/* Quiet Warm-Paper Sub-Navigation */}
      <div className="border-b border-[#161924]/[0.07] bg-[#FCFDFE]/80">
        <div
          className="mx-auto flex max-w-6xl items-center justify-between gap-4"
          style={{ paddingInline: "var(--fluid-px)" }}
        >
          <nav
            aria-label="Organizer sections"
            className="-mb-px flex items-center gap-6 overflow-x-auto"
          >
            {(
              [
                { id: "control", label: "Control Room" },
                { id: "board", label: "Schedule" },
                { id: "results", label: "Results" },
                { id: "roster", label: "Judges & Rubric" },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`shrink-0 border-b-2 py-3.5 text-sm font-medium transition-all duration-200 ease-snappy focus-visible:outline-none active:scale-[0.98] ${
                    active
                      ? "border-[#4D247D] text-[#161924]"
                      : "border-transparent text-[#6D7487] hover:text-[#161924]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={toggleBoardVisible}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-[#6D7487] transition-all duration-200 ease-snappy hover:bg-[#E7ECF2]/70 hover:text-[#161924] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D247D]/30 active:scale-[0.97]"
            title="Toggle participant portal visibility"
          >
            {state.boardVisibleToParticipants ? (
              <>
                <Eye className="size-3.5 text-[#186646]" />
                <span>Portal live</span>
              </>
            ) : (
              <>
                <EyeOff className="size-3.5 text-[#939AAF]" />
                <span>Portal hidden</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Content Container with Fluid Padding */}
      <main
        className="mx-auto flex max-w-6xl flex-col gap-7 pb-20"
        style={{
          paddingInline: "var(--fluid-px)",
          paddingTop: "var(--fluid-py)",
        }}
      >
        {tab !== "control" && (
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1
                className="m-0 font-display font-medium leading-[1.1] tracking-[-0.03em] text-[#161924]"
                style={{ fontSize: "var(--fluid-title)" }}
              >
                {tab === "board"
                  ? "Judging Schedule"
                  : tab === "results"
                    ? "Results & Rankings"
                    : "Judges & Rubric"}
              </h1>
              <p className="m-0 mt-1.5 text-sm text-[#6D7487]">
                {state.format === "hackathon" ? "Hackathon" : "Case Competition"} — updated {agoLabel}
              </p>
            </div>
          </header>
        )}

        {/* ===================== TAB 1: ASYMMETRIC CONTROL ROOM (4 / 8) ===================== */}
        {tab === "control" && (
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
            {/* LEFT ASYMMETRIC COLUMN (col-span-4): SCULPTURAL ROUND DECK & QUIET PULSE */}
            <aside className="flex flex-col gap-6 lg:col-span-4 lg:sticky lg:top-24">
              <section
                aria-labelledby="rounds-title"
                className="relative overflow-hidden rounded-[18px] border border-[#161924]/[0.08] bg-[#FCFDFE] p-6 shadow-dashboard-card"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h1
                      id="rounds-title"
                      className="m-0 font-display font-medium leading-[1.1] tracking-[-0.03em] text-[#161924]"
                      style={{ fontSize: "var(--fluid-title)" }}
                    >
                      {!round.enabled
                        ? "Free Order"
                        : round.round === 0
                          ? "Ready"
                          : `Round ${round.round}`}
                    </h1>
                    {round.enabled && round.round > 0 && (
                      <span className="mt-1 block text-xs text-[#6D7487]">
                        of {round.totalRounds} scheduled rounds
                      </span>
                    )}
                  </div>
                  <span
                    className={`mt-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      round.enabled
                        ? ROUND_STATUS_TONE[shownStatus]
                        : "bg-[#FBF5E9] text-[#8A4F0E]"
                    }`}
                  >
                    {round.enabled
                      ? ROUND_STATUS_LABEL[shownStatus]
                      : "Untimed"}
                  </span>
                </div>

                {/* Fluid Countdown Clock */}
                {round.enabled && round.round > 0 ? (
                  <div className="mt-6 flex flex-col gap-1.5">
                    <div
                      role="timer"
                      className={`font-display font-normal leading-none tracking-[-0.04em] tabular-nums ${
                        timerUrgent ? "text-[#B8253C]" : "text-[#161924]"
                      }`}
                      style={{ fontSize: "var(--fluid-clock)" }}
                    >
                      {formatTimer(timeLeftMs)}
                    </div>
                    <span className="text-xs text-[#6D7487]">
                      {roundDoneCount} of {currentRoundStops.length} judges finished
                      {roundInProgressCount > 0
                        ? `, ${roundInProgressCount} scoring`
                        : ""}
                    </span>
                  </div>
                ) : (
                  <p className="m-0 mt-5 text-sm leading-relaxed text-[#6D7487]">
                    {round.enabled
                      ? `${round.totalRounds} timed rounds prepared. Start Round 1 when judges are at their tables.`
                      : "Timed rounds are off. Judges move freely through their assigned queue."}
                  </p>
                )}

                {/* Tactile Controls */}
                <div className="mt-6 flex flex-wrap items-center gap-2">
                  {!roundOpen && (
                    <button
                      type="button"
                      disabled={!round.enabled || noMoreRounds}
                      onClick={startNextRound}
                      className="btn-organizer flex-1"
                    >
                      <Play className="size-3.5" />
                      {noMoreRounds
                        ? "All rounds done"
                        : `Start round ${nextRoundNum}`}
                    </button>
                  )}
                  {shownStatus === "running" && (
                    <button
                      type="button"
                      onClick={pauseRound}
                      className="btn-outline flex-1"
                    >
                      <Pause className="size-3.5" />
                      Pause
                    </button>
                  )}
                  {shownStatus === "paused" && (
                    <button
                      type="button"
                      onClick={resumeRound}
                      className="btn-organizer flex-1"
                    >
                      <Play className="size-3.5" />
                      Resume
                    </button>
                  )}
                  {roundOpen && (
                    <button
                      type="button"
                      onClick={endRoundNow}
                      className="btn-danger-outline"
                    >
                      <Square className="size-3" />
                      End
                    </button>
                  )}

                  <details className="relative">
                    <summary
                      aria-label="Round settings"
                      className="flex size-9 cursor-pointer list-none items-center justify-center rounded-[10px] border border-[#161924]/[0.12] bg-[#FCFDFE] text-[#6D7487] transition-all duration-200 ease-snappy hover:border-[#161924]/[0.24] hover:text-[#161924] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D247D]/25 active:scale-[0.96]"
                    >
                      <SlidersHorizontal className="size-3.5" />
                    </summary>
                    <div className="reveal-soft absolute right-0 z-30 mt-2 flex w-64 flex-col gap-3 rounded-[14px] border border-[#161924]/[0.1] bg-[#FCFDFE] p-4 shadow-[0_14px_34px_-10px_rgba(26,23,30,0.16)]">
                      <label className="flex flex-col gap-1.5 text-xs font-medium text-[#6D7487]">
                        Minutes per round
                        <div className="flex gap-2">
                          <input
                            type="number"
                            min={1}
                            max={30}
                            step={0.5}
                            value={minutesInput}
                            onChange={(e) => setMinutesInput(e.target.value)}
                            className="dashboard-field h-8 min-h-8 w-20 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const mins = Number(minutesInput);
                              if (mins >= 1) {
                                setRoundSettings({
                                  roundSeconds: Math.round(mins * 60),
                                });
                              }
                            }}
                            className="btn-outline min-h-8 h-8 px-3 text-xs"
                          >
                            Save
                          </button>
                        </div>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-[#464C5E]">
                        <input
                          type="checkbox"
                          checked={round.enabled}
                          onChange={(e) =>
                            setRoundSettings({ enabled: e.target.checked })
                          }
                          className="size-3.5 accent-[#4D247D]"
                        />
                        Gate stops by round timer
                      </label>
                      <div className="border-t border-[#161924]/[0.06] pt-2.5">
                        <button
                          type="button"
                          disabled={round.round === 0}
                          onClick={resetRoundsToStart}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6D7487] transition-colors hover:text-[#161924] disabled:opacity-40"
                        >
                          <RotateCcw className="size-3" />
                          Back to round 1
                        </button>
                      </div>
                    </div>
                  </details>
                </div>

                {/* Whisper-thin organic progress line */}
                {round.enabled && round.round > 0 && (
                  <div className="absolute inset-x-0 bottom-0 h-[3px] bg-[#E7ECF2]">
                    <div
                      className={`h-full transition-[width] duration-500 ease-snappy ${
                        timerUrgent ? "bg-[#B8253C]" : "bg-[#4D247D]"
                      } ${shownStatus === "paused" ? "opacity-45" : ""}`}
                      style={{ width: `${timePct}%` }}
                    />
                  </div>
                )}
              </section>

              {/* Conditional Alerts */}
              {missingAlertsCount > 0 && (
                <div className="reveal-soft flex items-start gap-2.5 rounded-[14px] border border-[#B8253C]/25 bg-[#FDF1F3] px-4 py-3.5 text-xs font-medium leading-relaxed text-[#B8253C]">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {missingAlertsCount} table
                    {missingAlertsCount === 1 ? "" : "s"} reported judge missing
                    in Round {currentRound}. Select the highlighted table.
                  </span>
                </div>
              )}

              {round.enabled && !roundOpen && missedStops.length > 0 && (
                <div className="reveal-soft flex flex-col gap-3 rounded-[14px] border border-[#A86214]/25 bg-[#FBF5E9] px-4 py-3.5">
                  <span className="text-xs font-medium text-[#8A4F0E]">
                    {missedStops.length}{" "}
                    {missedStops.length === 1 ? "table" : "tables"} missed a
                    judge in ended rounds.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const res = planAndStartCatchUp();
                      if (res.moved === 0) {
                        notify(
                          "Every present judge has already seen those tables — add a floater manually.",
                        );
                      }
                    }}
                    className="btn-organizer min-h-8 h-8 px-3 text-xs"
                  >
                    Start catch-up round
                  </button>
                </div>
              )}

              {/* Unboxed Editorial Room Pulse (resting directly on warm linen) */}
              <div className="flex flex-col gap-3 px-2 pt-1 text-xs text-[#6D7487]">
                <div className="flex items-baseline justify-between border-b border-[#161924]/[0.07] pb-2.5">
                  <span>Teams complete</span>
                  <span className="font-display text-base font-medium tabular-nums text-[#161924]">
                    {fullyJudgedCount} / {activeTeams.length}
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-b border-[#161924]/[0.07] pb-2.5">
                  <span>Marks submitted</span>
                  <span className="font-display text-base font-medium tabular-nums text-[#161924]">
                    {submittedMarksCount} / {totalRequiredMarks}
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-b border-[#161924]/[0.07] pb-2.5">
                  <span>Active judges</span>
                  <span className="font-medium tabular-nums text-[#161924]">
                    {busyJudgesCount} of {presentJudges.length}
                  </span>
                </div>
                {longestHold && (
                  <div className="flex items-baseline justify-between">
                    <span className={holdTooLong ? "font-medium text-[#8A4F0E]" : ""}>
                      Longest hold
                    </span>
                    <span className="font-medium tabular-nums text-[#161924]">
                      {formatHold(longestHold.ms)} ({longestHold.judge})
                    </span>
                  </div>
                )}
                {unfinishedStops.length > 0 && (
                  <span className="pt-1 text-[#8A4F0E]">
                    {unfinishedStops.length} late submission pending
                  </span>
                )}
              </div>
            </aside>

            {/* RIGHT ASYMMETRIC COLUMN (col-span-8, subtle offset): EXPO FLOOR / MATRIX */}
            <section
              aria-labelledby="tables-title"
              className="rounded-[18px] border border-[#161924]/[0.08] bg-[#FCFDFE] p-6 shadow-dashboard-card sm:p-7 lg:col-span-8 lg:mt-3"
            >
              {/* Workspace Header */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div>
                    <h2
                      id="tables-title"
                      className="m-0 font-display text-xl font-medium tracking-[-0.02em] text-[#161924]"
                    >
                      {controlSurface === "floor" ? "Expo Floor" : "Round Matrix"}
                    </h2>
                    <HandSquiggle className="mt-0.5 h-1.5 w-16 text-[#4D247D]/45" />
                  </div>
                  <div className="inline-flex rounded-[10px] bg-[#E7ECF2] p-0.5">
                    <button
                      type="button"
                      onClick={() => setControlSurface("floor")}
                      className={`rounded-[8px] px-3 py-1 text-xs font-medium transition-all duration-200 ease-snappy active:scale-[0.97] ${
                        controlSurface === "floor"
                          ? "bg-[#FCFDFE] text-[#161924] shadow-dashboard-secondary-btn"
                          : "text-[#6D7487] hover:text-[#161924]"
                      }`}
                    >
                      Floor
                    </button>
                    <button
                      type="button"
                      onClick={() => setControlSurface("matrix")}
                      className={`rounded-[8px] px-3 py-1 text-xs font-medium transition-all duration-200 ease-snappy active:scale-[0.97] ${
                        controlSurface === "matrix"
                          ? "bg-[#FCFDFE] text-[#161924] shadow-dashboard-secondary-btn"
                          : "text-[#6D7487] hover:text-[#161924]"
                      }`}
                    >
                      Matrix
                    </button>
                  </div>
                </div>

                {controlSurface === "floor" ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSwapOpen(true)}
                      className="btn-outline min-h-8 h-8 px-3 text-xs"
                    >
                      <ArrowLeftRight className="size-3.5" />
                      Swap
                    </button>
                    <button
                      type="button"
                      disabled={round.judgingStarted || floorRefreshing}
                      onClick={() =>
                        triggerFloorRefresh(() => {
                          const err = reAutoAssign();
                          if (err) notify(err);
                        })
                      }
                      title={
                        round.judgingStarted
                          ? "Auto-assign locks once judging starts"
                          : "Rebuild snake routes"
                      }
                      className="btn-outline min-h-8 h-8 px-3 text-xs"
                    >
                      <RefreshCw
                        className={`size-3.5 ${floorRefreshing ? "animate-spin" : ""}`}
                      />
                      Assign
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-[#6D7487]">
                    {presentJudges.length} judges, {round.totalRounds} rounds
                  </span>
                )}
              </div>

              {controlSurface === "floor" ? (
                <>
                  {/* Legend + Organic Slight-Tilt Stage Marker */}
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#161924]/[0.06] pb-3.5">
                    <span className="inline-block -rotate-[0.7deg] rounded-[6px] border border-[#161924]/[0.09] bg-[#F3F5F8] px-2.5 py-0.5 text-[11px] font-medium text-[#464C5E]">
                      Main Stage (front)
                    </span>
                    <ul className="m-0 flex list-none flex-wrap items-center gap-3.5 p-0 text-xs text-[#6D7487]">
                      {(["judging", "waiting", "finished", "absent"] as SpotKind[]).map(
                        (k) => (
                          <li key={k} className="flex items-center gap-1.5">
                            <span className={`size-2 rounded-full ${SPOT_STYLES[k].dot}`} />
                            <span>
                              {SPOT_STYLES[k].label}{" "}
                              <span className="tabular-nums text-[#161924]">
                                {spotCounts[k]}
                              </span>
                            </span>
                          </li>
                        ),
                      )}
                    </ul>
                  </div>

                  {floorRefreshing ? (
                    <FloorSkeleton />
                  ) : (
                    /* Clean, Tactile Table Grid */
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      {physicalOrder.map((physNum) => {
                        const rowIdx = Math.floor((physNum - 1) / PHYSICAL_COLS);
                        const spotA = (physNum - 1) * SPOTS_PER_PHYSICAL_TABLE + 1;
                        const spotB = spotA + 1;
                        const pair =
                          rowIdx % 2 === 0 ? [spotA, spotB] : [spotB, spotA];

                        return (
                          <div
                            key={physNum}
                            className="flex items-stretch overflow-hidden rounded-[12px] border border-[#161924]/[0.08] bg-[#FCFDFE] shadow-[inset_0_1px_0_rgba(253,252,249,0.9)] transition-all duration-200 ease-snappy hover:border-[#161924]/[0.16]"
                          >
                            {pair.map((spotNum) => {
                              const kind = spotKindOf(spotNum);
                              const style = SPOT_STYLES[kind];
                              const team = teamByTable.get(spotNum);
                              const tStops = activeStops.filter(
                                (s) => s.tableNumber === spotNum,
                              );
                              const doneCount = tStops.filter(
                                (s) => s.status === "done",
                              ).length;
                              const activeStop = tStops.find(
                                (s) => s.status === "in_progress",
                              );
                              const holdLabel = activeStop?.startedAt
                                ? formatHold(now - activeStop.startedAt)
                                : null;
                              const judgeMissing =
                                currentRound !== null &&
                                tStops.some(
                                  (s) =>
                                    s.position === currentRound &&
                                    s.status === "assigned" &&
                                    !s.startedAt &&
                                    s.missingReportedAt !== null,
                                );

                              return (
                                <button
                                  key={spotNum}
                                  type="button"
                                  onClick={() => setSelectedTable(spotNum)}
                                  className={`group flex min-h-[86px] min-w-0 flex-1 flex-col gap-1 border-r border-[#161924]/[0.06] p-3 text-left transition-all duration-200 ease-snappy last:border-r-0 hover:bg-[#F2ECF8]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4D247D]/35 active:scale-[0.985] ${style.box} ${
                                    judgeMissing
                                      ? "ring-2 ring-inset ring-[#B8253C]"
                                      : ""
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-display text-sm font-medium tabular-nums text-[#6D7487] transition-colors group-hover:text-[#4D247D]">
                                      {String(spotNum).padStart(2, "0")}
                                    </span>
                                    <span
                                      className={`size-2 shrink-0 rounded-full transition-transform duration-300 ease-spring group-hover:scale-125 ${style.dot}`}
                                    />
                                  </div>
                                  <span className="line-clamp-2 text-[13px] font-medium leading-snug text-[#161924]">
                                    {team
                                      ? team.name
                                      : kind === "off"
                                        ? "Reserve"
                                        : "Open"}
                                  </span>
                                  {judgeMissing ? (
                                    <span className="mt-auto truncate text-[11px] font-semibold text-[#B8253C]">
                                      Missing judge
                                    </span>
                                  ) : team ? (
                                    <span className="mt-auto truncate text-[11px] tabular-nums text-[#6D7487]">
                                      {doneCount}/{tStops.length}
                                      {holdLabel ? ` (${holdLabel})` : ""}
                                    </span>
                                  ) : null}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <div className="max-h-[540px] overflow-auto rounded-[12px] border border-[#161924]/[0.08]">
                <table className="w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr>
                      <th className="sticky left-0 top-0 z-20 min-w-[165px] border-b border-[#DFE5EE] bg-[#FCFDFE] px-3 py-2.5 text-left font-semibold">
                        Judge
                      </th>
                      {Array.from({ length: round.totalRounds }, (_, i) => i + 1).map(
                        (n) => (
                          <th
                            key={n}
                            scope="col"
                            className={`sticky top-0 z-10 min-w-[132px] border-b border-[#DFE5EE] px-2.5 py-2.5 text-left font-semibold ${
                              n === currentRound
                                ? "bg-[#F4F0F9] text-[#3D1C66]"
                                : "bg-[#FCFDFE]"
                            }`}
                          >
                            Round {n}
                            {n === currentRound ? " — now" : ""}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {state.judges
                      .filter((j) => j.type === "organizer")
                      .map((j) => {
                        const jStops = activeStops.filter(
                          (s) => s.judgeId === j.id,
                        );
                        const byPos = new Map(
                          jStops.map((s) => [s.position, s]),
                        );
                        return (
                          <tr key={j.id}>
                            <th
                              scope="row"
                              className="sticky left-0 z-10 border-b border-[#E7ECF2] bg-[#FCFDFE] px-3 py-2 text-left"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-[#161924]">
                                  J{j.number} — {j.name}
                                </span>
                                {j.noShow && (
                                  <span className="rounded bg-[#fdecea] px-1.5 py-0.5 text-[10px] font-bold text-[#b42318]">
                                    No-show
                                  </span>
                                )}
                              </div>
                            </th>
                            {Array.from(
                              { length: round.totalRounds },
                              (_, i) => i + 1,
                            ).map((n) => {
                              const stop = byPos.get(n);
                              const team = stop
                                ? teamByTable.get(stop.tableNumber)
                                : undefined;
                              const cellKind = (
                                s: JudgingStop,
                              ): GridCellKind =>
                                s.status === "assigned" &&
                                currentRound !== null &&
                                (s.position < currentRound ||
                                  (s.position === currentRound &&
                                    shownStatus === "closed"))
                                  ? "missed"
                                  : s.status;

                              return (
                                <td
                                  key={n}
                                  className={`border-b border-[#E7ECF2] p-1 align-top ${
                                    n === currentRound ? "bg-[#f7f3fe]" : ""
                                  }`}
                                >
                                  {stop ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedTable(stop.tableNumber)
                                      }
                                      className={`flex min-h-[46px] w-full flex-col rounded-lg border px-2 py-1 text-left transition-all hover:brightness-95 ${GRID_CELL[cellKind(stop)]}`}
                                    >
                                      <span className="truncate text-xs font-semibold leading-tight">
                                        {team?.name ??
                                          `Table ${stop.tableNumber}`}
                                      </span>
                                      <span className="text-[11px] tabular-nums opacity-75">
                                        Table {stop.tableNumber}
                                      </span>
                                    </button>
                                  ) : (
                                    <span className="block px-2 py-2 text-xs text-[#A1A1AA]">
                                      –
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              )}
            </section>
          </div>
        )}

        {/* ===================== TAB 2: ROUNDS BOARD ===================== */}
        {tab === "board" && (
          <section className="control-card">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-xl border border-[#DFE5EE] bg-[#F3F5F8] p-0.5">
                {(
                  [
                    ["team", "By team"],
                    ["judge", "By judge"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBoardMode(id)}
                    className={`min-h-9 rounded-[10px] px-4 text-sm font-semibold transition-colors ${
                      boardMode === id
                        ? "bg-[#4D247D] text-white"
                        : "text-[#161924]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6D7487]" />
                <input
                  value={boardQuery}
                  onChange={(e) => setBoardQuery(e.target.value)}
                  placeholder={
                    boardMode === "team"
                      ? "Find a team or table…"
                      : "Find a judge or team…"
                  }
                  className="dashboard-field w-full pl-9"
                />
              </div>
              <span className="ml-auto rounded-full bg-dashboard-bg-highlight px-3 py-1 text-xs font-semibold text-dashboard-text-active">
                {state.boardVisibleToParticipants
                  ? "Participants can see their live table status"
                  : "Hidden from participants"}
              </span>
            </div>

            {(() => {
              const q = boardQuery.trim().toLowerCase();
              const filteredTeams = state.teams.filter(
                (t) =>
                  !q ||
                  t.name.toLowerCase().includes(q) ||
                  String(t.tableNumber ?? "").includes(q) ||
                  t.track.toLowerCase().includes(q),
              );
              const filteredJudges = state.judges
                .filter((j) => j.type === "organizer")
                .filter(
                  (j) =>
                    !q ||
                    j.name.toLowerCase().includes(q) ||
                    `judge ${j.number}`.includes(q),
                );
              const noMatches =
                boardMode === "team"
                  ? filteredTeams.length === 0
                  : filteredJudges.length === 0;

              if (noMatches) {
                return (
                  <EmptyStatePanel
                    title="No matching assignments"
                    detail={`Nothing in the ${boardMode === "team" ? "team" : "judge"} schedule matched "${boardQuery}".`}
                    actionLabel="Clear filter"
                    onAction={() => setBoardQuery("")}
                  />
                );
              }
              return null;
            })()}

            <div className="max-h-[65vh] overflow-auto rounded-[12px] border border-[#161924]/[0.08]">
              <table className="w-full border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th className="sticky left-0 top-0 z-20 min-w-[175px] border-b border-[#DFE5EE] bg-[#FCFDFE] px-3 py-2.5 text-left font-semibold">
                      {boardMode === "team" ? "Team" : "Judge"}
                    </th>
                    {Array.from(
                      { length: round.totalRounds },
                      (_, i) => i + 1,
                    ).map((n) => (
                      <th
                        key={n}
                        className={`sticky top-0 z-10 min-w-[125px] border-b border-[#DFE5EE] px-2.5 py-2.5 text-left font-semibold ${
                          n === currentRound
                            ? "bg-dashboard-bg-highlight text-dashboard-text-active"
                            : "bg-[#FCFDFE]"
                        }`}
                      >
                        Round {n}
                        {n === currentRound ? " — now" : ""}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {boardMode === "team"
                    ? state.teams
                        .filter((t) => {
                          const q = boardQuery.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            t.name.toLowerCase().includes(q) ||
                            String(t.tableNumber ?? "").includes(q) ||
                            t.track.toLowerCase().includes(q)
                          );
                        })
                        .map((t) => {
                          const tStops = activeStops.filter(
                            (s) => s.tableNumber === t.tableNumber,
                          );
                          const byRound = new Map(
                            tStops.map((s) => [s.position, s]),
                          );
                          return (
                            <tr key={t.id}>
                              <th className="sticky left-0 z-10 border-b border-[#E7ECF2] bg-[#FCFDFE] px-3 py-2 text-left">
                                <span className="block font-semibold text-[#161924]">
                                  {t.name}
                                </span>
                                <span className="text-xs font-medium text-[#6D7487]">
                                  Table {t.tableNumber ?? "–"} — {t.track}
                                </span>
                              </th>
                              {Array.from(
                                { length: round.totalRounds },
                                (_, i) => i + 1,
                              ).map((n) => {
                                const stop = byRound.get(n);
                                const j = stop
                                  ? judgeById.get(stop.judgeId)
                                  : undefined;
                                return (
                                  <td
                                    key={n}
                                    className={`border-b border-[#E7ECF2] p-1 ${
                                      n === currentRound
                                        ? "bg-dashboard-bg-highlight/40"
                                        : ""
                                    }`}
                                  >
                                    {stop ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSelectedTable(stop.tableNumber)
                                        }
                                        className={`flex min-h-[44px] w-full flex-col rounded-lg border px-2 py-1 text-left ${GRID_CELL[stop.status]}`}
                                      >
                                        <span className="text-xs font-semibold">
                                          Judge {j?.number ?? "?"}
                                        </span>
                                        <span className="truncate text-[11px] opacity-75">
                                          {j?.name}
                                        </span>
                                      </button>
                                    ) : (
                                      <span className="block px-2 py-1 text-xs text-[#A1A1AA]">
                                        –
                                      </span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })
                    : state.judges
                        .filter((j) => j.type === "organizer")
                        .filter((j) => {
                          const q = boardQuery.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            j.name.toLowerCase().includes(q) ||
                            `judge ${j.number}`.includes(q)
                          );
                        })
                        .map((j) => {
                          const jStops = activeStops.filter(
                            (s) => s.judgeId === j.id,
                          );
                          const byRound = new Map(
                            jStops.map((s) => [s.position, s]),
                          );
                          return (
                            <tr key={j.id}>
                              <th className="sticky left-0 z-10 border-b border-[#E7ECF2] bg-[#FCFDFE] px-3 py-2 text-left">
                                <span className="block font-semibold text-[#161924]">
                                  Judge {j.number}
                                </span>
                                <span className="text-xs font-medium text-[#6D7487]">
                                  {j.name}
                                </span>
                              </th>
                              {Array.from(
                                { length: round.totalRounds },
                                (_, i) => i + 1,
                              ).map((n) => {
                                const stop = byRound.get(n);
                                const team = stop
                                  ? teamByTable.get(stop.tableNumber)
                                  : undefined;
                                return (
                                  <td
                                    key={n}
                                    className={`border-b border-[#E7ECF2] p-1 ${
                                      n === currentRound
                                        ? "bg-dashboard-bg-highlight/40"
                                        : ""
                                    }`}
                                  >
                                    {stop ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSelectedTable(stop.tableNumber)
                                        }
                                        className={`flex min-h-[44px] w-full flex-col rounded-lg border px-2 py-1 text-left ${GRID_CELL[stop.status]}`}
                                      >
                                        <span className="truncate text-xs font-semibold">
                                          {team?.name ??
                                            `Table ${stop.tableNumber}`}
                                        </span>
                                        <span className="text-[11px] tabular-nums opacity-75">
                                          Table {stop.tableNumber}
                                        </span>
                                      </button>
                                    ) : (
                                      <span className="block px-2 py-1 text-xs text-[#A1A1AA]">
                                        –
                                      </span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ===================== TAB 3: RESULTS & LEADERBOARD ===================== */}
        {tab === "results" && (
          <>
            <section className="control-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="m-0 text-lg font-bold">
                    Bias-Adjusted Ranking (judging_normalize)
                  </h2>
                  <p className="m-0 mt-0.5 text-xs text-[#6D7487]">
                    Removes per-judge scoring bias, centers the room mean at
                    5.0, and scales the top 10% cutoff to 10.0. Click any team
                    row to expand individual judge breakdowns.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter by track"
                    value={trackFilter}
                    onChange={(e) => setTrackFilter(e.target.value)}
                    className="dashboard-field"
                  >
                    {tracks.map((tr) => (
                      <option key={tr} value={tr}>
                        {tr === "ALL" ? "All tracks" : tr}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Sort by"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as "normalized" | "raw" | "special",
                      )
                    }
                    className="dashboard-field"
                  >
                    <option value="normalized">Sort: Normalized score</option>
                    <option value="raw">Sort: Raw average</option>
                    <option value="special">
                      Sort:{" "}
                      {state.format === "hackathon"
                        ? "Adventure score"
                        : "Q&A Boldness"}
                    </option>
                  </select>
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="btn-outline"
                  >
                    <Download className="size-4" />
                    Export CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#DFE5EE]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#DFE5EE] bg-[#F3F5F8] text-xs  text-[#6D7487]">
                      <th className="px-3 py-3">Rank</th>
                      <th className="px-3 py-3">Team</th>
                      <th className="px-3 py-3">Track</th>
                      <th className="px-3 py-3">Marks</th>
                      <th className="px-3 py-3">Raw avg</th>
                      <th className="px-3 py-3">Normalized</th>
                      <th className="px-3 py-3">
                        {state.format === "hackathon"
                          ? "Adventure"
                          : "Q&A Bold"}
                      </th>
                      <th className="px-3 py-3">Super likes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results
                      .filter(
                        (r) =>
                          trackFilter === "ALL" || r.team.track === trackFilter,
                      )
                      .sort((a, b) => {
                        if (a.isAbsent !== b.isAbsent)
                          return a.isAbsent ? 1 : -1;
                        if (sortBy === "raw") {
                          return (b.rawAverage ?? -1) - (a.rawAverage ?? -1);
                        }
                        if (sortBy === "special") {
                          return (
                            (b.specialSubscore ?? -1) -
                            (a.specialSubscore ?? -1)
                          );
                        }
                        return (
                          (b.normalizedScore ?? -1) -
                          (a.normalizedScore ?? -1)
                        );
                      })
                      .map((r) => {
                        const expanded = expandedTeamId === r.team.id;
                        return (
                          <Fragment key={r.team.id}>
                            <tr
                              onClick={() =>
                                setExpandedTeamId(expanded ? null : r.team.id)
                              }
                              className={`cursor-pointer border-b border-[#E7ECF2] transition-colors hover:bg-[#F3F5F8] ${
                                r.isAbsent ? "bg-[#fdecea]/40 opacity-75" : ""
                              }`}
                            >
                              <td className="px-3 py-3 font-bold tabular-nums">
                                {r.isAbsent ? (
                                  <span className="rounded bg-[#fdecea] px-2 py-0.5 text-xs text-[#b42318]">
                                    Absent
                                  </span>
                                ) : r.rank !== null ? (
                                  <span
                                    className={`inline-flex size-7 items-center justify-center rounded-full text-xs font-bold ${
                                      r.rank <= 3
                                        ? "bg-[#F4F0F9] text-[#3D1C66]"
                                        : "text-[#6D7487]"
                                    }`}
                                  >
                                    #{r.rank}
                                  </span>
                                ) : (
                                  "—"
                                )}
                              </td>
                              <td className="px-3 py-3">
                                <span className="font-semibold text-[#161924]">
                                  {r.team.name}
                                </span>
                                <span className="ml-2 text-xs tabular-nums text-[#6D7487]">
                                  Table {r.team.tableNumber ?? "–"}
                                </span>
                              </td>
                              <td className="px-3 py-3">
                                <span className="rounded-full bg-[#edf3fa] px-2.5 py-0.5 text-xs font-semibold text-[#1c3550]">
                                  {r.team.track}
                                </span>
                              </td>
                              <td className="px-3 py-3 tabular-nums text-[#6D7487]">
                                {r.marksCount} / {r.expectedMarks}
                              </td>
                              <td className="px-3 py-3 font-semibold tabular-nums text-[#6D7487]">
                                {r.rawAverage !== null
                                  ? r.rawAverage.toFixed(2)
                                  : "—"}
                              </td>
                              <td className="px-3 py-3">
                                {r.normalizedScore !== null ? (
                                  <span className="rounded-lg bg-[#F4F0F9] px-2.5 py-1 text-sm font-bold tabular-nums text-[#3D1C66]">
                                    {r.normalizedScore.toFixed(2)}
                                  </span>
                                ) : (
                                  "—"
                                )}
                              </td>
                              <td className="px-3 py-3 font-semibold tabular-nums text-[#1c3550]">
                                {r.specialSubscore !== null
                                  ? r.specialSubscore.toFixed(2)
                                  : "—"}
                              </td>
                              <td className="px-3 py-3">
                                {r.superLikes > 0 ? (
                                  <span className="inline-flex items-center gap-1 font-bold text-[#9a6700]">
                                    <Bookmark className="size-4 fill-[#f6c453] text-[#c78a00]" />
                                    {r.superLikes}
                                  </span>
                                ) : (
                                  <span className="text-[#A1A1AA]">0</span>
                                )}
                              </td>
                            </tr>
                            {expanded && (
                              <tr
                                key={`${r.team.id}-detail`}
                                className="border-b border-[#DFE5EE] bg-[#f8fafd]"
                              >
                                <td colSpan={8} className="px-4 py-3">
                                  {r.marks.length === 0 ? (
                                    <p className="m-0 text-xs text-[#6D7487]">
                                      No marks recorded yet for {r.team.name}.
                                    </p>
                                  ) : (
                                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                      {r.marks.map((m) => (
                                        <div
                                          key={m.id}
                                          className="rounded-xl border border-[#DFE5EE] bg-[#FCFDFE] p-3"
                                        >
                                          <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-[#161924]">
                                              J{m.judgeNumber} — {m.judgeName}
                                            </span>
                                            <span className="text-sm font-bold tabular-nums text-[#4D247D]">
                                              {m.score.toFixed(1)}
                                            </span>
                                          </div>
                                          <p className="m-0 mt-1 text-[11px] tabular-nums text-[#6D7487]">
                                            {rubric.criteria
                                              .filter(
                                                (c) =>
                                                  m.ratings[c.id] !== undefined,
                                              )
                                              .map(
                                                (c) =>
                                                  `${c.name.split(" ")[0]} ${Number(m.ratings[c.id]).toFixed(1)}`,
                                              )
                                              .join(" — ")}
                                          </p>
                                          {m.notes && (
                                            <p className="m-0 mt-1.5 text-xs italic text-[#1c3550]">
                                              &ldquo;{m.notes}&rdquo;
                                            </p>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Results Spreadsheet card (ControlResultsSheet) */}
            <section className="control-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="m-0 flex items-center gap-2 text-lg font-bold">
                    <FileSpreadsheet className="size-5 text-[#4D247D]" />
                    Results spreadsheet
                  </h2>
                  <p className="m-0 mt-1 text-sm text-[#6D7487]">
                    When judging wraps up, publish the Top 20 overall and Top 20{" "}
                    {state.format === "hackathon"
                      ? "Adventure"
                      : "Case Strategy"}{" "}
                    teams with judge breakdowns to the deliberation sheet.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSheetExportedAt(Date.now());
                    notify(
                      `Published ${results.filter((r) => !r.isAbsent).length} active teams and ${state.marks.length} marks to deliberation sheet.`,
                    );
                  }}
                  className="btn-organizer"
                >
                  Write results to sheet
                </button>
              </div>
              {sheetExportedAt && (
                <p className="m-0 flex items-center gap-2 rounded-xl bg-[#e3f4e6] px-3.5 py-2.5 text-sm font-semibold text-[#14532d]">
                  <CircleCheck className="size-4 shrink-0" />
                  Wrote {results.filter((r) => !r.isAbsent).length} teams and{" "}
                  {state.marks.length} marks to the deliberation sheet (mock
                  sync complete).
                </p>
              )}
            </section>
          </>
        )}

        {/* ===================== TAB 4: JUDGES & RUBRIC ===================== */}
        {tab === "roster" && (
          <div className="grid gap-5 lg:grid-cols-3">
            {/* Judge Roster (2 cols) */}
            <section className="control-card lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="m-0 text-lg font-bold">Judge Roster</h2>
                  <p className="m-0 mt-0.5 text-xs text-[#6D7487]">
                    Monitor judge progress, scoring bias relative to peers, mark
                    no-shows, or hand off unfinished stops to a floater.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#DFE5EE]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#DFE5EE] bg-[#F3F5F8] text-xs  text-[#6D7487]">
                      <th className="px-3 py-2.5">Judge</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Progress</th>
                      <th className="px-3 py-2.5">Bias delta</th>
                      <th className="px-3 py-2.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.judges.map((j) => {
                      const jStops = activeStops.filter(
                        (s) => s.judgeId === j.id,
                      );
                      const done = jStops.filter(
                        (s) => s.status === "done",
                      ).length;
                      const openCount = jStops.filter(
                        (s) =>
                          s.status === "assigned" || s.status === "in_progress",
                      ).length;
                      const bias = judgeBiases[j.id];
                      const isFloater =
                        j.type === "organizer" && jStops.length === 0;

                      return (
                        <tr
                          key={j.id}
                          className={`border-b border-[#E7ECF2] ${j.noShow ? "bg-[#fdecea]/40" : ""}`}
                        >
                          <td className="px-3 py-2.5">
                            <span className="font-semibold text-[#161924]">
                              J{j.number} — {j.name}
                            </span>
                            <span className="block text-xs text-[#6D7487]">
                              {j.roleTitle} — {j.organization}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                j.type === "sponsor"
                                  ? "bg-[#F4F0F9] text-[#3D1C66]"
                                  : isFloater
                                    ? "bg-[#F4F0F9] text-[#3D1C66]"
                                    : "bg-[#edf3fa] text-[#1c3550]"
                              }`}
                            >
                              {j.type === "sponsor"
                                ? "Sponsor room"
                                : isFloater
                                  ? "Floater"
                                  : "General"}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 tabular-nums">
                            {j.type === "sponsor" ? (
                              <span className="text-xs text-[#6D7487]">
                                Separate room
                              </span>
                            ) : (
                              <span className="font-semibold text-[#161924]">
                                {done} / {jStops.length} stops
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums">
                            {bias && bias.count > 0 ? (
                              <span
                                className={`font-semibold ${
                                  Math.abs(bias.avgDiff) >= 0.6
                                    ? "text-[#8a4300]"
                                    : "text-[#08559c]"
                                }`}
                              >
                                {bias.avgDiff > 0 ? "+" : ""}
                                {bias.avgDiff.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-xs text-[#A1A1AA]">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {j.type === "organizer" && (
                              <div className="flex flex-wrap gap-1.5">
                                {openCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHandoffFrom(
                                        handoffFrom === j.id ? null : j.id,
                                      );
                                      setHandoffTo("");
                                      setHandoffError(null);
                                    }}
                                    className="rounded-lg border border-[#DFE5EE] bg-[#FCFDFE] px-2.5 py-1 text-xs font-semibold text-[#161924] hover:bg-[#F4F4F6]"
                                  >
                                    Hand off ({openCount})
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => toggleJudgeNoShow(j.id)}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                                    j.noShow
                                      ? "border-[#8cc99a] bg-[#e3f4e6] text-[#14532d]"
                                      : "border-[#e7b4ad] bg-[#FCFDFE] text-[#b42318] hover:bg-[#fdecea]"
                                  }`}
                                >
                                  <UserX className="size-3.5" />
                                  {j.noShow ? "Restore" : "No-show"}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Inline Hand-off Panel */}
              {handoffFrom && (
                <div className="rounded-xl border border-[#c4b5ea] bg-[#f7f3fe] p-4">
                  <h3 className="m-0 text-sm font-bold text-[#3D1C66]">
                    Hand off unfinished stops from{" "}
                    {judgeById.get(handoffFrom)?.name}
                  </h3>
                  <p className="m-0 mt-1 text-xs text-[#6D7487]">
                    All assigned/in-progress stops move to the end of the
                    receiving judge&apos;s walking list (great for floaters!).
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <select
                      value={handoffTo}
                      onChange={(e) => {
                        setHandoffTo(e.target.value);
                        setHandoffError(null);
                      }}
                      className="dashboard-field min-w-0 flex-1"
                    >
                      <option value="">Choose receiving judge…</option>
                      {state.judges
                        .filter(
                          (j) =>
                            j.id !== handoffFrom &&
                            j.type === "organizer" &&
                            !j.noShow,
                        )
                        .map((j) => (
                          <option key={j.id} value={j.id}>
                            J{j.number} — {j.name} ({j.roleTitle})
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      disabled={!handoffTo}
                      onClick={() => {
                        const err = handoffJudgeStops(handoffFrom, handoffTo);
                        if (err) {
                          setHandoffError(err);
                        } else {
                          setHandoffFrom(null);
                          setHandoffTo("");
                        }
                      }}
                      className="btn-organizer"
                    >
                      Confirm hand-off
                    </button>
                  </div>
                  {handoffError && (
                    <p className="m-0 mt-2 text-xs font-semibold text-[#b42318]">
                      {handoffError}
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* Active Rubric Configuration Preview */}
            <section className="control-card">
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 flex items-center gap-2 text-lg font-bold">
                  <Gavel className="size-5 text-[#4D247D]" />
                  Active Rubric
                </h2>
              </div>
              <p className="m-0 text-xs text-[#6D7487]">
                Switch between Hackathon and Case Competition presets. Judge
                sliders and question banks update immediately.
              </p>

              <div className="grid grid-cols-2 gap-2">
                {(["hackathon", "case"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFormat(mode)}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                      state.format === mode
                        ? "border-[#4D247D] bg-[#F4F0F9] text-[#3D1C66]"
                        : "border-[#DFE5EE] bg-[#FCFDFE] text-[#6D7487] hover:bg-[#F3F5F8]"
                    }`}
                  >
                    <span className="block text-sm font-bold">
                      {mode === "hackathon" ? "Hackathon" : "Case Comp"}
                    </span>
                    <span className="mt-0.5 block opacity-80">
                      {RUBRICS[mode].weighted ? "Weighted" : "Equal weight"}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-2 border-t border-[#DFE5EE] pt-3">
                {rubric.criteria.map((c, idx) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-[#DFE5EE] bg-[#f8fafd] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#161924]">
                        {idx + 1}. {c.name}
                      </span>
                      <span className="rounded bg-[#FCFDFE] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#4D247D] ring-1 ring-[#DFE5EE]">
                        {rubric.weighted
                          ? `Weight ×${c.weight.toFixed(1)}`
                          : "1–10 scale"}
                      </span>
                    </div>
                    <p className="m-0 mt-1 text-xs leading-snug text-[#6D7487]">
                      {c.description}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      <TableDetailModal
        tableNumber={selectedTable}
        onClose={() => setSelectedTable(null)}
      />
      <SwapTablesModal open={swapOpen} onClose={() => setSwapOpen(false)} />
    </div>
  );
}
