#!/usr/bin/env node
/**
 * Static checks for the tgcloud/ V8-isolate modules (they are not covered by `tsc`):
 *  1. every module parses as an ES module;
 *  2. relative imports end in `.js` and stay inside tgcloud/;
 *  3. the only bare imports are `sdk` and `sdk/<sub>` (no npm packages / node builtins);
 *  4. every named import exists as an export of the target module;
 *  5. no Node-only globals (require, process, Buffer, __dirname).
 * Usage: node scripts/check-tgcloud.mjs   (exit code 1 on any problem)
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'tgcloud');

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : name.endsWith('.js') ? [full] : [];
  });
}

const files = walk(root);
const problems = [];
const exportsByFile = new Map();

for (const file of files) {
  const src = readFileSync(file, 'utf8');
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) {
      const n = part.trim().split(/\s+as\s+/).pop();
      if (n) names.add(n);
    }
  }
  if (/export\s+default\b/.test(src)) names.add('default');
  exportsByFile.set(file, names);
}

let checkedImports = 0;
for (const file of files) {
  const rel = path.relative(root, file);
  const src = readFileSync(file, 'utf8');

  const parse = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: src, encoding: 'utf8' });
  if (parse.status !== 0) problems.push(`${rel}: syntax error\n${parse.stderr.trim()}`);

  for (const m of src.matchAll(/^\s*import\s+(?:(\{[^}]*\}|[A-Za-z_$][\w$]*(?:\s*,\s*\{[^}]*\})?|\*\s+as\s+[\w$]+)\s+from\s+)?['"]([^'"]+)['"]/gm)) {
    const spec = m[2];
    const clause = m[1] || '';
    if (!spec.startsWith('.')) {
      if (!/^sdk(\/[\w-]+)?$/.test(spec)) problems.push(`${rel}: forbidden bare import '${spec}' (only 'sdk' / 'sdk/*')`);
      continue;
    }
    if (!spec.endsWith('.js')) problems.push(`${rel}: relative import '${spec}' must end in .js`);
    const target = path.resolve(path.dirname(file), spec);
    if (!target.startsWith(root + path.sep)) {
      problems.push(`${rel}: import '${spec}' leaves tgcloud/`);
      continue;
    }
    const names = exportsByFile.get(target);
    if (!names) {
      problems.push(`${rel}: import '${spec}' not found`);
      continue;
    }
    const defaultName = clause.match(/^([A-Za-z_$][\w$]*)/);
    if (defaultName && !clause.startsWith('{')) {
      checkedImports++;
      if (!names.has('default')) problems.push(`${rel}: '${spec}' has no default export`);
    }
    const braces = clause.match(/\{([^}]*)\}/);
    if (braces) {
      for (const part of braces[1].split(',')) {
        const n = part.trim().split(/\s+as\s+/)[0];
        if (!n) continue;
        checkedImports++;
        if (!names.has(n)) problems.push(`${rel}: '${n}' is not exported by '${spec}'`);
      }
    }
  }

  const code = src.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
  for (const g of ['require(', 'process.', 'Buffer.', '__dirname', '__filename']) {
    if (code.includes(g)) problems.push(`${rel}: uses Node-only '${g.replace(/[(.]$/, '')}'`);
  }
  // The tgcloud isolate has no timers ("setTimeout is not defined" at runtime). Only
  // lib/timers.js may touch them, behind a feature check.
  if (rel !== path.join('lib', 'timers.js') && /(?<![\w$.])(setTimeout|setInterval|clearTimeout|clearInterval)\s*\(/.test(code)) {
    problems.push(`${rel}: calls a timer directly; use sleep()/withTimeout() from lib/timers.js (no timers in tgcloud)`);
  }
}

// 6. Undefined identifiers / missing exports / use-before-declare via tsc --checkJs.
//    Only "this is definitely broken" diagnostics fail the check; type-shape noise is ignored.
const FATAL_TS = new Set(['TS2304', 'TS2552', 'TS2305', 'TS2724', 'TS2448', 'TS2454', 'TS1005', 'TS1128']);
const tscBin = path.resolve(root, '..', 'node_modules', '.bin', 'tsc');
const tsc = spawnSync(tscBin, ['-p', path.resolve(root, '..', 'tsconfig.tgcloud.json')], { encoding: 'utf8' });
if (tsc.error) {
  problems.push(`could not run tsc (${tsc.error.message}); run npm install`);
} else {
  for (const line of `${tsc.stdout}\n${tsc.stderr}`.split('\n')) {
    const m = line.match(/error (TS\d+):/);
    if (m && FATAL_TS.has(m[1])) problems.push(line.trim());
  }
}

if (problems.length) {
  console.error(`tgcloud check failed (${problems.length} problem(s)):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`tgcloud check passed: ${files.length} modules, ${checkedImports} imports verified.`);
