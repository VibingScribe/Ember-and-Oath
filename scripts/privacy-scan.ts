/**
 * Privacy scan for this public repository.
 * Looks for keys, email addresses, personal folder paths and private files in
 * everything Git would publish. Runs before each commit (.githooks/pre-commit)
 * and again on GitHub before each publish. It prints where a problem is, but
 * never the matching text, so the report itself cannot leak a secret.
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export interface Problem {
  file: string;
  line: number;
  reason: string;
}

/** Addresses that identify nobody: GitHub's no-reply forms and documentation examples. */
const SAFE_EMAIL = /(@(users\.noreply\.github\.com|example\.(com|org))|^noreply@github\.com)$/i;

/** npm generates this file, and it can quote the public contact details of library authors. */
const GENERATED_PACKAGE_LIST = 'package-lock.json';

const SECRET_PATTERNS: [RegExp, string][] = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/, 'GitHub token'],
  [/\b(AKIA|ASIA)[A-Z0-9]{16}\b/, 'Amazon key'],
  [/\bAIza[A-Za-z0-9_-]{30,}/, 'Google key'],
  [/\bsk-[A-Za-z0-9_-]{20,}/, 'AI service key'],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/, 'Slack token'],
  [/\bnpm_[A-Za-z0-9]{30,}/, 'npm token'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}/, 'login token'],
  [/(password|passwd|secret|api[_-]?key|access[_-]?token)["']?\s*[:=]\s*["'][^"'\s]{8,}["']/i, 'password or key'],
  [/[A-Za-z]:[\\/]+Users[\\/]+[A-Za-z0-9]/, 'personal folder path'],
  [/(^|[\s"'(=])\/(Users|home)\/[A-Za-z0-9]/, 'personal folder path'],
];

/** File names that should never be public, whatever they contain. */
const PRIVATE_FILE = /(^|\/)(\.env(\..*)?|\.npmrc|id_(rsa|ed25519).*|.*\.(pem|key|p12|pfx|mobileprovision)|.*backup.*\.json)$/i;

/** Checks one file's name and text, and returns every problem found. */
export function scanText(file: string, text: string): Problem[] {
  const problems: Problem[] = [];
  if (PRIVATE_FILE.test(file)) problems.push({ file, line: 0, reason: 'private file type' });
  text.split(/\r?\n/).forEach((content, index) => {
    const line = index + 1;
    for (const [pattern, reason] of SECRET_PATTERNS) {
      if (pattern.test(content)) problems.push({ file, line, reason });
    }
    if (file === GENERATED_PACKAGE_LIST) return;
    for (const email of content.match(/[\w.+-]+@[\w-]+(\.[\w-]+)*\.[A-Za-z]{2,}/g) ?? []) {
      if (!SAFE_EMAIL.test(email)) problems.push({ file, line, reason: 'email address' });
    }
  });
  return problems;
}

/** Runs Git without a shell and returns its output. */
function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

/** Scans the staged copy of every tracked file, because that is what gets published. */
function scanRepository(): Problem[] {
  const files = git('ls-files', '-z').split('\0').filter(Boolean);
  const problems = files.flatMap((file) => scanText(file, git('show', `:${file}`)));

  // Commits carry their author's address, so check those as well as the files.
  const history = git('log', '--all', '--format=%ae%n%ce').split('\n').filter(Boolean);
  const emails = new Set(process.env.CI ? history : [...history, git('config', 'user.email').trim()]);
  for (const email of emails) {
    if (!SAFE_EMAIL.test(email)) {
      problems.push({ file: '(commit author)', line: 0, reason: 'email address' });
    }
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = scanRepository();
  for (const { file, line, reason } of problems) console.error(`${file}:${line}  ${reason}`);
  console.log(problems.length ? `Privacy scan FAILED: ${problems.length} problem(s).` : 'Privacy scan passed.');
  process.exitCode = problems.length ? 1 : 0;
}
