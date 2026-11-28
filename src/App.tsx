import { JudgingProvider, useJudging } from "./context/JudgingContext";
import { JudgeView } from "./components/judge/JudgeView";
import { OrganizerView } from "./components/organizer/OrganizerView";
import { ParticipantView } from "./components/participant/ParticipantView";
import { TopRoleBar } from "./components/shared/TopRoleBar";

function AppShell() {
  const { role } = useJudging();
  return (
    <div className="min-h-screen bg-dashboard-bg-page">
      <TopRoleBar />
      {role === "organizer" && <OrganizerView />}
      {role === "judge" && <JudgeView />}
      {role === "participant" && <ParticipantView />}
    </div>
  );
}

export default function App() {
  return (
    <JudgingProvider>
      <AppShell />
    </JudgingProvider>
  );
}
