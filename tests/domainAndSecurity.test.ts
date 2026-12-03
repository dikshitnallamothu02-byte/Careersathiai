import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CAREER_COMPARISON_CATALOG,
  CLASS_10_DEMO_STATE,
  createBlankWorkspace,
  CSE_COLLEGE_DEMO_STATE,
  SAMPLE_OPPORTUNITIES,
} from '../src/data/demoJourneys';
import { isValidWorkspaceShape } from '../src/context/WorkspaceContext';
import {
  computeReadinessMetrics,
  MODULE_TO_ROUTE,
  sanitizeExternalUrl,
} from '../src/lib/careerUtils';
import { dirtyDozenCases } from '../firestore.rules.test.ts';
import type { OpportunityCategory } from '../src/types/career';

import { isOriginAllowed } from '../server/security';
import {
  sanitizeArray,
  sanitizeAssessmentPayload,
  sanitizeHttpUrl,
  sanitizeStateSummary,
  sanitizeText,
} from '../server/aiHelpers';

describe('Domain Utilities, Workspace Validation & Security Rules', () => {
  it('sanitizeExternalUrl accepts https/http and blocks unsafe protocols', () => {
    expect(sanitizeExternalUrl('https://www.sih.gov.in/')).toBe('https://www.sih.gov.in/');
    expect(sanitizeExternalUrl('http://localhost:3000/docs')).toBe('http://localhost:3000/docs');
    expect(sanitizeExternalUrl('javascript:alert("xss")')).toBeNull();
    expect(sanitizeExternalUrl('data:text/html;base64,PHNjcmlwdD4=')).toBeNull();
    expect(sanitizeExternalUrl('vbscript:msgbox(1)')).toBeNull();
    expect(sanitizeExternalUrl('   ')).toBeNull();
    expect(sanitizeExternalUrl(undefined)).toBeNull();
  });

  it('server security helpers validate origins and strip control chars / disallowed keys', () => {
    const fakeReq = { headers: { host: 'careersaathi.example.com' } } as unknown as import('express').Request;
    expect(isOriginAllowed('https://careersaathi.example.com', fakeReq)).toBe(true);
    expect(isOriginAllowed('ftp://careersaathi.example.com', fakeReq)).toBe(false);
    expect(isOriginAllowed('not-a-url', fakeReq)).toBe(false);
    expect(isOriginAllowed('https://evil.example.com', fakeReq, ['https://trusted.example.com'])).toBe(false);
    expect(isOriginAllowed('https://trusted.example.com', fakeReq, ['https://trusted.example.com'])).toBe(true);

    expect(sanitizeText('Hello\u0000\u0007World', 50)).toBe('HelloWorld');
    expect(sanitizeArray(['Math\u0000', '', 42 as unknown as string, 'CS'])).toEqual(['Math', 'CS']);
    expect(sanitizeHttpUrl('https://nptel.ac.in/')).toBe('https://nptel.ac.in/');
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBe('');

    const assessment = sanitizeAssessmentPayload(
      JSON.parse('{"displayName":"Ananya\\u0000","hoursPerWeek":999,"__proto__":{"polluted":true}}')
    );
    expect(assessment.displayName).toBe('Ananya');
    expect(assessment.hoursPerWeek).toBe(60);

    const summary = sanitizeStateSummary({
      displayName: 'Ananya',
      roadmapCompleted: 4,
      roadmapTotal: 999,
      maliciousBlob: 'drop table',
      highPrioritySkillGaps: ['OWASP', 123],
      trackedOpportunitiesCount: -5,
    });
    expect(summary).toMatchObject({
      displayName: 'Ananya',
      roadmapCompleted: 4,
      roadmapTotal: 50,
      highPrioritySkillGaps: ['OWASP'],
      trackedOpportunitiesCount: 0,
    });
    expect((summary as unknown as Record<string, unknown>).maliciousBlob).toBeUndefined();
  });

  it('isValidWorkspaceShape accepts real demo states and rejects corrupted/tampered payloads', () => {
    expect(isValidWorkspaceShape(CLASS_10_DEMO_STATE)).toBe(true);
    expect(isValidWorkspaceShape(CSE_COLLEGE_DEMO_STATE)).toBe(true);
    expect(isValidWorkspaceShape(null)).toBe(false);
    expect(isValidWorkspaceShape('bad-string')).toBe(false);
    expect(isValidWorkspaceShape([])).toBe(false);
    expect(isValidWorkspaceShape({ profileId: 'p1', targetGoal: 'AI' })).toBe(false);
    expect(
      isValidWorkspaceShape({
        ...CLASS_10_DEMO_STATE,
        learningStudio: null,
      })
    ).toBe(false);
  });

  it('computeReadinessMetrics safely handles blank and completely empty workspaces without division by zero', () => {
    const blank = createBlankWorkspace('Tester');
    const blankMetrics = computeReadinessMetrics(blank);
    expect(blankMetrics.roadmapPct).toBe(0);
    expect(blankMetrics.overallReadiness).toBeGreaterThanOrEqual(0);
    expect(blankMetrics.overallReadiness).toBeLessThanOrEqual(100);

    const trulyEmpty = {
      ...blank,
      roadmap: [],
      projects: [],
      learningStudio: {
        ...blank.learningStudio,
        skillGaps: [],
        dailyTasks: [],
      },
    };
    const metrics = computeReadinessMetrics(trulyEmpty);

    expect(metrics.roadmapPct).toBe(0);
    expect(metrics.projectPct).toBe(0);
    expect(metrics.dailyPct).toBe(0);
    expect(metrics.avgSkillReadiness).toBe(0);
    expect(metrics.overallReadiness).toBe(0);
    expect(metrics.phaseBreakdown).toHaveLength(3);
    expect(metrics.phaseBreakdown.every((p) => p.pct === 0 && p.total === 0)).toBe(true);
  });

  it('computeReadinessMetrics computes expected bounds for demo journeys and MODULE_TO_ROUTE covers all modules', () => {
    const c10 = computeReadinessMetrics(CLASS_10_DEMO_STATE);
    const cse = computeReadinessMetrics(CSE_COLLEGE_DEMO_STATE);
    expect(c10.overallReadiness).toBeGreaterThanOrEqual(0);
    expect(c10.overallReadiness).toBeLessThanOrEqual(100);
    expect(cse.totalMilestones).toBeGreaterThanOrEqual(5);
    expect(c10.totalMilestones).toBeGreaterThanOrEqual(5);
    expect(MODULE_TO_ROUTE).toEqual({
      Roadmap: 'roadmap',
      Learning: 'learning',
      Projects: 'projects',
      Opportunities: 'opportunities',
    });
  });

  it('SAMPLE_OPPORTUNITIES covers all 10 categories with valid https source URLs', () => {
    const expectedCategories: OpportunityCategory[] = [
      'Hackathon',
      'Buildathon',
      'Ideathon',
      'Coding Competition',
      'Internship',
      'Scholarship',
      'Fellowship',
      'Workshop',
      'College Event',
      'Live Project',
    ];

    const present = new Set(SAMPLE_OPPORTUNITIES.map((o) => o.type));
    for (const cat of expectedCategories) {
      expect(present.has(cat)).toBe(true);
    }

    for (const opp of SAMPLE_OPPORTUNITIES) {
      expect(sanitizeExternalUrl(opp.sourceUrl)).toBeTruthy();
      expect(typeof opp.isSampleListing).toBe('boolean');
      expect(['Verified Official Portal', 'Sample Listing']).toContain(opp.verificationType);
    }
  });

  it('Demo states and comparison catalog contain valid external resource URLs', () => {
    expect(CLASS_10_DEMO_STATE.careerRecommendations.length).toBeGreaterThanOrEqual(3);
    expect(CSE_COLLEGE_DEMO_STATE.careerRecommendations.length).toBeGreaterThanOrEqual(2);
    for (const state of [CLASS_10_DEMO_STATE, CSE_COLLEGE_DEMO_STATE]) {
      for (const res of state.learningStudio.resources) {
        expect(sanitizeExternalUrl(res.url)).toBeTruthy();
      }
    }
    expect(CAREER_COMPARISON_CATALOG.length).toBeGreaterThanOrEqual(4);
  });

  it('firestore.rules enforces default-deny, verified-email owner isolation, and no collection listing', () => {
    const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    expect(rulesText).toMatch(/allow read, write: if false;/);
    expect(rulesText).toMatch(/request\.auth\.token\.email_verified == true/);
    expect(rulesText).toMatch(/allow list: if false;/);
    expect(rulesText).toMatch(/isOwner\(userId\)/);
    expect(dirtyDozenCases).toHaveLength(12);
  });
});
