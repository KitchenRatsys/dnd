import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({ on: true, writeFile: vi.fn(), share: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native.on } }));
vi.mock('@capacitor/filesystem', () => ({ Directory: { Cache: 'CACHE' }, Encoding: { UTF8: 'utf8' }, Filesystem: { writeFile: native.writeFile } }));
vi.mock('@capacitor/share', () => ({ Share: { share: native.share } }));

import { downloadJson } from './files';

describe('downloadJson', () => {
  beforeEach(() => {
    native.on = true;
    native.writeFile.mockReset().mockResolvedValue({ uri: 'file:///cache/pip.json' });
    native.share.mockReset().mockResolvedValue({});
  });

  it('shares a file inside the Android app', async () => {
    expect(await downloadJson('pip.json', { name: 'Pip' })).toBe(true);
    expect(native.writeFile.mock.calls[0][0]).toMatchObject({ path: 'pip.json', directory: 'CACHE' });
    expect(JSON.parse(native.writeFile.mock.calls[0][0].data)).toEqual({ name: 'Pip' });
    expect(native.share).toHaveBeenCalledWith({ files: ['file:///cache/pip.json'] });
  });

  it('reports a closed share sheet as not exported', async () => {
    native.share.mockRejectedValue(new Error('Share canceled'));
    expect(await downloadJson('pip.json', {})).toBe(false);
  });

  it('passes on real failures', async () => {
    native.writeFile.mockRejectedValue(new Error('No space left'));
    await expect(downloadJson('pip.json', {})).rejects.toThrow('No space left');
  });

  it('downloads in a browser', async () => {
    native.on = false;
    URL.createObjectURL = vi.fn(() => 'blob:x');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await downloadJson('pip.json', {})).toBe(true);
    expect(click).toHaveBeenCalled();
    expect(native.share).not.toHaveBeenCalled();
  });
});
