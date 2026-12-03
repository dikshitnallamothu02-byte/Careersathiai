# CareerSaathi AI

**Your Personal AI Career Companion — From Career Confusion to Career Success.**

CareerSaathi AI is an AI-powered Career Operating System built for Indian students after Class 10, Intermediate / Class 12, Diploma, B.Tech / College degrees, and freshers preparing for internships and their first job.

## Key Capabilities & Pages (13 Views)

1. **Landing Page** — Overview, Google Account Sign-In modal, and one-click Demo Mode launch.
2. **Smart Onboarding** — 4-step holistic assessment covering education stage, subjects, activities, strengths, work style, hours/week, and constraints.
3. **Student Dashboard** — Includes **"What Should I Do Today?"** (3 prioritized daily tasks with explanations), readiness progress, active projects, and saved deadlines.
4. **AI Career Discovery** — Multi-signal recommendations across Software Engineering, Cybersecurity, AI & ML, Data Science, Electronics/Robotics, Business, and Design.
5. **Career Comparison** — Side-by-side matrix comparing skills, Indian education routes, timelines, opportunities, and alternative pathways.
6. **Career Roadmap** — Adaptive milestones across education, skills, courses, certifications, assignments, projects, hackathons, internships, and interview readiness.
7. **AI Learning Studio** — Skill-gap analysis, Beginner/Intermediate/Advanced tiers, daily & weekly study schedules, interactive coding challenges, quizzes, and assignments.
8. **AI Project Builder** — Beginner-to-advanced project briefs with problem statements, learning objectives, step checklists, portfolio tips, and GitHub publishing guidance.
9. **Opportunity Hub** — Filterable across 10 categories (Hackathons, Buildathons, Ideathons, Coding Competitions, Internships, Scholarships, Fellowships, Workshops, College Events, Live Projects) with official source links and Verified vs Sample distinction.
10. **Personal AI Career Agent** — Context-aware weekly action plan, Next Best Action, student decision checkpoint, and profile-aware AI chat.
11. **Progress Tracking** — Readiness ring chart, phase completion breakdown, and skill tier analytics.
12. **Student Profile** — Editable academic, skill, and constraint preferences.
13. **Settings & Google Security** — Google Account login via Firebase Auth (`signInWithPopup`), email-verified owner-only Firestore protection (`/users/{uid}`), optional personal workspace lock, and local cache clearing.

## Security & Privacy

- `GEMINI_API_KEY` is accessed strictly server-side inside `server.ts`.
- Verified Google Sign-In scopes user data to `/users/{uid}` via hardened `firestore.rules`.
- Incognito Demo Mode works without login so evaluators can test Demo A (Class 10) and Demo B (B.Tech CSE Cybersecurity/Python) immediately.

## Local Setup & Deployment

```bash
npm install
# Copy .env.example to .env and set GEMINI_API_KEY
npm run dev
```

Production build:

```bash
npm run lint
npm run build
NODE_ENV=production npm start
```
