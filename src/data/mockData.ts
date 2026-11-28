import type {
  CompetitionFormat,
  Judge,
  JudgingStop,
  JudgingStoreState,
  NormalizedTeamResult,
  Ratings,
  Rubric,
  TableSpot,
  Team,
  TeamMark,
} from "../types/judging";

export const RUBRIC_MIN = 1;
export const RUBRIC_MAX = 10;
export const RUBRIC_STEP = 0.5;

export const ROOM_PHYSICAL_TABLES = 12;
export const SPOTS_PER_PHYSICAL_TABLE = 2;
export const ROOM_ROWS = 3;
export const PHYSICAL_COLS = 4; // 4 physical tables per row = 8 spots per row

export const RUBRICS: Record<CompetitionFormat, Rubric> = {
  hackathon: {
    id: "hackathon",
    title: "General Judging Rubric",
    subtitle: "Hack Western 13 · 5 equal-weight criteria (1–10 scale)",
    weighted: false,
    criteria: [
      {
        id: "impact",
        name: "Innovation + Impact",
        description:
          "How new is the idea, and how much does it matter? Does it solve a real problem in a way that could make a difference beyond the hackathon?",
        weight: 1,
      },
      {
        id: "creativity",
        name: "Creativity",
        description:
          "How original is the approach? Does the team use technology, design, or ideas in an unexpected way?",
        weight: 1,
      },
      {
        id: "technical",
        name: "Technical Complexity",
        description:
          "How technically challenging is the project? Did the team push boundaries with complex algorithms, integrations, or hardware?",
        weight: 1,
      },
      {
        id: "design",
        name: "Design/Polish",
        description:
          "How finished and easy to use does it feel? Is the interface clear, and does the live demo run smoothly?",
        weight: 1,
      },
      {
        id: "adventurous",
        name: "Adventurous",
        description:
          "How bold was the team? Did they take a risk on something unfamiliar—a new technology, domain, or ambitious architecture?",
        weight: 1,
      },
    ],
    questionBank: [
      {
        title: "Getting started",
        questions: [
          "What problem are you solving, and for whom?",
          "Walk me through a 90-second live demo.",
        ],
      },
      {
        title: "Innovation + Impact",
        questions: [
          "What makes this meaningfully different from what already exists?",
          "Who would adopt this first, and how does it change their workflow?",
        ],
      },
      {
        title: "Creativity",
        questions: [
          "Where did the core insight come from?",
          "What was the most unexpected shortcut or hack you used to make it work?",
        ],
      },
      {
        title: "Technical Complexity",
        questions: [
          "What was the hardest engineering bottleneck you hit?",
          "How does data move end-to-end through your system?",
        ],
      },
      {
        title: "Design/Polish",
        questions: [
          "Who did you design this interface for?",
          "What would you polish next if you had one more day?",
        ],
      },
      {
        title: "Adventurous",
        questions: [
          "What did you try this weekend that nobody on the team had done before?",
          "What was the biggest risk you took, and did it pay off?",
        ],
      },
    ],
  },
  case: {
    id: "case",
    title: "Case Competition Rubric",
    subtitle: "Ivey × Western Case Challenge · 5 weighted criteria (1–10 scale)",
    weighted: true,
    criteria: [
      {
        id: "impact",
        name: "Problem Framing",
        description:
          "Did the team diagnose the root strategic issue clearly, prioritize the right constraints, and define measurable success metrics?",
        weight: 1.2,
      },
      {
        id: "creativity",
        name: "Strategic Differentiation",
        description:
          "How compelling and non-obvious is the proposed strategy? Does it create a defensible advantage over incumbents?",
        weight: 1.0,
      },
      {
        id: "technical",
        name: "Analytical & Financial Rigor",
        description:
          "Are unit economics, TAM/SAM assumptions, sensitivity checks, and implementation timelines grounded in credible evidence?",
        weight: 1.3,
      },
      {
        id: "design",
        name: "Execution Roadmap & Polish",
        description:
          "Is the rollout plan phased realistically with clear owners, risks, mitigations, and executive-ready slide storytelling?",
        weight: 1.0,
      },
      {
        id: "adventurous",
        name: "Q&A Defense & Boldness",
        description:
          "How thoughtfully did the team defend trade-offs under pressure and propose bold yet credible expansion plays?",
        weight: 0.9,
      },
    ],
    questionBank: [
      {
        title: "Getting started",
        questions: [
          "In one sentence, what is your core recommendation to the board?",
          "Which constraint in the case prompt mattered most to your decision?",
        ],
      },
      {
        title: "Problem Framing",
        questions: [
          "What alternative root causes did you rule out early on?",
          "Which KPI would tell you within 90 days that the strategy is failing?",
        ],
      },
      {
        title: "Strategic Differentiation",
        questions: [
          "How would your largest competitor respond in quarter two?",
          "Why can this organization win here rather than a nimble startup?",
        ],
      },
      {
        title: "Analytical & Financial Rigor",
        questions: [
          "Which single assumption is your NPV or payback period most sensitive to?",
          "How did you estimate customer acquisition cost and retention?",
        ],
      },
      {
        title: "Execution Roadmap & Polish",
        questions: [
          "What is the highest-risk dependency in Phase 1?",
          "Where does internal change management or regulatory approval slow this down?",
        ],
      },
      {
        title: "Q&A Defense & Boldness",
        questions: [
          "If your budget were cut by 40%, what part of the plan survives?",
          "What upside lever are you most excited about in Year 3?",
        ],
      },
    ],
  },
};

