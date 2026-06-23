import * as esbuild from 'esbuild';
import { cp, mkdir } from 'node:fs/promises';

// Each extension context is bundled separately to dist/<context>/...,
// matching the paths referenced in manifest.json. IIFE format keeps the
// content/popup scripts loadable as classic scripts.
const buildOptions = {
  entryPoints: {
    'background/index': 'src/background/index.ts',
    'content/index': 'src/content/index.ts',
    'popup/popup': 'src/popup/popup.ts',
  },
  outdir: 'dist',
  bundle: true,
  format: 'iife',
  target: 'chrome111',
  sourcemap: true,
  logLevel: 'info',
};

async function copyStatic() {
  await mkdir('dist/popup', { recursive: true });
  await cp('manifest.json', 'dist/manifest.json');
  await cp('src/popup/popup.html', 'dist/popup/popup.html');
  // TODO(goal.md): when icons are added, also copy public/icons -> dist/icons.
}

const watch = process.argv.includes('--watch');

if (watch) {
  const ctx = await esbuild.context(buildOptions);
  await ctx.watch();
  await copyStatic();
  console.log('jobhunter: watching for changes...');
} else {
  await esbuild.build(buildOptions);
  await copyStatic();
  console.log('jobhunter: build complete -> dist/');
}
