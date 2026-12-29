import React, { useEffect, useState } from 'react';
import { AdminModule } from './components/AdminModule';
import { ChemicalsModule } from './components/ChemicalsModule';
import { ContractorInviteRegisterView } from './components/ContractorInviteRegisterView';
import { ContractorModule } from './components/ContractorModule';
import { Layout, NavSection } from './components/Layout';
import { LoginView } from './components/LoginView';
import { OverviewDashboard } from './components/OverviewDashboard';
import { PermitsModule } from './components/PermitsModule';
import { VigilanciaModule } from './components/VigilanciaModule';
import { AppProvider, useApp } from './context/AppContext';
import { SystemRole } from './types';

function readInviteTokenFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const val = new URLSearchParams(window.location.search).get('registro');
  return val ? val.trim() : null;
}

function AppShell() {
  const { isAuthenticated, session, activePermissions } = useApp();
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [inviteToken, setInviteToken] = useState<string | null>(() => readInviteTokenFromUrl());

  useEffect(() => {
    const onPopState = () => {
      setInviteToken(readInviteTokenFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Land each role on its most relevant starting section upon login
  useEffect(() => {
    if (!isAuthenticated) return;
    if (
      session.rol === SystemRole.VIGILANCIA &&
      activePermissions.accesoVigilancia &&
      !activePermissions.accesoPermisos
    ) {
      setActiveNav('vigilancia');
    } else if (
      (session.rol === SystemRole.VALIDADOR_1 || session.rol === SystemRole.VALIDADOR_2) &&
      activePermissions.accesoContratistas
    ) {
      setActiveNav('contractors');
    } else {
      setActiveNav('overview');
    }
    setFocusedId(null);
  }, [isAuthenticated, session.userId, session.rol]);

  // Redirect back to overview if an admin removes access to the active section
  useEffect(() => {
    if (!isAuthenticated) return;
    if (activeNav === 'contractors' && !activePermissions.accesoContratistas) {
      setActiveNav('overview');
    } else if (activeNav === 'permits' && !activePermissions.accesoPermisos) {
      setActiveNav('overview');
    } else if (activeNav === 'chemicals' && !activePermissions.accesoQuimicos) {
      setActiveNav('overview');
    } else if (activeNav === 'vigilancia' && !activePermissions.accesoVigilancia) {
      setActiveNav('overview');
    } else if (activeNav === 'admin' && !activePermissions.accesoConfiguracion) {
      setActiveNav('overview');
    }
  }, [isAuthenticated, activeNav, activePermissions]);

  const openInviteToken = (token: string) => {
    const clean = token.trim();
    if (!clean) return;
    const url = new URL(window.location.href);
    url.searchParams.set('registro', clean);
    window.history.pushState({}, '', url.toString());
    setInviteToken(clean);
  };

  const clearInviteToken = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('registro');
    window.history.replaceState({}, '', url.pathname + url.search);
    setInviteToken(null);
  };

  const handleNavigate = (nav: NavSection, refId?: string) => {
    setActiveNav(nav);
    setFocusedId(refId || null);
  };

  if (inviteToken) {
    return (
      <ContractorInviteRegisterView
        token={inviteToken}
        onCancel={clearInviteToken}
        onRegistered={() => {
          clearInviteToken();
          setActiveNav('contractors');
        }}
      />
    );
  }

  if (!isAuthenticated) {
    return <LoginView onOpenInviteToken={openInviteToken} />;
  }

  return (
    <Layout activeNav={activeNav} onSelectNav={handleNavigate}>
      {activeNav === 'overview' && <OverviewDashboard onNavigate={handleNavigate} />}

      {activeNav === 'contractors' && (
        <ContractorModule
          focusedContractorId={focusedId}
          onClearFocus={() => setFocusedId(null)}
          onNavigateToPermits={() => handleNavigate('permits')}
          onOpenInviteToken={openInviteToken}
        />
      )}

      {activeNav === 'permits' && (
        <PermitsModule
          focusedPermitId={focusedId}
          onClearFocus={() => setFocusedId(null)}
          onGoToContractor={() => handleNavigate('contractors')}
        />
      )}

      {activeNav === 'chemicals' && (
        <ChemicalsModule
          focusedChemicalId={focusedId}
          onClearFocus={() => setFocusedId(null)}
        />
      )}

      {activeNav === 'vigilancia' && <VigilanciaModule />}

      {activeNav === 'admin' && <AdminModule />}
    </Layout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
