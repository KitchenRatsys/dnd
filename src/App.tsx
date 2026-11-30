import { useEffect } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Icon } from './components/Icon';
import { ConfirmHost, Toaster } from './components/ui';
import { applyTheme, useSettings } from './store/settings';
import { loadAll } from './store/data';
import { SettingsScreen } from './screens/Settings';
import { Placeholder } from './screens/Placeholder';

function Nav() {
  const dm = useSettings((s) => s.dmTools);
  const tabs: [string, string, string][] = [
    ['/characters', 'chars', 'Characters'],
    ['/lookup', 'look', 'Lookup'],
    ...(dm ? ([['/dm', 'dm', 'DM']] as [string, string, string][]) : []),
    ['/sources', 'src', 'Sources'],
    ['/settings', 'more', 'Settings'],
  ];
  return (
    <nav className="nav" aria-label="Main">
      {tabs.map(([to, icon, label]) => (
        <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'on' : '')}>
          <Icon name={icon} className="ico" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => window.scrollTo(0, 0), [pathname]);
  return null;
}

export function App() {
  const theme = useSettings((s) => s.theme);
  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => {
    loadAll();
  }, []);
  return (
    <HashRouter>
      <ScrollTop />
      <div className="app">
        <main className="main">
          <Routes>
            <Route path="/" element={<Navigate to="/characters" replace />} />
            <Route path="/characters/*" element={<Placeholder title="Characters" note="Character list, wizard and sheet arrive in a later milestone." />} />
            <Route path="/lookup/*" element={<Placeholder title="Lookup" note="SRD lookup arrives in the next milestone." />} />
            <Route path="/sources" element={<Placeholder title="Sources" note="Source packs arrive in the next milestone." />} />
            <Route path="/dm/*" element={<Placeholder title="DM" note="Encounters arrive in a later milestone." />} />
            <Route path="/settings" element={<SettingsScreen />} />
            <Route path="*" element={<Navigate to="/characters" replace />} />
          </Routes>
        </main>
        <Nav />
      </div>
      <Toaster />
      <ConfirmHost />
    </HashRouter>
  );
}
