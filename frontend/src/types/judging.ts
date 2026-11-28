export type UserRole = "organizer" | "judge" | "participant";

export type CompetitionFormat = "hackathon" | "case";

export interface RubricCriterion {
  id: string;
  name: string;
  description: string;
  weight: number;
}

export interface QuestionGroup {
  title: string;
  questions: string[];
}

export interface Rubric {
  id: CompetitionFormat;
  title: string;
  subtitle: string;
  weighted: boolean;
  criteria: RubricCriterion[];
  questionBank: QuestionGroup[];
}

export type Ratings = Record<string, number | undefined>;

export interface Team {
  id: string;
  name: string;
  tagline: string;
  track: string;
  members: string[];
  tableNumber: number | null;
  submissionStatus: "submitted" | "late" | "draft";
  github?: string;
  devpost?: string;
  deckUrl?: string;
  techStack: string[];
}

export interface Judge {
  id: string;
  number: number;
  name: string;
  roleTitle: string;
  organization: string;
  type: "organizer" | "sponsor";
  noShow: boolean;
  stage: "first" | "rescore" | "final" | "submitted";
  rescoredTeamIds: string[];
}

export type StopStatus =
  | "assigned"
  | "in_progress"
  | "done"
  | "team_absent"
  | "cancelled";

export interface JudgingStop {
  id: number;
  judgeId: string;
  tableNumber: number;
  /** Round number (1-based walking order) */
  position: number;
  status: StopStatus;
  startedAt: number | null;
  completedAt: number | null;
  missingReportedAt: number | null;
}

export interface TeamMark {
  id: number;
  teamId: string;
  judgeId: string;
  stopId: number;
  score: number;
  ratings: Ratings;
  notes: string;
  superLike: boolean;
  submittedAt: number;
}

export interface TableSpot {
  number: number;
  physicalTable: number;
  zone: string;
  isActive: boolean;
}

export type RoundStatus = "idle" | "running" | "paused" | "closed";

export interface RoundState {
  enabled: boolean;
  round: number;
  totalRounds: number;
  status: RoundStatus;
  roundSeconds: number;
  endsAt: number | null;
  remainingMs: number;
  judgingStarted: boolean;
}

export interface NormalizedTeamResult {
  team: Team;
  rank: number | null;
  marksCount: number;
  expectedMarks: number;
  rawAverage: number | null;
  normalizedScore: number | null;
  specialSubscore: number | null;
  superLikes: number;
  isAbsent: boolean;
  marks: Array<TeamMark & { judgeName: string; judgeNumber: number }>;
}

export interface JudgingStoreState {
  format: CompetitionFormat;
  boardVisibleToParticipants: boolean;
  round: RoundState;
  tables: TableSpot[];
  teams: Team[];
  judges: Judge[];
  stops: JudgingStop[];
  marks: TeamMark[];
  lastUpdatedAt: number;
}
