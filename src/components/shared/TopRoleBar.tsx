import {
  Briefcase,
  Code2,
  Gavel,
  RotateCcw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useJudging } from "../../context/JudgingContext";
import type { UserRole } from "../../types/judging";
import { HorseMark } from "./HorseMark";

const ROLES: {
  id: UserRole;
  label: string;
  desc: string;
  icon: typeof ShieldCheck;
}[] = [
  {
    id: "organizer",
    label: "Organizer",
    desc: "Control Room",
    icon: ShieldCheck,
  },
  {
    id: "judge",
    label: "Judge",
    desc: "Mobile App",
    icon: Gavel,
  },
  {
    id: "participant",
    label: "Participant",
    desc: "Live Portal",
    icon: Users,
  },
];

export function TopRoleBar() {
  const {
    state,
    role,
    setRole,
    activeJudgeId,
    setActiveJudgeId,
    activeTeamId,
    setActiveTeamId,
    setFormat,
    resetDemo,
    toast,
  } = useJudging();

  const generalJudges = state.judges.filter((j) => j.type === "organizer");

  return (
    <>
      <div className="sticky top-0 z-50 border-b border-[#1c3550] bg-[#0b2238] text-white">
        <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
          {/* Left: Brand & Mockup badge */}
          <div className="flex items-center gap-2.5">
            <HorseMark className="size-7 text-[#87bdf3]" />
            <div className="flex flex-col leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-white">
                  Hack Western Judging
                </span>
                <span className="rounded-full bg-[#173f52] px-2 py-0.5 text-[11px] font-semibold text-[#c4e0fc]">
                  UI Mockup
                </span>
              </div>
              <span className="hidden text-[11px] text-[#9cb5cf] sm:block">
                Shared live state across Organizer, Judge &amp; Participant views
              </span>
            </div>
          </div>

          {/* Center: 3-role switcher */}
          <div
            role="tablist"
            aria-label="Preview role"
            className="flex items-center rounded-xl bg-[#071726] p-1 ring-1 ring-white/10"
          >
            {ROLES.map((r) => {
              const Icon = r.icon;
              const active = role === r.id;
              return (
                <button
                  key={r.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setRole(r.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                    active
                      ? r.id === "organizer"
                        ? "bg-[#5b3fa0] text-white shadow-sm"
                        : "bg-[#0b6bc4] text-white shadow-sm"
                      : "text-[#b6cbe0] hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span>{r.label}</span>
                  <span className="hidden text-[11px] opacity-75 lg:inline">
                    · {r.desc}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right: Persona selector + Competition format + Reset */}
          <div className="flex flex-wrap items-center gap-2">
            {role === "judge" && (
              <label className="flex items-center gap-1.5 text-xs text-[#b6cbe0]">
                <span className="hidden md:inline">Viewing as:</span>
                <select
                  aria-label="Select judge persona"
                  value={activeJudgeId}
                  onChange={(e) => setActiveJudgeId(e.target.value)}
                  className="h-8 rounded-lg border border-white/15 bg-[#123250] px-2 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#5aa6f1]"
                >
                  {generalJudges.map((j) => (
                    <option key={j.id} value={j.id}>
                      J{j.number} · {j.name}
                      {j.noShow ? " (No-show)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {role === "participant" && (
              <label className="flex items-center gap-1.5 text-xs text-[#b6cbe0]">
                <span className="hidden md:inline">Team:</span>
                <select
                  aria-label="Select participant team"
                  value={activeTeamId}
                  onChange={(e) => setActiveTeamId(e.target.value)}
                  className="h-8 rounded-lg border border-white/15 bg-[#123250] px-2 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[#5aa6f1]"
                >
                  {state.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      Table {t.tableNumber ?? "–"} · {t.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Format switcher: Hackathon vs Case Competition */}
            <div
              className="hidden items-center rounded-lg border border-white/15 bg-[#071726] p-0.5 md:flex"
              title="Switch rubric & question bank between Hackathon and Case Competition"
            >
              <button
                type="button"
                onClick={() => setFormat("hackathon")}
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                  state.format === "hackathon"
                    ? "bg-white/15 text-white"
                    : "text-[#8fa8c2] hover:text-white"
                }`}
              >
                <Code2 className="size-3" />
                Hackathon
              </button>
              <button
                type="button"
                onClick={() => setFormat("case")}
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                  state.format === "case"
                    ? "bg-white/15 text-white"
                    : "text-[#8fa8c2] hover:text-white"
                }`}
              >
                <Briefcase className="size-3" />
                Case Comp
              </button>
            </div>

            <button
              type="button"
              onClick={resetDemo}
              title="Reset mockup to initial Round 2 live state"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-[#d7e6f5] transition-colors hover:bg-white/15 hover:text-white"
            >
              <RotateCcw className="size-3.5" />
              <span className="hidden sm:inline">Reset demo</span>
            </button>
          </div>
        </div>
      </div>

      {/* Subtle floating live toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-[#176bbf]/40 bg-[#0b2b4a] px-4 py-2.5 text-sm font-semibold text-white shadow-lg"
        >
          <span className="size-2 rounded-full bg-[#5aa6f1]" />
          {toast}
        </div>
      )}
    </>
  );
}
