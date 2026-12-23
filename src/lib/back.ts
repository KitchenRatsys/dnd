import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const HOME = '/characters';

/** Page paths by position in the browser history. Empty for pages opened before a reload. */
const paths: string[] = [];
const position = (): number => window.history.state?.idx ?? 0;

/**
 * How many history entries to step back to reach a different page, or 0 if there is none.
 * Skips repeats of the current page, which would look like the button did nothing.
 */
export function stepsBack(visited: string[], at: number): number {
  for (let i = at - 1; i >= 0; i--) if (visited[i] !== visited[at]) return at - i;
  return 0;
}

/** Steps back to `path` if it is the page the player came from, otherwise 0. */
export function stepsBackTo(path: string): number {
  const at = position();
  const n = stepsBack(paths, at);
  return n && paths[at - n] === path ? n : 0;
}

type Handler = { current: () => void };
const handlers: Handler[] = [];

/** While mounted, the Android back button runs this instead of leaving the page. The newest one wins. */
export function OnBack({ run }: { run: () => void }) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    handlers.push(latest);
    return () => {
      handlers.splice(handlers.indexOf(latest), 1);
    };
  }, []);
  return null;
}

/** Runs the newest OnBack handler. Returns false if there is none. */
export function runBackHandler(): boolean {
  const top = handlers.at(-1);
  top?.current();
  return !!top;
}

/** Tracks visited pages and connects the Android back button. Mount once, inside the router. */
export function BackButton() {
  const { pathname, key } = useLocation();
  const nav = useNavigate();
  const go = useRef(() => {});
  useEffect(() => {
    paths[position()] = pathname;
  }, [pathname, key]);
  useEffect(() => {
    go.current = () => {
      if (runBackHandler()) return;
      const n = stepsBack(paths, position());
      if (n) nav(-n);
      else if (pathname !== HOME) nav(HOME, { replace: true });
      else void NativeApp.minimizeApp();
    };
  });
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return;
    const listener = NativeApp.addListener('backButton', () => go.current());
    return () => void listener.then((l) => l.remove());
  }, []);
  return null;
}