export function formatScore(n: number): string {
  return String(Math.round(n * 10) / 10);
}

export function scoreRubric(
  rubric: Rubric,
  ratings: Ratings,
): { score: number; label: string; rated: number } {
  let rated = 0;
  let part = 0;
  let totalWeight = 0;

  for (const c of rubric.criteria) {
    const r = ratings[c.id];
    const valid = r !== undefined && r >= RUBRIC_MIN && r <= RUBRIC_MAX;
    if (valid) rated += 1;
    const w = rubric.weighted && c.weight > 0 ? c.weight : 1;
    totalWeight += w;
    part += w * (valid ? r : RUBRIC_MIN);
  }

  const score =
    totalWeight > 0 ? Math.round((part / totalWeight) * 100) / 100 : 0;
  return { score, label: formatScore(score), rated };
}

export function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatHold(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

/**
 * Computes (row, col) in 0-based coordinates for a spot number along the snake.
 * Row 0: 1 -> 8 (left to right)
 * Row 1: 16 <- 9 (right to left)
 * Row 2: 17 -> 24 (left to right)
 */
export function spotGridPos(spotNumber: number): {
  row: number;
  col: number;
  spotsPerRow: number;
} {
  const spotsPerRow = PHYSICAL_COLS * SPOTS_PER_PHYSICAL_TABLE;
  const row = Math.floor((spotNumber - 1) / spotsPerRow);
  const idx = (spotNumber - 1) % spotsPerRow;
  const col = row % 2 === 0 ? idx : spotsPerRow - 1 - idx;
  return { row, col, spotsPerRow };
}

/** Walking hint from one table spot to the next along the snake. */
export function walkHint(fromTable: number | null, toTable: number): string | null {
  if (fromTable === null || fromTable === toTable) return null;
  const a = spotGridPos(fromTable);
  const b = spotGridPos(toTable);
  if (a.row === b.row) {
    const dx = b.col - a.col;
    const dist = Math.abs(dx);
    const dir = dx > 0 ? "right →" : "← left";
    return `${dist} spot${dist === 1 ? "" : "s"} ${dir}`;
  }
  const dr = b.row - a.row;
  return dr > 0
    ? `${dr} row${dr === 1 ? "" : "s"} down ↓`
    : `${Math.abs(dr)} row${Math.abs(dr) === 1 ? "" : "s"} up ↑`;
}

function buildTables(): TableSpot[] {
  const zones = ["North Atrium · Row A", "Center Hall · Row B", "South Wing · Row C"];
  const totalSpots = ROOM_PHYSICAL_TABLES * SPOTS_PER_PHYSICAL_TABLE;
  const list: TableSpot[] = [];
  for (let n = 1; n <= totalSpots; n++) {
    const row = Math.floor((n - 1) / (PHYSICAL_COLS * SPOTS_PER_PHYSICAL_TABLE));
    list.push({
      number: n,
      physicalTable: Math.ceil(n / SPOTS_PER_PHYSICAL_TABLE),
      zone: zones[row] ?? "Main Hall",
      isActive: n !== 23 && n !== 24, // Last physical table kept inactive as reserve
    });
  }
  return list;
}

const INITIAL_TEAMS: Team[] = [
  {
    id: "team-1",
    name: "PulseGrid",
    tagline: "Real-time microgrid load balancing for campus buildings using edge forecasting",
    track: "Sustainability & Energy",
    members: ["Aarav Mehta", "Chloe Vance", "Liam Chen", "Sofia Alvarez"],
    tableNumber: 1,
    submissionStatus: "submitted",
    github: "https://github.com/pulsegrid-hw/pulsegrid",
    devpost: "https://devpost.com/software/pulsegrid",
    deckUrl: "https://slides.example.com/pulsegrid-case",
    techStack: ["TypeScript", "Python", "TimescaleDB", "WebSockets"],
  },
  {
    id: "team-2",
    name: "CaseCraft AI",
    tagline: "Automated financial sensitivity copilot & slide-ready market sizing engine",
    track: "Case Strategy",
    members: ["Hannah Brooks", "Daniel Park", "Zara Siddiqui"],
    tableNumber: 2,
    submissionStatus: "submitted",
    github: "https://github.com/casecraft/engine",
    devpost: "https://devpost.com/software/casecraft-ai",
    deckUrl: "https://slides.example.com/casecraft",
    techStack: ["Next.js", "PostgreSQL", "FastAPI"],
  },
  {
    id: "team-3",
    name: "MediRoute",
    tagline: "ER triage queue routing and ambulance handoff telemetry for rural Ontario",
    track: "HealthTech",
    members: ["Priya Nair", "Ethan Gallagher", "Noah Tremblay", "Mei-Ling Wu"],
    tableNumber: 3,
    submissionStatus: "submitted",
    github: "https://github.com/mediroute/triage",
    devpost: "https://devpost.com/software/mediroute",
    techStack: ["React", "Go", "PostGIS"],
  },
  {
    id: "team-4",
    name: "ClearLedger",
    tagline: "Instant carbon-accounting audit trails embedded in B2B procurement invoices",
    track: "Fintech & Markets",
    members: ["Lucas Ferreira", "Amara Osei", "Owen Ross"],
    tableNumber: 4,
    submissionStatus: "submitted",
    github: "https://github.com/clearledger/app",
    devpost: "https://devpost.com/software/clearledger",
    deckUrl: "https://slides.example.com/clearledger",
    techStack: ["Rust", "React", "Drizzle ORM"],
  },
  {
    id: "team-5",
    name: "TransitIQ",
    tagline: "Adaptive bus-bunching prevention using commuter phone barometer signals",
    track: "Civic & Mobility",
    members: ["Nadia Kowalski", "Samir Hassan", "Benji Morales"],
    tableNumber: 5,
    submissionStatus: "submitted",
    github: "https://github.com/transitiq/core",
    devpost: "https://devpost.com/software/transitiq",
    techStack: ["Swift", "Python", "Kafka"],
  },
  {
    id: "team-6",
    name: "NorthStar Retail",
    tagline: "Omnichannel inventory turn-around strategy for mid-market Canadian grocers",
    track: "Case Strategy",
    members: ["Claire Dubois", "Marcus Grant", "Tessa Kim", "Yusuf Ali"],
    tableNumber: 6,
    submissionStatus: "submitted",
    deckUrl: "https://slides.example.com/northstar-retail",
    devpost: "https://devpost.com/software/northstar-retail",
    techStack: ["Excel Modeling", "SQL", "Tableau"],
  },
  {
    id: "team-7",
    name: "VoxelMed",
    tagline: "Browser-based 3D DICOM surgical annotation with low-latency collaborative pointers",
    track: "HealthTech",
    members: ["Rohan Kapoor", "Elena Popescu", "Caleb Wright"],
    tableNumber: 7,
    submissionStatus: "submitted",
    github: "https://github.com/voxelmed/viewer",
    devpost: "https://devpost.com/software/voxelmed",
    techStack: ["Three.js", "WebGPU", "WebRTC"],
  },
  {
    id: "team-8",
    name: "EchoTutor",
    tagline: "Socratic voice whiteboard that detects conceptual gaps in calculus proofs",
    track: "AI & Systems",
    members: ["Maya Deshmukh", "Josh Stewart", "Grace Liu"],
    tableNumber: 8,
    submissionStatus: "submitted",
    github: "https://github.com/echotutor/app",
    devpost: "https://devpost.com/software/echotutor",
    techStack: ["React", "Canvas", "Python"],
  },
  {
    id: "team-9",
    name: "CanopyOS",
    tagline: "Satellite-driven urban heat island simulator for municipal tree planting budgets",
    track: "Sustainability & Energy",
    members: ["Isabella Rossi", "Kieran Patel", "David Cho"],
    tableNumber: 9,
    submissionStatus: "submitted",
    github: "https://github.com/canopyos/sim",
    devpost: "https://devpost.com/software/canopyos",
    techStack: ["Mapbox", "PyTorch", "PostgreSQL"],
  },
  {
    id: "team-10",
    name: "AeroSupply",
    tagline: "Cold-chain vaccine logistics optimization case for northern fly-in communities",
    track: "Case Strategy",
    members: ["Olivia Fraser", "Arjun Verma", "Sienna Bell"],
    tableNumber: 10,
    submissionStatus: "submitted",
    deckUrl: "https://slides.example.com/aerosupply",
    devpost: "https://devpost.com/software/aerosupply",
    techStack: ["Linear Programming", "Python", "Deck"],
  },
  {
    id: "team-11",
    name: "Kinetix Rehab",
    tagline: "Webcam gait symmetry tracker for ACL physiotherapy patients at home",
    track: "HealthTech",
    members: ["Julian Cruz", "Ananya Rao", "Freya Lindqvist"],
    tableNumber: 11,
    submissionStatus: "submitted",
    github: "https://github.com/kinetix/rehab",
    devpost: "https://devpost.com/software/kinetix-rehab",
    techStack: ["MediaPipe", "TypeScript", "Tailwind"],
  },
  {
    id: "team-12",
    name: "VeriChain",
    tagline: "Zero-knowledge academic credential verification for co-op employers",
    track: "Fintech & Markets",
    members: ["Tariq Mansour", "Rachel Green", "Leo Zhang"],
    tableNumber: 12,
    submissionStatus: "late",
    github: "https://github.com/verichain/zk",
    devpost: "https://devpost.com/software/verichain",
    techStack: ["Circom", "Solidity", "Next.js"],
  },
  {
    id: "team-13",
    name: "TerraYield",
    tagline: "Soil-moisture drone telemetry & crop insurance pricing model for Ontario farms",
    track: "Sustainability & Energy",
    members: ["Gabriel Roy", "Sora Takahashi", "Nina Morales"],
    tableNumber: 13,
    submissionStatus: "submitted",
    github: "https://github.com/terrayield/telemetry",
    devpost: "https://devpost.com/software/terrayield",
    techStack: ["Edge ML", "React", "Supabase"],
  },
  {
    id: "team-14",
    name: "FinSight",
    tagline: "Small-business cashflow stress tester with live Open Banking scenario sliders",
    track: "Fintech & Markets",
    members: ["Victor Adeyemi", "Sophie Martin", "Alexei Volkov"],
    tableNumber: 14,
    submissionStatus: "submitted",
    github: "https://github.com/finsight/demo",
    devpost: "https://devpost.com/software/finsight",
    deckUrl: "https://slides.example.com/finsight",
    techStack: ["React", "D3.js", "Node.js"],
  },
  {
    id: "team-15",
    name: "CivicPulse",
    tagline: "Plain-language city council agenda tracker with neighborhood transit impact alerts",
    track: "Civic & Mobility",
    members: ["Camille Laurent", "Dev Patel", "Jordan Ellis"],
    tableNumber: 15,
    submissionStatus: "submitted",
    github: "https://github.com/civicpulse/web",
    devpost: "https://devpost.com/software/civicpulse",
    techStack: ["Next.js", "pgvector", "Tailwind"],
  },
  {
    id: "team-16",
    name: "LumenLab",
    tagline: "Interactive optical circuit sandbox for first-year photonics courses",
    track: "AI & Systems",
    members: ["Mateo Silva", "Aisha Khan", "Henry Park"],
    tableNumber: 16,
    submissionStatus: "submitted",
    github: "https://github.com/lumenlab/optics",
    devpost: "https://devpost.com/software/lumenlab",
    techStack: ["WebGL", "TypeScript", "Vite"],
  },
];

const INITIAL_JUDGES: Judge[] = [
  {
    id: "judge-1",
    number: 1,
    name: "Maya Lin",
    roleTitle: "Staff Engineer",
    organization: "Shopify",
    type: "organizer",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
  {
    id: "judge-2",
    number: 2,
    name: "Devon Patel",
    roleTitle: "Principal Consultant",
    organization: "Bain & Co.",
    type: "organizer",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
  {
    id: "judge-3",
    number: 3,
    name: "Claire Okafor",
    roleTitle: "ML Research Lead",
    organization: "Cohere",
    type: "organizer",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
  {
    id: "judge-4",
    number: 4,
    name: "Prof. Jonah Reid",
    roleTitle: "Strategy Faculty",
    organization: "Ivey Business School",
    type: "organizer",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
  {
    id: "judge-5",
    number: 5,
    name: "Elena Koster",
    roleTitle: "Product Design Director",
    organization: "Figma",
    type: "organizer",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
  {
    id: "judge-6",
    number: 6,
    name: "Marcus Vance",
    roleTitle: "VP Engineering",
    organization: "Wealthsimple",
    type: "organizer",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
  {
    id: "judge-7",
    number: 7,
    name: "Sanaa Haddad",
    roleTitle: "Floater Judge · Alumni",
    organization: "Hack Western Alumni",
    type: "organizer",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
  {
    id: "judge-8",
    number: 8,
    name: "Trevor Mills",
    roleTitle: "Partner Sponsor Judge",
    organization: "RBC Borealis",
    type: "sponsor",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
];

/**
 * Generates snake sections so each of the 16 occupied tables is covered by
 * 3 distinct organizer judges across 8 rounds — or for crisp demo readability,
 * 6 organizer judges × 8 stops (or let's do 6 core judges × 4 rounds covering
 * 16 teams with 1-3 judges, Wait — even better: 8 organizer judges or 6 judges × 8 stops?
 * Let's make 6 active organizer judges with 4 stops each (covering tables cleanly in 4 rounds,
 * with every table having 2–3 judges, OR 8 judges × 6 stops = 48 stops = exactly 16 teams × 3 judges!).
 * Let's check: 16 teams × 3 judges = 48 stops. With 8 organizer judges, 48 / 8 = 6 rounds!
 * Wait: 6 rounds is super realistic AND matches the Hack Western docs ("With 6 tables each, the room is done in 6 rounds")!
 * Let's make Judge 7 & 8 be organizer judges too, plus Judge 9 as floater and Judge 10 as sponsor?
 * Actually 6 organizer judges × 4 rounds = 24 stops OR 8 organizer judges × 6 stops = 48 stops (exact 3 per table!).
 * Let's do 8 organizer judges × 6 rounds = exact 3 judges per table! And 1 floater + 1 sponsor = 10 judges total.
 * That makes the snake math 100% mathematically faithful to `docs/judging-engine.md`!
 */
export const FULL_INITIAL_JUDGES: Judge[] = [
  ...INITIAL_JUDGES.slice(0, 6),
  {
    id: "judge-7",
    number: 7,
    name: "Priya Sundaram",
    roleTitle: "Senior Data Architect",
    organization: "Stripe",
    type: "organizer",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
  {
    id: "judge-8",
    number: 8,
    name: "Liam O'Connor",
    roleTitle: "Associate Partner",
    organization: "McKinsey & Co.",
    type: "organizer",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
  {
    id: "judge-9",
    number: 9,
    name: "Sanaa Haddad",
    roleTitle: "Floater Judge · Alumni",
    organization: "Hack Western Alumni",
    type: "organizer",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
  {
    id: "judge-10",
    number: 10,
    name: "Trevor Mills",
    roleTitle: "Partner Sponsor Judge",
    organization: "RBC Borealis",
    type: "sponsor",
    noShow: false,
    stage: "first",
    rescoredTeamIds: [],
  },
];

/** Exact snake auto-assign algorithm from hackwestern/hackwestern docs/judging-engine.md */
export function buildSnakeStops(
  tables: TableSpot[],
  teams: Team[],
  judges: Judge[],
  judgesPerTable = 3,
): JudgingStop[] {
  const occupiedNumbers = tables
    .filter((t) => t.isActive && teams.some((tm) => tm.tableNumber === t.number))
    .map((t) => t.number)
    .sort((a, b) => a - b);

  const activeJudges = judges.filter((j) => j.type === "organizer" && !j.noShow);
  if (occupiedNumbers.length === 0 || activeJudges.length < judgesPerTable) {
    return [];
  }

  const N = occupiedNumbers.length;
  const S = N * judgesPerTable;
  const J = activeJudges.length;
  const stops: JudgingStop[] = [];
  let nextId = 1;

  for (let k = 0; k < J; k++) {
    const start = Math.floor((k * S) / J);
    const end = Math.floor(((k + 1) * S) / J);
    let pos = 1;
    for (let s = start; s < end; s++) {
      stops.push({
        id: nextId++,
        judgeId: activeJudges[k].id,
        tableNumber: occupiedNumbers[s % N],
        position: pos++,
        status: "assigned",
        startedAt: null,
        completedAt: null,
        missingReportedAt: null,
      });
    }
  }

  return stops;
}

/**
 * Creates a lively mid-event snapshot (Round 2 of 6 currently running with ~5m 20s left)
 * so every screen — Organizer, Judge, Participant — is immediately rich and realistic.
 */
export function createInitialState(): JudgingStoreState {
  const now = Date.now();
  const tables = buildTables();
  const teams = INITIAL_TEAMS.map((t) => ({ ...t }));
  const judges = FULL_INITIAL_JUDGES.map((j) => ({ ...j }));

  // First 8 judges get exact 6-stop snake sections covering all 16 teams × 3 judges; Judge 9 stays a floater!
  const assignedJudges = judges.slice(0, 8);
  const stops = buildSnakeStops(tables, teams, assignedJudges, 3);

  const marks: TeamMark[] = [];
  let markId = 101;

  // Deterministic realistic ratings per team/judge so bias normalization looks genuinely interesting
  const baseTeamStrength: Record<string, number> = {
    "team-1": 8.4,
    "team-2": 8.8,
    "team-3": 8.1,
    "team-4": 7.4,
    "team-5": 7.1,
    "team-6": 8.6,
    "team-7": 9.0,
    "team-8": 7.8,
    "team-9": 7.5,
    "team-10": 8.2,
    "team-11": 7.6,
    "team-12": 6.5,
    "team-13": 7.9,
    "team-14": 8.0,
    "team-15": 7.2,
    "team-16": 8.3,
  };

  // Judge scoring tendencies (harsh vs generous) to showcase bias normalization!
  const judgeBias: Record<string, number> = {
    "judge-1": 0.4,
    "judge-2": -0.6,
    "judge-3": 0.2,
    "judge-4": -0.8,
    "judge-5": 0.6,
    "judge-6": -0.2,
    "judge-7": 0.3,
    "judge-8": -0.3,
  };

  const sampleNotes = [
    "Super crisp live demo—latency under 80ms and strong market framing.",
    "Impressive technical depth; would love clearer unit economics in Q&A.",
    "Bold scope for 36 hours. UI felt production-ready and team handled tough questions well.",
    "Solid prototype with realistic rollout constraints. Minor polish needed on edge cases.",
    "Standout storytelling and real user validation from campus interviews.",
    "Strong architecture; recommended simplifying onboarding flow for non-technical users.",
  ];

  const snapHalf = (v: number) =>
    Math.min(10, Math.max(1, Math.round(v * 2) / 2));

  const makeMark = (stop: JudgingStop, team: Team, minutesAgo: number): TeamMark => {
    const base = (baseTeamStrength[team.id] ?? 7.0) + (judgeBias[stop.judgeId] ?? 0);
    const seed = stop.id * 7;
    const ratings: Ratings = {
      impact: snapHalf(base + ((seed % 3) - 1) * 0.5),
      creativity: snapHalf(base + (((seed + 1) % 3) - 1) * 0.5),
      technical: snapHalf(base + (((seed + 2) % 3) - 1) * 0.5),
      design: snapHalf(base + (((seed + 3) % 3) - 1) * 0.5),
      adventurous: snapHalf(base + (((seed + 4) % 3) - 1) * 0.5),
    };
    const vals = Object.values(ratings).filter((x): x is number => x !== undefined);
    const score =
      Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100;
    return {
      id: markId++,
      teamId: team.id,
      judgeId: stop.judgeId,
      stopId: stop.id,
      score,
      ratings,
      notes: sampleNotes[stop.id % sampleNotes.length],
      superLike: score >= 8.7,
      submittedAt: now - minutesAgo * 60_000,
    };
  };

  // Populate Round 1 & Round 2 states
  for (const stop of stops) {
    const team = teams.find((t) => t.tableNumber === stop.tableNumber);
    if (!team) continue;

    if (stop.position === 1) {
      // Judge 4 started Round 1 stop but ran out of time ("Not sent yet" / unfinished)
      if (stop.judgeId === "judge-4") {
        stop.status = "assigned";
        stop.startedAt = now - 12 * 60_000;
      } else {
        stop.status = "done";
        stop.startedAt = now - 16 * 60_000;
        stop.completedAt = now - 10 * 60_000;
        marks.push(makeMark(stop, team, 10));
      }
    } else if (stop.position === 2) {
      // Round 2 is currently running!
      if (stop.judgeId === "judge-1") {
        // Maya Lin (default Judge persona) is assigned & ready to press "Judge this team" at Table 2!
        stop.status = "assigned";
      } else if (stop.judgeId === "judge-2" || stop.judgeId === "judge-5") {
        // Actively scoring at their table right now
        stop.status = "in_progress";
        stop.startedAt =
          stop.judgeId === "judge-2" ? now - 4 * 60_000 - 18_000 : now - 9 * 60_000 - 12_000;
      } else if (stop.judgeId === "judge-3" || stop.judgeId === "judge-7") {
        // Already submitted Round 2 early
        stop.status = "done";
        stop.startedAt = now - 5 * 60_000;
        stop.completedAt = now - 1 * 60_000;
        marks.push(makeMark(stop, team, 1));
      } else if (stop.judgeId === "judge-6") {
        // Participant reported judge missing for this table!
        stop.status = "assigned";
        stop.missingReportedAt = now - 2 * 60_000;
      } else if (stop.judgeId === "judge-8") {
        stop.status = "in_progress";
        stop.startedAt = now - 2 * 60_000 - 45_000;
      } else {
        stop.status = "assigned";
      }
    }
  }

  // Also add one prior-round mark on Table 12? No, keep Table 12 clean or mark Team 12 absent?
  // Let's keep all 16 active initially so the user can test marking absent & undoing absent themselves!

  const roundSeconds = 8 * 60; // 8-minute rounds
  const remainingMs = 5 * 60_000 + 24_000; // 5m 24s left in Round 2

  return {
    format: "hackathon",
    boardVisibleToParticipants: true,
    round: {
      enabled: true,
      round: 2,
      totalRounds: 6,
      status: "running",
      roundSeconds,
      endsAt: now + remainingMs,
      remainingMs,
      judgingStarted: true,
    },
    tables,
    teams,
    judges,
    stops,
    marks,
    lastUpdatedAt: now,
  };
}

/**
 * Frontend port of Hack Western's bias-adjusted normalization (`judging_normalize()`).
 * Fits each judge's mean offset relative to the room mean, subtracts judge bias,
 * centers the room average at 5.0, and scales the top-10% cutoff to 10.0.
 */
export function computeNormalizedResults(
  state: JudgingStoreState,
): NormalizedTeamResult[] {
  const judgeById = new Map(state.judges.map((j) => [j.id, j]));
  const absentTables = new Set(
    state.stops
      .filter((s) => s.status === "team_absent")
      .map((s) => s.tableNumber),
  );

  // Only organizer-type marks on non-absent teams enter normalization
  const activeTeamIds = new Set(
    state.teams
      .filter((t) => t.tableNumber !== null && !absentTables.has(t.tableNumber))
      .map((t) => t.id),
  );

  const validMarks = state.marks.filter(
    (m) =>
      activeTeamIds.has(m.teamId) &&
      judgeById.get(m.judgeId)?.type === "organizer",
  );

  const globalMean =
    validMarks.length > 0
      ? validMarks.reduce((acc, m) => acc + m.score, 0) / validMarks.length
      : 5;

  // Iterative alternating least squares (5 quick passes) to separate judge bias from team strength
  const judgeBias = new Map<string, number>();
  const teamEffect = new Map<string, number>();

  for (let iter = 0; iter < 6; iter++) {
    // Update team effects
    const byTeam = new Map<string, number[]>();
    for (const m of validMarks) {
      const b = judgeBias.get(m.judgeId) ?? 0;
      const arr = byTeam.get(m.teamId) ?? [];
      arr.push(m.score - b);
      byTeam.set(m.teamId, arr);
    }
    for (const [tid, vals] of byTeam) {
      teamEffect.set(tid, vals.reduce((a, b) => a + b, 0) / vals.length);
    }

    // Update judge biases
    const byJudge = new Map<string, number[]>();
    for (const m of validMarks) {
      const te = teamEffect.get(m.teamId) ?? globalMean;
      const arr = byJudge.get(m.judgeId) ?? [];
      arr.push(m.score - te);
      byJudge.set(m.judgeId, arr);
    }
    for (const [jid, vals] of byJudge) {
      judgeBias.set(jid, vals.reduce((a, b) => a + b, 0) / vals.length);
    }
  }

  // Rescale adjusted team scores so room mean = 5.0 and top 10% team = 10.0 (capped 0..10)
  const adjustedEntries = [...teamEffect.entries()];
  const adjMean =
    adjustedEntries.length > 0
      ? adjustedEntries.reduce((acc, [, v]) => acc + v, 0) /
        adjustedEntries.length
      : 0;
  const sortedDesc = adjustedEntries
    .map(([, v]) => v)
    .sort((a, b) => b - a);
  const k = Math.max(1, Math.ceil(sortedDesc.length * 0.1));
  const topAnchor = sortedDesc[Math.min(k - 1, sortedDesc.length - 1)] ?? adjMean;
  const spread = topAnchor - adjMean;

  const scaleTo10 = (rawAdjusted: number): number => {
    if (Math.abs(spread) < 0.01) return 5.0;
    const scaled = 5.0 + ((rawAdjusted - adjMean) / spread) * 5.0;
    return Math.round(Math.min(10, Math.max(0, scaled)) * 100) / 100;
  };

  const rows: NormalizedTeamResult[] = state.teams.map((team) => {
    const isAbsent =
      team.tableNumber !== null && absentTables.has(team.tableNumber);
    const teamMarks = state.marks
      .filter((m) => m.teamId === team.id)
      .map((m) => {
        const j = judgeById.get(m.judgeId);
        return {
          ...m,
          judgeName: j?.name ?? "Judge",
          judgeNumber: j?.number ?? 0,
        };
      });

    const orgMarks = teamMarks.filter(
      (m) => judgeById.get(m.judgeId)?.type === "organizer",
    );

    const rawAverage =
      orgMarks.length > 0
        ? Math.round(
            (orgMarks.reduce((a, b) => a + b.score, 0) / orgMarks.length) * 100,
          ) / 100
        : null;

    const eff = teamEffect.get(team.id);
    const normalizedScore =
      !isAbsent && eff !== undefined ? scaleTo10(eff) : null;

    // Adventure / Q&A Boldness subscore (0.65 * adventurous + 0.35 * overall)
    let specialSubscore: number | null = null;
    if (!isAbsent && orgMarks.length > 0) {
      const advVals = orgMarks
        .map((m) => m.ratings.adventurous)
        .filter((v): v is number => v !== undefined);
      if (advVals.length > 0 && rawAverage !== null) {
        const advMean = advVals.reduce((a, b) => a + b, 0) / advVals.length;
        specialSubscore =
          Math.round((0.65 * advMean + 0.35 * rawAverage) * 100) / 100;
      }
    }

    const expectedMarks = state.stops.filter(
      (s) =>
        team.tableNumber !== null &&
        s.tableNumber === team.tableNumber &&
        s.status !== "cancelled",
    ).length;

    return {
      team,
      rank: null,
      marksCount: orgMarks.length,
      expectedMarks: Math.max(expectedMarks, 3),
      rawAverage,
      normalizedScore,
      specialSubscore,
      superLikes: orgMarks.filter((m) => m.superLike).length,
      isAbsent,
      marks: teamMarks,
    };
  });

  // Assign ranks to non-absent scored teams
  const ranked = rows
    .filter((r) => !r.isAbsent && r.normalizedScore !== null)
    .sort((a, b) => {
      const diff = (b.normalizedScore ?? 0) - (a.normalizedScore ?? 0);
      if (Math.abs(diff) > 0.001) return diff;
      return (b.rawAverage ?? 0) - (a.rawAverage ?? 0);
    });

  ranked.forEach((r, idx) => {
    r.rank = idx + 1;
  });

  // Sort final output: ranked first, then unranked active, then absent
  return rows.sort((a, b) => {
    if (a.isAbsent !== b.isAbsent) return a.isAbsent ? 1 : -1;
    if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
    if (a.rank !== null) return -1;
    if (b.rank !== null) return 1;
    return (a.team.tableNumber ?? 999) - (b.team.tableNumber ?? 999);
  });
}

export function computeJudgeBiases(
  state: JudgingStoreState,
): Record<string, { avgDiff: number; count: number }> {
  const res: Record<string, { avgDiff: number; count: number }> = {};
  for (const j of state.judges) {
    const jMarks = state.marks.filter((m) => m.judgeId === j.id);
    const diffs: number[] = [];
    for (const m of jMarks) {
      const others = state.marks.filter(
        (o) => o.teamId === m.teamId && o.judgeId !== j.id,
      );
      if (others.length > 0) {
        const otherAvg =
          others.reduce((acc, o) => acc + o.score, 0) / others.length;
        diffs.push(m.score - otherAvg);
      }
    }
    res[j.id] = {
      avgDiff:
        diffs.length > 0
          ? Math.round(
              (diffs.reduce((a, b) => a + b, 0) / diffs.length) * 100,
            ) / 100
          : 0,
      count: diffs.length,
    };
  }
  return res;
}
