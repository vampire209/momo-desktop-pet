'use strict';

/*
 * Offline acceptance test for Momo & Yuki.
 *
 * 1. node --check every JavaScript source file
 * 2. unit-test the pure physics / save / mini-game helpers
 * 3. statically verify the important desktop-pet wiring
 * 4. launch the real installed Electron binary hidden and wait for the
 *    renderer's smoke-ready handshake.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const PetMath = require(path.join(ROOT, 'src/shared/pet-math.js'));
const PetSave = require(path.join(ROOT, 'src/shared/save-state.js'));
const PetGames = require(path.join(ROOT, 'src/shared/game-helpers.js'));

let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed += 1;
    failures.push({ name, error });
    console.error(`  ✗ ${name}`);
    console.error(`    ${error.message}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

function walkJs(dir, output) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'assets' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJs(full, output);
    else if (entry.isFile() && entry.name.endsWith('.js')) output.push(full);
  }
  return output;
}

// ---------------------------------------------------------------------------
// 1. Syntax
// ---------------------------------------------------------------------------
section('1) JavaScript syntax (node --check)');
const jsFiles = walkJs(ROOT, []).sort();
for (const file of jsFiles) {
  test(path.relative(ROOT, file), () => {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    assert.equal(result.status, 0, (result.stderr || result.stdout || '').trim());
  });
}

// ---------------------------------------------------------------------------
// 2. Physics helpers
// ---------------------------------------------------------------------------
section('2) Motion & physics');
test('clamp / lerp / randomRange stay in bounds', () => {
  assert.equal(PetMath.clamp(12, 0, 10), 10);
  assert.equal(PetMath.clamp(-3, 0, 10), 0);
  assert.equal(PetMath.clamp('nope', 2, 9), 2);
  assert.equal(PetMath.lerp(10, 20, 0.5), 15);
  const value = PetMath.randomRange(3, 4, () => 0.5);
  assert.equal(value, 3.5);
});

test('spring converges without exploding', () => {
  const spring = new PetMath.Spring(0, { stiffness: 210, damping: 19 });
  spring.setTarget(1);
  for (let i = 0; i < 240; i++) spring.update(1 / 60);
  assert.ok(Math.abs(spring.value - 1) < 0.002, `spring value ${spring.value}`);
  assert.ok(Math.abs(spring.velocity) < 0.01, `spring velocity ${spring.velocity}`);
});

test('toss bounces off display edges and lands on the work-area floor', () => {
  let body = { x: 20, y: 100, vx: -1400, vy: -500, width: 100, height: 120 };
  const bounds = { left: 0, right: 600, top: 0, bottom: 800 };
  let bouncedX = false;
  let bouncedFloor = false;
  let landed = false;
  for (let i = 0; i < 600; i++) {
    const result = PetMath.stepBallistic(body, 1 / 60, bounds, { gravity: 2400, restitution: 0.6 });
    body = { ...body, ...result };
    bouncedX = bouncedX || result.bouncedX;
    bouncedFloor = bouncedFloor || result.bouncedFloor;
    if (result.landed) {
      landed = true;
      break;
    }
  }
  assert.ok(bouncedX, 'expected a wall bounce');
  assert.ok(bouncedFloor, 'expected floor bounces');
  assert.ok(landed, 'expected the body to settle');
  assert.equal(Math.round(body.y), 800 - 120, 'window should rest on workArea bottom');
});

test('weighted picks respect deterministic random values', () => {
  const items = [{ value: 'a', weight: 1 }, { value: 'b', weight: 3 }];
  assert.equal(PetMath.pickWeighted(items, () => 0), 'a');
  assert.equal(PetMath.pickWeighted(items, () => 0.99), 'b');
  assert.equal(PetMath.pickWeighted([], () => 0.5), null);
});

// ---------------------------------------------------------------------------
// 3. Save-state & progression
// ---------------------------------------------------------------------------
section('3) Save-state & affection progression');
test('invalid save data normalises to safe defaults with Yuki selected', () => {
  const state = PetSave.normalizeState({ character: 'nope', accessory: 'crown', scale: 'giant', affection: -10, mood: 400, highScore: -5 });
  assert.equal(state.character, 'yuki');
  assert.equal(state.accessory, 'catEars');
  assert.equal(state.scale, 'medium');
  assert.equal(state.affection, 0);
  assert.equal(state.mood, 100);
  assert.equal(state.highScore, 0);
  assert.equal(state.level, 1);
  assert.equal(state.position, null);
});

test('three-character lineup has Yuki as the default', () => {
  assert.deepEqual(PetSave.CHARACTERS, ['yuki', 'momo', 'mao']);
  assert.equal(PetSave.DEFAULT_STATE.character, 'yuki');
  for (const id of ['yuki', 'momo', 'mao']) {
    assert.equal(PetSave.normalizeState({ character: id }).character, id);
  }
});

test('character, accessory, scale and position round-trip', () => {
  const state = PetSave.normalizeState({ character: 'yuki', accessory: 'headphones', scale: 'large', position: { x: 123.4, y: -5 } });
  assert.equal(state.character, 'yuki');
  assert.equal(state.accessory, 'headphones');
  assert.equal(state.scale, 'large');
  assert.deepEqual(state.position, { x: 123, y: -5 });
});

test('affection awards level ups at 100 XP', () => {
  const result = PetSave.addAffection({ affection: 96, mood: 80 }, 8, 5);
  assert.equal(result.state.affection, 104);
  assert.equal(result.state.level, 2);
  assert.equal(result.state.mood, 85);
  assert.equal(result.leveledUp, true);
});

test('high score only increases', () => {
  const first = PetSave.awardHighScore({ highScore: 30 }, 100);
  assert.equal(first.state.highScore, 100);
  assert.equal(first.isNewRecord, true);
  const second = PetSave.awardHighScore(first.state, 60);
  assert.equal(second.state.highScore, 100);
  assert.equal(second.isNewRecord, false);
});

test('XP progress stays in [0,1]', () => {
  for (const affection of [0, 25, 99, 100, 263, 1000]) {
    const p = PetSave.xpProgress(affection);
    assert.ok(p >= 0 && p <= 1);
  }
});

// ---------------------------------------------------------------------------
// 4. Mini-game helpers
// ---------------------------------------------------------------------------
section('4) Mini-game helpers');
test('rock-paper-scissors result matrix is correct', () => {
  assert.equal(PetGames.rpsWinner('rock', 'scissors'), 'win');
  assert.equal(PetGames.rpsWinner('rock', 'paper'), 'lose');
  assert.equal(PetGames.rpsWinner('paper', 'rock'), 'win');
  assert.equal(PetGames.rpsWinner('scissors', 'paper'), 'win');
  assert.equal(PetGames.rpsWinner('scissors', 'rock'), 'lose');
  assert.equal(PetGames.rpsWinner('paper', 'paper'), 'draw');
  assert.throws(() => PetGames.rpsWinner('spock', 'rock'));
});

test('pet RPS picker maps deterministic random values', () => {
  assert.equal(PetGames.pickRpsPetChoice(() => 0), 'rock');
  assert.equal(PetGames.pickRpsPetChoice(() => 0.5), 'scissors');
  assert.equal(PetGames.pickRpsPetChoice(() => 0.999), 'paper');
});

test('catch scoring rewards combo and resets on alarm clocks', () => {
  const first = PetGames.catchItem('strawberry', 0);
  assert.equal(first.combo, 1);
  assert.equal(first.points, 10);
  const combo = PetGames.catchItem('strawberry', 7);
  assert.equal(combo.combo, 8);
  assert.ok(combo.points > first.points);
  const star = PetGames.catchItem('star', 0);
  assert.ok(star.points > 10);
  const clock = PetGames.catchItem('clock', 9);
  assert.equal(clock.combo, 0);
  assert.ok(clock.points < 0);
});

test('clock / pentatonic / copy helpers behave', () => {
  assert.equal(PetGames.formatClock(65), '01:05');
  assert.equal(PetGames.formatClock(0), '00:00');
  const freq = PetGames.pentatonicFrequency(3, 440);
  assert.ok(freq > 440 && freq < 880);
  const result = PetGames.catchResultCopy(200, 120, true);
  assert.equal(result.title, '新纪录！');
});

// ---------------------------------------------------------------------------
// 5. Static desktop-pet acceptance wiring
// ---------------------------------------------------------------------------
section('5) Desktop-pet wiring & offline assets');
const mainSource = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
const preloadSource = fs.readFileSync(path.join(ROOT, 'src/preload.js'), 'utf8');
const charSource = fs.readFileSync(path.join(ROOT, 'renderer/character.js'), 'utf8');
const indexSource = fs.readFileSync(path.join(ROOT, 'renderer/index.html'), 'utf8');
const live2dSource = fs.readFileSync(path.join(ROOT, 'renderer/live2d-character.js'), 'utf8');
const minigameSource = fs.readFileSync(path.join(ROOT, 'renderer/minigames.js'), 'utf8');
const appSource = fs.readFileSync(path.join(ROOT, 'renderer/app.js'), 'utf8');
const packageSource = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

test('BrowserWindow is transparent, frameless, topmost and skips the taskbar', () => {
  assert.match(mainSource, /transparent:\s*true/);
  assert.match(mainSource, /frame:\s*false/);
  assert.match(mainSource, /skipTaskbar:\s*true/);
  assert.match(mainSource, /hasShadow:\s*false/);
  assert.match(mainSource, /setAlwaysOnTop\(true,\s*topMostLevel\)/);
  assert.match(mainSource, /topMostLevel\s*=\s*'screen-saver'/);
  assert.match(mainSource, /setIgnoreMouseEvents\(true,\s*\{\s*forward:\s*true\s*\}\)/);
});

test('tray menu contains every required Chinese command and three characters', () => {
  for (const label of [
    '召唤到屏幕中央',
    '切换角色',
    '白毛雪乃 · Live2D',
    '粉毛桃桃 · Q版原画',
    '魔法少女 Mao · Live2D',
    '鼠标穿透模式',
    '静音切换',
    '退出桌宠'
  ]) {
    assert.ok(mainSource.includes(label), `missing tray label: ${label}`);
  }
  assert.match(mainSource, /nativeImage\.createFromDataURL/);
});

test('preload exposes the constrained IPC bridge', () => {
  for (const method of ['loadState', 'saveState', 'setHoverState', 'setWindowPosition', 'getScreenInfo', 'onScreenUpdate', 'onTrayCommand', 'smokeReady']) {
    assert.ok(preloadSource.includes(method), `missing preload method: ${method}`);
  }
  assert.match(preloadSource, /contextBridge\.exposeInMainWorld\('electronAPI'/);
});

test('SVG rig uses a 280x320 viewBox and all seven expressions', () => {
  assert.ok(charSource.includes('viewBox="0 0 280 320"'));
  for (const expression of ['idle', 'happy', 'blush', 'surprised', 'sleep', 'starry', 'pout']) {
    assert.ok(charSource.includes(`'${expression}'`), `missing expression: ${expression}`);
  }
  for (const accessory of ['catEars', 'ribbon', 'starClip', 'headphones']) {
    assert.ok(charSource.includes(`'${accessory}'`), `missing accessory: ${accessory}`);
  }
});

test('renderer loads all scripts locally (no network assets)', () => {
  for (const script of [
    'live2dcubismcore.min.js',
    'pixi.min.js',
    'cubism4.min.js',
    'live2d-bootstrap.js',
    'live2d-character.js',
    'sprite-character.js',
    'pet-math.js',
    'save-state.js',
    'game-helpers.js',
    'character.js',
    'sound.js',
    'pet-engine.js',
    'minigames.js',
    'app.js'
  ]) {
    assert.ok(indexSource.includes(script), `missing local script: ${script}`);
  }
  assert.ok(!/https?:\/\//.test(indexSource), 'preview page must not reference remote URLs');
  const coreIndex = indexSource.indexOf('live2dcubismcore.min.js');
  const pixiIndex = indexSource.indexOf('pixi.min.js');
  const cubismIndex = indexSource.indexOf('cubism4.min.js');
  assert.ok(coreIndex < pixiIndex && pixiIndex < cubismIndex, 'Live2D vendor scripts are in the wrong order');
  assert.ok(cubismIndex < indexSource.indexOf('character.js'), 'Live2D runtime must load before character.js');
});

test('CSP allows local app:, WebAssembly, WebGL textures and fetches', () => {
  assert.match(indexSource, /default-src 'self' app:/);
  assert.match(indexSource, /script-src 'self' app: 'unsafe-eval' 'wasm-unsafe-eval'/);
  assert.match(indexSource, /img-src 'self' app: data: blob:/);
  assert.match(indexSource, /connect-src 'self' app: data: blob:/);
});

test('app:// privileged scheme, runtime allowlist and protocol handler are enforced', () => {
  assert.match(mainSource, /registerSchemesAsPrivileged/);
  assert.match(mainSource, /scheme:\s*'app'/);
  assert.match(mainSource, /supportFetchAPI:\s*true/);
  assert.match(mainSource, /corsEnabled:\s*true/);
  assert.match(mainSource, /protocol\.handle\('app'/);
  assert.match(mainSource, /mainWindow\.loadURL\(APP_ORIGIN \+ '\/renderer\/index\.html'\)/);
  assert.match(mainSource, /resolveAllowedRuntimeFile/);
  assert.match(mainSource, /isTrustedSender/);
  for (const ext of ['.html', '.js', '.css', '.json', '.png', '.moc3', '.wasm']) {
    assert.ok(mainSource.includes(`'${ext}'`), `protocol MIME map is missing ${ext}`);
  }
  const { resolveAllowedRuntimeFile } = require(path.join(ROOT, 'src/shared/runtime-paths.js'));
  assert.ok(resolveAllowedRuntimeFile(ROOT, '/renderer/index.html'));
  assert.ok(resolveAllowedRuntimeFile(ROOT, '/src/shared/save-state.js'));
  assert.ok(resolveAllowedRuntimeFile(ROOT, '/assets/sprites/momo_chibi.png'));
  assert.equal(resolveAllowedRuntimeFile(ROOT, '/package.json'), null, 'must reject package.json');
  assert.equal(resolveAllowedRuntimeFile(ROOT, '/src/main.js'), null, 'must reject src/main.js');
  assert.equal(resolveAllowedRuntimeFile(ROOT, '/scripts/smoke-test.js'), null, 'must reject scripts/');
  assert.equal(resolveAllowedRuntimeFile(ROOT, '/.git/HEAD'), null, 'must reject .git/');
  assert.equal(resolveAllowedRuntimeFile(ROOT, '/renderer/../../package.json'), null, 'must reject traversal');
});

test('licensing, third-party notices, Momo 4-expression sprites and Live2D setup are present', () => {
  for (const file of [
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'scripts/setup-live2d.js',
    'assets/live2d/vendor/pixi.min.js',
    'assets/live2d/vendor/cubism4.min.js',
    'assets/sprites/momo_chibi.png',
    'assets/sprites/momo_happy.png',
    'assets/sprites/momo_sleep.png',
    'assets/sprites/momo_pout.png',
    'renderer/live2d-character.js',
    'renderer/sprite-character.js',
    'scripts/preview-server.js'
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, file)), `missing asset: ${file}`);
  }
  for (const sprite of ['momo_chibi.png', 'momo_happy.png', 'momo_sleep.png', 'momo_pout.png']) {
    const size = fs.statSync(path.join(ROOT, 'assets/sprites', sprite)).size;
    assert.ok(size > 100000, `${sprite} looks empty`);
  }
  assert.equal(packageSource.scripts.preview, 'node scripts/preview-server.js');
  assert.equal(packageSource.scripts['setup:live2d'], 'node scripts/setup-live2d.js');
  assert.ok(live2dSource.includes('PIXI.live2d.Live2DModel'));
  assert.ok(live2dSource.includes('autoUpdate: false'), 'Live2D models must be created with autoUpdate: false');
  assert.ok(live2dSource.includes('originalWidth'));
  assert.ok(live2dSource.includes('originalHeight'));
  assert.ok(live2dSource.includes('anchor.set(0.5, 0.96)'));
  assert.ok(live2dSource.includes('activeModel.focus'));
  assert.ok(live2dSource.includes('TapBody'));
  assert.ok(live2dSource.includes('webglcontextlost'));
  assert.ok(live2dSource.includes('fallback'));
  assert.match(live2dSource, /const RICE_OVERRIDES = \{\s*idle:\s*\{\},/, 'Rice idle must leave eye blink to Live2D native EyeBlink');
  assert.ok(!live2dSource.includes('buildAccessoryOverlay'), 'dead SVG accessory overlay code should be removed');
  assert.ok(!indexSource.includes('live2d-accessories'), 'Live2D SVG accessory overlay must not be in the DOM');
  assert.ok(!indexSource.includes('live2d-expression-accents'), 'Live2D SVG sparkle accent overlay must not be in the DOM');

  const hasLocalLive2d = fs.existsSync(path.join(ROOT, 'assets/live2d/vendor/live2dcubismcore.min.js')) &&
    fs.existsSync(path.join(ROOT, 'assets/live2d/Rice/Rice.model3.json')) &&
    fs.existsSync(path.join(ROOT, 'assets/live2d/Mao/Mao.model3.json'));
  if (hasLocalLive2d) {
    const mao = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/live2d/Mao/Mao.model3.json'), 'utf8'));
    const rice = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/live2d/Rice/Rice.model3.json'), 'utf8'));
    assert.equal(mao.FileReferences.Expressions.length, 8);
    assert.ok(mao.FileReferences.Motions.Idle && mao.FileReferences.Motions.TapBody);
    assert.ok(rice.FileReferences.Motions.Idle && rice.FileReferences.Motions.TapBody);
    const coreSource = fs.readFileSync(path.join(ROOT, 'assets/live2d/vendor/live2dcubismcore.min.js'), 'utf8');
    assert.ok(coreSource.includes('MocVersion_50'), 'bundled Cubism Core must support moc3 v5');
  }
});

test('dress-up and browser preview expose all three selectable characters', () => {
  for (const id of ['yuki', 'momo', 'mao']) {
    assert.ok(indexSource.includes(`data-character="${id}"`), `dress-up is missing ${id}`);
    assert.ok(indexSource.includes(`data-preview-character="${id}"`), `preview toolbar is missing ${id}`);
  }
  assert.ok(indexSource.indexOf('data-preview-character="yuki"') < indexSource.indexOf('data-preview-character="momo"'));
  assert.ok(indexSource.indexOf('data-preview-character="momo"') < indexSource.indexOf('data-preview-character="mao"'));
  const spriteSource = fs.readFileSync(path.join(ROOT, 'renderer/sprite-character.js'), 'utf8');
  for (const feature of ['momo_chibi.png', 'requestAnimationFrame', 'setCursorFocus', 'setDragging', 'land(', 'clap(', 'wave(']) {
    assert.ok(spriteSource.includes(feature), `sprite renderer missing feature: ${feature}`);
  }
});

test('one-click Windows launchers exist and run hidden', () => {
  const bat = path.join(ROOT, '启动桌宠.bat');
  const vbs = path.join(ROOT, '静默启动桌宠.vbs');
  assert.ok(fs.existsSync(bat), 'missing 启动桌宠.bat');
  assert.ok(fs.existsSync(vbs), 'missing 静默启动桌宠.vbs');
  const batSource = fs.readFileSync(bat, 'utf8');
  const vbsSource = fs.readFileSync(vbs, 'utf8');
  assert.match(batSource, /wscript\.exe/i);
  assert.match(vbsSource, /shell\.Run\s+commandLine,\s*0,\s*False/i);
});

test('preview server enforces runtime allowlist with Live2D MIME types', () => {
  const previewSource = fs.readFileSync(path.join(ROOT, 'scripts/preview-server.js'), 'utf8');
  assert.match(previewSource, /127\.0\.0\.1/);
  assert.match(previewSource, /\.moc3/);
  assert.match(previewSource, /\.wasm/);
  assert.match(previewSource, /resolveAllowedRuntimeFile/);
});

test('all three mini-games and the 260x200 catch canvas exist', () => {
  assert.match(minigameSource, /data-mg-tab="rps"/);
  assert.match(minigameSource, /data-mg-tab="catch"/);
  assert.match(minigameSource, /data-mg-tab="bubble"/);
  assert.match(minigameSource, /id="catch-canvas" width="260" height="200"/);
  assert.match(minigameSource, /id="bubble-canvas" width="260" height="200"/);
  assert.ok(minigameSource.includes('15'), 'catch game should use a 15 second timer');
});

test('save file lives at userData/momo-pet-save.json', () => {
  assert.ok(mainSource.includes("'momo-pet-save.json'"));
  assert.ok(mainSource.includes("app.getPath('userData')"));
});

test('renderer owns hover IPC, action-pill hide fix, drag/toss, RPS streak fix and 7-expression UI', () => {
  assert.match(appSource, /setHoverState/);
  assert.ok(!appSource.includes('if (!bodyHoverActive()'), 'inverted pet-hover removal bug must stay fixed');
  assert.match(appSource, /startToss|pointerdown/);
  assert.match(minigameSource, /hitStreakBonus\s*=\s*result === 'win'/, 'RPS streak bonus must only trigger on winning rounds');
  assert.match(mainSource, /backupCorruptSave/, 'corrupted saves must be backed up before reset');
  assert.match(mainSource, /Number\.isFinite\(numX\)/, 'zero coordinates must be preserved');
  assert.match(fs.readFileSync(path.join(ROOT, 'renderer/pet-engine.js'), 'utf8'), /stepBallistic/);
  for (const expression of ['idle', 'happy', 'blush', 'surprised', 'sleep', 'starry', 'pout']) {
    assert.ok(indexSource.includes(`value="${expression}"`), `preview is missing expression ${expression}`);
  }
});

// ---------------------------------------------------------------------------
// 6. Real Electron boot test
// ---------------------------------------------------------------------------
section('6) Real Electron boot (hidden)');
test('Electron binary is installed and src/main.js boots the renderer', () => {
  let electronPath;
  try {
    electronPath = require('electron');
  } catch (error) {
    throw new Error('Electron is not installed. Run: npm.cmd install --save-dev electron');
  }
  assert.equal(typeof electronPath, 'string', 'electron package did not expose a binary path');
  assert.ok(fs.existsSync(electronPath), `Electron binary missing: ${electronPath}`);
  assert.ok(fs.existsSync(path.join(ROOT, 'src/main.js')), 'src/main.js is missing');

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'momo-smoke-'));
  const markerPath = path.join(tempDir, 'ready.json');
  const env = { ...process.env, MOMO_SMOKE_TEST: '1', MOMO_SMOKE_MARKER: markerPath };
  delete env.ELECTRON_RUN_AS_NODE;
  const result = spawnSync(electronPath, [ROOT, '--smoke-test'], {
    cwd: ROOT,
    env,
    encoding: 'utf8',
    timeout: 45000,
    windowsHide: true
  });
  const output = `${result.stdout || ''}\n${result.stderr || ''}`.trim();
  if (result.error) {
    throw new Error(`Electron launch failed: ${result.error.message}\n${output}`);
  }
  assert.equal(result.status, 0, `Electron exited with ${result.status}\n${output}`);
  assert.ok(fs.existsSync(markerPath), `renderer never signalled ready\n${output}`);
  const marker = JSON.parse(fs.readFileSync(markerPath, 'utf8'));
  assert.equal(marker.ok, true, `smoke handshake failed: ${JSON.stringify(marker)}`);
  assert.deepEqual(marker.characters, ['yuki', 'momo', 'mao']);
  assert.deepEqual(marker.accessories, ['catEars', 'ribbon', 'starClip', 'headphones']);
  assert.ok(marker.configured && marker.configured.width === 400 && marker.configured.height === 480, 'unexpected BrowserWindow configuration');
  // Windows DWM can add/round a pixel or two around transparent frameless
  // windows, so verify the requested 400x480 size with a tiny tolerance.
  assert.ok(
    marker.contentSize &&
      Math.abs(marker.contentSize.width - 400) <= 4 &&
      Math.abs(marker.contentSize.height - 480) <= 6,
    `unexpected content size: ${JSON.stringify(marker.contentSize)}`
  );
  assert.ok(marker.window && marker.window.width >= 400 && marker.window.height >= 480, 'unexpected BrowserWindow bounds');
  assert.ok(marker.trayIcon && marker.trayIcon.empty === false, 'generated tray PNG failed to decode');
  assert.equal(marker.trayIcon.width, 32);
  assert.equal(marker.trayIcon.height, 32);

  assert.ok(marker.renderer, 'renderer report was not sent');
  const hasLocalLive2d = fs.existsSync(path.join(ROOT, 'assets/live2d/vendor/live2dcubismcore.min.js')) &&
    fs.existsSync(path.join(ROOT, 'assets/live2d/Rice/Rice.model3.json'));
  assert.equal(marker.renderer.defaultCharacter, 'yuki');
  assert.deepEqual(marker.renderer.lineup, ['yuki', 'momo', 'mao']);
  if (hasLocalLive2d) {
    assert.equal(marker.renderer.renderer, 'live2d', `Live2D primary renderer did not activate: ${JSON.stringify(marker.renderer)}`);
    assert.equal(marker.renderer.currentCharacter, 'yuki', 'fresh state must default to Yuki');
    assert.equal(marker.renderer.live2dLoaded, true);
    assert.equal(marker.renderer.spriteLoaded, false, 'Momo sprite should load lazily only when selected');
    assert.equal(marker.renderer.cubismCore, true);
    assert.equal(marker.renderer.live2dApi, true);
    assert.deepEqual(marker.renderer.models, { yuki: true, mao: false }, 'Live2D must lazily load only the active model on startup');
  } else {
    assert.ok(['sprite', 'svg'].includes(marker.renderer.renderer), `fallback renderer did not activate: ${JSON.stringify(marker.renderer)}`);
  }
  const layout = marker.renderer.layout;
  assert.ok(layout && layout.pill && layout.character, 'renderer layout report is missing');
  assert.ok(layout.pill.height >= 36, `action pill is too short: ${layout.pill.height}`);
  assert.ok(layout.pill.bottom <= layout.viewport.height, `action pill is clipped: ${JSON.stringify(layout)}`);
  assert.ok(layout.pill.top >= layout.character.bottom, `action pill overlaps the character: ${JSON.stringify(layout)}`);
  assert.deepEqual(marker.renderer.pageErrors, [], `renderer reported errors: ${JSON.stringify(marker.renderer.pageErrors)}`);
  fs.rmSync(tempDir, { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
console.log('\n' + '='.repeat(58));
if (failed === 0) {
  console.log(`PASS — ${passed} checks passed. Yuki, Momo & Mao are ready to play.`);
  console.log('='.repeat(58));
  process.exit(0);
} else {
  console.error(`FAIL — ${failed} of ${passed + failed} checks failed.`);
  for (const failure of failures) {
    console.error(`\n[${failure.name}]\n${failure.error.stack || failure.error.message}`);
  }
  console.error('='.repeat(58));
  process.exit(1);
}
