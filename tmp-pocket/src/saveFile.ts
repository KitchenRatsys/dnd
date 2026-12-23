import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export async function shareOnPhone(fileName: string, text: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;

  const file = await Filesystem.writeFile({
    path: fileName,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  try {
    await Share.share({ files: [file.uri] });
  } catch {
    // Closing the share sheet without choosing anything also ends up here.
  }
  return true;
}
