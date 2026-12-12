import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

const bin = fileURLToPath(new URL('../../bin/chimage', import.meta.url));
export const fixture = (type: string) => fileURLToPath(new URL(`fixtures/${type}.json`, import.meta.url));

export function sandbox(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), 'chimage-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  function run(args: string[], input?: string, expected = 0) {
    const { status, stdout, stderr, error } = spawnSync(bin, args, {
      cwd, input, encoding: 'utf8', timeout: 90_000,
    });
    if (error) throw error;
    if (status !== expected) throw new Error(`${args.join(' ')} → ${status}, ожидался ${expected}:\n${stderr}`);
    return { stdout, stderr };
  }
  return { cwd, run };
}
