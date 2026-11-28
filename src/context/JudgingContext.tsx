import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  RUBRICS,
  buildSnakeStops,
  createInitialState,
  scoreRubric,
} from "../data/mockData";
import type {
  CompetitionFormat,
  JudgingStoreState,
  Ratings,
  Rubric,
  Team,
  UserRole,
} from "../types/judging";

const STORAGE_KEY = "hw-judging-mockup-state-v1";

interface JudgingContextValue {
  state: JudgingStoreState;
  rubric: Rubric;
  now: number;
  role: UserRole;
  setRole: (role: UserRole) => void;
  activeJudgeId: string;
  setActiveJudgeId: (id: string) => void;
  activeTeamId: string;
  setActiveTeamId: (id: string) => void;
  toast: string | null;
  notify: (msg: string) => void;

  // Global / Demo actions
  setFormat: (format: CompetitionFormat) => void;
  resetDemo: () => void;

  // Organizer actions
  toggleBoardVisible: () => void;
  startNextRound: () => void;
  pauseRound: () => void;
  resumeRound: () => void;
  endRoundNow: () => void;
  resetRoundsToStart: () => void;
  setRoundSettings: (opts: { roundSeconds?: number; enabled?: boolean }) => void;
  planAndStartCatchUp: () => { moved: number };
  swapOrMoveTables: (tableA: number, tableB: number) => string | null;
  addJudgeToTable: (judgeId: string, tableNumber: number) => string | null;
  cancelStop: (stopId: number) => void;
  reportJudgeDidntCome: (stopId: number) => void;
  markTeamAbsent: (tableNumber: number) => void;
  undoTeamAbsent: (tableNumber: number) => void;
  toggleJudgeNoShow: (judgeId: string) => void;
  handoffJudgeStops: (fromJudgeId: string, toJudgeId: string) => string | null;
  reAutoAssign: () => string | null;

  // Judge actions
  startStop: (stopId: number) => void;
  submitStopScore: (args: {
    stopId: number;
    teamId: string;
    ratings: Ratings;
    notes: string;
    superLike: boolean;
  }) => void;
  editMark: (args: {
    markId: number;
    ratings: Ratings;
    notes: string;
    superLike: boolean;
  }) => void;
  setJudgeStage: (
    judgeId: string,
    stage: "first" | "rescore" | "final" | "submitted",
  ) => void;
  markJudgeRescored: (judgeId: string, teamId: string) => void;

  // Participant actions
  participantReportJudgeMissing: (teamId: string) => void;
  updateTeamSubmission: (
    teamId: string,
    patch: Partial<Pick<Team, "tagline" | "track" | "github" | "devpost" | "deckUrl">>,
  ) => void;
}

const JudgingContext = createContext<JudgingContextValue | null>(null);

function loadInitialState(): JudgingStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as JudgingStoreState;
      if (parsed && Array.isArray(parsed.teams) && Array.isArray(parsed.stops)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return createInitialState();
}

