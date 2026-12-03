export type EducationLevel =
  | 'Class 10'
  | 'Class 12 / Intermediate'
  | 'Diploma'
  | 'College - B.Tech / BE'
  | 'College - Degree / Other'
  | 'Fresher / Job Seeker';

export type AppRoute =
  | 'landing'
  | 'onboarding'
  | 'dashboard'
  | 'discovery'
  | 'comparison'
  | 'roadmap'
  | 'learning'
  | 'projects'
  | 'opportunities'
  | 'agent'
  | 'progress'
  | 'profile'
  | 'settings';

export interface AssessmentProfile {
  displayName: string;
  educationLevel: EducationLevel;
  streamOrBranch: string;
  subjects: string[];
  interests: string[];
  favoriteActivities: string[];
  strengths: string[];
  workStyle: string;
  ambitions: string;
  currentSkills: string[];
  hoursPerWeek: number;
  constraints: string;
}

export interface DegreeComparison {
  option: string;
  duration: string;
  entryExams: string;
  pros: string;
  tradeoffs: string;
}

export interface CareerRecommendation {
  id: string;
  title: string;
  description?: string;
  category:
    | 'Core Engineering'
    | 'AI & Data'
    | 'Cybersecurity'
    | 'Product & Design'
    | 'Emerging Tech'
    | 'Interdisciplinary';
  confidenceScore: number;
  whyItFits: string;
  indianPathway: string;
  skillsRequired: string[];
  softSkillsRequired?: string[];
  beginnerRoadmap?: string[];
  recommendedProjects?: string[];
  learningTimeline: string;
  opportunitiesOutlook: string;
  degreeComparisons: DegreeComparison[];
  alternativePathways: string[];
  isEmerging: boolean;
  starterRoles: string[];
  isFallback?: boolean;
}

export interface RecommendationMeta {
  source: 'gemini' | 'fallback' | 'demo' | null;
  modelUsed?: string;
  message: string | null;
  generatedAt: string | null;
}

export interface RoadmapMilestone {
  id: string;
  phase: 'Immediate (0–3 Months)' | 'Short-Term (3–9 Months)' | 'Long-Term (9–24 Months)';
  milestoneType:
    | 'Education'
    | 'Skills & Course'
    | 'Certification'
    | 'Assignment & Project'
    | 'Hackathon & Internship'
    | 'Interview & Job Readiness';
  title: string;
  timeline: string;
  description: string;
  prerequisites: string[];
  deliverables: string[];
  status: 'completed' | 'in_progress' | 'upcoming';
}

export interface SkillGapItem {
  skill: string;
  currentLevel: number;
  targetLevel: number;
  priority: 'High' | 'Medium' | 'Low';
  levelBand: 'Beginner' | 'Intermediate' | 'Advanced';
  reason: string;
}

export interface LearningResource {
  id: string;
  title: string;
  provider: string;
  type: 'Course' | 'Docs' | 'Practice' | 'Video';
  cost: 'Free' | 'Freemium';
  url: string;
  duration: string;
  skillTag: string;
}

export interface WeeklyScheduleItem {
  day: string;
  focus: string;
  hours: number;
  completed: boolean;
}

export interface DailyTask {
  id: string;
  title: string;
  durationMins: number;
  category: string;
  completed: boolean;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CodingChallenge {
  title: string;
  language: string;
  prompt: string;
  starterCode: string;
  hint: string;
  solutionOutline: string;
  completed: boolean;
}

export interface PracticalExercise {
  title: string;
  objective: string;
  steps: string[];
  completed: boolean;
}

export interface LearningStudioState {
  skillGaps: SkillGapItem[];
  skillLevels: {
    beginner: string[];
    intermediate: string[];
    advanced: string[];
  };
  resources: LearningResource[];
  weeklySchedule: WeeklyScheduleItem[];
  dailyTasks: DailyTask[];
  quiz: {
    topic: string;
    questions: QuizQuestion[];
  };
  codingChallenge: CodingChallenge;
  practicalExercise: PracticalExercise;
}

export interface ProjectStep {
  id: string;
  title: string;
  done: boolean;
}

export interface ProjectIdea {
  id: string;
  title: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedWeeks: number;
  problemStatement: string;
  summary: string;
  whyThisProject: string;
  techStack: string[];
  learningObjectives: string[];
  steps: ProjectStep[];
  expectedOutcome: string;
  portfolioTip: string;
  githubGuidance: string[];
  status: 'not_started' | 'in_progress' | 'completed';
}

export type OpportunityCategory =
  | 'Hackathon'
  | 'Buildathon'
  | 'Ideathon'
  | 'Coding Competition'
  | 'Internship'
  | 'Scholarship'
  | 'Fellowship'
  | 'Workshop'
  | 'College Event'
  | 'Live Project';

export interface OpportunityItem {
  id: string;
  title: string;
  organizer: string;
  type: OpportunityCategory;
  educationStage: 'School (10–12)' | 'Diploma / UG' | 'B.Tech / College' | 'All Students';
  eligibility: string;
  location: string;
  deadline: string;
  sourceLabel: string;
  sourceUrl: string;
  verificationType: 'Verified Official Portal' | 'Sample Listing';
  isSampleListing: boolean;
  skillsMatched: string[];
  summary: string;
}

export interface TrackedOpportunity {
  opportunityId: string;
  status: 'saved' | 'applied' | 'interviewing' | 'shortlisted';
  notes: string;
  updatedAt: string;
}

export interface TodayAction {
  id: string;
  priority: 1 | 2 | 3;
  title: string;
  module: 'Roadmap' | 'Learning' | 'Projects' | 'Opportunities';
  estimatedTime: string;
  whyItMatters: string;
  completed: boolean;
}

export interface AgentActionItem {
  id: string;
  day: string;
  action: string;
  module: 'Roadmap' | 'Learning' | 'Projects' | 'Opportunities';
  rationale: string;
  completed: boolean;
}

export interface AgentChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggestedNext?: string;
}

export interface CareerAgentPlan {
  weekLabel: string;
  focusTheme: string;
  nextBestAction: {
    title: string;
    module: 'Roadmap' | 'Learning' | 'Projects' | 'Opportunities';
    estimatedTime: string;
    whyItMatters: string;
  };
  missingSkillsAlert: string[];
  weeklyActions: AgentActionItem[];
  decisionCheckpoint: {
    question: string;
    options: string[];
    selectedOption: string | null;
  };
}

export interface StudentWorkspaceState {
  profileId: string;
  journeyType: 'custom' | 'demo_class10' | 'demo_cse';
  onboardingComplete: boolean;
  targetGoal: string;
  learningStreak: number;
  avatarUrl: string;
  assessment: AssessmentProfile;
  careerRecommendations: CareerRecommendation[];
  selectedCareerId: string | null;
  roadmap: RoadmapMilestone[];
  learningStudio: LearningStudioState;
  projects: ProjectIdea[];
  trackedOpportunities: TrackedOpportunity[];
  todayActions: TodayAction[];
  agentPlan: CareerAgentPlan;
  agentChat: AgentChatMessage[];
  lastAiSyncAt: string | null;
}
