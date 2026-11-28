import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  MessageCircleQuestion,
  Monitor,
  Smartphone,
  Sparkles,
  Star,
} from "lucide-react";
import { useJudging } from "../../context/JudgingContext";
import {
  formatScore,
  formatTimer,
  scoreRubric,
  walkHint,
} from "../../data/mockData";
import type { Ratings } from "../../types/judging";
import { RubricScorer } from "../shared/RubricScorer";
import { SnakeMapSvg } from "../shared/SnakeMapSvg";

type JudgeTab = "next" | "questions" | "score" | "teams" | "map";

const JUDGE_TABS: { id: JudgeTab; label: string }[] = [
  { id: "next", label: "Next" },
  { id: "questions", label: "Questions" },
  { id: "score", label: "Score" },
  { id: "teams", label: "My teams" },
  { id: "map", label: "Map" },
];

function signedDiff(diff: number): string {
  const d = Math.round(diff * 10) / 10;
  if (d > 0) return `+${d}`;
  if (d < 0) return `−${Math.abs(d)}`;
  return "0";
}

export function JudgeView() {
  const {
    state,
    rubric,
    now,
    activeJudgeId,
    startStop,
    submitStopScore,
    editMark,
    markTeamAbsent,
    setJudgeStage,
    markJudgeRescored,
    notify,
  } = useJudging();

  const [tab, setTab] = useState<JudgeTab>("next");
  const [phoneFrame, setPhoneFrame] = useState(true);

  // Scoring / editing local state
  const [scoringStopId, setScoringStopId] = useState<number | null>(null);
  const [editingMarkId, setEditingMarkId] = useState<number | null>(null);
  const [ratings, setRatings] = useState<Ratings>({});
  const [notes, setNotes] = useState("");
  const [superLike, setSuperLike] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [confirmAbsentOpen, setConfirmAbsentOpen] = useState(false);
  const [confirmSubmitAllOpen, setConfirmSubmitAllOpen] = useState(false);

  // Question bank expanded state
  const [openGroups, setOpenGroups] = useState<string[]>(() =>
    rubric.questionBank.map((g) => g.title),
  );

  // Comparison expanded breakdowns
  const [openComparisons, setOpenComparisons] = useState<Record<string, boolean>>({});
  const [biasOpen, setBiasOpen] = useState(false);

  useEffect(() => {
    setOpenGroups(rubric.questionBank.map((g) => g.title));
  }, [rubric]);

  // Reset open form when switching judge persona
  useEffect(() => {
    setScoringStopId(null);
    setEditingMarkId(null);
    setRatings({});
    setNotes("");
    setSuperLike(false);
    setTab("next");
  }, [activeJudgeId]);

  const judge = state.judges.find((j) => j.id === activeJudgeId) ?? state.judges[0];
  const { round } = state;

  const teamByTable = useMemo(
    () =>
      new Map(
        state.teams
          .filter((t) => t.tableNumber !== null)
          .map((t) => [t.tableNumber as number, t]),
      ),
    [state.teams],
  );
  const teamById = useMemo(
    () => new Map(state.teams.map((t) => [t.id, t])),
    [state.teams],
  );

  const myStops = useMemo(
    () =>
      state.stops
        .filter((s) => s.judgeId === judge.id && s.status !== "cancelled")
        .sort((a, b) => a.position - b.position),
    [state.stops, judge.id],
  );

  const myMarks = useMemo(
    () =>
      state.marks
        .filter((m) => m.judgeId === judge.id)
        .sort((a, b) => a.id - b.id),
    [state.marks, judge.id],
  );

  // Round timing
  const timeLeftMs =
    round.status === "running" && round.endsAt
      ? Math.max(0, round.endsAt - now)
      : round.remainingMs;
  const shownStatus =
    round.status === "running" && timeLeftMs === 0 ? "closed" : round.status;
  const roundOpen = shownStatus === "running" || shownStatus === "paused";
  const gated = round.enabled;

  const openStops = myStops.filter(
    (s) =>
      (s.status === "assigned" || s.status === "in_progress") &&
      teamByTable.has(s.tableNumber),
  );

  const pendingStops = !gated
    ? openStops
    : openStops.filter(
        (s) =>
          s.position > round.round ||
          (s.position === round.round && roundOpen),
      );

  const endedStops = gated
    ? openStops.filter((s) => !pendingStops.includes(s))
    : [];

  // Started but not sent yet ("Not sent yet" / late scoring)
  const unsentStops = endedStops.filter((s) => s.startedAt !== null);

  const activeStops = !gated
    ? pendingStops
    : roundOpen
      ? pendingStops.filter((s) => s.position === round.round)
      : [];

  const heldStop =
    scoringStopId !== null
      ? (openStops.find((s) => s.id === scoringStopId) ?? null)
      : (activeStops.find((s) => s.status === "in_progress") ??
        activeStops[0] ??
        null);

  const heldTeam = heldStop ? teamByTable.get(heldStop.tableNumber) ?? null : null;
  const heldLate = heldStop !== null && unsentStops.some((u) => u.id === heldStop.id);

  const upcomingStop = gated
    ? pendingStops.find((s) => s.position > round.round) ?? null
    : pendingStops[1] ?? null;

  const lastDoneTable =
    myStops
      .filter((s) => s.status === "done")
      .slice(-1)[0]?.tableNumber ?? null;

  const currentRoundStop = gated
    ? myStops.find((s) => s.position === round.round)
    : undefined;

  const seenTables = myStops
    .filter((s) => s.status === "done")
    .map((s) => s.tableNumber);
  const queueTables = pendingStops
    .map((s) => s.tableNumber)
    .filter((n) => n !== heldStop?.tableNumber);

  // Autosave visual feedback whenever ratings/notes change
  const touchRating = (id: string, val: number) => {
    setRatings((prev) => ({ ...prev, [id]: val }));
    setSaveState("saving");
    setTimeout(() => setSaveState("saved"), 350);
  };

  const openScoreForm = (stopId: number) => {
    const target = myStops.find((s) => s.id === stopId);
    if (!target) return;
    startStop(stopId);
    setEditingMarkId(null);
    setScoringStopId(stopId);
    setRatings({});
    setNotes("");
    setSuperLike(false);
    setTab("score");
  };

  const openEditMark = (markId: number) => {
    if (judge.stage === "submitted") return;
    const m = myMarks.find((x) => x.id === markId);
    if (!m) return;
    setScoringStopId(null);
    setEditingMarkId(markId);
    setRatings({ ...m.ratings });
    setNotes(m.notes);
    setSuperLike(m.superLike);
    setTab("score");
  };

  const editingMark =
    editingMarkId !== null
      ? myMarks.find((m) => m.id === editingMarkId) ?? null
      : null;

  const scoreTabLocked =
    judge.stage === "submitted" || (scoringStopId === null && editingMark === null);

  const scoredSummary = scoreRubric(rubric, ratings);
  const formComplete =
    rubric.criteria.length > 0 && scoredSummary.rated === rubric.criteria.length;

  const handleSubmitScore = () => {
    if (!formComplete) return;
    if (editingMark) {
      editMark({
        markId: editingMark.id,
        ratings,
        notes,
        superLike,
      });
      if (judge.stage === "rescore") {
        markJudgeRescored(judge.id, editingMark.teamId);
      }
      setEditingMarkId(null);
      setTab("teams");
      return;
    }
    if (heldStop && heldTeam) {
      submitStopScore({
        stopId: heldStop.id,
        teamId: heldTeam.id,
        ratings,
        notes,
        superLike,
      });
      setScoringStopId(null);
      setRatings({});
      setNotes("");
      setSuperLike(false);
      setTab(heldLate ? "teams" : "next");
    }
  };

  const handleMarkAbsent = () => {
    if (!heldStop) return;
    markTeamAbsent(heldStop.tableNumber);
    setConfirmAbsentOpen(false);
    setScoringStopId(null);
    setTab("next");
  };

  // Judge comparison data (shown after final submission!)
  const comparisonData = useMemo(() => {
    const teams = myMarks
      .map((m) => {
        const team = teamById.get(m.teamId);
        const others = state.marks.filter(
          (o) => o.teamId === m.teamId && o.judgeId !== judge.id,
        );
        const otherAvgScore =
          others.length > 0
            ? others.reduce((a, b) => a + b.score, 0) / others.length
            : null;
        const otherRatings: Record<string, number> = {};
        if (others.length > 0) {
          for (const c of rubric.criteria) {
            const vals = others
              .map((o) => o.ratings[c.id])
              .filter((v): v is number => v !== undefined);
            if (vals.length > 0) {
              otherRatings[c.id] =
                vals.reduce((a, b) => a + b, 0) / vals.length;
            }
          }
        }
        return {
          teamId: m.teamId,
          teamName: team?.name ?? "Team",
          tableNumber: team?.tableNumber ?? null,
          mine: m,
          otherCount: others.length,
          otherAvgScore,
          otherRatings,
        };
      })
      .sort((a, b) => b.mine.score - a.mine.score);

    const comparable = teams.filter((t) => t.otherAvgScore !== null);
    const overallBias =
      comparable.length > 0
        ? comparable.reduce(
            (acc, t) => acc + (t.mine.score - (t.otherAvgScore ?? 0)),
            0,
          ) / comparable.length
        : null;

    return { teams, overallBias, comparableCount: comparable.length };
  }, [myMarks, state.marks, judge.id, teamById, rubric.criteria]);

  const activeTabIndex = JUDGE_TABS.findIndex((t) => t.id === tab);

  const stageLabels: Record<typeof judge.stage, string> = {
    first: "Pass 1 · Live scoring",
    rescore: "Pass 2 · Re-scoring",
    final: "Final review",
    submitted: "Locked & compared",
  };

  const teamsTabLabel =
    judge.stage === "submitted"
      ? "Results"
      : judge.stage === "final"
        ? "Submit"
        : "My teams";

  const timePct = Math.min(
    100,
    (timeLeftMs / Math.max(1, round.roundSeconds * 1000)) * 100,
  );
  const timerUrgent =
    shownStatus === "closed" || (roundOpen && timeLeftMs <= 60_000);

  return (
    <div className="min-h-[calc(100vh-52px)] bg-dashboard-bg-page px-3 py-5 sm:px-6">
      {/* Desktop Mockup Helper Bar (Phone Frame vs Full + Stage preview helper) */}
      <div className="mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-2 rounded-xl border border-dashboard-border-subtle bg-white px-4 py-2.5 shadow-dashboard-card">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-dashboard-text-heavy">
            Judge #{judge.number} · {judge.name}
          </span>
          <span className="rounded-full bg-dashboard-bg-highlight px-2.5 py-0.5 font-semibold text-dashboard-text-active">
            {stageLabels[judge.stage]}
          </span>
          {judge.noShow && (
            <span className="rounded-full bg-[#fdecea] px-2.5 py-0.5 font-semibold text-[#b42318]">
              Marked No-Show
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick stage jump for demoing post-judging comparison */}
          <div className="flex items-center gap-1 rounded-lg border border-dashboard-border-default bg-dashboard-bg-inset p-0.5 text-[11px] font-semibold">
            <span className="px-1.5 text-dashboard-text-light">Stage:</span>
            {(["first", "rescore", "final", "submitted"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setJudgeStage(judge.id, st);
                  if (st === "submitted" || st === "final") setTab("teams");
                }}
                className={`rounded-md px-2 py-1 capitalize transition-colors ${
                  judge.stage === st
                    ? "bg-dashboard-action-primary text-white"
                    : "text-dashboard-text-heavy hover:bg-white"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPhoneFrame((v) => !v)}
            className="hidden items-center gap-1.5 rounded-lg border border-dashboard-border-default bg-white px-2.5 py-1.5 text-xs font-semibold text-dashboard-text-heavy hover:bg-dashboard-bg-highlight md:inline-flex"
          >
            {phoneFrame ? (
              <>
                <Monitor className="size-3.5" /> Expand width
              </>
            ) : (
              <>
                <Smartphone className="size-3.5" /> Phone frame
              </>
            )}
          </button>
        </div>
      </div>

      {/* Judge Mobile App Shell */}
      <div
        className={`mx-auto flex flex-col overflow-hidden bg-dashboard-bg-page transition-all ${
          phoneFrame
            ? "min-h-[760px] max-w-[430px] rounded-[32px] border-[6px] border-[#0b2238] shadow-2xl"
            : "min-h-[720px] max-w-2xl rounded-2xl border border-dashboard-border-default shadow-dashboard-card"
        }`}
      >
        {/* App Header */}
        {tab !== "map" && (
          <header className="flex min-h-[52px] items-center justify-between gap-3 border-b border-dashboard-border-subtle/70 bg-dashboard-bg-page px-5 py-3 text-sm font-semibold text-dashboard-text-light">
            <span>
              {tab === "questions"
                ? "Questions"
                : tab === "teams"
                  ? judge.stage === "submitted"
                    ? "Results & Comparison"
                    : judge.stage === "final"
                      ? "Final Submit"
                      : "My Teams"
                  : tab === "score"
                    ? editingMark
                      ? "Editing Score"
                      : `Table ${heldStop?.tableNumber ?? "–"}`
                    : `Judge · ${judge.name}`}
            </span>
            <span className="tabular-nums text-dashboard-text-active">
              {myMarks.length} judged
            </span>
          </header>
        )}

        {/* Main Scrollable App Content */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          {/* ===================== NEXT TAB ===================== */}
          {tab === "next" && (
            <>
              {judge.stage === "submitted" ? (
                <section className="dashboard-card flex flex-col gap-2 p-5">
                  <h1 className="m-0 text-2xl font-bold text-dashboard-text-heavy">
                    You&apos;re done judging
                  </h1>
                  <p className="m-0 text-sm font-medium text-dashboard-text-light">
                    Thank you! Your {myMarks.length} score
                    {myMarks.length === 1 ? " is" : "s are"} submitted and
                    locked. Open Results to see how your scores compare against
                    other judges.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("teams")}
                    className="btn-primary mt-2 w-full"
                  >
                    View score comparison
                  </button>
                </section>
              ) : heldStop && heldTeam ? (
                <>
                  {/* Big Table Number Card (JudgeNext) */}
                  <section className="dashboard-card flex flex-col gap-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-dashboard-text-light">
                        {gated ? `Round ${heldStop.position} · Your table` : "Next table"}
                      </span>
                      {walkHint(lastDoneTable, heldStop.tableNumber) && (
                        <span className="rounded-full bg-dashboard-bg-highlight px-3 py-1 text-xs font-semibold text-dashboard-text-active">
                          {walkHint(lastDoneTable, heldStop.tableNumber)}
                        </span>
                      )}
                    </div>
                    <span className="text-6xl font-bold tabular-nums leading-none text-dashboard-text-heavy">
                      {heldStop.tableNumber}
                    </span>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-lg font-bold text-dashboard-text-heavy">
                        {heldTeam.name}
                      </span>
                      <span className="rounded-full bg-dashboard-bg-inset px-2.5 py-0.5 text-xs font-semibold text-dashboard-text-medium">
                        {heldTeam.track}
                      </span>
                    </div>
                    <p className="m-0 text-sm text-dashboard-text-medium">
                      {heldTeam.tagline}
                    </p>
                    <span className="text-xs font-medium text-dashboard-text-light">
                      Team: {heldTeam.members.join(", ")}
                    </span>
                  </section>

                  {/* Live Round Clock Card */}
                  {gated && (
                    <section className="dashboard-card flex flex-col gap-2 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-dashboard-text-light">
                          <Clock className="size-3.5" />
                          Round {round.round} of {round.totalRounds} ·{" "}
                          {shownStatus === "paused" ? "Paused" : "Time left"}
                        </span>
                        <span
                          className={`text-xl font-bold tabular-nums ${
                            timerUrgent
                              ? "text-[#b42318]"
                              : "text-dashboard-text-heavy"
                          }`}
                        >
                          {formatTimer(timeLeftMs)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-dashboard-bg-inset">
                        <div
                          className={`h-full rounded-full transition-[width] duration-500 ${
                            timerUrgent
                              ? "bg-[#b42318]"
                              : "bg-dashboard-action-primary"
                          }`}
                          style={{ width: `${timePct}%` }}
                        />
                      </div>
                      {upcomingStop && (
                        <span className="text-xs font-medium text-dashboard-text-light">
                          Up next in Round {upcomingStop.position}: Table{" "}
                          {upcomingStop.tableNumber}
                        </span>
                      )}
                    </section>
                  )}

                  {/* Primary CTA */}
                  <button
                    type="button"
                    onClick={() => openScoreForm(heldStop.id)}
                    className="btn-primary min-h-12 w-full text-base"
                  >
                    {heldStop.status === "in_progress"
                      ? "Resume scoring this team"
                      : "Judge this team"}
                  </button>

                  {/* Mini Embedded Floor Map */}
                  <section className="dashboard-card p-3">
                    <SnakeMapSvg
                      tables={state.tables}
                      teams={state.teams}
                      focusTable={heldStop.tableNumber}
                      focusLabel="Your table"
                      queueTables={queueTables}
                      seenTables={seenTables}
                      compact
                      onOpenFull={() => setTab("map")}
                    />
                  </section>
                </>
              ) : gated && pendingStops.length > 0 ? (
                /* Waiting for round screen (RoundWait) */
                <section className="dashboard-card flex flex-col gap-3 p-5">
                  <span className="w-fit rounded-full bg-dashboard-bg-highlight px-3 py-1 text-xs font-semibold text-dashboard-text-active">
                    {round.round === 0
                      ? "Waiting for Round 1"
                      : currentRoundStop?.status === "done"
                        ? `Round ${round.round} scored`
                        : roundOpen
                          ? `Round ${round.round} · Bye round`
                          : `Round ${round.round} ended`}
                  </span>
                  <h1 className="m-0 text-2xl font-bold text-dashboard-text-heavy">
                    {currentRoundStop?.status === "done"
                      ? "Nice work — wait for the next round"
                      : roundOpen
                        ? "You have no table this round"
                        : "Waiting for organizers to start the next round"}
                  </h1>
                  {upcomingStop && (
                    <p className="m-0 text-sm font-medium text-dashboard-text-light">
                      Up next in Round {upcomingStop.position}:{" "}
                      <strong className="text-dashboard-text-heavy">
                        Table {upcomingStop.tableNumber} ·{" "}
                        {teamByTable.get(upcomingStop.tableNumber)?.name}
                      </strong>
                    </p>
                  )}
                  {gated && roundOpen && (
                    <div className="mt-1 flex items-center justify-between rounded-xl bg-dashboard-bg-inset px-3.5 py-2.5 text-sm font-semibold">
                      <span className="text-dashboard-text-light">
                        Round {round.round} time remaining
                      </span>
                      <span className="tabular-nums text-dashboard-text-heavy">
                        {formatTimer(timeLeftMs)}
                      </span>
                    </div>
                  )}
                </section>
              ) : (
                /* Queue Done -> Ready for Re-scoring */
                <section className="dashboard-card flex flex-col gap-3 p-5">
                  <h1 className="m-0 text-2xl font-bold text-dashboard-text-heavy">
                    {myMarks.length > 0
                      ? "Time for re-scoring"
                      : "No stops assigned yet"}
                  </h1>
                  <p className="m-0 text-sm font-medium text-dashboard-text-light">
                    {myMarks.length > 0
                      ? `You've judged all ${myMarks.length} teams on your route. Review your scores in My teams, calibrate any outliers, and submit.`
                      : "You're currently listed as a floater judge. Organizers can assign you to tables or hand off stops from the Control Room."}
                  </p>
                  {myMarks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setJudgeStage(judge.id, "rescore");
                        setTab("teams");
                      }}
                      className="btn-primary w-full"
                    >
                      Review &amp; re-score teams
                    </button>
                  )}
                </section>
              )}
            </>
          )}

          {/* ===================== QUESTIONS TAB ===================== */}
          {tab === "questions" && (
            <>
              <p className="m-0 px-1 text-sm font-medium text-dashboard-text-light">
                Prompt questions grouped by the active{" "}
                <strong>
                  {state.format === "hackathon" ? "Hackathon" : "Case Comp"}
                </strong>{" "}
                rubric. Any draft scores on the Score tab stay untouched.
              </p>
              {rubric.questionBank.map((group) => {
                const isOpen = openGroups.includes(group.title);
                return (
                  <section
                    key={group.title}
                    className="dashboard-card overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() =>
                        setOpenGroups((prev) =>
                          prev.includes(group.title)
                            ? prev.filter((x) => x !== group.title)
                            : [...prev, group.title],
                        )
                      }
                      className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-base font-semibold text-dashboard-text-heavy hover:bg-dashboard-bg-inset/50"
                    >
                      <span>{group.title}</span>
                      <ChevronDown
                        className={`size-5 shrink-0 text-dashboard-text-light transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <ul className="m-0 flex list-disc flex-col gap-2 border-t border-dashboard-border-subtle py-3 pl-9 pr-4">
                        {group.questions.map((q) => (
                          <li
                            key={q}
                            className="text-sm font-medium leading-snug text-dashboard-text-heavy"
                          >
                            {q}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </>
          )}

          {/* ===================== SCORE TAB ===================== */}
          {tab === "score" && (
            <>
              {scoreTabLocked ? (
                <section className="dashboard-card p-5">
                  <p className="m-0 text-sm font-medium text-dashboard-text-light">
                    {judge.stage === "submitted"
                      ? "Your scores are submitted and locked."
                      : "Select a team from Next or My teams to open the rubric."}
                  </p>
                </section>
              ) : (
                (() => {
                  const targetTeam = editingMark
                    ? teamById.get(editingMark.teamId)
                    : heldTeam;
                  const targetTable = editingMark
                    ? (targetTeam?.tableNumber ?? null)
                    : (heldStop?.tableNumber ?? null);

                  return (
                    <>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold text-dashboard-text-light">
                          {targetTable !== null
                            ? `Table ${targetTable}`
                            : "No table"}
                          {editingMark ? " · Re-scoring" : ""}
                        </span>
                        <span className="rounded-full border border-dashboard-border-default bg-white px-3 py-0.5 text-xs font-semibold text-dashboard-text-heavy">
                          {saveState === "saving" ? "Saving…" : "Saved"}
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h1 className="m-0 text-2xl font-bold leading-tight text-dashboard-text-heavy">
                            {targetTeam?.name ?? "Team"}
                          </h1>
                          {targetTeam && (
                            <p className="m-0 mt-1 text-xs font-medium text-dashboard-text-light">
                              {targetTeam.track} ·{" "}
                              {targetTeam.members.join(", ")}
                            </p>
                          )}
                        </div>
                        {/* Super Like Toggle */}
                        <button
                          type="button"
                          aria-pressed={superLike}
                          onClick={() => setSuperLike((v) => !v)}
                          title="Super like — highlight a standout team"
                          className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors ${
                            superLike
                              ? "border-[#c78a00] bg-[#fff3d6] text-[#7a5200]"
                              : "border-dashboard-border-default bg-white text-dashboard-text-light hover:bg-dashboard-bg-inset"
                          }`}
                        >
                          <Star
                            className={`size-4 ${superLike ? "fill-[#f6c453] text-[#c78a00]" : ""}`}
                          />
                          Super like
                        </button>
                      </div>

                      {/* During Re-scoring, show project links (matches Hack Western's two-pass flow!) */}
                      {editingMark && targetTeam && (
                        <div className="flex flex-wrap gap-3 rounded-xl bg-dashboard-bg-highlight/70 px-3.5 py-2 text-xs font-semibold text-dashboard-text-active">
                          <span>Links unlocked for re-scoring:</span>
                          {targetTeam.github && (
                            <a
                              href={targetTeam.github}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 underline"
                            >
                              GitHub <ExternalLink className="size-3" />
                            </a>
                          )}
                          {targetTeam.devpost && (
                            <a
                              href={targetTeam.devpost}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 underline"
                            >
                              Devpost <ExternalLink className="size-3" />
                            </a>
                          )}
                          {targetTeam.deckUrl && (
                            <a
                              href={targetTeam.deckUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 underline"
                            >
                              Case Deck <ExternalLink className="size-3" />
                            </a>
                          )}
                        </div>
                      )}

                      {/* Rubric Sliders Card */}
                      <section className="dashboard-card flex flex-col gap-3 px-4 py-3.5">
                        <div className="flex items-center justify-between gap-2 border-b border-dashboard-border-subtle pb-2.5">
                          <button
                            type="button"
                            onClick={() => setTab("questions")}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-dashboard-text-link hover:underline"
                          >
                            <MessageCircleQuestion className="size-4" />
                            Question bank
                          </button>
                          <button
                            type="button"
                            onClick={() => setGuideOpen((o) => !o)}
                            className="text-xs font-semibold text-dashboard-text-link hover:underline"
                          >
                            {guideOpen
                              ? "Hide descriptions"
                              : "Show descriptions"}
                          </button>
                        </div>

                        <RubricScorer
                          rubric={rubric}
                          ratings={ratings}
                          onRate={touchRating}
                          guideOpen={guideOpen}
                        />

                        <div className="mt-1 flex items-center justify-between rounded-lg bg-dashboard-bg-inset px-3 py-2 text-xs font-semibold">
                          <span className="text-dashboard-text-light">
                            Computed {rubric.weighted ? "weighted " : ""}overall
                            score
                          </span>
                          <span className="text-base font-bold tabular-nums text-dashboard-text-active">
                            {formComplete ? `${scoredSummary.label} / 10` : `${scoredSummary.rated}/${rubric.criteria.length} rated`}
                          </span>
                        </div>
                      </section>

                      <textarea
                        aria-label="Judge notes"
                        rows={3}
                        placeholder="Notes for deliberation or your re-scoring pass…"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="dashboard-field py-2.5"
                      />

                      <div className="flex gap-2">
                        {editingMark || heldLate ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMarkId(null);
                              setScoringStopId(null);
                              setTab("teams");
                            }}
                            className="btn-outline px-4"
                          >
                            Back
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmAbsentOpen(true)}
                            className="btn-outline px-3.5"
                          >
                            Team not here
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!formComplete}
                          onClick={handleSubmitScore}
                          className="btn-primary flex-1"
                        >
                          {editingMark ? "Save changes" : "Submit & next team"}
                        </button>
                      </div>

                      {!formComplete && (
                        <p className="m-0 px-1 text-xs font-medium text-dashboard-text-light">
                          Move all {rubric.criteria.length} sliders to submit.
                        </p>
                      )}
                    </>
                  );
                })()
              )}
            </>
          )}

          {/* ===================== MY TEAMS / FINAL / RESULTS TAB ===================== */}
          {tab === "teams" && (
            <>
              {judge.stage === "submitted" ? (
                /* JudgeComparison (post-submission peer comparison) */
                <div className="flex flex-col gap-3">
                  <p className="m-0 rounded-dashboard-lg bg-dashboard-bg-highlight px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-dashboard-text-active">
                    Submitted &amp; locked. Your teams ranked best first against
                    the average of other judges who scored them. A plus means
                    you scored higher than peers.
                  </p>

                  {comparisonData.overallBias !== null && (
                    <section className="dashboard-card flex flex-col gap-2 p-3.5">
                      <h2 className="m-0 text-sm font-bold text-dashboard-text-heavy">
                        Your average gap
                      </h2>
                      <div className="flex items-center justify-between text-sm">
                        <button
                          type="button"
                          onClick={() => setBiasOpen((o) => !o)}
                          className="flex items-center gap-1 font-semibold text-dashboard-text-heavy"
                        >
                          <ChevronRight
                            className={`size-4 text-dashboard-text-light transition-transform ${
                              biasOpen ? "rotate-90" : ""
                            }`}
                          />
                          Overall
                        </button>
                        <span className="tabular-nums text-dashboard-text-light">
                          <strong className="text-dashboard-text-active">
                            {signedDiff(comparisonData.overallBias)}
                          </strong>{" "}
                          over {comparisonData.comparableCount} team
                          {comparisonData.comparableCount === 1 ? "" : "s"}
                        </span>
                      </div>
                      {biasOpen && (
                        <div className="ml-2 flex flex-col gap-1 border-l-2 border-dashboard-border-subtle pl-3 text-xs text-dashboard-text-light">
                          <span>
                            The organizer normalization engine automatically
                            adjusts for judge leniency/strictness across the
                            room.
                          </span>
                        </div>
                      )}
                    </section>
                  )}

                  {comparisonData.teams.map((t, idx) => {
                    const isOpen = !!openComparisons[t.teamId];
                    const diff =
                      t.otherAvgScore !== null
                        ? t.mine.score - t.otherAvgScore
                        : null;
                    const bigGap = diff !== null && Math.abs(diff) >= 1.5;

                    return (
                      <section
                        key={t.teamId}
                        className="dashboard-card flex flex-col gap-2 p-3.5"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="m-0 flex items-center gap-1.5 truncate text-base font-bold text-dashboard-text-heavy">
                            <span className="tabular-nums text-dashboard-text-light">
                              #{idx + 1}
                            </span>
                            {t.mine.superLike && (
                              <Star className="size-4 shrink-0 fill-[#f6c453] text-[#c78a00]" />
                            )}
                            <span className="truncate">{t.teamName}</span>
                          </h3>
                          <span className="shrink-0 text-[11px] font-medium text-dashboard-text-light">
                            {t.tableNumber ? `Table ${t.tableNumber} · ` : ""}
                            {t.otherCount > 0
                              ? `${t.otherCount} other judge${t.otherCount === 1 ? "" : "s"}`
                              : "No others yet"}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-sm">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenComparisons((p) => ({
                                ...p,
                                [t.teamId]: !p[t.teamId],
                              }))
                            }
                            className="flex items-center gap-1 font-semibold text-dashboard-text-heavy"
                          >
                            <ChevronRight
                              className={`size-4 text-dashboard-text-light transition-transform ${
                                isOpen ? "rotate-90" : ""
                              }`}
                            />
                            Overall
                          </button>
                          <div className="flex items-baseline gap-3 tabular-nums">
                            <span className="text-xs text-dashboard-text-light">
                              You{" "}
                              <strong className="text-dashboard-text-heavy">
                                {formatScore(t.mine.score)}
                              </strong>
                            </span>
                            <span className="text-xs text-dashboard-text-light">
                              Others{" "}
                              <strong className="text-dashboard-text-heavy">
                                {t.otherAvgScore !== null
                                  ? formatScore(t.otherAvgScore)
                                  : "–"}
                              </strong>
                            </span>
                            <span
                              className={`min-w-[3.5ch] text-right text-xs font-bold ${
                                bigGap
                                  ? "text-dashboard-text-warning"
                                  : "text-dashboard-text-active"
                              }`}
                            >
                              {diff !== null ? signedDiff(diff) : "–"}
                            </span>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="ml-2 flex flex-col gap-1.5 border-l-2 border-dashboard-border-subtle pl-3 pt-1">
                            {rubric.criteria.map((c) => {
                              const mineVal = t.mine.ratings[c.id];
                              const othVal = t.otherRatings[c.id];
                              const cDiff =
                                mineVal !== undefined && othVal !== undefined
                                  ? mineVal - othVal
                                  : null;
                              return (
                                <div
                                  key={c.id}
                                  className="flex items-baseline justify-between gap-2 text-xs"
                                >
                                  <span className="font-medium text-dashboard-text-heavy">
                                    {c.name}
                                  </span>
                                  <span className="flex gap-2.5 tabular-nums text-dashboard-text-light">
                                    <span>
                                      You{" "}
                                      <strong className="text-dashboard-text-heavy">
                                        {mineVal !== undefined
                                          ? formatScore(mineVal)
                                          : "–"}
                                      </strong>
                                    </span>
                                    <span>
                                      Oth{" "}
                                      <strong className="text-dashboard-text-heavy">
                                        {othVal !== undefined
                                          ? formatScore(othVal)
                                          : "–"}
                                      </strong>
                                    </span>
                                    <span className="min-w-[3ch] text-right font-semibold text-dashboard-text-active">
                                      {cDiff !== null ? signedDiff(cDiff) : "–"}
                                    </span>
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              ) : (
                /* Active My Teams / Re-scoring / Final Review */
                <>
                  {/* Unsent late teams banner */}
                  {unsentStops.length > 0 && (
                    <section className="dashboard-card flex flex-col gap-2 border-[#f0c98a] bg-[#fff8ec] p-4">
                      <h2 className="m-0 text-base font-bold text-[#8a4300]">
                        Not sent yet ({unsentStops.length})
                      </h2>
                      <p className="m-0 text-xs text-[#6b3a10]">
                        Time ran out before your score went in. Finish it now
                        before final submission.
                      </p>
                      <ul className="m-0 flex list-none flex-col gap-2 p-0">
                        {unsentStops.map((s) => {
                          const tm = teamByTable.get(s.tableNumber);
                          return (
                            <li
                              key={s.id}
                              className="flex items-center justify-between gap-2"
                            >
                              <span className="truncate text-sm font-semibold text-dashboard-text-heavy">
                                Table {s.tableNumber} · {tm?.name ?? "Team"}
                              </span>
                              <button
                                type="button"
                                onClick={() => openScoreForm(s.id)}
                                className="btn-primary min-h-9 px-3 text-xs"
                              >
                                Score now
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}

                  {/* Scored Teams (editable) */}
                  {myMarks.length > 0 && (
                    <section className="dashboard-card overflow-hidden">
                      <div className="flex items-center justify-between border-b border-dashboard-border-subtle px-4 py-3">
                        <h2 className="m-0 text-sm font-bold text-dashboard-text-heavy">
                          Your scores ({myMarks.length})
                        </h2>
                        <span className="text-xs font-medium text-dashboard-text-light">
                          Tap any team to edit
                        </span>
                      </div>
                      <ul className="m-0 list-none p-0">
                        {myMarks.map((m, idx) => {
                          const tm = teamById.get(m.teamId);
                          const isRescored = judge.rescoredTeamIds.includes(
                            m.teamId,
                          );
                          return (
                            <li
                              key={m.id}
                              className={
                                idx > 0
                                  ? "border-t border-dashboard-border-subtle"
                                  : ""
                              }
                            >
                              <button
                                type="button"
                                onClick={() => openEditMark(m.id)}
                                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-dashboard-bg-highlight/50"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    {m.superLike && (
                                      <Star className="size-3.5 shrink-0 fill-[#f6c453] text-[#c78a00]" />
                                    )}
                                    <span className="truncate text-sm font-bold text-dashboard-text-heavy">
                                      {tm?.tableNumber ?? "–"} ·{" "}
                                      {tm?.name ?? "Team"}
                                    </span>
                                  </div>
                                  <span className="text-xs text-dashboard-text-light">
                                    {judge.stage === "rescore"
                                      ? isRescored
                                        ? "Re-scored ✓"
                                        : "Tap to re-score"
                                      : m.notes
                                        ? m.notes.slice(0, 44) +
                                          (m.notes.length > 44 ? "…" : "")
                                        : "No notes"}
                                  </span>
                                </div>
                                <span className="rounded-lg bg-dashboard-bg-highlight px-2.5 py-1 text-sm font-bold tabular-nums text-dashboard-text-active">
                                  {formatScore(m.score)}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}

                  {/* Full Walking Route */}
                  <section className="dashboard-card overflow-hidden">
                    <div className="border-b border-dashboard-border-subtle px-4 py-3">
                      <h2 className="m-0 text-sm font-bold text-dashboard-text-heavy">
                        Your walking route ({myStops.length} tables)
                      </h2>
                      <p className="m-0 mt-0.5 text-xs text-dashboard-text-light">
                        Snake order along the hall. Highlighted stop is current.
                      </p>
                    </div>
                    <ul className="m-0 list-none p-0">
                      {myStops.map((s, idx) => {
                        const tm = teamByTable.get(s.tableNumber);
                        const isCurrent = heldStop?.id === s.id;
                        const statusText =
                          s.status === "done"
                            ? "Scored"
                            : s.status === "team_absent"
                              ? "Absent"
                              : s.status === "in_progress"
                                ? "Scoring now"
                                : isCurrent
                                  ? "Up now"
                                  : `Round ${s.position}`;
                        return (
                          <li
                            key={s.id}
                            className={`flex items-center justify-between gap-3 px-4 py-2.5 ${
                              idx > 0
                                ? "border-t border-dashboard-border-subtle"
                                : ""
                            } ${isCurrent ? "bg-dashboard-bg-highlight" : ""} ${
                              s.status === "done" || s.status === "team_absent"
                                ? "opacity-65"
                                : ""
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="block truncate text-sm font-semibold text-dashboard-text-heavy">
                                Table {s.tableNumber} · {tm?.name ?? "Open"}
                              </span>
                              <span className="block truncate text-xs text-dashboard-text-light">
                                {tm?.members.join(", ") ?? "—"}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                s.status === "done"
                                  ? "bg-[#e3f4e6] text-[#14532d]"
                                  : s.status === "team_absent"
                                    ? "bg-[#fdecea] text-[#7a1a0f]"
                                    : isCurrent
                                      ? "bg-dashboard-action-primary text-white"
                                      : "bg-dashboard-bg-inset text-dashboard-text-light"
                              }`}
                            >
                              {statusText}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </section>

                  {/* Final Lock & Submit CTA */}
                  {myMarks.length > 0 && (
                    <button
                      type="button"
                      disabled={unsentStops.length > 0}
                      onClick={() => setConfirmSubmitAllOpen(true)}
                      className="btn-primary w-full"
                    >
                      <CheckCircle2 className="size-4" />
                      {unsentStops.length > 0
                        ? "Finish unsent teams before submitting"
                        : "Submit & lock final scores"}
                    </button>
                  )}
                </>
              )}
            </>
          )}

          {/* ===================== MAP TAB ===================== */}
          {tab === "map" && (
            <div className="flex flex-1 flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="m-0 text-lg font-bold text-dashboard-text-heavy">
                    Expo Floor Map
                  </h2>
                  <p className="m-0 text-xs text-dashboard-text-light">
                    Snake walking path · Tap zoom or Near table to navigate
                  </p>
                </div>
                {heldStop && (
                  <span className="rounded-full bg-dashboard-bg-highlight px-3 py-1 text-xs font-bold text-dashboard-text-active">
                    Next: Table {heldStop.tableNumber}
                  </span>
                )}
              </div>
              <div className="dashboard-card p-3">
                <SnakeMapSvg
                  tables={state.tables}
                  teams={state.teams}
                  focusTable={heldStop?.tableNumber ?? null}
                  focusLabel="Current stop"
                  queueTables={queueTables}
                  seenTables={seenTables}
                />
              </div>
              <div className="dashboard-card flex items-center gap-2.5 p-3 text-xs font-medium text-dashboard-text-light">
                <Sparkles className="size-4 shrink-0 text-dashboard-action-primary" />
                <span>
                  Row A runs left → right (1–8), Row B snakes right ← left
                  (9–16), and Row C runs left → right (17–24).
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Sticky 5-Tab Navigation Bar (JudgeNav) */}
        <nav
          aria-label="Judging sections"
          className="sticky bottom-0 border-t border-dashboard-border-default bg-dashboard-bg-nav"
        >
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 border-t-[3px] border-dashboard-action-primary bg-dashboard-bg-navSelected transition-transform duration-300 ease-out"
              style={{
                width: `${100 / JUDGE_TABS.length}%`,
                transform: `translateX(${activeTabIndex * 100}%)`,
              }}
            />
            <ul className="relative m-0 grid list-none grid-cols-5 p-0">
              {JUDGE_TABS.map((item) => {
                const on = tab === item.id;
                const locked = item.id === "score" && scoreTabLocked;
                const label = item.id === "teams" ? teamsTabLabel : item.label;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      disabled={locked}
                      aria-current={on ? "page" : undefined}
                      onClick={() => setTab(item.id)}
                      className={`flex min-h-14 w-full items-center justify-center border-t-[3px] border-transparent px-1 text-center text-xs font-semibold transition-colors ${
                        locked
                          ? "cursor-not-allowed text-dashboard-text-disabled"
                          : on
                            ? "text-dashboard-text-active"
                            : "text-dashboard-text-light hover:bg-dashboard-bg-navSelected/40"
                      }`}
                    >
                      {label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>
      </div>

      {/* Confirm Absent Modal */}
      {confirmAbsentOpen && heldStop && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b2238]/45 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-dashboard-border-default bg-white p-5 shadow-xl">
            <h2 className="m-0 text-lg font-bold text-dashboard-text-heavy">
              Mark Table {heldStop.tableNumber} as not here?
            </h2>
            <p className="m-0 mt-2 text-sm text-dashboard-text-light">
              This takes the team out of judging for every judge. Only an
              organizer can undo it from the Control Room.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAbsentOpen(false)}
                className="btn-outline"
              >
                Keep scoring
              </button>
              <button
                type="button"
                onClick={handleMarkAbsent}
                className="btn-danger-outline bg-[#b42318] text-white hover:bg-[#8e1b12]"
              >
                Team not here
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Final Submit Modal */}
      {confirmSubmitAllOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b2238]/45 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-dashboard-border-default bg-white p-5 shadow-xl">
            <h2 className="m-0 text-lg font-bold text-dashboard-text-heavy">
              Submit &amp; lock all {myMarks.length} scores?
            </h2>
            <p className="m-0 mt-2 text-sm text-dashboard-text-light">
              Once submitted, your scores lock and you&apos;ll unlock the peer
              comparison view showing how your ratings compare to other judges.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSubmitAllOpen(false)}
                className="btn-outline"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setJudgeStage(judge.id, "submitted");
                  setConfirmSubmitAllOpen(false);
                  notify("Final scores submitted! Peer comparison unlocked.");
                }}
                className="btn-primary"
              >
                Lock &amp; submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
