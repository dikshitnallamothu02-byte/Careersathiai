import type {
  AssessmentProfile,
  CareerRecommendation,
  EducationLevel,
  RoadmapMilestone,
} from '../types/career';

const VALID_CATEGORIES: CareerRecommendation['category'][] = [
  'Core Engineering',
  'AI & Data',
  'Cybersecurity',
  'Product & Design',
  'Emerging Tech',
  'Interdisciplinary',
];

const VALID_EDU_LEVELS: EducationLevel[] = [
  'Class 10',
  'Class 12 / Intermediate',
  'Diploma',
  'College - B.Tech / BE',
  'College - Degree / Other',
  'Fresher / Job Seeker',
];

function cleanStringArray(val: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(val)) return fallback;
  const cleaned = val
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((s) => s.trim());
  return cleaned.length > 0 ? cleaned : fallback;
}

export function normalizeAssessmentProfile(
  raw?: Partial<AssessmentProfile> | null
): AssessmentProfile {
  const edu = VALID_EDU_LEVELS.includes(raw?.educationLevel as EducationLevel)
    ? (raw?.educationLevel as EducationLevel)
    : 'Class 10';

  return {
    displayName: (raw?.displayName || '').trim() || 'Student',
    educationLevel: edu,
    streamOrBranch: (raw?.streamOrBranch || '').trim() || `${edu} General`,
    subjects: cleanStringArray(raw?.subjects),
    interests: cleanStringArray(raw?.interests),
    favoriteActivities: cleanStringArray(raw?.favoriteActivities),
    strengths: cleanStringArray(raw?.strengths),
    workStyle: (raw?.workStyle || '').trim() || 'Hands-on building & prototyping',
    ambitions:
      (raw?.ambitions || '').trim() ||
      'Explore career pathways matched to my interests and build practical skills.',
    currentSkills: cleanStringArray(raw?.currentSkills),
    hoursPerWeek:
      typeof raw?.hoursPerWeek === 'number' && Number.isFinite(raw.hoursPerWeek)
        ? Math.max(2, Math.min(60, Math.round(raw.hoursPerWeek)))
        : 8,
    constraints: (raw?.constraints || '').trim() || 'Prefer accessible, structured resources.',
  };
}

export function isSparseAssessment(profile: AssessmentProfile): boolean {
  const signalCount =
    profile.subjects.length +
    profile.interests.length +
    profile.favoriteActivities.length +
    profile.strengths.length +
    profile.currentSkills.length;
  return signalCount < 2;
}

export function normalizeCareerRecommendation(
  raw: Partial<CareerRecommendation> | Record<string, unknown>,
  index: number,
  isFallback = false
): CareerRecommendation {
  const r = raw as Partial<CareerRecommendation>;
  const title =
    typeof r.title === 'string' && r.title.trim().length > 0
      ? r.title.trim()
      : `Career Pathway ${index + 1}`;
  const category = VALID_CATEGORIES.includes(r.category as CareerRecommendation['category'])
    ? (r.category as CareerRecommendation['category'])
    : 'Interdisciplinary';

  const rawScore = Number(r.confidenceScore);
  const confidenceScore = Number.isFinite(rawScore)
    ? Math.max(40, Math.min(98, Math.round(rawScore)))
    : Math.max(68, 88 - index * 4);

  const skillsRequired = cleanStringArray(r.skillsRequired, [
    'Problem Solving',
    'Structured Thinking',
    'Digital Literacy',
  ]);
  const softSkillsRequired = cleanStringArray(r.softSkillsRequired, [
    'Clear Communication',
    'Consistent Execution',
    'Team Collaboration',
  ]);

  const beginnerRoadmap = cleanStringArray(r.beginnerRoadmap, [
    `Learn core foundations of ${skillsRequired[0] || title}`,
    'Complete 1 guided Indian-friendly MOOC (NPTEL / SWAYAM / freeCodeCamp)',
    'Build and document 1 beginner capstone project in a portfolio',
  ]);

  const recommendedProjects = cleanStringArray(r.recommendedProjects, [
    `${title} Starter Tracker App / Case Study`,
    `Real-world Campus or Community Problem Prototype`,
  ]);

  const starterRoles = cleanStringArray(r.starterRoles, ['Trainee / Intern', 'Junior Associate']);
  const alternativePathways = cleanStringArray(r.alternativePathways, [
    'Skill-first portfolio + online certifications (NPTEL / IITM BS)',
  ]);

  const degreeComparisons = Array.isArray(r.degreeComparisons)
    ? r.degreeComparisons
        .filter((d) => d && typeof d.option === 'string' && d.option.trim().length > 0)
        .map((d) => ({
          option: d.option.trim(),
          duration: (d.duration || '3–4 years').trim(),
          entryExams: (d.entryExams || 'CUET / Merit / State CET').trim(),
          pros: (d.pros || 'Structured foundation and peer network').trim(),
          tradeoffs: (d.tradeoffs || 'Requires consistent practical portfolio').trim(),
        }))
    : [];

  return {
    id:
      typeof r.id === 'string' && r.id.trim().length > 0
        ? r.id.trim()
        : `car-${Date.now()}-${index + 1}`,
    title,
    description:
      typeof r.description === 'string' && r.description.trim().length > 0
        ? r.description.trim()
        : `A high-potential ${category.toLowerCase()} pathway combining ${skillsRequired.slice(0, 2).join(' and ')} to solve real-world problems.`,
    category,
    confidenceScore,
    whyItFits:
      typeof r.whyItFits === 'string' && r.whyItFits.trim().length > 0
        ? r.whyItFits.trim()
        : `Matches your selected subjects, work style, and curiosity toward ${title}.`,
    indianPathway:
      typeof r.indianPathway === 'string' && r.indianPathway.trim().length > 0
        ? r.indianPathway.trim()
        : 'Aligned school/college subjects → Structured skill coursework (NPTEL/SWAYAM) → Portfolio projects → Internships.',
    skillsRequired,
    softSkillsRequired,
    beginnerRoadmap,
    recommendedProjects,
    learningTimeline:
      typeof r.learningTimeline === 'string' && r.learningTimeline.trim().length > 0
        ? r.learningTimeline.trim()
        : '6–12 months to foundational readiness',
    opportunitiesOutlook:
      typeof r.opportunitiesOutlook === 'string' && r.opportunitiesOutlook.trim().length > 0
        ? r.opportunitiesOutlook.trim()
        : 'Growing internships, hackathons, and entry-level roles across India.',
    degreeComparisons,
    alternativePathways,
    isEmerging: Boolean(r.isEmerging),
    starterRoles,
    isFallback: Boolean(isFallback || r.isFallback),
  };
}

