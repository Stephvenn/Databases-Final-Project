import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCode2,
  MapPin,
  Radio,
  Save,
  Users,
} from "lucide-react";
import { useJudging } from "../../context/JudgingContext";
import { formatTimer } from "../../data/mockData";
import { HorseMark } from "../shared/HorseMark";
import { SnakeMapSvg } from "../shared/SnakeMapSvg";

type ParticipantTab = "status" | "map" | "submission" | "schedule";

export function ParticipantView() {
  const {
    state,
    rubric,
    now,
    activeTeamId,
    participantReportJudgeMissing,
    updateTeamSubmission,
  } = useJudging();

  const [tab, setTab] = useState<ParticipantTab>("status");
  // Simulated 1-minute cooldown before "Judge missing" unlocks (with instant demo unlock)
  const [waitLockSec, setWaitLockSec] = useState(0);

  const team =
    state.teams.find((t) => t.id === activeTeamId) ?? state.teams[0];

  // Editable submission form state synced to active team
  const [tagline, setTagline] = useState(team.tagline);
  const [track, setTrack] = useState(team.track);
  const [github, setGithub] = useState(team.github ?? "");
  const [devpost, setDevpost] = useState(team.devpost ?? "");
  const [deckUrl, setDeckUrl] = useState(team.deckUrl ?? "");
  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    seated: true,
    demo: true,
    pitch: false,
    links: true,
  });

  useEffect(() => {
    setTagline(team.tagline);
    setTrack(team.track);
    setGithub(team.github ?? "");
    setDevpost(team.devpost ?? "");
    setDeckUrl(team.deckUrl ?? "");
  }, [team]);

  useEffect(() => {
    if (waitLockSec <= 0) return;
    const id = setInterval(() => setWaitLockSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [waitLockSec]);

  const { round } = state;
  const spot = state.tables.find((t) => t.number === team.tableNumber);
  const teamStops = useMemo(
    () =>
      state.stops
        .filter(
          (s) =>
            team.tableNumber !== null &&
            s.tableNumber === team.tableNumber &&
            s.status !== "cancelled",
        )
        .sort((a, b) => a.position - b.position),
    [state.stops, team.tableNumber],
  );

  const isAbsent = teamStops.some((s) => s.status === "team_absent");
  const doneCount = teamStops.filter((s) => s.status === "done").length;
  const totalStops = teamStops.length;
  const judgedAll = totalStops > 0 && doneCount === totalStops;

  const timeLeftMs =
    round.status === "running" && round.endsAt
      ? Math.max(0, round.endsAt - now)
      : round.remainingMs;
  const shownStatus =
    round.status === "running" && timeLeftMs === 0 ? "closed" : round.status;
  const roundOpen = shownStatus === "running" || shownStatus === "paused";

  const currentRoundStop =
    round.enabled && round.round > 0
      ? teamStops.find((s) => s.position === round.round)
      : teamStops.find(
          (s) => s.status === "in_progress" || s.status === "assigned",
        );

  const judgeHere = currentRoundStop?.status === "in_progress";
  const judgeOnWay =
    currentRoundStop?.status === "assigned" &&
    (!round.enabled || roundOpen) &&
    !judgedAll;
  const reportedMissing = currentRoundStop?.missingReportedAt !== null;

  let statusHeadline = "Judging hasn't started yet. Stay at your table.";
  let statusTone: "live" | "info" | "done" | "neutral" = "neutral";

  if (judgedAll) {
    statusHeadline = "Your team has been judged.";
    statusTone = "done";
  } else if (round.enabled && round.round === 0) {
    statusHeadline = "Judging hasn't started yet. Stay at your table.";
    statusTone = "neutral";
  } else if (currentRoundStop) {
    if (currentRoundStop.status === "done") {
      statusHeadline = `You've been judged in Round ${round.round}.`;
      statusTone = "done";
    } else if (judgeHere) {
      statusHeadline = "Your judge is here.";
      statusTone = "live";
    } else if (round.enabled && !roundOpen) {
      statusHeadline = `Round ${round.round} is over. Stay at your table.`;
      statusTone = "neutral";
    } else {
      statusHeadline = "A judge is coming to your table now.";
      statusTone = "info";
    }
  } else if (round.enabled && round.round > 0) {
    statusHeadline = roundOpen
      ? `No judge at your table in Round ${round.round}.`
      : `Round ${round.round} is over. Stay at your table.`;
    statusTone = "neutral";
  }

  const navItems: { id: ParticipantTab; label: string; icon: typeof Radio }[] = [
    { id: "status", label: "Judging Rounds", icon: Radio },
    { id: "map", label: "Floor Map", icon: MapPin },
    { id: "submission", label: "My Submission", icon: FileCode2 },
    { id: "schedule", label: "Schedule & Rubric", icon: BookOpen },
  ];

  const scheduleSlots = [
    {
      time: "11:00 AM",
      title: "Project & Case Deck Freeze",
      detail: "Devpost / GitHub / Slide deck links locked for judging.",
      done: true,
    },
    {
      time: "11:30 AM",
      title: "Expo Setup & Table Check-in",
      detail: `Teams seated at assigned snake tables (You: Table ${team.tableNumber ?? "TBA"}).`,
      done: true,
    },
    {
      time: "12:00 PM",
      title: `General Judging · Rounds 1–${round.totalRounds}`,
      detail: `Timed ${Math.round(round.roundSeconds / 60)}-minute rotations. 3 independent judges visit each table.`,
      live: true,
    },
    {
      time: "1:15 PM",
      title: "Catch-Up Round & Normalization",
      detail: "Missed visits reassigned; bias-adjusted finalist ranking finalized.",
      done: false,
    },
    {
      time: "2:00 PM",
      title: "Finalist Demos & Closing Ceremonies",
      detail: "Top 6 teams present live on Main Stage.",
      done: false,
    },
  ];

  return (
    <div className="flex min-h-[calc(100vh-52px)] flex-col bg-dashboard-bg-page font-figtree text-dashboard-text-heavy md:flex-row">
      {/* Left Desktop Sidebar (Hack Western 13 Live Portal style) */}
      <aside className="hidden w-[280px] shrink-0 flex-col justify-between border-r border-dashboard-border-default bg-dashboard-bg-nav px-5 py-8 md:flex">
        <div className="flex flex-col gap-8">
          <div className="flex items-center gap-3 px-2">
            <HorseMark className="size-9 text-dashboard-text-heavy" />
            <div className="flex flex-col">
              <span className="text-lg font-bold leading-tight text-dashboard-text-heavy">
                Hack Western 13
              </span>
              <span className="text-xs font-medium text-dashboard-text-light">
                Participant Portal
              </span>
            </div>
          </div>

          <nav aria-label="Participant navigation" className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-3 rounded-dashboard-lg px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                    active
                      ? "bg-dashboard-bg-navSelected text-dashboard-text-active"
                      : "text-dashboard-text-medium hover:bg-dashboard-bg-navSelected/50"
                  }`}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.id === "status" && roundOpen && (
                    <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#e3f4e6] px-2 py-0.5 text-[10px] font-bold text-[#14532d]">
                      <span className="size-1.5 rounded-full bg-[#16803c]" />
                      LIVE
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Team Card in Sidebar Footer */}
        <div className="rounded-xl border border-dashboard-border-default bg-white/80 p-3.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-dashboard-text-light">
            Your Team
          </span>
          <p className="m-0 mt-0.5 truncate text-sm font-bold text-dashboard-text-heavy">
            {team.name}
          </p>
          <p className="m-0 mt-0.5 text-xs font-medium text-dashboard-text-light">
            Table {team.tableNumber ?? "TBA"} · {team.track}
          </p>
        </div>
      </aside>

      {/* Mobile Sub-nav */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-dashboard-border-default bg-dashboard-bg-nav px-3 py-2 md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
                active
                  ? "bg-dashboard-bg-navSelected text-dashboard-text-active"
                  : "text-dashboard-text-medium"
              }`}
            >
              <Icon className="size-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      <main className="flex min-w-0 flex-1 flex-col gap-6 p-5 md:p-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-dashboard-text-light">
              {team.name} · {team.members.length} members
            </span>
            <h1 className="m-0 mt-0.5 text-[28px] font-bold leading-tight text-dashboard-text-heavy md:text-[32px]">
              {tab === "status"
                ? "Judging Rounds"
                : tab === "map"
                  ? "Expo Floor Map"
                  : tab === "submission"
                    ? "My Submission"
                    : "Schedule & Rubric"}
            </h1>
          </div>
          {round.enabled && round.round > 0 && (
            <div className="flex items-center gap-3 rounded-xl border border-dashboard-border-subtle bg-white px-4 py-2.5 shadow-dashboard-card">
              <Clock className="size-4 text-dashboard-action-primary" />
              <div className="flex flex-col leading-tight">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-dashboard-text-light">
                  Round {round.round} of {round.totalRounds} ·{" "}
                  {shownStatus === "paused"
                    ? "Paused"
                    : shownStatus === "closed"
                      ? "Ended"
                      : "Running"}
                </span>
                <span className="text-lg font-bold tabular-nums text-dashboard-text-heavy">
                  {formatTimer(timeLeftMs)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* ===================== TAB 1: JUDGING ROUNDS STATUS ===================== */}
        {tab === "status" && (
          <div className="grid max-w-4xl gap-5 lg:grid-cols-3">
            {!state.boardVisibleToParticipants ? (
              <section className="dashboard-card p-6 lg:col-span-3">
                <h2 className="m-0 text-xl font-bold text-dashboard-text-heavy">
                  The rounds aren&apos;t open yet.
                </h2>
                <p className="m-0 mt-1.5 text-sm font-medium text-dashboard-text-light">
                  Check back soon — organizers will reveal table assignments and
                  live judging rounds when the expo opens.
                </p>
              </section>
            ) : isAbsent ? (
              <section className="rounded-dashboard-2xl border border-[#f0c98a] bg-dashboard-status-iconBadge p-5 lg:col-span-3">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 size-5 shrink-0 text-dashboard-text-warning" />
                  <div>
                    <h2 className="m-0 text-lg font-bold text-dashboard-text-warning">
                      Your team was marked absent
                    </h2>
                    <p className="m-0 mt-1 text-sm font-semibold text-dashboard-text-warning">
                      Your team is currently out of judging. If that&apos;s a
                      mistake, find an organizer at Judging HQ right away so
                      they can restore your table.
                    </p>
                  </div>
                </div>
              </section>
            ) : (
              <>
                {/* Main Table + Live Status Card (matches round-board.tsx) */}
                <section className="dashboard-card flex flex-col gap-4 p-6 lg:col-span-2">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-dashboard-text-light">
                        Your table
                      </span>
                      <span className="text-6xl font-bold tabular-nums leading-tight text-dashboard-text-heavy">
                        {team.tableNumber ?? "–"}
                      </span>
                      <span className="text-xs font-medium text-dashboard-text-light">
                        {spot?.zone ?? "Main Hall"} · {team.track}
                      </span>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <span className="rounded-full bg-dashboard-bg-highlight px-3 py-1 text-xs font-bold tabular-nums text-dashboard-text-active">
                        {doneCount} of {totalStops || 3} judges done
                      </span>
                      <button
                        type="button"
                        onClick={() => setTab("map")}
                        className="text-xs font-semibold text-dashboard-text-link hover:underline"
                      >
                        Find on floor map →
                      </button>
                    </div>
                  </div>

                  {/* Status Headline */}
                  <div
                    className={`flex items-center gap-2.5 border-t border-dashboard-border-subtle pt-4 ${
                      statusTone === "live"
                        ? "text-[#14532d]"
                        : statusTone === "info"
                          ? "text-dashboard-text-active"
                          : "text-dashboard-text-heavy"
                    }`}
                  >
                    {statusTone === "live" && (
                      <span className="size-3 shrink-0 animate-pulse rounded-full bg-[#16803c]" />
                    )}
                    <span className="text-xl font-bold sm:text-2xl">
                      {statusHeadline}
                    </span>
                  </div>

                  {/* Judge Missing Action (matches ReportJudgeMissing) */}
                  {judgeOnWay && (
                    <div className="flex flex-col gap-2 rounded-xl border border-dashboard-border-subtle bg-dashboard-bg-page p-4">
                      {reportedMissing ? (
                        <p
                          role="status"
                          className="m-0 rounded-dashboard-lg bg-dashboard-bg-highlight px-3.5 py-2.5 text-sm font-semibold text-dashboard-text-active"
                        >
                          Thanks, the organizers know. If your judge
                          doesn&apos;t come, your team gets another judge in a
                          catch-up round at the end.
                        </p>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={waitLockSec > 0}
                              onClick={() =>
                                participantReportJudgeMissing(team.id)
                              }
                              className="btn-outline"
                            >
                              Judge missing
                            </button>
                            {waitLockSec > 0 && (
                              <button
                                type="button"
                                onClick={() => setWaitLockSec(0)}
                                className="text-xs font-semibold text-dashboard-text-link hover:underline"
                              >
                                Skip wait (demo)
                              </button>
                            )}
                          </div>
                          <p className="m-0 text-xs font-medium text-dashboard-text-light">
                            {waitLockSec > 0
                              ? `Please wait for your judge — they may still be walking over (${waitLockSec}s).`
                              : "Still no judge at your table? Let organizers know — this flags your table in the Control Room."}
                          </p>
                        </>
                      )}
                    </div>
                  )}

                  {/* Anonymized Judging Visits (no judge names or scores leaked) */}
                  <div className="border-t border-dashboard-border-subtle pt-4">
                    <h2 className="m-0 mb-2.5 text-xs font-semibold uppercase tracking-wide text-dashboard-text-light">
                      Your scheduled judging visits (anonymized)
                    </h2>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {teamStops.map((s, idx) => {
                        const isNow =
                          round.enabled &&
                          s.position === round.round &&
                          roundOpen &&
                          s.status !== "done";
                        return (
                          <div
                            key={s.id}
                            className={`flex flex-col gap-1 rounded-xl border p-3 ${
                              s.status === "done"
                                ? "border-[#8cc99a] bg-[#e3f4e6] text-[#14532d]"
                                : isNow
                                  ? "border-[#7aa7e6] bg-[#e4effd] text-[#123d75]"
                                  : "border-dashboard-border-subtle bg-dashboard-bg-page text-dashboard-text-heavy"
                            }`}
                          >
                            <span className="text-xs font-bold">
                              Judge Visit #{idx + 1}
                            </span>
                            <span className="text-sm font-bold tabular-nums">
                              Round {s.position}
                            </span>
                            <span className="text-[11px] font-semibold opacity-80">
                              {s.status === "done"
                                ? "Completed ✓"
                                : s.status === "in_progress"
                                  ? "In progress now"
                                  : isNow
                                    ? "On the way"
                                    : "Upcoming"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* Judging Day Readiness Checklist */}
                <section className="dashboard-card flex flex-col gap-3 p-5">
                  <h2 className="m-0 text-base font-bold text-dashboard-text-heavy">
                    Judging Checklist
                  </h2>
                  <p className="m-0 text-xs font-medium text-dashboard-text-light">
                    Stay at Table {team.tableNumber ?? "–"} throughout all
                    scheduled rounds. Missing a visit disqualifies the table.
                  </p>
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {[
                      {
                        id: "seated",
                        label: `At Table ${team.tableNumber ?? "–"} (${spot?.zone ?? "Main Hall"})`,
                      },
                      {
                        id: "demo",
                        label:
                          state.format === "hackathon"
                            ? "Live demo & backup video ready"
                            : "Case slide deck & appendix open",
                      },
                      {
                        id: "pitch",
                        label: "3-min pitch + 2-min Q&A rehearsed",
                      },
                      {
                        id: "links",
                        label: "Submission links verified",
                      },
                    ].map((item) => (
                      <li key={item.id}>
                        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-dashboard-border-subtle bg-dashboard-bg-page px-3 py-2.5 text-xs font-semibold text-dashboard-text-heavy hover:bg-dashboard-bg-highlight/40">
                          <input
                            type="checkbox"
                            checked={!!checklist[item.id]}
                            onChange={() =>
                              setChecklist((p) => ({
                                ...p,
                                [item.id]: !p[item.id],
                              }))
                            }
                            className="size-4 accent-dashboard-action-primary"
                          />
                          <span
                            className={
                              checklist[item.id]
                                ? "line-through opacity-60"
                                : ""
                            }
                          >
                            {item.label}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            )}
          </div>
        )}

        {/* ===================== TAB 2: FLOOR MAP ===================== */}
        {tab === "map" && (
          <section className="dashboard-card max-w-4xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="m-0 text-lg font-bold text-dashboard-text-heavy">
                  Table {team.tableNumber ?? "–"} · {spot?.zone ?? "Main Hall"}
                </h2>
                <p className="m-0 text-xs font-medium text-dashboard-text-light">
                  Your team&apos;s spot is highlighted in blue. Judges follow
                  the dotted snake path between tables.
                </p>
              </div>
            </div>
            <SnakeMapSvg
              tables={state.tables}
              teams={state.teams}
              focusTable={team.tableNumber}
              focusLabel="Your table"
            />
          </section>
        )}

        {/* ===================== TAB 3: MY SUBMISSION ===================== */}
        {tab === "submission" && (
          <section className="dashboard-card flex max-w-3xl flex-col gap-5 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-dashboard-border-subtle pb-4">
              <div>
                <h2 className="m-0 text-xl font-bold text-dashboard-text-heavy">
                  {team.name}
                </h2>
                <p className="m-0 mt-1 flex items-center gap-1.5 text-xs font-medium text-dashboard-text-light">
                  <Users className="size-3.5" />
                  {team.members.join(" · ")}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e3f4e6] px-3 py-1 text-xs font-bold text-[#14532d]">
                <CheckCircle2 className="size-3.5" />
                {team.submissionStatus === "late"
                  ? "Submitted (Late)"
                  : "Submitted & Verified"}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-dashboard-text-light sm:col-span-2">
                Project / Case Pitch (shown to judges on arrival)
                <textarea
                  rows={2}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="dashboard-field py-2.5"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-dashboard-text-light">
                Competition Track
                <select
                  value={track}
                  onChange={(e) => setTrack(e.target.value)}
                  className="dashboard-field"
                >
                  {[
                    "Sustainability & Energy",
                    "Case Strategy",
                    "HealthTech",
                    "Fintech & Markets",
                    "AI & Systems",
                    "Civic & Mobility",
                  ].map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-dashboard-text-light">
                Devpost / Portal URL
                <input
                  value={devpost}
                  onChange={(e) => setDevpost(e.target.value)}
                  placeholder="https://devpost.com/software/…"
                  className="dashboard-field"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-dashboard-text-light">
                GitHub Repository URL
                <input
                  value={github}
                  onChange={(e) => setGithub(e.target.value)}
                  placeholder="https://github.com/…"
                  className="dashboard-field"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-dashboard-text-light">
                Case Presentation Deck URL
                <input
                  value={deckUrl}
                  onChange={(e) => setDeckUrl(e.target.value)}
                  placeholder="https://slides.example.com/…"
                  className="dashboard-field"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashboard-border-subtle pt-4">
              <div className="flex flex-wrap gap-3 text-xs font-semibold text-dashboard-text-link">
                {github && (
                  <a
                    href={github}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    Preview GitHub <ExternalLink className="size-3" />
                  </a>
                )}
                {deckUrl && (
                  <a
                    href={deckUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    Preview Deck <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  updateTeamSubmission(team.id, {
                    tagline,
                    track,
                    github: github || undefined,
                    devpost: devpost || undefined,
                    deckUrl: deckUrl || undefined,
                  })
                }
                className="btn-primary"
              >
                <Save className="size-4" />
                Save submission details
              </button>
            </div>
          </section>
        )}

        {/* ===================== TAB 4: SCHEDULE & PUBLIC RUBRIC ===================== */}
        {tab === "schedule" && (
          <div className="grid max-w-5xl gap-5 lg:grid-cols-2">
            {/* Judging Day Schedule */}
            <section className="dashboard-card flex flex-col gap-3 p-5">
              <h2 className="m-0 flex items-center gap-2 text-lg font-bold text-dashboard-text-heavy">
                <CalendarClock className="size-5 text-dashboard-action-primary" />
                Judging Day Timeline
              </h2>
              <ol className="m-0 flex list-none flex-col gap-3 p-0">
                {scheduleSlots.map((slot) => (
                  <li
                    key={slot.title}
                    className={`rounded-xl border p-3.5 ${
                      slot.live
                        ? "border-dashboard-action-primary bg-dashboard-bg-highlight/60"
                        : "border-dashboard-border-subtle bg-dashboard-bg-page"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold tabular-nums text-dashboard-text-active">
                        {slot.time}
                      </span>
                      {slot.live && (
                        <span className="rounded-full bg-dashboard-action-primary px-2 py-0.5 text-[10px] font-bold text-white">
                          HAPPENING NOW
                        </span>
                      )}
                      {slot.done && (
                        <span className="text-[11px] font-semibold text-[#14532d]">
                          Done ✓
                        </span>
                      )}
                    </div>
                    <h3 className="m-0 mt-1 text-sm font-bold text-dashboard-text-heavy">
                      {slot.title}
                    </h3>
                    <p className="m-0 mt-0.5 text-xs font-medium text-dashboard-text-light">
                      {slot.detail}
                    </p>
                  </li>
                ))}
              </ol>
            </section>

            {/* Public Rubric Criteria */}
            <section className="dashboard-card flex flex-col gap-3 p-5">
              <div>
                <h2 className="m-0 text-lg font-bold text-dashboard-text-heavy">
                  {rubric.title}
                </h2>
                <p className="m-0 mt-0.5 text-xs font-medium text-dashboard-text-light">
                  {rubric.subtitle}
                </p>
              </div>
              <div className="flex flex-col gap-2.5">
                {rubric.criteria.map((c, idx) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-dashboard-border-subtle bg-dashboard-bg-page p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-dashboard-text-heavy">
                        {idx + 1}. {c.name}
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold tabular-nums text-dashboard-text-active ring-1 ring-dashboard-border-subtle">
                        {rubric.weighted
                          ? `Weight ×${c.weight.toFixed(1)}`
                          : "1–10 pts"}
                      </span>
                    </div>
                    <p className="m-0 mt-1 text-xs leading-relaxed text-dashboard-text-light">
                      {c.description}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
