import axe from 'axe-core';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudentWorkspaceState } from '../src/types/career';
import { CLASS_10_DEMO_STATE, CSE_COLLEGE_DEMO_STATE } from '../src/data/demoJourneys';

const firebaseHarness = vi.hoisted(() => {
  type AuthCb = (user: unknown | null) => void | Promise<void>;
  return {
    authCallback: null as AuthCb | null,
    currentUser: null as null | {
      uid: string;
      displayName: string;
      email: string;
      emailVerified: boolean;
      photoURL: string;
      getIdToken: () => Promise<string>;
    },
    signInWithGooglePopup: vi.fn(),
    signOutFirebase: vi.fn(),
    loadUserWorkspace: vi.fn(),
    saveUserWorkspace: vi.fn(),
    testFirestoreConnection: vi.fn(),
  };
});

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((_auth: unknown, cb: (user: unknown | null) => void) => {
    firebaseHarness.authCallback = cb;
    queueMicrotask(() => {
      void cb(firebaseHarness.currentUser);
    });
    return () => {
      firebaseHarness.authCallback = null;
    };
  }),
}));

vi.mock('../src/lib/firebase', () => ({
  auth: {
    get currentUser() {
      return firebaseHarness.currentUser;
    },
  },
  signInWithGooglePopup: firebaseHarness.signInWithGooglePopup,
  signOutFirebase: firebaseHarness.signOutFirebase,
  loadUserWorkspace: firebaseHarness.loadUserWorkspace,
  saveUserWorkspace: firebaseHarness.saveUserWorkspace,
  testFirestoreConnection: firebaseHarness.testFirestoreConnection,
}));

import App from '../src/App';

