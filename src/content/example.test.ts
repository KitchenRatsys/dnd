import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { validatePack } from './validate';

it('example pack and the SRD validate cleanly', () => {
  for (const f of ['docs/examples/frost-isles.json']) {
    const { pack, report } = validatePack(JSON.parse(readFileSync(f, 'utf8')));
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(pack).not.toBeNull();
  }
  const srd = JSON.parse(readFileSync('public/srd-5.1.json', 'utf8'));
  const { report } = validatePack({ ...srd, id: 'srd-copy' });
  expect(report.warnings).toEqual([]);
});
