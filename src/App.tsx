import { useEffect } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Icon } from './components/Icon';
import { ConfirmHost, Toaster } from './components/ui';
import { applyTheme, useSettings } from './store/settings';
import { loadAll } from './store/data';
import { SettingsScreen } from './screens/Settings';
import { Placeholder } from './screens/Placeholder';
import { Lookup } from './screens/lookup/Lookup';
import { Detail } from './screens/lookup/Detail';
import { Sources } from './screens/Sources';
import { CharacterList } from './screens/characters/List';
import { NewCharacter } from './screens/characters/New';
import { Wizard } from './screens/characters/Wizard';
import { CharacterSheet } from './screens/characters/Sheet';
import { LevelUp } from './screens/characters/LevelUp';
import { AddToCharacter } from './screens/lookup/AddTo';
import { RollHost } from './components/RollHost';
import { useContent } from './content/registry';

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
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  const theme = useSettings((s) => s.theme);
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  useEffect(() => {
    loadAll();
    useContent.getState().load();
  }, []);
  return (
    <HashRouter>
      <ScrollTop />
      <div className="app">
        <main className="main">
          <Routes>
            <Route path="/" element={<Navigate to="/characters" replace />} />
            <Route path="/characters" element={<CharacterList />} />
            <Route path="/characters/new" element={<NewCharacter />} />
            <Route path="/characters/:id" element={<CharacterSheet />} />
            <Route path="/characters/:id/wizard" element={<Wizard />} />
            <Route path="/characters/:id/levelup" element={<LevelUp />} />
            <Route path="/characters/:id/play" element={<Placeholder title="Play mode" note="Play mode arrives in the next milestone." />} />
            <Route path="/lookup" element={<Lookup />} />
            <Route path="/lookup/:packId/:kind/:id" element={<Detail actions={(e) => <div className="row wrap" style={{ marginBottom: 10 }}><AddToCharacter e={e} /></div>} />} />
            <Route path="/sources" element={<Sources />} />
            <Route path="/dm/*" element={<Placeholder title="DM" note="Encounters arrive in a later milestone." />} />
            <Route path="/settings" element={<SettingsScreen />} />
            <Route path="*" element={<Navigate to="/characters" replace />} />
          </Routes>
        </main>
        <Nav />
      </div>
      <Toaster />
      <ConfirmHost />
      <RollHost />
    </HashRouter>
  );
}
