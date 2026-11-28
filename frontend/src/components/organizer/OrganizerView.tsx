import { Fragment, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Gavel,
  LayoutGrid,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Smartphone,
  Square,
  Star,
  Trophy,
  UserX,
  Users,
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
import { SwapTablesModal } from "./SwapTablesModal";
import { TableDetailModal } from "./TableDetailModal";

type OrgTab = "control" | "board" | "results" | "roster";

const ROUND_STATUS_LABEL = {
  idle: "Not started",
  running: "Running",
  paused: "Paused",
  closed: "Time's up",
} as const;

const ROUND_STATUS_TONE = {
  idle: "bg-[#eceff4] text-[#4a5d73]",
  running: "bg-[#e4effd] text-[#123d75]",
  paused: "bg-[#fff3d6] text-[#7a5200]",
  closed: "bg-[#fdecea] text-[#7a1a0f]",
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
    label: "Being judged",
    box: "border-[#7aa7e6] bg-[#e4effd]",
    dot: "bg-[#2f6fd0]",
  },
  waiting: {
    label: "Waiting for a judge",
    roundLabel: "Waiting for this round's judge",
    box: "border-[#e5c36a] bg-[#fff3d6]",
    dot: "bg-[#c78a00]",
  },
  finished: {
    label: "All judges done",
    roundLabel: "Scored this round",
    box: "border-[#8cc99a] bg-[#e3f4e6]",
    dot: "bg-[#1f8a3a]",
  },
  absent: {
    label: "Team absent",
    box: "border-[#e7b4ad] bg-[#fdecea]",
    dot: "bg-[#b42318]",
  },
  free: {
    label: "No judge this round",
    box: "border-[#d6dbe5] bg-white",
    dot: "bg-[#8a96a8]",
  },
  empty: {
    label: "No team",
    box: "border-[#d6dbe5] bg-white",
    dot: "bg-[#c3cad8]",
  },
  off: {
    label: "Not in use",
    box: "border-dashed border-[#d6dbe5] bg-[#f3f5f9]",
    dot: "bg-[#d6dbe5]",
  },
};

type GridCellKind = StopStatus | "missed";
const GRID_CELL: Record<GridCellKind, string> = {
  done: "border-[#8cc99a] bg-[#e3f4e6] text-[#14532d]",
  in_progress: "border-[#7aa7e6] bg-[#e4effd] text-[#123d75]",
  assigned: "border-[#d6dbe5] bg-white text-[#0b2238]",
  team_absent: "border-[#e7b4ad] bg-[#fdeceb] text-[#7a1a0f]",
  missed: "border-[#e5c36a] bg-[#fff3d6] text-[#7a5200]",
  cancelled: "border-dashed border-[#d6dbe5] bg-[#f3f5f9] text-[#4a5d73]",
};

