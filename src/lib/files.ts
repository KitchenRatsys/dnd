import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * Save a JSON value as a file. Browsers download it. The installed Android app has no downloads,
 * so there it goes to the share sheet. Resolves false if the player closes the share sheet.
 */
export async function downloadJson(filename: string, value: unknown): Promise<boolean> {
  const text = JSON.stringify(value, null, 2);
  if (Capacitor.isNativePlatform()) return shareFile(filename, text);
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

async function shareFile(filename: string, text: string): Promise<boolean> {
  // Only the cache folder is shared with other apps by default.
  const { uri } = await Filesystem.writeFile({ path: filename, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  try {
    await Share.share({ files: [uri] });
    return true;
  } catch (e) {
    if (e instanceof Error && /cancell?ed/i.test(e.message)) return false;
    throw e;
  }
}

/** Open a file picker and resolve with the chosen file, or null if cancelled. */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

export async function pickJson(): Promise<unknown | null> {
  const file = await pickFile('application/json,.json');
  if (!file) return null;
  const text = await file.text();
  return JSON.parse(text);
}

/** Read an image file, scale it down and return a data URL (keeps IndexedDB small). */
export async function pickImage(maxSize = 512): Promise<string | null> {
  const file = await pickFile('image/*');
  if (!file) return null;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'file';
}
