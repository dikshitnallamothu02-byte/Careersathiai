import { describe, expect, it } from 'vitest';
import {
  buildLocalAgentChatReply,
  buildLocalAgentPlan,
  buildLocalLearningPlan,
  buildLocalProjects,
  buildLocalTodayActions,
  buildRoadmapFromCareer,
  generateLocalFallbackRecommendations,
  isSparseAssessment,
  normalizeAssessmentProfile,
  normalizeCareerRecommendation,
} from '../src/data/careerFallbackEngine';
import { CLASS_10_DEMO_STATE, CSE_COLLEGE_DEMO_STATE } from '../src/data/demoJourneys';
import { sanitizeExternalUrl } from '../src/lib/careerUtils';
import type { AssessmentProfile, CareerRecommendation } from '../src/types/career';

function expectCompleteRecommendation(rec: CareerRecommendation) {
  expect(rec.id.trim().length).toBeGreaterThan(0);
  expect(rec.title.trim().length).toBeGreaterThan(0);
  expect((rec.description || '').trim().length).toBeGreaterThan(0);
  expect(rec.whyItFits.trim().length).toBeGreaterThan(0);
  expect(rec.indianPathway.trim().length).toBeGreaterThan(0);
  expect(rec.skillsRequired.length).toBeGreaterThan(0);
  expect((rec.softSkillsRequired || []).length).toBeGreaterThan(0);
  expect((rec.beginnerRoadmap || []).length).toBeGreaterThan(0);
  expect((rec.recommendedProjects || []).length).toBeGreaterThan(0);
  expect(rec.opportunitiesOutlook.trim().length).toBeGreaterThan(0);
  expect(rec.alternativePathways.length).toBeGreaterThan(0);
  expect(rec.confidenceScore).toBeGreaterThanOrEqual(40);
  expect(rec.confidenceScore).toBeLessThanOrEqual(98);
}

