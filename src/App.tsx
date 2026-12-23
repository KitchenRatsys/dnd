import { useEffect } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Icon } from './components/Icon';
import { ConfirmHost, Toaster } from './components/ui';
import { applyTheme, useSettings } from './store/settings';
import { BackButton } from './lib/back';
import { loadAll } from './store/data';
import { SettingsScreen } from './screens/Settings';
import { Placeholder } from './screens/Placeholder';
import { LookupHome, LookupCategory } from './screens/lookup/Lookup';
import { Detail } from './screens/lookup/Detail';
import { Sources } from './screens/Sources';
import { CharacterList } from './screens/characters/List';
import { NewCharacter } from './screens/characters/New';
import { Wizard } from './screens/characters/Wizard';
import { CharacterSheet } from './screens/characters/Sheet';
import { LevelUp } from './screens/characters/LevelUp';
import { AddToCharacter } from './screens/lookup/AddTo';
import { AddToEncounter } from './screens/lookup/AddToEncounter';
import { DmHome } from './screens/dm/DmHome';
import { EncounterScreen } from './screens/dm/EncounterScreen';
import { RollHost } from './components/RollHost';
import { useContent } from './content/registry';
import { useLastCharacter } from './store/nav';
import { Play } from './screens/play/Play';

function Nav() {
  const dm = useSettings((s) => s.dmTools);
  const last = useLastCharacter((s) => s.path);
  const tabs: [string, string, string][] = [
    [last ?? '/characters', 'chars', 'Characters'],
    ['/lookup', 'look', 'Lookup'],
    ...(dm ? ([['/dm', 'dm', 'DM']] as [string, string, string][]) : []),
    ['/sources', 'src', 'Sources'],
    ['/settings', 'more', 'Settings'],
  ];
  const { pathname } = useLocation();
  return (
    <nav className="nav" aria-label="Main">
      {tabs.map(([to, icon, label]) => (
        <NavLink key={label} to={to} className={({ isActive }) => (isActive || (icon === 'chars' && pathname.startsWith('/characters')) ? 'on' : '')}>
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
    const m = /^\/characters\/(c_[^/]+)(\/play)?$/.exec(pathname);
    if (m) useLastCharacter.getState().set(pathname);
    else if (pathname === '/characters' || pathname === '/characters/new') useLastCharacter.getState().set(null);
  }, [pathname]);
  return null;
}

export function App() {
  const theme = useSettings((s) => s.theme);
  const dm = useSettings((s) => s.dmTools);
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
      <BackButton />
      <div className="app">
        <main className="main">
          <Routes>
            <Route path="/" element={<Navigate to="/characters" replace />} />
            <Route path="/characters" element={<CharacterList />} />
            <Route path="/characters/new" element={<NewCharacter />} />
            <Route path="/characters/:id" element={<CharacterSheet />} />
            <Route path="/characters/:id/wizard" element={<Wizard />} />
            <Route path="/characters/:id/levelup" element={<LevelUp />} />
            <Route path="/characters/:id/play" element={<Play />} />
            <Route path="/lookup" element={<LookupHome />} />
            <Route path="/lookup/c/:cat" element={<LookupCategory />} />
            <Route path="/lookup/:packId/:kind/:id" element={<Detail actions={(e) => <div className="row wrap" style={{ marginBottom: 10 }}><AddToCharacter e={e} /><AddToEncounter e={e} /></div>} />} />
            <Route path="/sources" element={<Sources />} />
            <Route path="/dm" element={dm ? <DmHome /> : <Placeholder title="DM" note="Turn on DM tools in Settings to plan and run encounters." />} />
            <Route path="/dm/:id" element={<EncounterScreen />} />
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
