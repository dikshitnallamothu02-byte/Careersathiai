import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { LandingPage } from './pages/LandingPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { DiscoveryPage } from './pages/DiscoveryPage';
import { CareerComparisonPage } from './pages/CareerComparisonPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { LearningStudioPage } from './pages/LearningStudioPage';
import { ProjectLabPage } from './pages/ProjectLabPage';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { AgentPage } from './pages/AgentPage';
import { ProgressPage } from './pages/ProgressPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';

function ActiveView() {
  const { route } = useWorkspace();

  if (route === 'landing') {
    return <LandingPage />;
  }

  if (route === 'onboarding') {
    return <OnboardingPage />;
  }

  return (
    <AppShell>
      {route === 'dashboard' && <DashboardPage />}
      {route === 'discovery' && <DiscoveryPage />}
      {route === 'comparison' && <CareerComparisonPage />}
      {route === 'roadmap' && <RoadmapPage />}
      {route === 'learning' && <LearningStudioPage />}
      {route === 'projects' && <ProjectLabPage />}
      {route === 'opportunities' && <OpportunitiesPage />}
      {route === 'agent' && <AgentPage />}
      {route === 'progress' && <ProgressPage />}
      {route === 'profile' && <ProfilePage />}
      {route === 'settings' && <SettingsPage />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <ActiveView />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}
