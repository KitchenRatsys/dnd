const paths: Record<string, string> = {
  chars: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  look: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  src: '<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
  dm: '<path d="M4 4h16v12H4z"/><path d="M8 20h8M12 16v4M8 8h3M8 11h6"/>',
  more: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  die: '<path d="m12 2 9 5v10l-9 5-9-5V7z"/><path d="m12 2v20M3 7l18 10M21 7 3 17"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
};

export function Icon({ name, className = 'ico' }: { name: keyof typeof paths | string; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: paths[name] ?? '' }} />;
}