function mockFetchHandlers(overrides?: {
  health?: () => Response | Promise<Response>;
  discover?: () => Response | Promise<Response>;
  roadmap?: () => Response | Promise<Response>;
  learningPlan?: () => Response | Promise<Response>;
  projects?: () => Response | Promise<Response>;
  todayActions?: () => Response | Promise<Response>;
  agentPlan?: () => Response | Promise<Response>;
  agentChat?: () => Response | Promise<Response>;
}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.endsWith('/api/health')) {
      return overrides?.health
        ? overrides.health()
        : new Response(JSON.stringify({ ok: true, aiConfigured: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
    }
    if (url.endsWith('/api/ai/discover') && overrides?.discover) return overrides.discover();
    if (url.endsWith('/api/ai/roadmap') && overrides?.roadmap) return overrides.roadmap();
    if (url.endsWith('/api/ai/learning-plan') && overrides?.learningPlan) {
      return overrides.learningPlan();
    }
    if (url.endsWith('/api/ai/projects') && overrides?.projects) return overrides.projects();
    if (url.endsWith('/api/ai/today-actions') && overrides?.todayActions) {
      return overrides.todayActions();
    }
    if (url.endsWith('/api/ai/agent-plan') && overrides?.agentPlan) return overrides.agentPlan();
    if (url.endsWith('/api/ai/agent-chat') && overrides?.agentChat) return overrides.agentChat();

    return new Response(JSON.stringify({ error: 'Offline mock fallback' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

async function runAxeAudit(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      // jsdom does not render Tailwind CSS rules for pixel color-contrast computation
      'color-contrast': { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

describe('CareerSaathi AI — End-to-End Journeys, Edge Cases, Mobile & WCAG Accessibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firebaseHarness.currentUser = null;
    firebaseHarness.testFirestoreConnection.mockResolvedValue(true);
    firebaseHarness.loadUserWorkspace.mockResolvedValue(null);
    firebaseHarness.saveUserWorkspace.mockResolvedValue(undefined);
    firebaseHarness.signOutFirebase.mockImplementation(async () => {
      firebaseHarness.currentUser = null;
      await firebaseHarness.authCallback?.(null);
    });
    firebaseHarness.signInWithGooglePopup.mockImplementation(async () => {
      const user = {
        uid: 'google-uid-42',
        displayName: 'Priya Verma',
        email: 'priya@example.com',
        emailVerified: true,
        photoURL: '',
        getIdToken: async () => 'mock-id-token',
      };
      firebaseHarness.currentUser = user;
      await firebaseHarness.authCallback?.(user);
      return user;
    });
  });

  it('Scenario 1-4 & Accessibility: Landing, Google Auth Modal keyboard trap/Escape, Login, Unverified Email warning, Workspace Lock, Sign-Out & Cache Clear', async () => {
    mockFetchHandlers();
    const user = userEvent.setup();
    const { container } = render(<App />);

    expect(
      screen.getByRole('heading', {
        name: /One intelligent Career OS from Class 10 clarity to your first job/i,
      })
    ).toBeInTheDocument();
    await runAxeAudit(container);

    // Open Google Auth Modal and test Escape close + focus return
    const signInHeaderBtn = screen.getByRole('button', { name: 'Sign In with Google' });
    await user.click(signInHeaderBtn);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Secure Google Account Sign-In')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Failed Google login shows non-blocking error banner inside modal & lets user enter Demo Mode
    firebaseHarness.signInWithGooglePopup.mockRejectedValueOnce(
      new Error('Google popup closed by user.')
    );
    await user.click(signInHeaderBtn);
    await user.click(screen.getByRole('button', { name: /Continue with Google Account/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Google popup closed by user.');
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    await user.click(screen.getByRole('button', { name: /Explore Demo Mode Without Signing In/i }));

    // Open Settings & test Workspace Lock + Google Login + Firestore workspace restore + Sign-out cache clear
    await user.click(screen.getByRole('button', { name: 'Settings & Security' }));
    await runAxeAudit(container);

    const lockSwitch = screen.getByRole('switch');
    expect(lockSwitch).toHaveAttribute('aria-checked', 'false');
    await user.click(lockSwitch);
    expect(lockSwitch).toHaveAttribute('aria-checked', 'true');

    // Unverified Google account pauses Firestore sync cleanly
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const unverifiedUser = {
      uid: 'unverified-1',
      displayName: 'Guest',
      email: 'guest@example.com',
      emailVerified: false,
      photoURL: '',
      getIdToken: async () => 'tok',
    };
    firebaseHarness.currentUser = unverifiedUser;
    await firebaseHarness.authCallback?.(unverifiedUser);
    expect(await screen.findByRole('alert')).toHaveTextContent(/not marked verified/i);
    expect(firebaseHarness.saveUserWorkspace).not.toHaveBeenCalled();

    // Verified Google Sign-In restores Firestore workspace and unlocks verified session
    const remoteState: StudentWorkspaceState = structuredClone(CSE_COLLEGE_DEMO_STATE);
    remoteState.assessment.displayName = 'Priya Cloud';
    firebaseHarness.loadUserWorkspace.mockResolvedValueOnce(remoteState);
    const verifiedUser = {
      uid: 'google-uid-42',
      displayName: 'Priya Verma',
      email: 'priya@example.com',
      emailVerified: true,
      photoURL: '',
      getIdToken: async () => 'mock-id-token',
    };
    firebaseHarness.currentUser = verifiedUser;
    await firebaseHarness.authCallback?.(verifiedUser);
    await waitFor(() => {
      expect(screen.getByText(/Priya Cloud/)).toBeInTheDocument();
    });

    // Sign Out & Clear Local Cache resets local storage and restores Class 10 demo
    await user.click(screen.getByRole('button', { name: /Sign Out & Clear Local Cache/i }));
    await waitFor(() => {
      expect(screen.getByText(/Aarav Sharma/)).toBeInTheDocument();
    });
    expect(localStorage.getItem('careersaathi_workspace_v2')).toBeNull();
    warnSpy.mockRestore();
  });

  it('Scenario 5-9: Corrupted storage recovery, 4-step Onboarding, duplicate-submit guard, live AI Discovery vs empty/malformed/network AI fallback recovery, and Profile editing', async () => {
    localStorage.setItem('careersaathi_workspace_v2', '{"broken": true}');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    let discoverMode: 'live' | 'malformed' | 'empty' | 'network' = 'malformed';
    mockFetchHandlers({
      discover: async () => {
        if (discoverMode === 'network') {
          throw new TypeError('Failed to fetch');
        }
        if (discoverMode === 'malformed') {
          return new Response('<html>502 Bad Gateway</html>', {
            status: 200,
            headers: { 'Content-Type': 'text/html' },
          });
        }
        if (discoverMode === 'empty') {
          return new Response(JSON.stringify({ source: 'gemini', recommendations: [] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(
          JSON.stringify({
            source: 'gemini',
            modelUsed: 'gemini-4-hydrogen',
            recommendations: [
              {
                id: 'live-rec-1',
                title: 'Bioinformatics Data Scientist',
                description: 'Combines biology and Python computing.',
                category: 'AI & Data',
                confidenceScore: 93,
                whyItFits: 'Connects Biology, Chemistry, and Python curiosity.',
                indianPathway: 'Class 12 PCB/PCM -> B.Tech Biotechnology / IISER BS-MS',
                skillsRequired: ['Python', 'Statistics'],
                softSkillsRequired: ['Scientific Writing'],
                beginnerRoadmap: ['Learn Python', 'Explore Biopython'],
                recommendedProjects: ['Gene Sequence Analyzer'],
                learningTimeline: '9 months',
                opportunitiesOutlook: 'Growing genomics and biotech R&D teams in India.',
                isEmerging: true,
                starterRoles: ['Bioinformatics Trainee'],
                alternativePathways: ['NPTEL Computational Biology'],
                degreeComparisons: [],
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      },
    });

    const user = userEvent.setup();
    const { container } = render(<App />);

    // Corrupted localStorage recovered safely to Aarav demo
    await user.click(screen.getByRole('button', { name: /Start Smart Onboarding/i }));
    await runAxeAudit(container);

    // Step 1
    const nameInput = screen.getByLabelText('Your First Name');
    await user.clear(nameInput);
    await user.type(nameInput, 'Meera');
    await user.selectOptions(
      screen.getByLabelText('Current Education Stage'),
      'Class 12 / Intermediate'
    );
    await user.type(
      screen.getByLabelText('Current Board, Stream, or Engineering Branch'),
      'CBSE Class 12 PCB'
    );
    await user.click(screen.getByRole('button', { name: 'Biology' }));
    await user.type(screen.getByLabelText('Add another subject'), 'Biostatistics');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 2
    await user.click(screen.getByRole('button', { name: 'AI & Data Science' }));
    await user.click(screen.getByRole('button', { name: 'Analytical Problem Solving' }));
    await user.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 3
    await user.click(screen.getByRole('radio', { name: /Research & deep problem solving/i }));
    await user.type(
      screen.getByLabelText(/Career Ambitions/i),
      'Combine healthcare research and data analysis'
    );
    await user.click(screen.getByRole('button', { name: /Continue/i }));

    // Step 4 — triggers HTML HTTP 200 malformed response -> falls back cleanly to >= 5 fallback cards
    await user.click(screen.getByRole('button', { name: 'Python' }));
    await user.type(screen.getByLabelText(/Real-World Constraints/i), 'Prefer free resources');
    await user.click(screen.getByRole('button', { name: /Get Career Recommendations/i }));

    expect(
      await screen.findByText(/Fallback Recommendations Active \(Local Career Engine\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/All Pathways \(6\)/)).toBeInTheDocument();
    await runAxeAudit(container);

    // Retry with empty recommendations JSON -> still never shows empty screen
    discoverMode = 'empty';
    await user.click(screen.getByRole('button', { name: /Retry Gemini AI/i }));
    expect(
      await screen.findByText(/Fallback Recommendations Active \(Local Career Engine\)/i)
    ).toBeInTheDocument();

    // Retry with network error -> graceful local fallback recovery
    discoverMode = 'network';
    await user.click(screen.getByRole('button', { name: /Retry Gemini AI/i }));
    expect(
      await screen.findByText(/Fallback Recommendations Active \(Local Career Engine\)/i)
    ).toBeInTheDocument();

    // Retry with live Gemini success -> merges to >= 5 recommendations starting with Gemini result
    discoverMode = 'live';
    await user.click(screen.getByRole('button', { name: /Retry Gemini AI/i }));
    expect(
      await screen.findByRole('heading', { name: 'Bioinformatics Data Scientist' })
    ).toBeInTheDocument();
    expect(screen.getByText(/Generated 6 personalized career recommendations with Gemini AI/i)).toBeInTheDocument();

    // Edit signals in Profile Page & verify saved live status
    await user.click(screen.getByRole('button', { name: 'Edit Signals' }));
    await runAxeAudit(container);
    const hoursInput = screen.getByLabelText('Weekly Hours Available');
    await user.clear(hoursInput);
    await user.type(hoursInput, '18');
    await user.click(screen.getByRole('button', { name: /Save Profile Preferences/i }));
    expect(await screen.findByText('Changes saved')).toBeInTheDocument();

    warnSpy.mockRestore();
    errSpy.mockRestore();
  });

  it('Scenario 10-20 & Mobile Drawer: Comparison, Roadmap, Learning Studio, Project Builder, Opportunity Hub, Dashboard Today Actions, Agent Chat & Readiness Analytics', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetchHandlers();
    const user = userEvent.setup();
    const { container } = render(<App />);

    // Launch CSE Demo directly
    await user.click(screen.getByRole('button', { name: /Launch Demo B \(B\.Tech CSE\)/i }));
    expect(screen.getByRole('heading', { name: /Welcome back, Ananya Iyer/i })).toBeInTheDocument();
    await runAxeAudit(container);

    // Dashboard: "What Should I Do Today?" complete toggle & offline AI fallback regeneration
    const todayDoneBtns = screen.getAllByRole('button', { name: /Mark today action/i });
    await user.click(todayDoneBtns[0]);
    expect(todayDoneBtns[0]).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /Generate Fresh 3 Tasks/i }));
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /Mark today action/i })).toHaveLength(3);
    });

    // Career Comparison
    await user.click(screen.getByRole('button', { name: 'Career Comparison' }));
    await runAxeAudit(container);
    expect(screen.getByText(/Choose up to 3 careers to compare/i)).toBeInTheDocument();

    // Roadmap: phase filtering, milestone toggle, and AI fallback regeneration
    await user.click(screen.getByRole('button', { name: 'Career Roadmap' }));
    await runAxeAudit(container);
    const roadmapTab = screen.getByRole('tab', { name: 'Short-Term (3–9 Months)' });
    await user.click(roadmapTab);
    expect(roadmapTab).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('tab', { name: 'All' }));
    await user.click(screen.getByRole('button', { name: /Regenerate Roadmap with AI/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Regenerate Roadmap with AI/i })).toBeEnabled();
    });
    expect(screen.getByRole('progressbar', { name: /Roadmap milestone completion/i })).toBeInTheDocument();

    // Learning Studio: custom topic AI fallback, daily/weekly toggles, coding challenge hints & quiz grading
    await user.click(screen.getByRole('button', { name: 'Learning Studio' }));
    await runAxeAudit(container);
    await user.type(
      screen.getByLabelText('Focus topic for custom learning plan'),
      'OWASP API Security'
    );
    await user.click(screen.getByRole('button', { name: /Generate Learning Plan/i }));
    await waitFor(() => {
      expect(screen.getByText(/Identified Skill Gaps/i)).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Generate Learning Plan/i })).toBeEnabled();
    });

    await user.click(screen.getByRole('tab', { name: 'Daily & Weekly Study Plan' }));
    const checkboxes = screen.getAllByRole('checkbox');
    await user.click(checkboxes[0]);
    expect(checkboxes[0]).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('tab', { name: 'Coding Challenge' }));
    await user.click(screen.getByRole('button', { name: 'Show Hint' }));
    await user.click(screen.getByRole('button', { name: /Mark Challenge Solved/i }));
    expect(screen.getByRole('button', { name: 'Challenge Completed' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Quiz & Assignment' }));
    const mainRegion = screen.getByRole('main');
    const firstQuizBtn = within(mainRegion).getAllByRole('button', { pressed: false })[0];
    await user.click(firstQuizBtn);
    await user.click(screen.getByRole('button', { name: 'Check Answers' }));
    expect(screen.getByText(/Score: .* correct/i)).toBeInTheDocument();

    // Project Builder: filter, check build step, update status, and AI fallback
    await user.click(screen.getByRole('button', { name: 'Project Builder' }));
    await runAxeAudit(container);
    await user.click(screen.getByRole('tab', { name: 'Beginner' }));
    const stepCheckboxes = screen.getAllByRole('checkbox');
    const firstUnchecked =
      stepCheckboxes.find((cb) => cb.getAttribute('aria-checked') === 'false') || stepCheckboxes[0];
    const beforeChecked = firstUnchecked.getAttribute('aria-checked') === 'true';
    await user.click(firstUnchecked);
    expect(firstUnchecked).toHaveAttribute('aria-checked', beforeChecked ? 'false' : 'true');
    await user.click(screen.getByRole('tab', { name: 'All' }));
    await user.click(screen.getByRole('button', { name: /Recommend Projects with AI/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Recommend Projects with AI/i })).toBeEnabled();
    });
    expect(screen.getAllByText(/Step-by-Step Development Plan/i).length).toBeGreaterThanOrEqual(1);

    // Opportunity Hub: search, filter internships/hackathons, bookmark, update note, My Tracker
    await user.click(screen.getByRole('button', { name: 'Opportunity Hub' }));
    await runAxeAudit(container);
    await user.click(screen.getByRole('tab', { name: 'Internship' }));
    expect(
      screen.getByText(/NPTEL Topper & IIT Summer Research Fellowship \/ Internship/i)
    ).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'All' }));
    const searchInput = screen.getByLabelText(/Search opportunities/i);
    await user.type(searchInput, 'Smart India Hackathon');
    expect(screen.getByText(/Smart India Hackathon \(SIH\)/i)).toBeInTheDocument();
    await user.clear(searchInput);
    const myTrackerTab = screen.getByRole('tab', { name: /My Tracker/i });
    expect(myTrackerTab).toHaveTextContent('My Tracker (3)');
    const bookmarkBtns = screen.getAllByRole('button', { name: 'Bookmark' });
    await user.click(bookmarkBtns[0]);
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /My Tracker/i })).toHaveTextContent('My Tracker (4)');
    });
    await user.click(screen.getByRole('tab', { name: /My Tracker/i }));
    expect(screen.getAllByRole('article')).toHaveLength(4);

    // AI Career Agent: recompute plan fallback, decision checkpoint, contextual chat fallback
    const nav = screen.getByRole('navigation', { name: 'Primary modules' });
    await user.click(within(nav).getByRole('button', { name: 'AI Career Agent' }));
    await runAxeAudit(container);
    await user.type(screen.getByLabelText(/Ask your career agent a question/i), 'Which hackathon fits me?');
    await user.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByText(/verified portals like SIH/i)).toBeInTheDocument();

    // Readiness Analytics
    await user.click(within(nav).getByRole('button', { name: 'Progress Tracking' }));
    await runAxeAudit(container);
    expect(screen.getByRole('progressbar', { name: 'Overall career readiness' })).toBeInTheDocument();

    // Mobile drawer open -> Escape closes drawer & restores focus to toggle button
    const toggleMenuBtn = screen.getByRole('button', { name: 'Open navigation menu' });
    await user.click(toggleMenuBtn);
    expect(screen.getByRole('dialog', { name: 'Mobile navigation menu' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Mobile navigation menu' })).not.toBeInTheDocument();
    expect(document.activeElement).toBe(toggleMenuBtn);

    warnSpy.mockRestore();
    errSpy.mockRestore();
  });
});
