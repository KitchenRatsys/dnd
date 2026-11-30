import type { Character } from '../types';
import { initials } from '../rules/factory';

export function Avatar({ c, large, onClick }: { c: Pick<Character, 'name' | 'color' | 'portrait'>; large?: boolean; onClick?: () => void }) {
  const inner = c.portrait ? <img src={c.portrait} alt="" /> : initials(c.name);
  const cls = `av ${large ? 'lg' : ''}`;
  return onClick
    ? <button className={cls} style={{ background: c.color }} onClick={onClick} aria-label="Change portrait">{inner}</button>
    : <span className={cls} style={{ background: c.color }} aria-hidden="true">{inner}</span>;
}