function ProgressBar({
  done,
  total,
  color = "bg-[#5b3fa0]",
}: {
  done: number;
  total: number;
  color?: string;
}) {
  const pct = total > 0 ? Math.min(100, (done / total) * 100) : 0;
  return (
    <div aria-hidden className="h-2 overflow-hidden rounded-full bg-[#e3e7ef]">
      <div
        className={`h-2 rounded-full transition-[width] duration-300 ${color}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function OrganizerView() {
  const {
    state,
    rubric,
    now,
    setRole,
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
  const donePct =
    currentRoundStops.length > 0
      ? Math.round((roundDoneCount / currentRoundStops.length) * 100)
      : 0;
  const timerUrgent =
    shownStatus === "closed" || (roundOpen && timeLeftMs <= 60_000);

  return (
    <div className="min-h-[calc(100vh-52px)] bg-dashboard-bg-control text-[#0b2238]">
      {/* Internal Organizer Sub-Navigation */}
      <div className="border-b border-[#d6dbe5] bg-white">
        <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <nav
            aria-label="Organizer sections"
            className="flex flex-wrap items-center gap-1"
          >
            {(
              [
                { id: "control", label: "Control Room", icon: LayoutGrid },
                { id: "board", label: "Rounds Board", icon: ClipboardList },
                { id: "results", label: "Results & Ranking", icon: Trophy },
                { id: "roster", label: "Judges & Rubric", icon: Users },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-[#efe9fb] text-[#3f2a75]"
                      : "text-[#4a5d73] hover:bg-[#eef1f6] hover:text-[#0b2238]"
                  }`}
                >
                  <Icon className="size-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleBoardVisible}
              className={`inline-flex min-h-10 items-center gap-2 rounded-[10px] border px-3 text-xs font-semibold transition-colors sm:text-sm ${
                state.boardVisibleToParticipants
                  ? "border-[#8cc99a] bg-[#e3f4e6] text-[#14532d]"
                  : "border-[#d6dbe5] bg-[#f3f5f9] text-[#4a5d73]"
              }`}
            >
              {state.boardVisibleToParticipants ? (
                <>
                  <Eye className="size-4" />
                  Participant view: Visible
                </>
              ) : (
                <>
                  <EyeOff className="size-4" />
                  Participant view: Hidden
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setRole("judge")}
              className="btn-organizer min-h-10 text-xs sm:text-sm"
            >
              <Smartphone className="size-4" />
              My judging (phone view)
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="mx-auto flex max-w-[1920px] flex-col gap-5 px-4 pb-12 pt-6 sm:px-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-[#4a5d73]">
              Hack Western 13 · Organizers ·{" "}
              {state.format === "hackathon"
                ? "Hackathon Mode"
                : "Case Competition Mode"}
            </span>
            <h1 className="m-0 text-[28px] font-bold leading-tight lg:text-[34px]">
              {tab === "control"
                ? "Judging control room"
                : tab === "board"
                  ? "Live rounds board"
                  : tab === "results"
                    ? "Normalized results & leaderboard"
                    : "Judges roster & rubric configuration"}
            </h1>
            <span className="text-[13px] tabular-nums text-[#4a5d73]">
              Live state synced · Updated {agoLabel}
            </span>
          </div>
          {missingAlertsCount > 0 && tab === "control" && (
            <div className="flex items-center gap-2 rounded-xl border border-[#e7b4ad] bg-[#fdecea] px-3.5 py-2 text-sm font-semibold text-[#7a1a0f]">
              <AlertTriangle className="size-4 shrink-0 text-[#b42318]" />
              <span>
                {missingAlertsCount} table
                {missingAlertsCount === 1 ? "" : "s"} reported judge missing in
                Round {currentRound} — click highlighted table below
              </span>
            </div>
          )}
        </header>

        {/* ===================== TAB 1: CONTROL ROOM ===================== */}
        {tab === "control" && (
          <>
            {/* 5 Progress KPI Tiles (ControlProgress) */}
            <section
              aria-label="Progress"
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5"
            >
              <div className="flex flex-col gap-2 rounded-2xl border border-[#d6dbe5] bg-white p-[18px]">
                <span className="text-sm text-[#4a5d73]">Judging round</span>
                <span className="text-[28px] font-bold tabular-nums leading-tight">
                  {!round.enabled
                    ? "Free order"
                    : round.round === 0
                      ? "Not started"
                      : `Round ${round.round} of ${round.totalRounds}`}
                </span>
                {round.enabled && round.round > 0 && (
                  <>
                    <ProgressBar
                      done={roundDoneCount}
                      total={currentRoundStops.length}
                    />
                    <span className="text-[13px] text-[#4a5d73]">
                      {ROUND_STATUS_LABEL[shownStatus]} · {roundDoneCount} of{" "}
                      {currentRoundStops.length} judges done
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-col gap-2 rounded-2xl border border-[#d6dbe5] bg-white p-[18px]">
                <span className="text-sm text-[#4a5d73]">
                  Teams fully judged
                </span>
                <span className="text-[28px] font-bold tabular-nums leading-tight">
                  {fullyJudgedCount} / {activeTeams.length}
                </span>
                <ProgressBar
                  done={fullyJudgedCount}
                  total={activeTeams.length}
                />
                <span className="text-[13px] text-[#4a5d73]">
                  {absentTables.size > 0
                    ? `${absentTables.size} team absent (excluded)`
                    : "3 judges per table target"}
                </span>
              </div>

              <div className="flex flex-col gap-2 rounded-2xl border border-[#d6dbe5] bg-white p-[18px]">
                <span className="text-sm text-[#4a5d73]">Marks submitted</span>
                <span className="text-[28px] font-bold tabular-nums leading-tight">
                  {submittedMarksCount} / {totalRequiredMarks}
                </span>
                <ProgressBar
                  done={submittedMarksCount}
                  total={totalRequiredMarks}
                  color="bg-[#1f8a3a]"
                />
                <span className="text-[13px] text-[#4a5d73]">
                  {Math.round(
                    (submittedMarksCount / Math.max(1, totalRequiredMarks)) *
                      100,
                  )}
                  % of planned evaluations
                </span>
              </div>

              <div className="flex flex-col gap-2 rounded-2xl border border-[#d6dbe5] bg-white p-[18px]">
                <span className="text-sm text-[#4a5d73]">Judges</span>
                <span className="text-[26px] font-bold tabular-nums leading-tight">
                  {busyJudgesCount} scoring ·{" "}
                  {Math.max(0, presentJudges.length - busyJudgesCount)} waiting
                </span>
                <span className="text-[13px] text-[#4a5d73]">
                  {presentJudges.length} present general judges (
                  {state.judges.filter((j) => j.type === "sponsor").length}{" "}
                  sponsor).
                </span>
              </div>

              <div
                className={`flex flex-col gap-2 rounded-2xl bg-white p-[18px] ${
                  holdTooLong
                    ? "border-[1.5px] border-[#b4570b]"
                    : "border border-[#d6dbe5]"
                }`}
              >
                <span
                  className={`text-sm ${holdTooLong ? "font-semibold text-[#8a3f05]" : "text-[#4a5d73]"}`}
                >
                  Longest hold
                </span>
                <span className="text-[28px] font-bold tabular-nums leading-tight">
                  {longestHold ? formatHold(longestHold.ms) : "—"}
                </span>
                <span
                  className={`text-[13px] ${holdTooLong ? "font-medium text-[#6b3a10]" : "text-[#4a5d73]"}`}
                >
                  {longestHold
                    ? `${longestHold.judge} on ${longestHold.team}.${holdTooLong ? ` Over ${Math.round(holdLimitMs / 60_000)}m limit` : ""}`
                    : "No one is holding a table right now"}
                </span>
              </div>
            </section>

            {/* Timed Rounds Control Bar (ControlRoundsBar) */}
            <section className="control-card" aria-labelledby="rounds-title">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="rounds-title" className="m-0 text-lg font-bold">
                  Timed Rounds
                </h2>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    round.enabled
                      ? ROUND_STATUS_TONE[shownStatus]
                      : "bg-[#fff3d6] text-[#7a5200]"
                  }`}
                >
                  {round.enabled
                    ? ROUND_STATUS_LABEL[shownStatus]
                    : "Rounds off · judges move freely"}
                </span>
              </div>

              {/* Round Stepper Pills */}
              {round.totalRounds > 0 && (
                <ol
                  aria-label="Rounds"
                  className="m-0 flex list-none flex-wrap gap-1.5 p-0"
                >
                  {Array.from({ length: round.totalRounds }, (_, i) => {
                    const n = i + 1;
                    const stepState =
                      n < round.round ||
                      (n === round.round &&
                        !roundOpen &&
                        shownStatus === "closed")
                        ? "past"
                        : n === round.round
                          ? "now"
                          : "next";
                    return (
                      <li
                        key={n}
                        aria-current={stepState === "now" ? "step" : undefined}
                        className={`flex size-8 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                          stepState === "now"
                            ? "bg-[#5b3fa0] text-white ring-4 ring-[#5b3fa0]/20"
                            : stepState === "past"
                              ? "bg-[#e3f4e6] text-[#1b5e2b]"
                              : "bg-[#eceff4] text-[#4a5d73]"
                        }`}
                      >
                        {n}
                      </li>
                    );
                  })}
                </ol>
              )}

              {/* Clock + Completion Telemetry */}
              {round.enabled && round.round > 0 ? (
                <div className="grid gap-4 rounded-xl bg-[#f6f7fb] p-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#4a5d73]">
                      Round {round.round} · time left
                    </span>
                    <span
                      role="timer"
                      className={`text-5xl font-semibold tabular-nums leading-none ${
                        timerUrgent ? "text-[#b42318]" : "text-[#0b2238]"
                      }`}
                    >
                      {formatTimer(timeLeftMs)}
                    </span>
                    <div className="h-2 overflow-hidden rounded-full bg-[#dde2ec]">
                      <div
                        className={`h-full rounded-full transition-[width] duration-500 ease-linear ${
                          timerUrgent ? "bg-[#b42318]" : "bg-[#5b3fa0]"
                        } ${shownStatus === "paused" ? "opacity-50" : ""}`}
                        style={{ width: `${timePct}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#4a5d73]">
                      Judges done this round
                    </span>
                    <span className="text-5xl font-semibold tabular-nums leading-none text-[#0b2238]">
                      {roundDoneCount}
                      <span className="text-2xl text-[#4a5d73]">
                        {" "}
                        / {currentRoundStops.length}
                      </span>
                    </span>
                    <div className="h-2 overflow-hidden rounded-full bg-[#dde2ec]">
                      <div
                        className="h-full rounded-full bg-[#1f8a3a] transition-[width] duration-300"
                        style={{ width: `${donePct}%` }}
                      />
                    </div>
                    {roundInProgressCount > 0 && (
                      <span className="text-xs text-[#4a5d73]">
                        {roundInProgressCount} judge
                        {roundInProgressCount === 1 ? "" : "s"} actively scoring
                        right now
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="m-0 text-sm text-[#4a5d73]">
                  {round.enabled
                    ? `${round.totalRounds} rounds planned. Press Start round 1 when judges are at their starting tables.`
                    : "Timed rounds are off — judges can visit their assigned tables in any order."}
                </p>
              )}

              {/* Catch-up Round Banner */}
              {round.enabled && !roundOpen && missedStops.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#fff3d6] px-4 py-3">
                  <p className="m-0 text-sm font-semibold text-[#7a5200]">
                    {missedStops.length}{" "}
                    {missedStops.length === 1 ? "table" : "tables"} missed a
                    judge in ended rounds. Plan a catch-up round to reassign
                    them to available judges.
                  </p>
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
                    className="btn-organizer"
                  >
                    Start catch-up round
                  </button>
                </div>
              )}

              {round.enabled && unfinishedStops.length > 0 && (
                <p className="m-0 text-sm text-[#4a5d73]">
                  {unfinishedStops.length}{" "}
                  {unfinishedStops.length === 1 ? "table was" : "tables were"}{" "}
                  started in an earlier round but not sent yet. Those judges can
                  finish them late from <strong>My teams</strong>.
                </p>
              )}

              {/* Action Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                {!roundOpen && (
                  <button
                    type="button"
                    disabled={!round.enabled || noMoreRounds}
                    onClick={startNextRound}
                    className="btn-organizer px-6"
                  >
                    <Play className="size-4" />
                    {noMoreRounds
                      ? "All rounds done"
                      : `Start round ${nextRoundNum}`}
                  </button>
                )}
                {shownStatus === "running" && (
                  <button
                    type="button"
                    onClick={pauseRound}
                    className="btn-outline"
                  >
                    <Pause className="size-4" />
                    Pause timer
                  </button>
                )}
                {shownStatus === "paused" && (
                  <button
                    type="button"
                    onClick={resumeRound}
                    className="btn-organizer px-6"
                  >
                    <Play className="size-4" />
                    Resume timer
                  </button>
                )}
                {roundOpen && (
                  <button
                    type="button"
                    onClick={endRoundNow}
                    className="btn-danger-outline"
                  >
                    <Square className="size-3.5" />
                    End round {round.round} now
                  </button>
                )}

                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={round.round === 0}
                    onClick={resetRoundsToStart}
                    className="btn-outline text-xs"
                  >
                    <RotateCcw className="size-3.5" />
                    Back to round 1
                  </button>
                </div>
              </div>

              {/* Collapsible Settings */}
              <details className="rounded-xl border border-[#e3e7ef] px-4 py-2.5 text-sm">
                <summary className="flex cursor-pointer select-none items-center gap-2 font-semibold text-[#4a5d73]">
                  <SlidersHorizontal className="size-4" />
                  Round settings
                </summary>
                <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3 border-t border-[#eef1f6] pt-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[#4a5d73]">
                    Minutes per round
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        max={30}
                        step={0.5}
                        value={minutesInput}
                        onChange={(e) => setMinutesInput(e.target.value)}
                        className="dashboard-field w-20"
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
                        className="btn-outline"
                      >
                        Save
                      </button>
                    </div>
                  </label>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-[#0b2238]">
                    <input
                      type="checkbox"
                      checked={round.enabled}
                      onChange={(e) =>
                        setRoundSettings({ enabled: e.target.checked })
                      }
                      className="size-4 accent-[#5b3fa0]"
                    />
                    Judges follow timed rounds (gate stops by round number)
                  </label>
                </div>
              </details>
            </section>

            {/* Interactive Snake Room Map (ControlTablesStatus) */}
            <section className="control-card" aria-labelledby="tables-title">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id="tables-title" className="m-0 text-lg font-bold">
                    Live Room Map · Snake Layout ({ROOM_PHYSICAL_TABLES}{" "}
                    physical tables, 2 spots each)
                  </h2>
                  <p className="m-0 mt-0.5 text-xs text-[#4a5d73]">
                    Click any spot to inspect judges, review submitted scores,
                    add a floater, or mark a team absent.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSwapOpen(true)}
                    className="btn-outline"
                  >
                    <ArrowLeftRight className="size-4" />
                    Swap tables
                  </button>
                  <button
                    type="button"
                    disabled={round.judgingStarted}
                    onClick={() => {
                      const err = reAutoAssign();
                      if (err) notify(err);
                    }}
                    title={
                      round.judgingStarted
                        ? "Auto-assign locks once judging starts"
                        : "Rebuild snake routes"
                    }
                    className="btn-outline"
                  >
                    <RefreshCw className="size-4" />
                    Auto-assign
                  </button>
                </div>
              </div>

              {/* Legend */}
              <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-xs font-medium text-[#4a5d73]">
                {(Object.keys(SPOT_STYLES) as SpotKind[]).map((k) => {
                  const st = SPOT_STYLES[k];
                  const label =
                    currentRound !== null && st.roundLabel
                      ? st.roundLabel
                      : st.label;
                  return (
                    <li key={k} className="flex items-center gap-1.5">
                      <span className={`size-2.5 rounded-full ${st.dot}`} />
                      <span>
                        {label}{" "}
                        <strong className="tabular-nums text-[#0b2238]">
                          ({spotCounts[k]})
                        </strong>
                      </span>
                    </li>
                  );
                })}
              </ul>

              {/* 4 Physical Tables per Row in Snake Order */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {physicalOrder.map((physNum) => {
                  const rowIdx = Math.floor((physNum - 1) / PHYSICAL_COLS);
                  const spotA = (physNum - 1) * SPOTS_PER_PHYSICAL_TABLE + 1;
                  const spotB = spotA + 1;
                  const pair =
                    rowIdx % 2 === 0 ? [spotA, spotB] : [spotB, spotA];

                  return (
                    <div
                      key={physNum}
                      className="flex items-stretch rounded-xl bg-[#f6f7fb] p-1 ring-1 ring-[#e3e7ef]"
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
                            className={`flex min-h-[82px] min-w-0 flex-1 flex-col gap-0.5 border-[1.5px] p-2 text-left transition-all first:rounded-l-lg last:rounded-r-lg hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5b3fa0] ${style.box} ${
                              judgeMissing
                                ? "ring-2 ring-inset ring-[#b42318]"
                                : ""
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-sm font-bold tabular-nums text-[#0b2238]">
                                {spotNum}
                              </span>
                              <span
                                className={`size-2.5 shrink-0 rounded-full ${style.dot}`}
                              />
                            </div>
                            <span className="line-clamp-2 text-xs font-semibold leading-tight text-[#0b2238]">
                              {team
                                ? team.name
                                : kind === "off"
                                  ? "Reserve"
                                  : "Open"}
                            </span>
                            {judgeMissing ? (
                              <span className="mt-auto truncate text-[11px] font-bold text-[#b42318]">
                                Judge missing!
                              </span>
                            ) : team ? (
                              <span className="mt-auto truncate text-[11px] font-medium tabular-nums text-[#4a5d73]">
                                {doneCount}/{tStops.length}
                                {holdLabel ? ` · ${holdLabel}` : ""}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Judges by Round Matrix (ControlRoundGrid) */}
            <section
              className="control-card"
              aria-labelledby="round-grid-title"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="round-grid-title" className="m-0 text-lg font-bold">
                  Judges by round · {presentJudges.length} judges,{" "}
                  {round.totalRounds} rounds
                </h2>
                <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-xs text-[#4a5d73]">
                  {(
                    [
                      ["assigned", "To do"],
                      ["in_progress", "Scoring now"],
                      ["done", "Scored"],
                      ["team_absent", "Team absent"],
                      ["missed", "Ran out of time"],
                    ] as [GridCellKind, string][]
                  ).map(([k, label]) => (
                    <li key={k} className="flex items-center gap-1.5">
                      <span
                        className={`size-3 rounded border ${GRID_CELL[k]}`}
                      />
                      {label}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="max-h-[460px] overflow-auto rounded-xl border border-[#e3e7ef]">
                <table className="w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr>
                      <th className="sticky left-0 top-0 z-20 min-w-[165px] border-b border-[#e3e7ef] bg-white px-3 py-2.5 text-left font-semibold">
                        Judge
                      </th>
                      {Array.from({ length: round.totalRounds }, (_, i) => i + 1).map(
                        (n) => (
                          <th
                            key={n}
                            scope="col"
                            className={`sticky top-0 z-10 min-w-[132px] border-b border-[#e3e7ef] px-2.5 py-2.5 text-left font-semibold ${
                              n === currentRound
                                ? "bg-[#efe9fb] text-[#3f2a75]"
                                : "bg-white"
                            }`}
                          >
                            Round {n}
                            {n === currentRound ? " · now" : ""}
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
                              className="sticky left-0 z-10 border-b border-[#eef0f5] bg-white px-3 py-2 text-left"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-[#0b2238]">
                                  J{j.number} · {j.name}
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
                                  className={`border-b border-[#eef0f5] p-1 align-top ${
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
                                    <span className="block px-2 py-2 text-xs text-[#8a96a8]">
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
          </>
        )}

        {/* ===================== TAB 2: ROUNDS BOARD ===================== */}
        {tab === "board" && (
          <section className="control-card">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-xl border border-[#d6dbe5] bg-[#f6f7fb] p-0.5">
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
                        ? "bg-[#5b3fa0] text-white"
                        : "text-[#0b2238]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#4a5d73]" />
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

            <div className="max-h-[65vh] overflow-auto rounded-xl border border-[#e3e7ef]">
              <table className="w-full border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th className="sticky left-0 top-0 z-20 min-w-[175px] border-b border-[#e3e7ef] bg-white px-3 py-2.5 text-left font-semibold">
                      {boardMode === "team" ? "Team" : "Judge"}
                    </th>
                    {Array.from(
                      { length: round.totalRounds },
                      (_, i) => i + 1,
                    ).map((n) => (
                      <th
                        key={n}
                        className={`sticky top-0 z-10 min-w-[125px] border-b border-[#e3e7ef] px-2.5 py-2.5 text-left font-semibold ${
                          n === currentRound
                            ? "bg-dashboard-bg-highlight text-dashboard-text-active"
                            : "bg-white"
                        }`}
                      >
                        Round {n}
                        {n === currentRound ? " · now" : ""}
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
                              <th className="sticky left-0 z-10 border-b border-[#eef0f5] bg-white px-3 py-2 text-left">
                                <span className="block font-semibold text-[#0b2238]">
                                  {t.name}
                                </span>
                                <span className="text-xs font-medium text-[#4a5d73]">
                                  Table {t.tableNumber ?? "–"} · {t.track}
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
                                    className={`border-b border-[#eef0f5] p-1 ${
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
                                      <span className="block px-2 py-1 text-xs text-[#8a96a8]">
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
                              <th className="sticky left-0 z-10 border-b border-[#eef0f5] bg-white px-3 py-2 text-left">
                                <span className="block font-semibold text-[#0b2238]">
                                  Judge {j.number}
                                </span>
                                <span className="text-xs font-medium text-[#4a5d73]">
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
                                    className={`border-b border-[#eef0f5] p-1 ${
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
                                      <span className="block px-2 py-1 text-xs text-[#8a96a8]">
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
                  <p className="m-0 mt-0.5 text-xs text-[#4a5d73]">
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

              <div className="overflow-x-auto rounded-xl border border-[#e3e7ef]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#e3e7ef] bg-[#f6f7fb] text-xs uppercase tracking-wide text-[#4a5d73]">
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
                              className={`cursor-pointer border-b border-[#eef0f5] transition-colors hover:bg-[#f6f7fb] ${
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
                                        ? "bg-[#efe9fb] text-[#3f2a75]"
                                        : "text-[#4a5d73]"
                                    }`}
                                  >
                                    #{r.rank}
                                  </span>
                                ) : (
                                  "—"
                                )}
                              </td>
                              <td className="px-3 py-3">
                                <span className="font-semibold text-[#0b2238]">
                                  {r.team.name}
                                </span>
                                <span className="ml-2 text-xs tabular-nums text-[#4a5d73]">
                                  Table {r.team.tableNumber ?? "–"}
                                </span>
                              </td>
                              <td className="px-3 py-3">
                                <span className="rounded-full bg-[#edf3fa] px-2.5 py-0.5 text-xs font-semibold text-[#1c3550]">
                                  {r.team.track}
                                </span>
                              </td>
                              <td className="px-3 py-3 tabular-nums text-[#4a5d73]">
                                {r.marksCount} / {r.expectedMarks}
                              </td>
                              <td className="px-3 py-3 font-semibold tabular-nums text-[#4a5d73]">
                                {r.rawAverage !== null
                                  ? r.rawAverage.toFixed(2)
                                  : "—"}
                              </td>
                              <td className="px-3 py-3">
                                {r.normalizedScore !== null ? (
                                  <span className="rounded-lg bg-[#efe9fb] px-2.5 py-1 text-sm font-bold tabular-nums text-[#3f2a75]">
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
                                    <Star className="size-4 fill-[#f6c453] text-[#c78a00]" />
                                    {r.superLikes}
                                  </span>
                                ) : (
                                  <span className="text-[#8a96a8]">0</span>
                                )}
                              </td>
                            </tr>
                            {expanded && (
                              <tr
                                key={`${r.team.id}-detail`}
                                className="border-b border-[#e3e7ef] bg-[#f8fafd]"
                              >
                                <td colSpan={8} className="px-4 py-3">
                                  {r.marks.length === 0 ? (
                                    <p className="m-0 text-xs text-[#4a5d73]">
                                      No marks recorded yet for {r.team.name}.
                                    </p>
                                  ) : (
                                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                      {r.marks.map((m) => (
                                        <div
                                          key={m.id}
                                          className="rounded-xl border border-[#e3e7ef] bg-white p-3"
                                        >
                                          <div className="flex items-center justify-between">
                                            <span className="text-xs font-bold text-[#0b2238]">
                                              J{m.judgeNumber} · {m.judgeName}
                                            </span>
                                            <span className="text-sm font-bold tabular-nums text-[#5b3fa0]">
                                              {m.score.toFixed(1)}
                                            </span>
                                          </div>
                                          <p className="m-0 mt-1 text-[11px] tabular-nums text-[#4a5d73]">
                                            {rubric.criteria
                                              .filter(
                                                (c) =>
                                                  m.ratings[c.id] !== undefined,
                                              )
                                              .map(
                                                (c) =>
                                                  `${c.name.split(" ")[0]} ${Number(m.ratings[c.id]).toFixed(1)}`,
                                              )
                                              .join(" · ")}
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
                    <FileSpreadsheet className="size-5 text-[#5b3fa0]" />
                    Results spreadsheet
                  </h2>
                  <p className="m-0 mt-1 text-sm text-[#4a5d73]">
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
                  <CheckCircle2 className="size-4 shrink-0" />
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
                  <p className="m-0 mt-0.5 text-xs text-[#4a5d73]">
                    Monitor judge progress, scoring bias relative to peers, mark
                    no-shows, or hand off unfinished stops to a floater.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#e3e7ef]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#e3e7ef] bg-[#f6f7fb] text-xs uppercase tracking-wide text-[#4a5d73]">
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
                          className={`border-b border-[#eef0f5] ${j.noShow ? "bg-[#fdecea]/40" : ""}`}
                        >
                          <td className="px-3 py-2.5">
                            <span className="font-semibold text-[#0b2238]">
                              J{j.number} · {j.name}
                            </span>
                            <span className="block text-xs text-[#4a5d73]">
                              {j.roleTitle} · {j.organization}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                j.type === "sponsor"
                                  ? "bg-[#efe9fb] text-[#3f2a75]"
                                  : isFloater
                                    ? "bg-[#e4effd] text-[#123d75]"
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
                              <span className="text-xs text-[#4a5d73]">
                                Separate room
                              </span>
                            ) : (
                              <span className="font-semibold text-[#0b2238]">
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
                              <span className="text-xs text-[#8a96a8]">—</span>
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
                                    className="rounded-lg border border-[#d6dbe5] bg-white px-2.5 py-1 text-xs font-semibold text-[#0b2238] hover:bg-[#eef1f6]"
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
                                      : "border-[#e7b4ad] bg-white text-[#b42318] hover:bg-[#fdecea]"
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
                  <h3 className="m-0 text-sm font-bold text-[#3f2a75]">
                    Hand off unfinished stops from{" "}
                    {judgeById.get(handoffFrom)?.name}
                  </h3>
                  <p className="m-0 mt-1 text-xs text-[#4a5d73]">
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
                            J{j.number} · {j.name} ({j.roleTitle})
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
                  <Gavel className="size-5 text-[#5b3fa0]" />
                  Active Rubric
                </h2>
              </div>
              <p className="m-0 text-xs text-[#4a5d73]">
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
                        ? "border-[#5b3fa0] bg-[#efe9fb] text-[#3f2a75]"
                        : "border-[#d6dbe5] bg-white text-[#4a5d73] hover:bg-[#f6f7fb]"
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

              <div className="flex flex-col gap-2 border-t border-[#e3e7ef] pt-3">
                {rubric.criteria.map((c, idx) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-[#e3e7ef] bg-[#f8fafd] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0b2238]">
                        {idx + 1}. {c.name}
                      </span>
                      <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#5b3fa0] ring-1 ring-[#e3e7ef]">
                        {rubric.weighted
                          ? `Weight ×${c.weight.toFixed(1)}`
                          : "1–10 scale"}
                      </span>
                    </div>
                    <p className="m-0 mt-1 text-xs leading-snug text-[#4a5d73]">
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