interface CareerDatasetTemplate {
  id: string;
  title: string;
  description: string;
  category: CareerRecommendation['category'];
  keywords: string[];
  baseWeight: number;
  isEmerging: boolean;
  skillsRequired: string[];
  softSkillsRequired: string[];
  learningTimeline: string;
  opportunitiesOutlook: string;
  starterRoles: string[];
  alternativePathways: string[];
  recommendedProjects: string[];
  beginnerRoadmapByStage: {
    school: string[];
    college: string[];
  };
  indianPathwayByStage: {
    school: string;
    college: string;
  };
  degreeComparisons: CareerRecommendation['degreeComparisons'];
}

const CAREER_DATASET: CareerDatasetTemplate[] = [
  {
    id: 'fb-swe',
    title: 'Software Engineering (Full-Stack & Backend)',
    description:
      'Design, build, and scale web applications, APIs, and digital tools used by millions across fintech, edtech, and SaaS.',
    category: 'Core Engineering',
    keywords: [
      'computer',
      'computers',
      'computer science',
      'coding',
      'programming',
      'software',
      'app',
      'apps',
      'web',
      'website',
      'html',
      'css',
      'javascript',
      'typescript',
      'python',
      'java',
      'c++',
      'react',
      'dsa',
      'math',
      'mathematics',
      'logic',
      'puzzle',
      'debug',
      'hackathon',
      'cse',
      'bca',
      'b.tech',
    ],
    baseWeight: 22,
    isEmerging: false,
    skillsRequired: ['Python / JavaScript', 'Data Structures & Algorithms', 'SQL & Databases', 'Git & GitHub'],
    softSkillsRequired: ['Analytical Problem Solving', 'Code Collaboration', 'Clear Documentation'],
    learningTimeline: '6–12 months to strong internship readiness',
    opportunitiesOutlook:
      'Highest entry-level internship and fresher hiring volume across Indian product startups, GCCs, and SaaS teams.',
    starterRoles: ['Frontend Intern', 'Backend Developer Intern', 'Associate SDE'],
    alternativePathways: [
      'Commerce + Maths → BCA / MCA via CUET + GitHub Portfolio',
      'IIT Madras BS in Data Science & Applications + Software Track',
    ],
    recommendedProjects: [
      'Campus Study Planner & Pomodoro Web App with Local Persistence',
      'Student Expense & Mess Split REST API with SQLite/PostgreSQL',
      'Real-time Coding Peer Quiz Platform',
    ],
    beginnerRoadmapByStage: {
      school: [
        'Choose Class 11–12 Mathematics + Computer Science (or Python elective)',
        'Complete CS50P or NCERT Python basics and build 20 small logic scripts',
        'Learn HTML/CSS/JavaScript and host 2 mini web apps on GitHub Pages',
        'Participate in ATL Marathon or school coding challenges',
      ],
      college: [
        'Solidify one core language (Python, Java, or TypeScript) + Git workflows',
        'Solve 150 structured DSA problems alongside DBMS & OS coursework',
        'Ship 2 full-stack or REST API projects with automated tests',
        'Apply to Smart India Hackathon, GSoC, and summer SDE internships',
      ],
    },
    indianPathwayByStage: {
      school:
        'Class 11–12 (PCM + CS / Maths + CS) → JEE Main / State CET / CUET → B.Tech CSE / BCA / B.Sc CS → Internships.',
      college:
        'Core CS + Python/TypeScript + DSA → Full-Stack / Backend GitHub Projects → SIH / Open Source → SDE Internships.',
    },
    degreeComparisons: [
      {
        option: 'B.Tech CSE / IT',
        duration: '4 years',
        entryExams: 'JEE Main, BITSAT, State CETs',
        pros: 'Strong campus placement network and deep CS fundamentals.',
        tradeoffs: 'Competitive entrance cutoffs.',
      },
      {
        option: 'BCA / B.Sc Computer Science',
        duration: '3–4 years',
        entryExams: 'CUET UG, State University Admissions',
        pros: 'Accessible even from Commerce/Arts + Maths streams.',
        tradeoffs: 'Relies heavily on personal projects and off-campus applications.',
      },
    ],
  },
  {
    id: 'fb-cyber',
    title: 'Cybersecurity & Application Security (AppSec)',
    description:
      'Protect networks, cloud APIs, and web applications by uncovering vulnerabilities, automating security checks, and hardening systems.',
    category: 'Cybersecurity',
    keywords: [
      'cyber',
      'cybersecurity',
      'security',
      'hacking',
      'ethical hacking',
      'network',
      'networks',
      'linux',
      'ctf',
      'owasp',
      'privacy',
      'auth',
      'http',
      'api',
      'python',
      'c',
      'operating systems',
      'debugging',
      'cse',
    ],
    baseWeight: 18,
    isEmerging: true,
    skillsRequired: ['Python Scripting', 'Linux & TCP/IP Networking', 'OWASP Top 10 Security', 'API Auth & Threat Modeling'],
    softSkillsRequired: ['Adversarial Curiosity', 'Ethical Judgment', 'Incident Report Writing'],
    learningTimeline: '6–10 months to SOC / AppSec internship readiness',
    opportunitiesOutlook:
      'Strong demand across Indian fintech, UPI/banking security teams, SaaS companies, and CERT-In ecosystem.',
    starterRoles: ['AppSec Engineer Intern', 'Security Analyst Intern', 'SOC Junior Analyst'],
    alternativePathways: [
      'B.Tech CSE + PortSwigger Web Security Academy + CTFs',
      'GATE CS → M.Tech Information Security at IITs / IIITs',
    ],
    recommendedProjects: [
      'HeaderGuard: Python HTTP Security Header & CORS Misconfiguration Auditor',
      'Rate-Limited FastAPI Notes Vault with SQLi & IDOR Protection Tests',
      'Auth Log Brute-Force & Anomaly Detector CLI',
    ],
    beginnerRoadmapByStage: {
      school: [
        'Build Python and Computer Networking basics (IP, DNS, HTTP, HTTPS)',
        'Practice safe Linux command-line navigation in a local sandbox',
        'Explore introductory beginner security puzzles (picoCTF / TryHackMe Pre-Security)',
        'Lock Class 11–12 Mathematics + Computer Science',
      ],
      college: [
        'Master Linux permissions, HTTP request/response anatomy, and Python requests/FastAPI',
        'Complete NPTEL Ethical Hacking and PortSwigger Web Security Academy apprentice labs',
        'Build 2 defensive security tools (header auditor, log analyzer) on GitHub',
        'Compete in college CTFs and Smart India Hackathon security problem statements',
      ],
    },
    indianPathwayByStage: {
      school:
        'Class 11–12 PCM + CS → B.Tech CSE / Cybersecurity → Networking + Linux + CTF Labs → Security Internships.',
      college:
        'Python + OS/Networks + Linux → OWASP Top 10 & PortSwigger Labs → Security Automation Repos → AppSec / SOC Internships.',
    },
    degreeComparisons: [
      {
        option: 'B.Tech CSE + AppSec Specialization',
        duration: '4 years',
        entryExams: 'JEE Main, State CET + CTF Portfolio',
        pros: 'Keeps both Software Engineering and Cybersecurity internships open.',
        tradeoffs: 'Requires parallel mastery of coding and networking.',
      },
    ],
  },
  {
    id: 'fb-aiml',
    title: 'AI & Machine Learning Engineer',
    description:
      'Build intelligent models, recommendation engines, computer vision pipelines, and LLM-powered applications backed by math and Python.',
    category: 'AI & Data',
    keywords: [
      'ai',
      'ml',
      'machine learning',
      'artificial intelligence',
      'data',
      'math',
      'mathematics',
      'statistics',
      'probability',
      'python',
      'research',
      'automation',
      'computer science',
      'physics',
      'deep learning',
    ],
    baseWeight: 20,
    isEmerging: true,
    skillsRequired: ['Python & NumPy/Pandas', 'Linear Algebra & Probability', 'Scikit-Learn / PyTorch', 'LLM Evaluation'],
    softSkillsRequired: ['Hypothesis Testing', 'Research Reading', 'Clear Metric Storytelling'],
    learningTimeline: '9–14 months with solid math & Python foundations',
    opportunitiesOutlook:
      'High-growth opportunities across Bengaluru, Hyderabad, Pune, and global remote AI product teams.',
    starterRoles: ['Applied AI Intern', 'ML Engineer Intern', 'AI Product Engineer'],
    alternativePathways: [
      'IIT Madras BS in Data Science & Applications (accessible after Class 12)',
      'GATE CS / DA → M.Tech AI at IISc / IITs',
    ],
    recommendedProjects: [
      'Student Doubt Classifier & Study Resource Recommender in Python',
      'Crop Disease or Handwritten Equation Classifier with Error Analysis',
      'Grounded Document Q&A Evaluation Harness',
    ],
    beginnerRoadmapByStage: {
      school: [
        'Focus on Class 11–12 Mathematics (Vectors, Matrices, Probability, Calculus)',
        'Learn Python data structures, functions, and basic Matplotlib plotting',
        'Complete an introductory ML intuition module (SWAYAM / Kaggle Learn)',
        'Build a simple dataset exploration notebook on Indian public data',
      ],
      college: [
        'Master NumPy, Pandas, Scikit-Learn, and Linear Algebra / Probability intuition',
        'Complete NPTEL Machine Learning or Deep Learning specialization',
        'Ship 2 end-to-end ML/LLM projects with quantitative error evaluation',
        'Target Amazon ML Summer School, IIT summer research, or AI startup internships',
      ],
    },
    indianPathwayByStage: {
      school:
        'Class 11–12 PCM + CS → JEE / CUET / IITM BS Qualifier → B.Tech AI/DS or CSE → Applied AI Projects.',
      college:
        'Strong Math + Python → NPTEL ML & PyTorch → Evaluated AI Capstone Projects → ML Research / Startup Internships.',
    },
    degreeComparisons: [
      {
        option: 'B.Tech AI/DS or CSE',
        duration: '4 years',
        entryExams: 'JEE Main, State CETs, BITSAT',
        pros: 'Structured math, algorithms, and lab compute access.',
        tradeoffs: 'Entry-level ML roles often expect strong software engineering fundamentals too.',
      },
      {
        option: 'IIT Madras BS in Data Science',
        duration: '3–4 years (flexible)',
        entryExams: 'IITM Qualifier Exam (no JEE needed)',
        pros: 'Accessible nationwide alongside any degree.',
        tradeoffs: 'Requires high self-discipline for online exams.',
      },
    ],
  },
  {
    id: 'fb-ds',
    title: 'Data Science & Business Analytics',
    description:
      'Turn raw numbers, spreadsheets, and product metrics into clear insights, forecasts, and executive decisions.',
    category: 'AI & Data',
    keywords: [
      'data',
      'analytics',
      'sql',
      'excel',
      'spreadsheet',
      'spreadsheets',
      'statistics',
      'economics',
      'math',
      'mathematics',
      'accountancy',
      'finance',
      'python',
      'dbms',
      'business',
    ],
    baseWeight: 17,
    isEmerging: false,
    skillsRequired: ['SQL & Relational Databases', 'Python (Pandas) / Excel', 'Statistics & A/B Testing', 'Data Visualization'],
    softSkillsRequired: ['Structured Storytelling', 'Business Curiosity', 'Stakeholder Empathy'],
    learningTimeline: '4–8 months to Data / Business Analyst internship readiness',
    opportunitiesOutlook:
      'Wide hiring across Indian e-commerce, banking, healthcare ops, consulting, and D2C startups.',
    starterRoles: ['Data Analyst Intern', 'Business Analyst', 'Product Analytics Intern'],
    alternativePathways: [
      'Commerce / Economics + Maths → B.Sc Statistics / B.A. Eco + SQL/Python',
      'IITM BS Data Science + Analytics Track',
    ],
    recommendedProjects: [
      'Indian E-Commerce Cohort Retention & Revenue Dashboard (SQL + Python)',
      'Public Exam Cutoff & Seat Allocation Trend Explorer',
      'A/B Experiment Significance Calculator & Report',
    ],
    beginnerRoadmapByStage: {
      school: [
        'Keep Mathematics / Applied Mathematics strong in Class 11–12 (Science or Commerce)',
        'Master spreadsheet formulas, pivot tables, and chart clarity',
        'Learn SQL SELECT/JOIN fundamentals and introductory Python Pandas',
      ],
      college: [
        'Master SQL window functions, joins, and Python Pandas data cleaning',
        'Build 2 domain case studies (fintech, health, or SaaS) using public datasets',
        'Learn statistical hypothesis testing and clear dashboard storytelling',
      ],
    },
    indianPathwayByStage: {
      school:
        'Class 11–12 (Maths + CS / Commerce + Maths) → CUET UG / IITM Qualifier → B.Sc Data Science / B.Tech / Economics + Analytics.',
      college:
        'SQL + Statistics + Python Pandas → 3 Case Studies → Data / Business Analyst Internships.',
    },
    degreeComparisons: [
      {
        option: 'B.Sc / BS Data Science or Statistics',
        duration: '3–4 years',
        entryExams: 'CUET UG, IITM Qualifier',
        pros: 'Open to Commerce and Humanities students who take Maths.',
        tradeoffs: 'Needs real SQL + Python portfolio projects to stand out.',
      },
    ],
  },
  {
    id: 'fb-health',
    title: 'Healthcare, Medicine & Biotechnology',
    description:
      'Improve human health through clinical care, biomedical research, genomics, diagnostics, or digital health innovation.',
    category: 'Interdisciplinary',
    keywords: [
      'biology',
      'bio',
      'chemistry',
      'health',
      'healthcare',
      'medical',
      'medicine',
      'doctor',
      'mbbs',
      'neet',
      'biotech',
      'biotechnology',
      'genetics',
      'pharma',
      'nursing',
      'public health',
      'bioinformatics',
      'science',
      'teaching',
      'empathy',
    ],
    baseWeight: 12,
    isEmerging: false,
    skillsRequired: ['Human Biology & Biochemistry', 'Scientific Lab Methods', 'Clinical Data Literacy', 'Biostatistics'],
    softSkillsRequired: ['Deep Empathy & Patience', 'Ethical Integrity', 'Calm Decision Making'],
    learningTimeline: 'Structured Class 11–12 PCB foundation → Degree / Clinical Track',
    opportunitiesOutlook:
      'Strong long-term stability across clinical medicine, India’s booming biotech/pharma R&D, and digital HealthTech.',
    starterRoles: ['Clinical Research Intern', 'Biotech Lab Trainee', 'HealthTech Analyst', 'Medical Intern'],
    alternativePathways: [
      'PCB → NEET UG → MBBS / BDS / BAMS / B.Sc Nursing',
      'PCB / PCMB → CUET / IAT → B.Tech Biotechnology / IISER BS-MS / Bioinformatics',
    ],
    recommendedProjects: [
      'Community Nutrition & Preventive Health Awareness Tracker',
      'Bioinformatics Gene Sequence Explorer (Python + Biopython)',
      'Local Clinic Appointment & Prescription Readability Study',
    ],
    beginnerRoadmapByStage: {
      school: [
        'Strengthen NCERT Biology and Organic/Inorganic Chemistry line by line',
        'Decide between pure PCB (Clinical/Biotech) or PCMB (keeps Bioinformatics/Biomedical Engg open)',
        'Explore IISER Aptitude Test (IAT), CUET UG, and NEET UG timelines cleanly',
        'Shadow a local clinic, science lab, or complete a biology citizen-science project',
      ],
      college: [
        'Master wet-lab protocols, molecular biology, or clinical biostatistics',
        'Complete NPTEL Biotechnology / Bioinformatics courses from IIT Madras or IIT Kanpur',
        'Apply for IASc-INSA-NASI Summer Research Fellowships or biotech R&D internships',
      ],
    },
    indianPathwayByStage: {
      school:
        'Class 11–12 PCB (or PCMB) → NEET UG (MBBS/BDS/Allied) or IAT/CUET (IISER BS-MS / B.Tech Biotech / B.Pharma).',
      college:
        'B.Sc / B.Tech Biotech or Life Sciences → Wet-Lab / Bioinformatics Skills → Research Fellowships → Pharma / HealthTech.',
    },
    degreeComparisons: [
      {
        option: 'MBBS / BDS / Allied Health via NEET UG',
        duration: '4.5–5.5 years',
        entryExams: 'NEET UG',
        pros: 'Direct clinical patient impact and respected medical licensure.',
        tradeoffs: 'High entrance competition and long clinical training timeline.',
      },
      {
        option: 'B.Tech Biotechnology / IISER BS-MS / Bioinformatics',
        duration: '4–5 years',
        entryExams: 'IAT, CUET UG, JEE / State CET',
        pros: 'Blends biology with research, pharma, genetics, and health data.',
        tradeoffs: 'Best career upside often pairs with M.Sc / M.Tech or industry R&D internships.',
      },
    ],
  },
  {
    id: 'fb-business',
    title: 'Business, Entrepreneurship & Product Strategy',
    description:
      'Identify customer problems, launch ventures or digital products, manage operations, and lead cross-functional teams from zero to one.',
    category: 'Interdisciplinary',
    keywords: [
      'business',
      'entrepreneurship',
      'startup',
      'startups',
      'founder',
      'management',
      'product',
      'strategy',
      'leadership',
      'commerce',
      'economics',
      'accountancy',
      'marketing',
      'sales',
      'finance',
      'communication',
      'team',
      'pitch',
      'bba',
      'mba',
    ],
    baseWeight: 14,
    isEmerging: false,
    skillsRequired: ['Market & User Research', 'Unit Economics & Spreadsheets', 'Product Roadmapping', 'SQL / No-Code Prototyping'],
    softSkillsRequired: ['Leadership & Persuasion', 'Resilience', 'Structured Communication'],
    learningTimeline: '4–9 months to Founder’s Office / Product / Strategy internships',
    opportunitiesOutlook:
      'Thriving across India’s startup ecosystem, Venture/Founder’s Office internships, D2C brands, and APM programs.',
    starterRoles: ['Founder’s Office Intern', 'Associate Product Intern', 'Business Strategy Analyst'],
    alternativePathways: [
      'Class 11–12 Commerce / Any Stream → CUET / IPMAT (IIM Integrated BBA+MBA)',
      'B.Tech / Any Degree + Startup Incubation (College E-Cell) + Case Competitions',
    ],
    recommendedProjects: [
      'Campus Micro-Startup MVP (Solve 1 real student problem & track 20 users)',
      'Product Teardown & Growth Strategy Deck for an Indian App (UPI / EdTech / Quick Commerce)',
      'No-Code Student Marketplace Prototype + Unit Economics Model',
    ],
    beginnerRoadmapByStage: {
      school: [
        'Choose Commerce with Maths/Economics (or PCM if aiming for tech-founder depth)',
        'Learn spreadsheet modeling, financial literacy, and clear pitch writing',
        'Run a small school club event, micro-venture, or enter INSPIRE / Youth Ideathons',
        'Track IPMAT (IIM Indore/Rohtak) and CUET UG business/economics pathways',
      ],
      college: [
        'Join your college Entrepreneurship Cell (E-Cell) and compete in Unstop case competitions',
        'Learn SQL basics, Figma wireframing, and product metrics (CAC, LTV, Retention)',
        'Launch a small side-project or work directly with an early-stage startup founder',
      ],
    },
    indianPathwayByStage: {
      school:
        'Class 11–12 (Commerce + Maths or Any Stream) → IPMAT / CUET UG → Integrated BBA+MBA / B.Com / B.Tech → Startup Internships.',
      college:
        'Any Degree + Case Competitions + Product Teardowns + SQL → Founder’s Office / APM Internships → MBA or Startup Venture.',
    },
    degreeComparisons: [
      {
        option: '5-Year Integrated BBA+MBA (IIMs via IPMAT) / Top BBA via CUET',
        duration: '3–5 years',
        entryExams: 'IPMAT, JIPMAT, CUET UG',
        pros: 'Early business leadership exposure, finance, and strong alumni network.',
        tradeoffs: 'Competitive aptitude tests; real internships still make the biggest difference.',
      },
      {
        option: 'Any UG Degree + Real Startup / Product Execution',
        duration: '3–4 years',
        entryExams: 'College E-Cell, Unstop Competitions, CAT (optional later)',
        pros: 'Flexible and lets you combine deep tech/design with entrepreneurship.',
        tradeoffs: 'Self-driven networking needed to land early Founder’s Office roles.',
      },
    ],
  },
  {
    id: 'fb-design',
    title: 'UI/UX & Digital Product Design',
    description:
      'Shape how millions experience apps and websites through user research, information architecture, wireframes, and craft.',
    category: 'Product & Design',
    keywords: [
      'design',
      'ui',
      'ux',
      'ui/ux',
      'figma',
      'canva',
      'sketch',
      'sketching',
      'art',
      'arts',
      'visual',
      'storytelling',
      'interface',
      'creative',
      'uceed',
      'nid',
      'frontend',
      'html',
      'css',
    ],
    baseWeight: 14,
    isEmerging: false,
    skillsRequired: ['Figma & Prototyping', 'User Research & Wireframing', 'Design Systems & Accessibility', 'HTML/CSS Literacy'],
    softSkillsRequired: ['User Empathy', 'Visual Storytelling', 'Receptiveness to Critique'],
    learningTimeline: '5–9 months to a 3-case-study design portfolio',
    opportunitiesOutlook:
      'Consistent demand in Indian SaaS, consumer fintech, e-commerce, and digital design studios.',
    starterRoles: ['UI/UX Design Intern', 'Product Designer', 'Design Technologist'],
    alternativePathways: [
      'Any Class 11–12 Stream → UCEED / NID DAT → B.Des at IITs or NID',
      'B.Tech / BA + Self-Taught Figma Case Studies',
    ],
    recommendedProjects: [
      'Redesign an Everyday Indian Utility App (IRCTC / Campus Portal) UX Case Study',
      'Accessible Mobile Study Companion Design System in Figma',
      'Interactive HTML/CSS Component Library',
    ],
    beginnerRoadmapByStage: {
      school: [
        'Keep sketching user flows and studying why popular apps feel easy or confusing',
        'Learn Figma fundamentals (frames, auto-layout, components) on free starter tier',
        'Prepare UCEED / NID DAT visual & spatial reasoning practice papers',
      ],
      college: [
        'Master Figma Auto-Layout, Variables, and WCAG contrast accessibility',
        'Conduct 5 real student user interviews and publish 2 full UX case studies',
        'Pair with frontend developers in hackathons to ship live products',
      ],
    },
    indianPathwayByStage: {
      school:
        'Any Class 11–12 Stream → UCEED / NID DAT → B.Des (IIT Bombay/Delhi/Guwahati/Hyderabad or NID) + Figma Portfolio.',
      college:
        'Figma + User Research + Frontend Literacy → 3 Real Product Case Studies → UI/UX Internships.',
    },
    degreeComparisons: [
      {
        option: 'B.Des via UCEED / NID DAT',
        duration: '4 years',
        entryExams: 'UCEED, NID DAT',
        pros: 'Eligible across Science, Commerce, and Arts; premier studio education.',
        tradeoffs: 'Limited seats across IITs and NIDs.',
      },
    ],
  },
  {
    id: 'fb-robotics',
    title: 'Electronics, Embedded Systems & Robotics',
    description:
      'Bridge hardware and code—programming microcontrollers, sensors, drones, EV electronics, and autonomous robotic systems.',
    category: 'Emerging Tech',
    keywords: [
      'robotics',
      'electronics',
      'hardware',
      'physics',
      'iot',
      'arduino',
      'embedded',
      'circuits',
      'ece',
      'eee',
      'mechanical',
      'mechatronics',
      'drone',
      'ev',
      'diploma',
      'polytechnic',
      'c',
    ],
    baseWeight: 12,
    isEmerging: true,
    skillsRequired: ['C / Embedded C & Python', 'Microcontrollers (ESP32/STM32)', 'Circuit & PCB Basics', 'ROS2 & Sensors'],
    softSkillsRequired: ['Hands-On Persistence', 'Hardware Debugging Patience', 'Cross-Team Coordination'],
    learningTimeline: '8–14 months with simulation/hardware kits',
    opportunitiesOutlook:
      'Growing across Indian EV startups, drone tech, defence aerospace, and industrial IoT.',
    starterRoles: ['Embedded Firmware Intern', 'Robotics Software Intern', 'IoT Systems Engineer'],
    alternativePathways: [
      'Class 10 → Polytechnic Diploma ECE + Lateral Entry B.Tech',
      'IIT Bombay e-Yantra Robotics Competition + B.Tech ECE/EEE',
    ],
    recommendedProjects: [
      'Smart Classroom Energy & Air-Quality Telemetry Node (Simulation / ESP32)',
      'Autonomous Line-Following & Obstacle-Avoidance Bot (Wokwi / Gazebo)',
      'Low-Cost Assistive Alert Wearable Prototype',
    ],
    beginnerRoadmapByStage: {
      school: [
        'Strengthen Class 11–12 Physics (Electricity, Magnetism, Logic Gates) and Maths',
        'Simulate Arduino/ESP32 circuits free online via Tinkercad or Wokwi',
        'Apply to ATL Marathon or INSPIRE MANAK with a working hardware/sensor idea',
      ],
      college: [
        'Master C pointers, register/GPIO control, I2C/SPI/UART protocols, and Python',
        'Participate in IIT Bombay e-Yantra Robotics Competition (eYRC)',
        'Build 2 documented hardware or Gazebo/ROS2 simulation projects',
      ],
    },
    indianPathwayByStage: {
      school:
        'Class 11–12 PCM (or Polytechnic Diploma ECE after 10th) → JEE / State CET → B.Tech ECE / Mechatronics → e-Yantra & Hardware Labs.',
      college:
        'Embedded C + Electronics + Simulation → e-Yantra / Smart India Hackathon Hardware → EV / IoT / Robotics Internships.',
    },
    degreeComparisons: [
      {
        option: 'B.Tech ECE / Mechatronics or Polytechnic Diploma ECE',
        duration: '3–4 years',
        entryExams: 'Polytechnic CET, JEE Main, State CETs',
        pros: 'Hands-on lab equipment and direct eligibility for EV & semiconductor roles.',
        tradeoffs: 'Physical components and lab access take extra planning.',
      },
    ],
  },
  {
    id: 'fb-cloud',
    title: 'Cloud Computing & DevOps Engineer',
    description:
      'Automate software deployments, manage Linux cloud infrastructure, monitor reliability, and keep production apps fast and secure.',
    category: 'Core Engineering',
    keywords: [
      'cloud',
      'devops',
      'linux',
      'docker',
      'aws',
      'gcp',
      'azure',
      'server',
      'backend',
      'python',
      'scripting',
      'automation',
      'git',
      'networks',
      'operating systems',
    ],
    baseWeight: 11,
    isEmerging: false,
    skillsRequired: ['Linux & Bash Scripting', 'GitHub Actions CI/CD', 'Docker & Containers', 'Cloud Fundamentals (GCP/AWS)'],
    softSkillsRequired: ['Calm Incident Triage', 'Systems Documentation', 'Reliability Mindset'],
    learningTimeline: '6–10 months once basic coding & Linux are comfortable',
    opportunitiesOutlook:
      'High need across every software, fintech, and AI startup scaling reliable cloud services.',
    starterRoles: ['DevOps Intern', 'Cloud Engineering Trainee', 'Site Reliability Intern'],
    alternativePathways: ['B.Tech / BCA + Cloud Skill Boosts + Open-Source Infra Contributions'],
    recommendedProjects: [
      'Automated CI/CD Pipeline + Containerized Web App Deployment',
      'Server Health & Uptime Alert Monitor in Python',
    ],
    beginnerRoadmapByStage: {
      school: [
        'Learn how websites, servers, DNS, and Git version control actually work',
        'Write small Python or shell scripts to organize files automatically',
      ],
      college: [
        'Master Linux CLI, networking ports, Docker containers, and GitHub Actions CI',
        'Deploy one full-stack app end-to-end with health checks and logs',
      ],
    },
    indianPathwayByStage: {
      school:
        'Class 11–12 PCM/CS → B.Tech CSE / BCA → Linux + Scripting + Cloud Certifications → DevOps Internships.',
      college:
        'Linux + Git + Docker + Cloud Foundations → Automated Deployment Projects → Cloud / SRE Internships.',
    },
    degreeComparisons: [
      {
        option: 'B.Tech CSE / IT + Cloud Practice Labs',
        duration: '4 years',
        entryExams: 'JEE Main, State CETs',
        pros: 'Combines strong CS OS/Networking theory with practical automation.',
        tradeoffs: 'Few pure fresher DevOps roles without prior internships or projects.',
      },
    ],
  },
  {
    id: 'fb-fintech',
    title: 'FinTech, Finance & Quantitative Economics',
    description:
      'Combine economics, financial modeling, and data tools to build modern payments, lending, risk, and investment products.',
    category: 'Interdisciplinary',
    keywords: [
      'finance',
      'fintech',
      'economics',
      'accountancy',
      'commerce',
      'math',
      'mathematics',
      'excel',
      'sql',
      'python',
      'stock',
      'banking',
      'business',
      'strategy',
    ],
    baseWeight: 11,
    isEmerging: false,
    skillsRequired: ['Financial Literacy & Accounting', 'Excel & SQL Modeling', 'Python Data Analysis', 'Risk & Product Metrics'],
    softSkillsRequired: ['Numerical Precision', 'Regulatory Awareness', 'Clear Executive Writing'],
    learningTimeline: '5–9 months alongside Commerce, Economics, or Engineering studies',
    opportunitiesOutlook:
      'Strong demand across India’s UPI/fintech leaders, banks, consulting firms, and wealth platforms.',
    starterRoles: ['FinTech Analyst Intern', 'Financial Modeling Intern', 'Risk & Data Intern'],
    alternativePathways: [
      'Commerce + Maths → CUET → B.Com (H) / B.A. Economics (H) + Python/SQL',
      'B.Tech + Quant / FinTech Analytics Minor',
    ],
    recommendedProjects: [
      'Personal Budgeting & SIP Compound Growth Visualizer',
      'UPI / Digital Payment Adoption State-wise Analysis Notebook',
    ],
    beginnerRoadmapByStage: {
      school: [
        'Pair Accountancy/Economics with Core or Applied Mathematics in Class 11–12',
        'Master spreadsheet formulas and analyze real company annual summaries',
      ],
      college: [
        'Combine financial statement modeling with SQL and Python Pandas',
        'Analyze an Indian fintech or banking dataset and publish a clean portfolio deck',
      ],
    },
    indianPathwayByStage: {
      school:
        'Class 11–12 Commerce + Maths (or PCM + Eco) → CUET UG (DU / Top Central Univs) → B.A. Economics / B.Com (H) + Data Skills.',
      college:
        'Economics / Finance / B.Tech + SQL & Financial Modeling → FinTech / Consulting Internships.',
    },
    degreeComparisons: [
      {
        option: 'B.A. (Hons) Economics / B.Com (Hons) + Tech Skills',
        duration: '3–4 years',
        entryExams: 'CUET UG',
        pros: 'Ideal blend of macro/microeconomics, finance, and analytics.',
        tradeoffs: 'Adding SQL and Python gives a major hiring advantage over traditional commerce grads.',
      },
    ],
  },
];