describe('careerFallbackEngine', () => {
  it('normalizeAssessmentProfile clamps hoursPerWeek and provides safe defaults', () => {
    const normalized = normalizeAssessmentProfile({
      displayName: '  ',
      educationLevel: 'Invalid Stage' as AssessmentProfile['educationLevel'],
      hoursPerWeek: 200,
      subjects: ['  Physics ', '', 'Maths'],
    });

    expect(normalized.displayName).toBe('Student');
    expect(normalized.educationLevel).toBe('Class 10');
    expect(normalized.hoursPerWeek).toBe(60);
    expect(normalized.subjects).toEqual(['Physics', 'Maths']);

    const lowHours = normalizeAssessmentProfile({ hoursPerWeek: 0 });
    expect(lowHours.hoursPerWeek).toBe(2);
  });

  it('isSparseAssessment identifies profiles with fewer than 2 total signals', () => {
    expect(isSparseAssessment(normalizeAssessmentProfile({ subjects: ['Maths'] }))).toBe(true);
    expect(isSparseAssessment(normalizeAssessmentProfile({ subjects: ['Maths', 'Physics'] }))).toBe(
      false
    );
  });

  it('normalizeCareerRecommendation handles malformed or partial payloads safely', () => {
    const rec = normalizeCareerRecommendation(
      {
        title: '  Cloud Architect  ',
        category: 'Unknown Category' as CareerRecommendation['category'],
        confidenceScore: 150,
        skillsRequired: [],
      },
      0,
      false
    );

    expect(rec.title).toBe('Cloud Architect');
    expect(rec.category).toBe('Interdisciplinary');
    expect(rec.confidenceScore).toBe(98);
    expect(rec.isFallback).toBe(false);
    expectCompleteRecommendation(rec);
  });

  it('returns >= 5 complete recommendations for Class 10 PCM + CS, PCB, CSE Cyber, and Commerce profiles', () => {
    const c10 = generateLocalFallbackRecommendations({
      displayName: 'Aarav',
      educationLevel: 'Class 10',
      subjects: ['Mathematics', 'Science', 'Computer Applications'],
      interests: ['Software & Coding', 'AI & Data'],
      favoriteActivities: ['Building small apps or websites', 'Solving math or logic puzzles'],
      strengths: ['Analytical Reasoning'],
      workStyle: 'Hands-on building & prototyping',
      ambitions: 'Build useful apps and software',
      currentSkills: ['HTML/CSS', 'Basic Python'],
      hoursPerWeek: 10,
    });
    expect(c10.length).toBeGreaterThanOrEqual(5);
    c10.forEach((rec) => {
      expect(rec.isFallback).toBe(true);
      expectCompleteRecommendation(rec);
    });
    expect(c10[0].title).toMatch(/Software Engineering|AI/i);
    expect(c10[0].indianPathway).toMatch(/Class 11–12/);

    const pcb = generateLocalFallbackRecommendations({
      displayName: 'Meera',
      educationLevel: 'Class 12 / Intermediate',
      streamOrBranch: 'PCB',
      subjects: ['Biology', 'Chemistry', 'Physics'],
      interests: ['Healthcare & Biology'],
      strengths: ['Empathy & Mentoring', 'Scientific Experimentation'],
      ambitions: 'Work in genetics, medicine, or biotechnology',
      hoursPerWeek: 16,
    });
    expect(pcb[0].id.startsWith('fb-health')).toBe(true);
    expect(pcb[0].indianPathway).toMatch(/NEET|IAT|CUET/);

    const cyber = generateLocalFallbackRecommendations({
      displayName: 'Ananya',
      educationLevel: 'College - B.Tech / BE',
      streamOrBranch: 'CSE',
      subjects: ['Operating Systems', 'Computer Networks', 'DBMS'],
      interests: ['Cybersecurity & Privacy', 'Backend Systems'],
      favoriteActivities: ['Participating in hackathons / CTFs', 'Debugging tricky problems'],
      strengths: ['Systems Debugging'],
      currentSkills: ['Python', 'C', 'Linux'],
      hoursPerWeek: 14,
    });
    expect(cyber[0].id.startsWith('fb-cyber')).toBe(true);
    expect(cyber[0].indianPathway).toMatch(/OWASP|AppSec|CTF/i);

    const commerce = generateLocalFallbackRecommendations({
      displayName: 'Rohan',
      educationLevel: 'Class 12 / Intermediate',
      streamOrBranch: 'Commerce with Maths',
      subjects: ['Accountancy', 'Economics', 'Mathematics'],
      interests: ['Business & Entrepreneurship', 'Finance & Fintech'],
      strengths: ['Team Leadership', 'Clear Communication'],
      workStyle: 'Team leadership & pitching ideas',
      ambitions: 'Launch a startup or work in product strategy',
      hoursPerWeek: 12,
    });
    expect(
      commerce.slice(0, 2).some((r) => r.id.startsWith('fb-business') || r.id.startsWith('fb-fintech'))
    ).toBe(true);
  });

  it('prevents "Class 10" from spuriously triggering single-letter keyword "c" and handles empty input', () => {
    const spoken = generateLocalFallbackRecommendations({
      educationLevel: 'Class 10',
      subjects: ['History', 'Economics'],
      interests: ['Public Speaking'],
      ambitions: 'Explore communication and business careers',
    });
    const cyber = spoken.find((r) => r.id.startsWith('fb-cyber'));
    if (cyber) {
      expect(cyber.whyItFits).not.toMatch(/around c\b/i);
    }

    const empty = generateLocalFallbackRecommendations({});
    expect(empty).toHaveLength(6);
    empty.forEach((rec) => {
      expectCompleteRecommendation(rec);
      expect(rec.whyItFits).toMatch(/brief|starter pathway/i);
    });
  });

  it('buildRoadmapFromCareer generates 6 milestones spanning all 3 career timeline phases', () => {
    const profile = normalizeAssessmentProfile({
      educationLevel: 'College - B.Tech / BE',
      streamOrBranch: 'CSE',
      hoursPerWeek: 12,
    });
    const topCareer = generateLocalFallbackRecommendations(profile)[0];
    const roadmap = buildRoadmapFromCareer(topCareer, profile);

    expect(roadmap).toHaveLength(6);
    const phases = new Set(roadmap.map((m) => m.phase));
    expect(phases.has('Immediate (0–3 Months)')).toBe(true);
    expect(phases.has('Short-Term (3–9 Months)')).toBe(true);
    expect(phases.has('Long-Term (9–24 Months)')).toBe(true);
  });

  it('buildLocalLearningPlan, buildLocalProjects, buildLocalTodayActions, buildLocalAgentPlan, and buildLocalAgentChatReply provide full local parity', () => {
    const studio = buildLocalLearningPlan(
      'Cybersecurity & Cloud Systems',
      CSE_COLLEGE_DEMO_STATE.assessment,
      'OWASP Top 10'
    );
    expect(studio.skillGaps.length).toBeGreaterThanOrEqual(4);
    expect(studio.resources.every((r) => Boolean(sanitizeExternalUrl(r.url)))).toBe(true);
    expect(studio.weeklySchedule).toHaveLength(5);
    expect(studio.dailyTasks).toHaveLength(4);
    expect(studio.quiz.questions.length).toBeGreaterThanOrEqual(3);
    expect(studio.quiz.topic).toContain('OWASP Top 10');
    expect(studio.codingChallenge.title.length).toBeGreaterThan(0);
    expect(studio.practicalExercise.steps.length).toBeGreaterThan(0);

    const projects = buildLocalProjects(
      'Full-Stack Software Engineering',
      CLASS_10_DEMO_STATE.assessment
    );
    expect(projects).toHaveLength(3);
    expect(projects.map((p) => p.level)).toEqual(['Beginner', 'Intermediate', 'Advanced']);
    expect(projects.every((p) => p.steps.length >= 4 && p.githubGuidance.length >= 3)).toBe(true);

    const today = buildLocalTodayActions(CSE_COLLEGE_DEMO_STATE);
    expect(today).toHaveLength(3);
    expect(today.every((t) => t.title.length > 0 && t.whyItMatters.length > 0)).toBe(true);

    const agentPlan = buildLocalAgentPlan(CSE_COLLEGE_DEMO_STATE, 'Preparing for SIH next week');
    expect(agentPlan.focusTheme).toContain('Preparing for SIH');
    expect(agentPlan.weeklyActions.length).toBeGreaterThanOrEqual(4);
    expect(agentPlan.decisionCheckpoint.options.length).toBeGreaterThanOrEqual(2);

    const replyHack = buildLocalAgentChatReply(
      CSE_COLLEGE_DEMO_STATE,
      'Which hackathon or internship should I apply to?'
    );
    expect(replyHack.reply).toMatch(/SIH|Smart India Hackathon/i);
    expect(replyHack.suggestedNext).toContain('Opportunity');

    const replyProj = buildLocalAgentChatReply(
      CSE_COLLEGE_DEMO_STATE,
      'What project should go on my GitHub?'
    );
    expect(replyProj.suggestedNext).toContain('Project');
  });
});
