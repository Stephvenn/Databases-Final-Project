import { MoreHorizontal, RotateCcw } from "lucide-react";
import { useJudging } from "../../context/JudgingContext";
import type { UserRole } from "../../types/judging";
import { HandSquiggle } from "./HandcraftedMarks";
import { HorseMark } from "./HorseMark";

const ROLES: {
  id: UserRole;
  label: string;
}[] = [
  { id: "organizer", label: "Organizer" },
  { id: "judge", label: "Judge" },
  { id: "participant", label: "Participant" },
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
      <header className="sticky top-0 z-50 border-b border-[#161924]/[0.08] bg-[#FCFDFE]">
        <div
          className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4"
          style={{ paddingInline: "var(--fluid-px)" }}
        >
          {/* Left: Editorial Brand */}
          <div className="flex items-center gap-2.5">
            <HorseMark className="size-5 text-[#4D247D] -rotate-2 transition-transform duration-300 ease-spring hover:rotate-0" />
            <span className="font-display text-[19px] font-medium tracking-[-0.025em] text-[#161924]">
              Hack Western
            </span>
          </div>

          {/* Center: Tactile Role Tabs with Hand-Drawn Squiggle */}
          <nav
            role="tablist"
            aria-label="View role"
            className="flex items-center gap-2 sm:gap-5"
          >
            {ROLES.map((r) => {
              const active = role === r.id;
              return (
                <button
                  key={r.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setRole(r.id)}
                  className={`relative rounded-[8px] px-2.5 py-1.5 text-sm font-medium transition-all duration-200 ease-snappy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D247D]/30 active:scale-[0.97] ${
                    active
                      ? "text-[#161924]"
                      : "text-[#6D7487] hover:bg-[#E7ECF2]/60 hover:text-[#161924]"
                  }`}
                >
                  <span>{r.label}</span>
                  {active && (
                    <HandSquiggle className="pointer-events-none absolute -bottom-1 left-1/2 h-2 w-12 -translate-x-1/2 text-[#4D247D]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Persona picker + Quiet overflow menu */}
          <div className="flex items-center gap-2.5">
            {role === "judge" && (
              <select
                aria-label="Select judge persona"
                value={activeJudgeId}
                onChange={(e) => setActiveJudgeId(e.target.value)}
                className="h-9 rounded-[10px] border border-[#161924]/[0.12] bg-[#F3F5F8] px-3 text-xs font-medium text-[#161924] transition-all duration-200 ease-snappy hover:border-[#161924]/[0.24] focus:border-[#4D247D] focus:outline-none focus:ring-2 focus:ring-[#4D247D]/15"
              >
                {generalJudges.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name} (J{j.number})
                    {j.noShow ? " - No-show" : ""}
                  </option>
                ))}
              </select>
            )}

            {role === "participant" && (
              <select
                aria-label="Select participant team"
                value={activeTeamId}
                onChange={(e) => setActiveTeamId(e.target.value)}
                className="h-9 rounded-[10px] border border-[#161924]/[0.12] bg-[#F3F5F8] px-3 text-xs font-medium text-[#161924] transition-all duration-200 ease-snappy hover:border-[#161924]/[0.24] focus:border-[#4D247D] focus:outline-none focus:ring-2 focus:ring-[#4D247D]/15"
              >
                {state.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} (Table {t.tableNumber ?? "–"})
                  </option>
                ))}
              </select>
            )}

            <details className="relative">
              <summary
                aria-label="More options"
                className="flex size-9 cursor-pointer list-none items-center justify-center rounded-[10px] text-[#6D7487] transition-all duration-200 ease-snappy hover:bg-[#E7ECF2]/70 hover:text-[#161924] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4D247D]/30 active:scale-[0.96]"
              >
                <MoreHorizontal className="size-4" />
              </summary>
              <div className="reveal-soft absolute right-0 mt-2 w-56 rounded-[14px] border border-[#161924]/[0.1] bg-[#FCFDFE] p-2.5 shadow-[0_14px_34px_-10px_rgba(26,23,30,0.16)]">
                <div className="px-2 py-1.5 text-[11px] font-medium text-[#6D7487]">
                  Event format
                </div>
                <div className="grid grid-cols-2 gap-1.5 px-1 pb-2.5">
                  <button
                    type="button"
                    onClick={() => setFormat("hackathon")}
                    className={`rounded-[8px] py-1.5 text-xs font-medium transition-all duration-200 ease-snappy active:scale-[0.97] ${
                      state.format === "hackathon"
                        ? "bg-[#161924] text-[#FCFDFE]"
                        : "bg-[#E7ECF2] text-[#464C5E] hover:bg-[#D8E0EB]"
                    }`}
                  >
                    Hackathon
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormat("case")}
                    className={`rounded-[8px] py-1.5 text-xs font-medium transition-all duration-200 ease-snappy active:scale-[0.97] ${
                      state.format === "case"
                        ? "bg-[#161924] text-[#FCFDFE]"
                        : "bg-[#E7ECF2] text-[#464C5E] hover:bg-[#D8E0EB]"
                    }`}
                  >
                    Case Comp
                  </button>
                </div>
                <div className="border-t border-[#161924]/[0.06] pt-1.5">
                  <button
                    type="button"
                    onClick={resetDemo}
                    className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-xs font-medium text-[#464C5E] transition-all duration-200 ease-snappy hover:bg-[#F3F5F8] hover:text-[#161924] active:scale-[0.98]"
                  >
                    <RotateCcw className="size-3.5" />
                    Reset to Round 2
                  </button>
                </div>
              </div>
            </details>
          </div>
        </div>
      </header>

      {/* Tactile toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="reveal-soft fixed bottom-6 right-6 z-50 rounded-[12px] border border-[#FCFDFE]/15 bg-[#161924] px-4 py-2.5 text-xs font-medium text-[#FCFDFE] shadow-[0_12px_28px_rgba(26,23,30,0.22)]"
        >
          {toast}
        </div>
      )}
    </>
  );
}
