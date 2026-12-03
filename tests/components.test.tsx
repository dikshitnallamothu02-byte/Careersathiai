import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((_auth: unknown, cb: (user: unknown | null) => void) => {
    cb(null);
    return () => {};
  }),
}));

vi.mock('../src/lib/firebase', () => ({
  auth: { currentUser: null },
  signInWithGooglePopup: vi.fn(),
  signOutFirebase: vi.fn(),
  loadUserWorkspace: vi.fn().mockResolvedValue(null),
  saveUserWorkspace: vi.fn().mockResolvedValue(undefined),
  testFirestoreConnection: vi.fn().mockResolvedValue(true),
}));

import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { ResilientImage } from '../src/components/ResilientImage';
import { WorkspaceProvider, useWorkspace } from '../src/context/WorkspaceContext';
import { OpportunitiesPage } from '../src/pages/OpportunitiesPage';
import { SettingsPage } from '../src/pages/SettingsPage';

function Bomb({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Synthetic render explosion');
  }
  return <p>Healthy child rendered</p>;
}

describe('Core UI Components & Recovery', () => {
  it('ErrorBoundary renders recovery UI on child render crash', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Bomb shouldThrow />
      </ErrorBoundary>
    );
    expect(screen.getByText('Workspace Recovery Notice')).toBeInTheDocument();
    expect(screen.getByText('Synthetic render explosion')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reload CareerSaathi AI/i })).toBeInTheDocument();
    errSpy.mockRestore();
  });

  it('ResilientImage switches from <img> to accessible fallback on empty src or image error', () => {
    const { rerender } = render(
      <ResilientImage src="https://example.com/avatar.jpg" alt="Student avatar" fallbackLabel="Aarav" />
    );
    const img = screen.getByRole('img', { name: 'Student avatar' });
    expect(img.tagName).toBe('IMG');
    fireEvent.error(img);
    expect(screen.getByText('Aarav')).toBeInTheDocument();

    rerender(<ResilientImage src="" alt="Empty avatar" fallbackLabel="Fallback Label" />);
    expect(screen.getByText('Fallback Label')).toBeInTheDocument();
  });

  it('OpportunitiesPage supports bookmarking, status update, personal note saving, untracking, and empty search state', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, aiConfigured: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const user = userEvent.setup();
    render(
      <WorkspaceProvider>
        <OpportunitiesPage />
      </WorkspaceProvider>
    );

    const initialTracker = screen.getByRole('tab', { name: /My Tracker/i });
    expect(initialTracker).toHaveTextContent('My Tracker (2)');

    const bookmarkButtons = screen.getAllByRole('button', { name: 'Bookmark' });
    await user.click(bookmarkButtons[0]);
    expect(screen.getByRole('tab', { name: /My Tracker/i })).toHaveTextContent('My Tracker (3)');

    // Update status and save note on first tracked opportunity
    const statusSelects = screen.getAllByLabelText(/Application status for/i);
    await user.selectOptions(statusSelects[0], 'applied');
    expect(statusSelects[0]).toHaveValue('applied');

    const noteInputs = screen.getAllByLabelText(/Personal notes for/i);
    await user.clear(noteInputs[0]);
    await user.type(noteInputs[0], 'Submitted application ID #99');
    await user.click(screen.getAllByRole('button', { name: 'Save Note' })[0]);

    // Untrack one opportunity
    const removeButtons = screen.getAllByRole('button', { name: /from tracker/i });
    await user.click(removeButtons[0]);
    expect(screen.getByRole('tab', { name: /My Tracker/i })).toHaveTextContent('My Tracker (2)');

    // Search with no match shows friendly empty state
    await user.type(screen.getByLabelText(/Search opportunities/i), 'ZzzNonExistentOpp123');
    expect(screen.getByText('No matching opportunities')).toBeInTheDocument();
  });

  it('SettingsPage switches demos and resets local workspace cleanly', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, aiConfigured: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    function Harness() {
      const { workspace } = useWorkspace();
      return (
        <div>
          <div data-testid="active-profile">{workspace.assessment.displayName}</div>
          <SettingsPage />
        </div>
      );
    }

    const user = userEvent.setup();
    render(
      <WorkspaceProvider>
        <Harness />
      </WorkspaceProvider>
    );

    expect(screen.getByTestId('active-profile')).toHaveTextContent('Aarav Sharma');
    await user.click(screen.getByRole('button', { name: /Load B\.Tech CSE Demo/i }));
    expect(screen.getByTestId('active-profile')).toHaveTextContent('Ananya Iyer');
    await user.click(screen.getByRole('button', { name: /Reset Local State/i }));
    expect(screen.getByTestId('active-profile')).toHaveTextContent('Aarav Sharma');
  });
});
