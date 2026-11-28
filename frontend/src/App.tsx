import { JudgingProvider, useJudging } from "./context/JudgingContext";
import { JudgeView } from "./components/judge/JudgeView";
import { OrganizerView } from "./components/organizer/OrganizerView";
import { ParticipantView } from "./components/participant/ParticipantView";
import { ErrorBoundary } from "./components/shared/ErrorBoundary";
import { TopRoleBar } from "./components/shared/TopRoleBar";

function AppShell() {
  const { role } = useJudging();
  return (
    <div className="relative min-h-screen bg-[#F3F5F8] text-[#161924]">
      {/* 3% tactile SVG paper grain overlay */}
      <div
        aria-hidden="true"
        className="paper-grain pointer-events-none fixed inset-0 z-[100] opacity-[0.032] mix-blend-multiply"
      />
      <TopRoleBar />
      <div key={role} className="reveal-soft">
        {role === "organizer" && <OrganizerView />}
        {role === "judge" && <JudgeView />}
        {role === "participant" && <ParticipantView />}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <JudgingProvider>
        <AppShell />
      </JudgingProvider>
    </ErrorBoundary>
  );
}
