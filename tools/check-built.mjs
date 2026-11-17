// Fails when the committed pages are not what `node tools/build.mjs` produces.
// Run before a PR (`node tools/check-built.mjs`); the workflow in .github/workflows runs it on every PR.
import { execFileSync } from 'node:child_process';
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8' });
const snap = () => run('git', ['status', '--porcelain']) + run('git', ['diff']);
const before = snap();
run('node', ['tools/build.mjs']);
const stale = snap() !== before;
if (stale) {
  console.error('The pages on disk are not what the build produces. Run `node tools/build.mjs`, check the result and commit it.\n' + run('git', ['status', '--short']));
  process.exit(1);
}
console.log('Committed pages match the build.');