export function generateLocalFallbackRecommendations(
  rawAssessment?: Partial<AssessmentProfile> | null
): CareerRecommendation[] {
  const profile = normalizeAssessmentProfile(rawAssessment);
  const sparse = isSparseAssessment(profile);
  const isSchoolStage =
    profile.educationLevel === 'Class 10' ||
    profile.educationLevel === 'Class 12 / Intermediate';

  // Only match keywords against signals actually provided by the student (not default fallback text)
  const rawAmbitions = (rawAssessment?.ambitions || '').trim();
  const rawStream = (rawAssessment?.streamOrBranch || '').trim();
  const rawWorkStyle = (rawAssessment?.workStyle || '').trim();

  const combinedText = [
    rawStream,
    ...profile.subjects,
    ...profile.interests,
    ...profile.favoriteActivities,
    ...profile.strengths,
    rawWorkStyle,
    rawAmbitions,
    ...profile.currentSkills,
  ]
    .join(' ')
    .toLowerCase();

  const matchesWord = (text: string, kw: string): boolean => {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-z0-9+])${escaped}(?:$|[^a-z0-9+])`, 'i');
    return regex.test(text);
  };

  const scored = CAREER_DATASET.map((career, idx) => {
    const matchedKeywords: string[] = [];
    let score = career.baseWeight;

    for (const kw of career.keywords) {
      if (matchesWord(combinedText, kw)) {
        matchedKeywords.push(kw);
        score += kw.includes(' ') || kw.length >= 7 ? 14 : 9;
      }
    }

    // Education-stage nudges
    if (
      profile.educationLevel === 'College - B.Tech / BE' &&
      (career.category === 'Cybersecurity' ||
        career.category === 'Core Engineering' ||
        career.category === 'AI & Data')
    ) {
      score += 8;
    }

    if (
      profile.workStyle.toLowerCase().includes('design') &&
      career.id === 'fb-design'
    ) {
      score += 18;
    }
    if (
      profile.workStyle.toLowerCase().includes('leadership') &&
      (career.id === 'fb-business' || career.id === 'fb-fintech')
    ) {
      score += 18;
    }
    if (
      profile.workStyle.toLowerCase().includes('research') &&
      (career.id === 'fb-aiml' || career.id === 'fb-health' || career.id === 'fb-cyber')
    ) {
      score += 12;
    }

    // Normalize match score into realistic 64..95 range
    const uniqueHits = Array.from(new Set(matchedKeywords));
    const matchPercent = Math.max(
      64,
      Math.min(95, Math.round(62 + Math.min(33, score * 0.48 - idx * 0.3)))
    );

    const signalSummaryParts: string[] = [];
    if (profile.subjects.length > 0) {
      signalSummaryParts.push(`subjects (${profile.subjects.slice(0, 3).join(', ')})`);
    }
    if (profile.interests.length > 0) {
      signalSummaryParts.push(`interests (${profile.interests.slice(0, 2).join(', ')})`);
    }
    if (profile.strengths.length > 0) {
      signalSummaryParts.push(`strengths (${profile.strengths.slice(0, 2).join(', ')})`);
    }

    const whyItFits = sparse
      ? `Recommended starter pathway for your ${profile.educationLevel} stage (provided with a broad profile because assessment inputs were brief—update your Profile anytime to narrow further).`
      : uniqueHits.length > 0
        ? `Strong alignment with your ${signalSummaryParts.join(', ') || profile.educationLevel}—matching key signals around ${uniqueHits.slice(0, 4).join(', ')} while fitting your ${profile.hoursPerWeek} hrs/week pace.`
        : `Well-suited complementary pathway for ${profile.educationLevel} students with ${profile.strengths[0] || profile.workStyle} looking to keep diverse options open.`;

    return {
      score,
      rec: normalizeCareerRecommendation(
        {
          id: `${career.id}-${profile.educationLevel.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
          title: career.title,
          description: career.description,
          category: career.category,
          confidenceScore: matchPercent,
          whyItFits,
          indianPathway: isSchoolStage
            ? career.indianPathwayByStage.school
            : career.indianPathwayByStage.college,
          skillsRequired: career.skillsRequired,
          softSkillsRequired: career.softSkillsRequired,
          beginnerRoadmap: isSchoolStage
            ? career.beginnerRoadmapByStage.school
            : career.beginnerRoadmapByStage.college,
          recommendedProjects: career.recommendedProjects,
          learningTimeline: career.learningTimeline,
          opportunitiesOutlook: career.opportunitiesOutlook,
          degreeComparisons: career.degreeComparisons,
          alternativePathways: career.alternativePathways,
          isEmerging: career.isEmerging,
          starterRoles: career.starterRoles,
          isFallback: true,
        },
        idx,
        true
      ),
    };
  });

  scored.sort((a, b) => b.rec.confidenceScore - a.rec.confidenceScore || b.score - a.score);

  return scored.slice(0, 6).map((item) => item.rec);
}