export function JudgingProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<JudgingStoreState>(loadInitialState);
  const [now, setNow] = useState(() => Date.now());
  const [role, setRole] = useState<UserRole>("organizer");
  const [activeJudgeId, setActiveJudgeId] = useState("judge-1");
  const [activeTeamId, setActiveTeamId] = useState("team-2");
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist mockup state locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // 1-second heartbeat for live timers and automatic round close at 0
  useEffect(() => {
    const id = setInterval(() => {
      const tick = Date.now();
      setNow(tick);
      setState((prev) => {
        if (
          prev.round.status === "running" &&
          prev.round.endsAt !== null &&
          tick >= prev.round.endsAt
        ) {
          // Close the round and release in-progress stops back to assigned (keeping startedAt!)
          return {
            ...prev,
            round: {
              ...prev.round,
              status: "closed",
              remainingMs: 0,
              endsAt: null,
            },
            stops: prev.stops.map((s) =>
              s.status === "in_progress" ? { ...s, status: "assigned" } : s,
            ),
            lastUpdatedAt: tick,
          };
        }
        return prev;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const rubric = RUBRICS[state.format];

  const setFormat = useCallback(
    (format: CompetitionFormat) => {
      setState((prev) => ({ ...prev, format, lastUpdatedAt: Date.now() }));
      notify(
        format === "hackathon"
          ? "Switched to Hackathon judging rubric & prompts"
          : "Switched to Case Competition judging rubric & prompts",
      );
    },
    [notify],
  );

  const resetDemo = useCallback(() => {
    const fresh = createInitialState();
    setState(fresh);
    setActiveJudgeId("judge-1");
    setActiveTeamId("team-2");
    notify("Demo data reset to Round 2 live snapshot.");
  }, [notify]);

  const toggleBoardVisible = useCallback(() => {
    setState((prev) => ({
      ...prev,
      boardVisibleToParticipants: !prev.boardVisibleToParticipants,
      lastUpdatedAt: Date.now(),
    }));
  }, []);

  const startNextRound = useCallback(() => {
    const t = Date.now();
    setState((prev) => {
      const next = prev.round.round + 1;
      if (next > prev.round.totalRounds) return prev;
      const ms = prev.round.roundSeconds * 1000;
      return {
        ...prev,
        round: {
          ...prev.round,
          round: next,
          status: "running",
          remainingMs: ms,
          endsAt: t + ms,
          judgingStarted: true,
        },
        lastUpdatedAt: t,
      };
    });
    notify("Started next judging round.");
  }, [notify]);

  const pauseRound = useCallback(() => {
    const t = Date.now();
    setState((prev) => {
      if (prev.round.status !== "running" || !prev.round.endsAt) return prev;
      return {
        ...prev,
        round: {
          ...prev.round,
          status: "paused",
          remainingMs: Math.max(0, prev.round.endsAt - t),
          endsAt: null,
        },
        lastUpdatedAt: t,
      };
    });
    notify("Round timer paused.");
  }, [notify]);

  const resumeRound = useCallback(() => {
    const t = Date.now();
    setState((prev) => {
      if (prev.round.status !== "paused") return prev;
      return {
        ...prev,
        round: {
          ...prev.round,
          status: "running",
          endsAt: t + prev.round.remainingMs,
        },
        lastUpdatedAt: t,
      };
    });
    notify("Round timer resumed.");
  }, [notify]);

  const endRoundNow = useCallback(() => {
    const t = Date.now();
    setState((prev) => ({
      ...prev,
      round: {
        ...prev.round,
        status: "closed",
        remainingMs: 0,
        endsAt: null,
      },
      stops: prev.stops.map((s) =>
        s.status === "in_progress" ? { ...s, status: "assigned" } : s,
      ),
      lastUpdatedAt: t,
    }));
    notify("Round ended. Unscored started teams remain available for late scoring.");
  }, [notify]);

  const resetRoundsToStart = useCallback(() => {
    const t = Date.now();
    setState((prev) => ({
      ...prev,
      round: {
        ...prev.round,
        round: 0,
        status: "idle",
        remainingMs: prev.round.roundSeconds * 1000,
        endsAt: null,
      },
      lastUpdatedAt: t,
    }));
    notify("Reset rounds back to before Round 1 (existing marks kept).");
  }, [notify]);

  const setRoundSettings = useCallback(
    (opts: { roundSeconds?: number; enabled?: boolean }) => {
      setState((prev) => ({
        ...prev,
        round: {
          ...prev.round,
          ...(opts.roundSeconds !== undefined
            ? { roundSeconds: opts.roundSeconds }
            : {}),
          ...(opts.enabled !== undefined ? { enabled: opts.enabled } : {}),
        },
        lastUpdatedAt: Date.now(),
      }));
      notify("Updated round settings.");
    },
    [notify],
  );

  const planAndStartCatchUp = useCallback(() => {
    let moved = 0;
    const t = Date.now();
    setState((prev) => {
      // Missed stops: assigned, never started, in an ended round
      const missed = prev.stops.filter(
        (s) =>
          s.status === "assigned" &&
          s.startedAt === null &&
          (s.position < prev.round.round ||
            (s.position === prev.round.round && prev.round.status === "closed")),
      );
      if (missed.length === 0) return prev;

      const presentJudges = prev.judges.filter(
        (j) => j.type === "organizer" && !j.noShow,
      );
      const catchUpRound = prev.round.totalRounds + 1;
      const usedInCatchUp = new Set<string>();
      const updatedStops = prev.stops.map((s) => ({ ...s }));

      for (const m of missed) {
        const seenTable = new Set(
          updatedStops
            .filter(
              (s) => s.tableNumber === m.tableNumber && s.status !== "cancelled",
            )
            .map((s) => s.judgeId),
        );
        const candidate =
          presentJudges.find(
            (j) => !seenTable.has(j.id) && !usedInCatchUp.has(j.id),
          ) ?? presentJudges.find((j) => !usedInCatchUp.has(j.id));

        if (!candidate) continue;
        usedInCatchUp.add(candidate.id);
        const target = updatedStops.find((s) => s.id === m.id);
        if (target) {
          target.judgeId = candidate.id;
          target.position = catchUpRound;
          target.missingReportedAt = null;
          moved++;
        }
      }

      if (moved === 0) return prev;
      const ms = prev.round.roundSeconds * 1000;
      return {
        ...prev,
        stops: updatedStops,
        round: {
          ...prev.round,
          totalRounds: catchUpRound,
          round: catchUpRound,
          status: "running",
          remainingMs: ms,
          endsAt: t + ms,
        },
        lastUpdatedAt: t,
      };
    });
    if (moved > 0) {
      notify(`Catch-up round started with ${moved} reassigned stop${moved === 1 ? "" : "s"}.`);
    }
    return { moved };
  }, [notify]);

  const swapOrMoveTables = useCallback(
    (tableA: number, tableB: number): string | null => {
      if (tableA === tableB) return "Pick two different tables.";
      let err: string | null = null;
      setState((prev) => {
        const teamA = prev.teams.find((t) => t.tableNumber === tableA);
        const teamB = prev.teams.find((t) => t.tableNumber === tableB);
        if (!teamA && !teamB) {
          err = "Both tables are empty.";
          return prev;
        }
        const locked = prev.stops.some(
          (s) =>
            (s.tableNumber === tableA || s.tableNumber === tableB) &&
            (s.status === "in_progress" || s.status === "done"),
        );
        if (locked) {
          err = "Locked: one of those tables already has a score or active judge.";
          return prev;
        }
        const nextTeams = prev.teams.map((t) => {
          if (teamA && t.id === teamA.id) return { ...t, tableNumber: tableB };
          if (teamB && t.id === teamB.id) return { ...t, tableNumber: tableA };
          return t;
        });
        return { ...prev, teams: nextTeams, lastUpdatedAt: Date.now() };
      });
      if (!err) notify(`Swapped Table ${tableA} and Table ${tableB}.`);
      return err;
    },
    [notify],
  );

  const addJudgeToTable = useCallback(
    (judgeId: string, tableNumber: number): string | null => {
      let err: string | null = null;
      setState((prev) => {
        const absent = prev.stops.some(
          (s) => s.tableNumber === tableNumber && s.status === "team_absent",
        );
        if (absent) {
          err = "Table is marked absent. Undo absent first.";
          return prev;
        }
        const already = prev.stops.some(
          (s) =>
            s.tableNumber === tableNumber &&
            s.judgeId === judgeId &&
            s.status !== "cancelled",
        );
        if (already) {
          err = "That judge is already assigned to this table.";
          return prev;
        }
        const maxPos = Math.max(
          0,
          ...prev.stops
            .filter((s) => s.judgeId === judgeId && s.status !== "cancelled")
            .map((s) => s.position),
        );
        const nextPos = maxPos + 1;
        const maxId = Math.max(0, ...prev.stops.map((s) => s.id));
        const newStop = {
          id: maxId + 1,
          judgeId,
          tableNumber,
          position: nextPos,
          status: "assigned" as const,
          startedAt: null,
          completedAt: null,
          missingReportedAt: null,
        };
        return {
          ...prev,
          stops: [...prev.stops, newStop],
          round: {
            ...prev.round,
            totalRounds: Math.max(prev.round.totalRounds, nextPos),
          },
          lastUpdatedAt: Date.now(),
        };
      });
      if (!err) notify(`Added judge to Table ${tableNumber}.`);
      return err;
    },
    [notify],
  );

  const cancelStop = useCallback(
    (stopId: number) => {
      setState((prev) => ({
        ...prev,
        stops: prev.stops.map((s) =>
          s.id === stopId ? { ...s, status: "cancelled" } : s,
        ),
        lastUpdatedAt: Date.now(),
      }));
      notify("Stop cancelled.");
    },
    [notify],
  );

  const reportJudgeDidntCome = useCallback(
    (stopId: number) => {
      setState((prev) => ({
        ...prev,
        stops: prev.stops.map((s) =>
          s.id === stopId
            ? {
                ...s,
                status: "assigned",
                startedAt: null,
                missingReportedAt: Date.now(),
              }
            : s,
        ),
        lastUpdatedAt: Date.now(),
      }));
      notify("Marked as judge didn't come — queued for catch-up round.");
    },
    [notify],
  );

  const markTeamAbsent = useCallback(
    (tableNumber: number) => {
      setState((prev) => ({
        ...prev,
        stops: prev.stops.map((s) =>
          s.tableNumber === tableNumber &&
          (s.status === "assigned" || s.status === "in_progress")
            ? { ...s, status: "team_absent" }
            : s,
        ),
        lastUpdatedAt: Date.now(),
      }));
      notify(`Table ${tableNumber} marked absent and removed from ranking.`);
    },
    [notify],
  );

  const undoTeamAbsent = useCallback(
    (tableNumber: number) => {
      setState((prev) => ({
        ...prev,
        stops: prev.stops.map((s) =>
          s.tableNumber === tableNumber && s.status === "team_absent"
            ? { ...s, status: "assigned", startedAt: null, completedAt: null }
            : s,
        ),
        lastUpdatedAt: Date.now(),
      }));
      notify(`Table ${tableNumber} restored to active judging.`);
    },
    [notify],
  );

  const toggleJudgeNoShow = useCallback(
    (judgeId: string) => {
      setState((prev) => ({
        ...prev,
        judges: prev.judges.map((j) =>
          j.id === judgeId ? { ...j, noShow: !j.noShow } : j,
        ),
        lastUpdatedAt: Date.now(),
      }));
      notify("Updated judge attendance status.");
    },
    [notify],
  );

  const handoffJudgeStops = useCallback(
    (fromJudgeId: string, toJudgeId: string): string | null => {
      if (fromJudgeId === toJudgeId) return "Choose a different receiving judge.";
      let err: string | null = null;
      setState((prev) => {
        const target = prev.judges.find((j) => j.id === toJudgeId);
        if (!target || target.noShow || target.type !== "organizer") {
          err = "Receiving judge must be a present general judge.";
          return prev;
        }
        const open = prev.stops.filter(
          (s) =>
            s.judgeId === fromJudgeId &&
            (s.status === "assigned" || s.status === "in_progress"),
        );
        if (open.length === 0) {
          err = "No unfinished stops to hand off.";
          return prev;
        }
        const targetTables = new Set(
          prev.stops
            .filter((s) => s.judgeId === toJudgeId && s.status !== "cancelled")
            .map((s) => s.tableNumber),
        );
        const conflict = open.find((s) => targetTables.has(s.tableNumber));
        if (conflict) {
          err = `${target.name} is already assigned to Table ${conflict.tableNumber}.`;
          return prev;
        }
        let nextPos =
          Math.max(
            0,
            ...prev.stops
              .filter((s) => s.judgeId === toJudgeId && s.status !== "cancelled")
              .map((s) => s.position),
          ) + 1;
        const openIds = new Set(open.map((s) => s.id));
        const nextStops = prev.stops.map((s) => {
          if (!openIds.has(s.id)) return s;
          return {
            ...s,
            judgeId: toJudgeId,
            position: nextPos++,
            status: "assigned" as const,
            startedAt: null,
          };
        });
        return {
          ...prev,
          stops: nextStops,
          round: {
            ...prev.round,
            totalRounds: Math.max(prev.round.totalRounds, nextPos - 1),
          },
          lastUpdatedAt: Date.now(),
        };
      });
      if (!err) notify("Unfinished stops handed off.");
      return err;
    },
    [notify],
  );

  const reAutoAssign = useCallback((): string | null => {
    let err: string | null = null;
    setState((prev) => {
      if (prev.round.judgingStarted) {
        err = "Judging has started, so auto-assign is locked.";
        return prev;
      }
      const nextStops = buildSnakeStops(prev.tables, prev.teams, prev.judges, 3);
      const maxRound = Math.max(0, ...nextStops.map((s) => s.position));
      return {
        ...prev,
        stops: nextStops,
        round: { ...prev.round, totalRounds: maxRound },
        lastUpdatedAt: Date.now(),
      };
    });
    if (!err) notify("Rebuilt snake routes across all present judges.");
    return err;
  }, [notify]);

  const startStop = useCallback((stopId: number) => {
    const t = Date.now();
    setState((prev) => {
      const target = prev.stops.find((s) => s.id === stopId);
      if (!target) return prev;
      return {
        ...prev,
        stops: prev.stops.map((s) => {
          if (s.id === stopId) {
            return {
              ...s,
              status: "in_progress",
              startedAt: s.startedAt ?? t,
              missingReportedAt: null,
            };
          }
          // Release any other in_progress stop held by this judge
          if (s.judgeId === target.judgeId && s.status === "in_progress") {
            return { ...s, status: "assigned" };
          }
          return s;
        }),
        lastUpdatedAt: t,
      };
    });
  }, []);

  const submitStopScore = useCallback(
    ({
      stopId,
      teamId,
      ratings,
      notes,
      superLike,
    }: {
      stopId: number;
      teamId: string;
      ratings: Ratings;
      notes: string;
      superLike: boolean;
    }) => {
      const t = Date.now();
      setState((prev) => {
        const stop = prev.stops.find((s) => s.id === stopId);
        if (!stop) return prev;
        const activeRubric = RUBRICS[prev.format];
        const { score } = scoreRubric(activeRubric, ratings);
        const maxId = Math.max(100, ...prev.marks.map((m) => m.id));
        const newMark = {
          id: maxId + 1,
          teamId,
          judgeId: stop.judgeId,
          stopId,
          score,
          ratings: { ...ratings },
          notes: notes.trim(),
          superLike,
          submittedAt: t,
        };
        return {
          ...prev,
          stops: prev.stops.map((s) =>
            s.id === stopId
              ? {
                  ...s,
                  status: "done",
                  startedAt: s.startedAt ?? t,
                  completedAt: t,
                  missingReportedAt: null,
                }
              : s,
          ),
          marks: [
            ...prev.marks.filter((m) => m.stopId !== stopId),
            newMark,
          ],
          lastUpdatedAt: t,
        };
      });
      notify("Score submitted and synced across all views.");
    },
    [notify],
  );

  const editMark = useCallback(
    ({
      markId,
      ratings,
      notes,
      superLike,
    }: {
      markId: number;
      ratings: Ratings;
      notes: string;
      superLike: boolean;
    }) => {
      const t = Date.now();
      setState((prev) => {
        const activeRubric = RUBRICS[prev.format];
        const { score } = scoreRubric(activeRubric, ratings);
        return {
          ...prev,
          marks: prev.marks.map((m) =>
            m.id === markId
              ? {
                  ...m,
                  score,
                  ratings: { ...ratings },
                  notes: notes.trim(),
                  superLike,
                  submittedAt: t,
                }
              : m,
          ),
          lastUpdatedAt: t,
        };
      });
      notify("Updated score.");
    },
    [notify],
  );

  const setJudgeStage = useCallback(
    (judgeId: string, stage: "first" | "rescore" | "final" | "submitted") => {
      setState((prev) => ({
        ...prev,
        judges: prev.judges.map((j) =>
          j.id === judgeId ? { ...j, stage } : j,
        ),
        lastUpdatedAt: Date.now(),
      }));
    },
    [],
  );

  const markJudgeRescored = useCallback((judgeId: string, teamId: string) => {
    setState((prev) => ({
      ...prev,
      judges: prev.judges.map((j) =>
        j.id === judgeId && !j.rescoredTeamIds.includes(teamId)
          ? { ...j, rescoredTeamIds: [...j.rescoredTeamIds, teamId] }
          : j,
      ),
      lastUpdatedAt: Date.now(),
    }));
  }, []);

  const participantReportJudgeMissing = useCallback(
    (teamId: string) => {
      const t = Date.now();
      setState((prev) => {
        const team = prev.teams.find((tm) => tm.id === teamId);
        if (!team || team.tableNumber === null) return prev;
        return {
          ...prev,
          stops: prev.stops.map((s) =>
            s.tableNumber === team.tableNumber &&
            s.position === prev.round.round &&
            s.status === "assigned" &&
            !s.startedAt
              ? { ...s, missingReportedAt: t }
              : s,
          ),
          lastUpdatedAt: t,
        };
      });
      notify("Flagged in Organizer Control Room: Judge missing at your table.");
    },
    [notify],
  );

  const updateTeamSubmission = useCallback(
    (
      teamId: string,
      patch: Partial<Pick<Team, "tagline" | "track" | "github" | "devpost" | "deckUrl">>,
    ) => {
      setState((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === teamId ? { ...t, ...patch } : t,
        ),
        lastUpdatedAt: Date.now(),
      }));
      notify("Submission details saved.");
    },
    [notify],
  );

  const value = useMemo<JudgingContextValue>(
    () => ({
      state,
      rubric,
      now,
      role,
      setRole,
      activeJudgeId,
      setActiveJudgeId,
      activeTeamId,
      setActiveTeamId,
      toast,
      notify,
      setFormat,
      resetDemo,
      toggleBoardVisible,
      startNextRound,
      pauseRound,
      resumeRound,
      endRoundNow,
      resetRoundsToStart,
      setRoundSettings,
      planAndStartCatchUp,
      swapOrMoveTables,
      addJudgeToTable,
      cancelStop,
      reportJudgeDidntCome,
      markTeamAbsent,
      undoTeamAbsent,
      toggleJudgeNoShow,
      handoffJudgeStops,
      reAutoAssign,
      startStop,
      submitStopScore,
      editMark,
      setJudgeStage,
      markJudgeRescored,
      participantReportJudgeMissing,
      updateTeamSubmission,
    }),
    [
      state,
      rubric,
      now,
      role,
      activeJudgeId,
      activeTeamId,
      toast,
      notify,
      setFormat,
      resetDemo,
      toggleBoardVisible,
      startNextRound,
      pauseRound,
      resumeRound,
      endRoundNow,
      resetRoundsToStart,
      setRoundSettings,
      planAndStartCatchUp,
      swapOrMoveTables,
      addJudgeToTable,
      cancelStop,
      reportJudgeDidntCome,
      markTeamAbsent,
      undoTeamAbsent,
      toggleJudgeNoShow,
      handoffJudgeStops,
      reAutoAssign,
      startStop,
      submitStopScore,
      editMark,
      setJudgeStage,
      markJudgeRescored,
      participantReportJudgeMissing,
      updateTeamSubmission,
    ],
  );

  return (
    <JudgingContext.Provider value={value}>{children}</JudgingContext.Provider>
  );
}

export function useJudging() {
  const ctx = useContext(JudgingContext);
  if (!ctx) throw new Error("useJudging must be used within JudgingProvider");
  return ctx;
}
