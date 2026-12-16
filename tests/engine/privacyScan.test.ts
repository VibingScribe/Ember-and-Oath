/** Proves the privacy scan catches secrets. Samples are joined at run time so this file stays clean. */
import { expect, test } from 'vitest';
import { scanText } from '../../scripts/privacy-scan.ts';

test.each([
  ['an email address', ['someone', 'mail.test'].join('@')],
  ['a GitHub token', `ghp_${'a1'.repeat(18)}`],
  ['a private key', `-----BEGIN ${'PRIVATE KEY'}-----`],
  ['an assigned key', `apiKey: "${'x9'.repeat(8)}"`],
  ['a Windows folder', ['C:', 'Users', 'someone'].join('\\')],
  ['a Mac folder', ['', 'Users', 'someone'].join('/')],
])('catches %s', (_name, sample) => expect(scanText('file.ts', sample)).toHaveLength(1));

test('catches private files by name', () => {
  for (const name of ['.env', '.env.local', 'keys/app.pem', 'ember-backup-1.json']) {
    expect(scanText(name, ''), name).toHaveLength(1);
  }
});

test('allows ordinary text and no-reply addresses', () => {
  expect(scanText('a.md', 'Save 1@2x icons. 123+me@users.noreply.github.com')).toEqual([]);
});
