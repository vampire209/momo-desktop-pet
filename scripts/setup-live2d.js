'use strict';

/**
 * Optional local installer for Live2D Cubism Core (Web) and official sample models
 * (Rice Glassfield & Niziiro Mao).
 *
 * By running this script, you acknowledge that Live2D Cubism Core and the sample
 * models are © Live2D Inc. and governed by Live2D's proprietary / free-material
 * licenses (see THIRD_PARTY_NOTICES.md), NOT the project's MIT License.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIVE2D_DIR = path.join(ROOT, 'assets', 'live2d');
const VENDOR_DIR = path.join(LIVE2D_DIR, 'vendor');

const CUBISM_CORE_URL = 'https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js';
const SAMPLE_BASE = 'https://cdn.jsdelivr.net/gh/Live2D/CubismWebSamples@develop/Samples/Resources/';

async function downloadFile(url, destPath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buf);
  return buf;
}

async function downloadModel(name) {
  const baseUrl = `${SAMPLE_BASE}${name}/`;
  const outDir = path.join(LIVE2D_DIR, name);
  const manifestName = `${name}.model3.json`;
  const raw = await downloadFile(baseUrl + manifestName, path.join(outDir, manifestName));
  const manifest = JSON.parse(raw.toString('utf8'));
  const refs = manifest.FileReferences || {};

  const files = new Set();
  if (refs.Moc) files.add(refs.Moc);
  if (refs.Physics) files.add(refs.Physics);
  if (refs.Pose) files.add(refs.Pose);
  if (refs.DisplayInfo) files.add(refs.DisplayInfo);
  for (const tex of (refs.Textures || [])) files.add(tex);
  for (const exp of (refs.Expressions || [])) if (exp && exp.File) files.add(exp.File);
  for (const group of Object.values(refs.Motions || {})) {
    for (const m of group) if (m && m.File) files.add(m.File);
  }

  let count = 0;
  for (const rel of files) {
    await downloadFile(baseUrl + rel, path.join(outDir, rel));
    count += 1;
  }
  console.log(`  ✓ ${name}: downloaded ${count} assets`);
}

async function main() {
  console.log('==================================================================');
  console.log('Live2D Optional Asset Setup (Rice Glassfield & Niziiro Mao)');
  console.log('© Live2D Inc. — Please review THIRD_PARTY_NOTICES.md before use.');
  console.log('==================================================================');

  console.log('1) Downloading Live2D Cubism Core (Web)...');
  const coreBuf = await downloadFile(CUBISM_CORE_URL, path.join(VENDOR_DIR, 'live2dcubismcore.min.js'));
  console.log(`  ✓ live2dcubismcore.min.js (${coreBuf.length} bytes)`);

  console.log('2) Downloading official sample models...');
  await downloadModel('Rice');
  await downloadModel('Mao');

  console.log('\nDone! Restart the desktop pet to enjoy Live2D Yuki (Rice) & Mao.');
}

main().catch((err) => {
  console.error('\nFailed to fetch Live2D assets:', err.message || err);
  console.error('Note: You can still run the desktop pet right away with Momo (粉毛桃桃) & SVG fallback.');
  process.exit(1);
});
