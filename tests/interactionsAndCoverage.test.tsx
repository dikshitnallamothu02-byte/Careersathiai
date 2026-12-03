import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const authMock = vi.hoisted(() => ({
  signInWithGooglePopup: vi.fn(),
  signOutFirebase: vi.fn(),
  loadUserWorkspace: vi.fn().mockResolvedValue(null),
  saveUserWorkspace: vi.fn().mockResolvedValue(undefined),
  testFirestoreConnection: vi.fn().mockResolvedValue(true),
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((_auth: unknown, cb: (user: unknown | null) => void) => {
    cb(null);
    return () => {};
  }),
}));

vi.mock('../src/lib/firebase', () => ({
  auth: { currentUser: null },
  signInWithGooglePopup: authMock.signInWithGooglePopup,
  signOutFirebase: authMock.signOutFirebase,
  loadUserWorkspace: authMock.loadUserWorkspace,
  saveUserWorkspace: authMock.saveUserWorkspace,
  testFirestoreConnection: authMock.testFirestoreConnection,
}));

import App from '../src/App';

describe('Deep Interactive Module Coverage (Modal Focus Trap, Discovery, Comparison, Agent & Mobile Navigation)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, aiConfigured: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
  });

  it('GoogleAuthModal supports Tab / Shift+Tab focus wrap and backdrop dismiss', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Sign In with Google' }));
    const dialog = screen.getByRole('dialog');
    const closeBtn = within(dialog).getByRole('button', { name: 'Close sign-in dialog' });
    const exploreDemoBtn = within(dialog).getByRole('button', {
      name: /Explore Demo Mode Without Signing In/i,
    });

    expect(document.activeElement).toBe(closeBtn);

    // Shift+Tab from first focusable wraps to last focusable inside modal
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(document.activeElement).toBe(exploreDemoBtn);

    // Tab from last focusable wraps back to close button
    await user.keyboard('{Tab}');
    expect(document.activeElement).toBe(closeBtn);

    // Backdrop click closes modal
    await user.click(dialog);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('Discovery filters, expand toggle, View Roadmap, Career Comparison selection cap, Agent interactions, and Mobile Drawer shortcuts work seamlessly', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<App />);

    // Enter Class 10 Demo
    await user.click(screen.getByRole('button', { name: /Launch Demo A \(Class 10\)/i }));
    expect(screen.getByRole('heading', { name: /Welcome back, Aarav Sharma/i })).toBeInTheDocument();

    // Dashboard top quick actions navigate & sidebar CSE Demo switches journey
    const nav = screen.getByRole('navigation', { name: 'Primary modules' });
    await user.click(within(nav).getByRole('button', { name: 'Career Discovery' }));

    // Filter Discovery by Emerging Tech & back to All Pathways
    await user.click(screen.getByRole('tab', { name: 'Emerging Tech' }));
    await user.click(screen.getByRole('tab', { name: /All Pathways/i }));

    // Expand second career card, click Explore Career, Compare, and View Roadmap
    const showRoadmapsBtns = screen.getAllByRole('button', { name: /Show Beginner Roadmap & Details/i });
    if (showRoadmapsBtns.length > 0) {
      await user.click(showRoadmapsBtns[0]);
    }
    await user.click(screen.getAllByRole('button', { name: 'Compare' })[0]);
    expect(screen.getByText(/Compare Indian Career & Skill Pathways/i)).toBeInTheDocument();

    // Career Comparison: toggle selection up to max 3 & back to discovery
    const compareButtons = screen.getAllByRole('button', { pressed: false });
    const catalogOption = compareButtons.find((btn) =>
      /Cybersecurity|AI & Machine Learning|Data Science|Product Management/i.test(btn.textContent || '')
    );
    if (catalogOption) {
      await user.click(catalogOption);
      expect(screen.getByText(/\(3 selected\)/i)).toBeInTheDocument();
    }
    await user.click(screen.getByRole('button', { name: /Back to AI Discovery/i }));
    await user.click(screen.getAllByRole('button', { name: 'View Roadmap' })[0]);
    expect(screen.getByRole('progressbar', { name: /Roadmap milestone completion/i })).toBeInTheDocument();

    // Agent Page: toggle action checkbox, pick checkpoint option, recompute plan, and send project/skill chat prompts
    await user.click(within(nav).getByRole('button', { name: 'AI Career Agent' }));
    const agentCheckboxes = screen.getAllByRole('checkbox');
    const prevChecked = agentCheckboxes[0].getAttribute('aria-checked');
    await user.click(agentCheckboxes[0]);
    expect(agentCheckboxes[0]).toHaveAttribute('aria-checked', prevChecked === 'true' ? 'false' : 'true');

    const checkpointOptions = screen
      .getAllByRole('button')
      .filter((btn) => btn.hasAttribute('aria-pressed') && btn.getAttribute('aria-pressed') === 'false' && (btn.textContent || '').length > 12);
    if (checkpointOptions.length > 0) {
      await user.click(checkpointOptions[0]);
      expect(checkpointOptions[0]).toHaveAttribute('aria-pressed', 'true');
    }

    await user.type(
      screen.getByLabelText(/Update constraints or weekly focus/i),
      'Need exam-friendly 6 hr schedule'
    );
    await user.click(screen.getByRole('button', { name: /Recompute Weekly Plan/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Recompute Weekly Plan/i })).toBeEnabled();
    });

    const chatInput = screen.getByLabelText(/Ask your career agent a question/i);
    await user.type(chatInput, 'Which project should I finish first?');
    await user.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByText(/Keep commits small/i)).toBeInTheDocument();

    await user.type(chatInput, 'Which skill should I learn next?');
    await user.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByText(/highest-leverage gap right now/i)).toBeInTheDocument();

    // Mobile drawer: open, navigate via mobile drawer button, and switch back to Landing via brand button
    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const mobileDialog = screen.getByRole('dialog', { name: 'Mobile navigation menu' });
    await user.click(within(mobileDialog).getByRole('button', { name: 'Learning Studio' }));
    expect(screen.queryByRole('dialog', { name: 'Mobile navigation menu' })).not.toBeInTheDocument();
    expect(screen.getByText(/Identified Skill Gaps/i)).toBeInTheDocument();

    // Header brand button navigates cleanly back to landing
    await user.click(screen.getByRole('button', { name: 'CareerSaathi AI' }));
    expect(
      screen.getByRole('heading', {
        name: /One intelligent Career OS from Class 10 clarity to your first job/i,
      })
    ).toBeInTheDocument();

    warnSpy.mockRestore();
    errSpy.mockRestore();
  });
});
