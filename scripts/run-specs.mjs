#!/usr/bin/env node
/**
 * Roda os *.spec.ts da lib dentro de um app Angular hospedeiro (Karma + Jasmine).
 *
 * A detra-ng não tem builder de testes próprio; em vez de duplicar a stack de testes,
 * copiamos `projects/detra-ng/src/lib` para `<host>/src/__detra-ng-specs__/` e rodamos
 * `ng test --include` lá. A pasta temporária é apagada no fim.
 *
 * Uso:
 *   node scripts/run-specs.mjs <pasta-do-app-host> [filtro]
 *   node scripts/run-specs.mjs ../finance-ui datepicker
 */
import { cpSync, existsSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const hostArg = process.argv[2] || process.env.DETRA_NG_SPEC_HOST;
const filter = process.argv[3] || '';

if (!hostArg) {
  console.error('Informe o app hospedeiro: node scripts/run-specs.mjs <pasta-do-app> [filtro]');
  process.exit(2);
}
const host = resolve(hostArg);
if (!existsSync(join(host, 'angular.json'))) {
  console.error(`angular.json não encontrado em ${host}`);
  process.exit(2);
}

const tmp = join(host, 'src', '__detra-ng-specs__');
rmSync(tmp, { recursive: true, force: true });
cpSync(join(root, 'projects/detra-ng/src/lib'), join(tmp, 'lib'), { recursive: true });

const include = filter ? `src/__detra-ng-specs__/**/*${filter}*.spec.ts` : 'src/__detra-ng-specs__/**/*.spec.ts';
let status = 1;
try {
  const r = spawnSync(
    'npx',
    ['ng', 'test', '--watch=false', '--browsers=ChromeHeadless', `--include=${include}`],
    { cwd: host, stdio: 'inherit' },
  );
  status = r.status ?? 1;
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
process.exit(status);
