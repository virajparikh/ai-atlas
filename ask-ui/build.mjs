// Bundles React + Streamdown into one script and one stylesheet for the static Ask Atlas page.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = p => fileURLToPath(new URL(p, import.meta.url));
const out = here('../docs/ask/streamdown/');

await build({
  entryPoints: [here('src/answer.jsx')],
  outfile: out + 'answer.js',
  bundle: true, format: 'esm', minify: true, target: 'es2020', legalComments: 'none',
  jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
  // Code highlighting and diagrams load on demand in Streamdown; this page uses neither.
  logLevel: 'info',
});
execFileSync(here('node_modules/.bin/tailwindcss'), ['-i', here('src/answer.css'), '-o', out + 'answer.css', '--minify'], { stdio: 'inherit' });