export function buildRoadmapFromCareer(
  career: CareerRecommendation,
  profile: AssessmentProfile
): RoadmapMilestone[] {
  const steps =
    career.beginnerRoadmap && career.beginnerRoadmap.length > 0
      ? career.beginnerRoadmap
      : [
          `Build core foundation in ${career.skillsRequired[0] || career.title}`,
          `Complete 1 structured course for ${career.skillsRequired[1] || 'applied practice'}`,
          `Build ${career.recommendedProjects?.[0] || 'a practical portfolio project'}`,
        ];

  const projects =
    career.recommendedProjects && career.recommendedProjects.length > 0
      ? career.recommendedProjects
      : [`${career.title} Capstone Project`];

  const phases: RoadmapMilestone['phase'][] = [
    'Immediate (0–3 Months)',
    'Immediate (0–3 Months)',
    'Short-Term (3–9 Months)',
    'Short-Term (3–9 Months)',
    'Long-Term (9–24 Months)',
    'Long-Term (9–24 Months)',
  ];

  const types: RoadmapMilestone['milestoneType'][] = [
    'Education',
    'Skills & Course',
    'Assignment & Project',
    'Certification',
    'Hackathon & Internship',
    'Interview & Job Readiness',
  ];

  const templates = [
    {
      title: `Lock Academic & Entry Route (${profile.educationLevel})`,
      timeline: 'Months 1–2',
      description: `${career.indianPathway} Plan a consistent ${profile.hoursPerWeek} hrs/week study rhythm.`,
      prerequisites: [profile.streamOrBranch || profile.educationLevel],
      deliverables: ['Weekly study timetable', 'Core foundation notes'],
      status: 'in_progress' as const,
    },
    {
      title: steps[0] || `Master ${career.skillsRequired[0] || 'Core Foundations'}`,
      timeline: 'Months 2–3',
      description: `Build practical fluency in ${career.skillsRequired.slice(0, 2).join(' & ')} along with ${career.softSkillsRequired?.[0] || 'structured problem solving'}.`,
      prerequisites: ['Weekly routine established'],
      deliverables: [steps[1] || 'Completed beginner exercises', 'Concept summary notes'],
      status: 'upcoming' as const,
    },
    {
      title: `Build Starter Project: ${projects[0]}`,
      timeline: 'Months 4–6',
      description: `Apply your foundational skills to build ${projects[0]} and publish documentation cleanly.`,
      prerequisites: [career.skillsRequired[0] || 'Foundations'],
      deliverables: ['Working prototype or case study', 'Clean README / summary'],
      status: 'upcoming' as const,
    },
    {
      title: steps[2] || `Earn Verified Skill Credential & Second Build`,
      timeline: 'Months 6–9',
      description: `Complete an accredited NPTEL / SWAYAM / domain track and build ${projects[1] || 'an intermediate project'}.`,
      prerequisites: ['First portfolio project'],
      deliverables: ['Course completion certificate', projects[1] || 'Second portfolio piece'],
      status: 'upcoming' as const,
    },
    {
      title: `Compete in Hackathons, Fellowships & Apply to Internships`,
      timeline: 'Months 9–14',
      description: `Target starter roles like ${career.starterRoles.join(', ')} through national hackathons, IIT/NPTEL tracks, or early internships.`,
      prerequisites: ['2 documented projects', 'Updated 1-page resume'],
      deliverables: ['1+ competition or hackathon entry', '15 tracked applications'],
      status: 'upcoming' as const,
    },
    {
      title: `Portfolio Polish & First Job / Next Degree Readiness`,
      timeline: 'Months 15–24',
      description: `${career.opportunitiesOutlook} Explore ${career.alternativePathways[0] || 'specialized roles'} as backup/growth routes.`,
      prerequisites: ['Portfolio + interview prep'],
      deliverables: ['Mock interview feedback', 'Target career readiness'],
      status: 'upcoming' as const,
    },
  ];

  return templates.map((t, idx) => ({
    id: `rm-${career.id}-${idx + 1}`,
    phase: phases[idx],
    milestoneType: types[idx],
    title: t.title,
    timeline: t.timeline,
    description: t.description,
    prerequisites: t.prerequisites,
    deliverables: t.deliverables,
    status: t.status,
  }));
}
