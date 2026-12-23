import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { OnBack, runBackHandler, stepsBack } from './back';

describe('stepsBack', () => {
  it('goes to the page before', () => {
    expect(stepsBack(['/characters', '/characters/c_1', '/characters/c_1/play'], 2)).toBe(1);
  });
  it('skips repeats of the current page', () => {
    expect(stepsBack(['/lookup', '/characters', '/characters'], 2)).toBe(2);
  });
  it('is 0 on the first page', () => {
    expect(stepsBack(['/characters'], 0)).toBe(0);
    expect(stepsBack(['/characters', '/characters'], 1)).toBe(0);
  });
});

describe('OnBack', () => {
  it('runs the newest handler with its latest function, then none once closed', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const root = createRoot(document.createElement('div'));
    const step = vi.fn();
    const stale = vi.fn();
    const sheet = vi.fn();
    const show = (...runs: (() => void)[]) => act(() => root.render(runs.map((run, key) => createElement(OnBack, { key, run }))));
    show(step);
    show(step, stale);
    show(step, sheet);
    expect(runBackHandler()).toBe(true);
    expect(sheet).toHaveBeenCalledOnce();
    expect(stale).not.toHaveBeenCalled();
    expect(step).not.toHaveBeenCalled();
    show(step);
    runBackHandler();
    expect(step).toHaveBeenCalledOnce();
    show();
    expect(runBackHandler()).toBe(false);
  });
});
