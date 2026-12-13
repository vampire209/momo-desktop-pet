'use strict';

const {
  app,
  BrowserWindow,
  ipcMain,
  screen,
  Tray,
  Menu,
  nativeImage,
  protocol
} = require('electron');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const Save = require('./shared/save-state');
const { resolveAllowedRuntimeFile } = require('./shared/runtime-paths');

const WINDOW_WIDTH = 400;
const WINDOW_HEIGHT = 480;
const CURSOR_BROADCAST_MS = 33;
const PROJECT_ROOT = path.resolve(__dirname, '..');
const APP_ORIGIN = 'app://local';
const isSmokeTest = process.argv.includes('--smoke-test') || process.env.MOMO_SMOKE_TEST === '1';
const smokeMarker = process.env.MOMO_SMOKE_MARKER || '';

// Must be registered before app.whenReady(). This gives the transparent
// renderer a secure, standard origin so fetch() and WebAssembly work offline.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true
    }
  }
]);

function writeSmokeMarker(payload) {
  if (!isSmokeTest || !smokeMarker) return;
  try {
    fs.mkdirSync(path.dirname(smokeMarker), { recursive: true });
    fs.writeFileSync(smokeMarker, JSON.stringify(payload), 'utf8');
  } catch (error) {
    console.error('[Momo] Could not write smoke marker:', error.message);
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.moc3': 'application/octet-stream',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8'
};

function resolveAppProtocolFile(requestUrl) {
  let url;
  try {
    url = new URL(requestUrl);
  } catch (_error) {
    return null;
  }
  if (url.protocol !== 'app:' || url.hostname !== 'local') return null;
  return resolveAllowedRuntimeFile(PROJECT_ROOT, url.pathname, { checkRealpath: true });
}

function registerAppProtocol() {
  protocol.handle('app', async (request) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405 });
    }
    const filePath = resolveAppProtocolFile(request.url);
    if (!filePath) return new Response('Forbidden', { status: 403 });
    try {
      let target = filePath;
      let stat = await fsp.stat(target);
      if (stat.isDirectory()) {
        target = path.join(target, 'index.html');
        stat = await fsp.stat(target);
      }
      if (!stat.isFile()) return new Response('Not Found', { status: 404 });
      const extension = path.extname(target).toLowerCase();
      const mime = MIME_TYPES[extension] || 'application/octet-stream';
      const headers = {
        'Content-Type': mime,
        'Content-Length': String(stat.size),
        'Cache-Control': 'no-store',
        'Cross-Origin-Resource-Policy': 'same-origin'
      };
      if (request.method === 'HEAD') return new Response(null, { status: 200, headers });
      const data = await fsp.readFile(target);
      return new Response(data, { status: 200, headers });
    } catch (_error) {
      return new Response('Not Found', { status: 404 });
    }
  });
}

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

if (isSmokeTest) {
  // A hidden smoke run must not touch the player's real save file.
  app.setPath('userData', path.join(os.tmpdir(), 'momo-pet-smoke-' + process.pid));
  // SwiftShader keeps WebGL/Live2D available in headless or GPU-less CI.
  app.commandLine.appendSwitch('use-angle', 'swiftshader');
  app.commandLine.appendSwitch('enable-unsafe-swiftshader');
  app.commandLine.appendSwitch('ignore-gpu-blocklist');
  app.commandLine.appendSwitch('no-sandbox');
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock && !isSmokeTest) {
  app.quit();
}

let mainWindow = null;
let tray = null;
let trayIconInfo = null;
let state = Save.normalizeState(null);
let saveTimer = null;
let cursorTimer = null;
let smokeTimer = null;
let isQuitting = false;
let mouseStateApplied = null;
let hoverInteractive = false;
let windowHidden = false;
let topMostLevel = 'screen-saver';
let rendererGone = false;
let crashTimestamps = [];
let skipInitialWrite = false;
let cachedDisplays = [];
let displayRevision = 0;
let lastBroadcastSig = '';

// ---------------------------------------------------------------------------
// State persistence
// ---------------------------------------------------------------------------

function statePath() {
  return path.join(app.getPath('userData'), 'momo-pet-save.json');
}

function backupCorruptSave(filePath) {
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backup = path.join(path.dirname(filePath), `momo-pet-save.corrupt-${stamp}.json`);
    fs.copyFileSync(filePath, backup);
    console.warn('[Momo] Backed up corrupted save file to:', backup);
  } catch (error) {
    console.warn('[Momo] Could not back up corrupted save file:', error.message);
  }
}

function loadStateFromDisk() {
  const target = statePath();
  let raw;
  try {
    raw = fs.readFileSync(target, 'utf8').replace(/^\uFEFF/, '');
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return Save.normalizeState(null);
    }
    console.error('[Momo] Could not read save file (preserving disk copy):', error.message);
    skipInitialWrite = true;
    return Save.normalizeState(null);
  }
  try {
    return Save.normalizeState(JSON.parse(raw));
  } catch (error) {
    console.error('[Momo] Corrupted save JSON detected:', error.message);
    backupCorruptSave(target);
    return Save.normalizeState(null);
  }
}

function writeStateNow() {
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    const target = statePath();
    const temp = target + '.tmp';
    fs.writeFileSync(temp, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(temp, target);
  } catch (error) {
    console.error('[Momo] Could not save state:', error.message);
  }
}

function scheduleStateSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    writeStateNow();
  }, 260);
}

// ---------------------------------------------------------------------------
// Screen geometry
// ---------------------------------------------------------------------------

function activeDisplay(bounds) {
  if (bounds && Number.isFinite(bounds.x) && Number.isFinite(bounds.y)) {
    return screen.getDisplayMatching({
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT
    });
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    return screen.getDisplayMatching(mainWindow.getBounds());
  }
  return screen.getPrimaryDisplay();
}

function workAreaFor(bounds) {
  return activeDisplay(bounds).workArea;
}

function outerWindowSize() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    const bounds = mainWindow.getBounds();
    if (bounds.width > 0 && bounds.height > 0) {
      return { width: bounds.width, height: bounds.height };
    }
  }
  return { width: WINDOW_WIDTH, height: WINDOW_HEIGHT };
}

function refreshDisplayCache() {
  cachedDisplays = screen.getAllDisplays().map((d) => ({
    id: d.id,
    workArea: d.workArea,
    bounds: d.bounds,
    scaleFactor: d.scaleFactor
  }));
  displayRevision += 1;
}

function registerDisplayListeners() {
  refreshDisplayCache();
  const onDisplayChanged = () => {
    refreshDisplayCache();
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const bounds = mainWindow.getBounds();
    const clamped = clampWindowPosition(bounds.x, bounds.y);
    if (clamped.x !== bounds.x || clamped.y !== bounds.y) {
      mainWindow.setPosition(clamped.x, clamped.y);
      state.position = clamped;
      scheduleStateSave();
    }
    lastBroadcastSig = '';
    if (!windowHidden && mainWindow.isVisible()) {
      mainWindow.webContents.send('screen:update', collectScreenInfo());
    }
  };
  screen.on('display-added', onDisplayChanged);
  screen.on('display-removed', onDisplayChanged);
  screen.on('display-metrics-changed', onDisplayChanged);
}

function clampWindowPosition(x, y) {
  const size = outerWindowSize();
  const numX = Number(x);
  const numY = Number(y);
  const primary = screen.getPrimaryDisplay().workArea;
  const safeX = Number.isFinite(numX) ? numX : primary.x;
  const safeY = Number.isFinite(numY) ? numY : primary.y;
  const display = screen.getDisplayNearestPoint({
    x: Math.round(safeX + size.width / 2),
    y: Math.round(safeY + size.height / 2)
  });
  const area = display.workArea;
  const maxX = area.x + Math.max(0, area.width - size.width);
  const maxY = area.y + Math.max(0, area.height - size.height);
  return {
    x: Math.round(Math.min(maxX, Math.max(area.x, safeX))),
    y: Math.round(Math.min(maxY, Math.max(area.y, safeY)))
  };
}

function defaultWindowPosition() {
  const area = screen.getPrimaryDisplay().workArea;
  const size = outerWindowSize();
  return clampWindowPosition(
    area.x + Math.round((area.width - size.width) / 2),
    area.y + area.height - size.height
  );
}

function centerWindowPosition() {
  const area = activeDisplay(mainWindow ? mainWindow.getBounds() : null).workArea;
  const size = outerWindowSize();
  return clampWindowPosition(
    area.x + Math.round((area.width - size.width) / 2),
    area.y + Math.round((area.height - size.height) / 2)
  );
}

function collectScreenInfo() {
  if (!cachedDisplays.length) refreshDisplayCache();
  if (!mainWindow || mainWindow.isDestroyed()) {
    return {
      cursor: screen.getCursorScreenPoint(),
      bounds: { x: 0, y: 0, width: WINDOW_WIDTH, height: WINDOW_HEIGHT },
      workArea: screen.getPrimaryDisplay().workArea,
      displays: cachedDisplays,
      displayRevision
    };
  }
  const bounds = mainWindow.getBounds();
  const contentSize = mainWindow.getContentSize();
  const display = screen.getDisplayMatching(bounds);
  return {
    cursor: screen.getCursorScreenPoint(),
    bounds,
    contentSize: { width: contentSize[0], height: contentSize[1] },
    workArea: display.workArea,
    scaleFactor: display.scaleFactor || 1,
    windowSize: { width: bounds.width, height: bounds.height },
    displays: cachedDisplays,
    displayRevision
  };
}

function stopCursorBroadcast() {
  if (cursorTimer) {
    clearInterval(cursorTimer);
    cursorTimer = null;
  }
}

function startCursorBroadcast() {
  stopCursorBroadcast();
  lastBroadcastSig = '';
  cursorTimer = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed() || windowHidden) return;
    if (!mainWindow.isVisible() || mainWindow.isMinimized()) return;
    const cursor = screen.getCursorScreenPoint();
    const bounds = mainWindow.getBounds();
    const sig = `${cursor.x},${cursor.y}|${bounds.x},${bounds.y},${bounds.width},${bounds.height}|${displayRevision}`;
    if (sig === lastBroadcastSig) return;
    lastBroadcastSig = sig;
    const info = collectScreenInfo();
    mainWindow.webContents.send('screen:update', info);
  }, CURSOR_BROADCAST_MS);
}

// ---------------------------------------------------------------------------
// Click-through & window-state management (hidden / locked / interactive)
// ---------------------------------------------------------------------------

function applyIgnoreMouse() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  let nextMode = 'interactive';
  if (windowHidden) {
    nextMode = 'hidden';
  } else if (state.clickThrough) {
    nextMode = 'locked-passthrough';
  } else if (!hoverInteractive) {
    nextMode = 'hover-passthrough';
  }
  if (nextMode === mouseStateApplied) return;
  mouseStateApplied = nextMode;
  if (nextMode === 'interactive') {
    mainWindow.setIgnoreMouseEvents(false);
  } else if (nextMode === 'hover-passthrough') {
    mainWindow.setIgnoreMouseEvents(true, { forward: true });
  } else {
    // Hidden or locked click-through: do NOT pass { forward: true } so Windows
    // removes the global WH_MOUSE_LL hook while locked or hidden.
    mainWindow.setIgnoreMouseEvents(true);
  }
}

function notifyVisibility(visible) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send('window:visibility', { visible: Boolean(visible) });
  }
}

function setHoverInteractive(active) {
  hoverInteractive = Boolean(active);
  applyIgnoreMouse();
}

function hideMainWindow() {
  windowHidden = true;
  hoverInteractive = false;
  stopCursorBroadcast();
  applyIgnoreMouse();
  notifyVisibility(false);
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
    mainWindow.hide();
  }
  rebuildTrayMenu();
}

function ensureLiveWindow() {
  if (!mainWindow || mainWindow.isDestroyed() || rendererGone) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      try {
        mainWindow.destroy();
      } catch (_error) {}
    }
    mainWindow = null;
    rendererGone = false;
    createWindow();
    return true;
  }
  return false;
}

function showMainWindow() {
  const recreated = ensureLiveWindow();
  windowHidden = false;
  if (!recreated && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.showInactive();
    mainWindow.setAlwaysOnTop(true, topMostLevel);
  }
  applyIgnoreMouse();
  notifyVisibility(true);
  startCursorBroadcast();
  rebuildTrayMenu();
}

function summonToCenter() {
  const recreated = ensureLiveWindow();
  const position = centerWindowPosition();
  state.position = position;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setPosition(position.x, position.y);
  }
  scheduleStateSave();
  windowHidden = false;
  if (!recreated && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.showInactive();
    mainWindow.setAlwaysOnTop(true, topMostLevel);
  }
  applyIgnoreMouse();
  notifyVisibility(true);
  startCursorBroadcast();
  if (mainWindow && mainWindow.webContents && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send('pet:summon');
  }
  rebuildTrayMenu();
}

// ---------------------------------------------------------------------------
// Tray (icon generated in-memory — no external paths, no broken icons)
// ---------------------------------------------------------------------------

let crcTable = null;

function crc32(buffer) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc = crcTable[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const output = Buffer.alloc(12 + data.length);
  output.writeUInt32BE(data.length, 0);
  typeBuffer.copy(output, 4);
  data.copy(output, 8);
  output.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
  return output;
}

function pointInTriangle(px, py, a, b, c) {
  const d1 = (px - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (py - b[1]);
  const d2 = (px - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (py - c[1]);
  const d3 = (px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1]);
  const hasNegative = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPositive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNegative && hasPositive);
}

function createTrayPngDataUrl() {
  const size = 32;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const outline = [91, 57, 75, 255];
  const fur = [255, 214, 231, 255];
  const furDark = [246, 160, 195, 255];
  const innerEar = [255, 172, 203, 255];
  const eye = [66, 38, 60, 255];
  const blush = [255, 139, 176, 255];
  const white = [255, 255, 255, 255];

  const leftEar = [[5, 12], [8, 2], [14, 10]];
  const rightEar = [[27, 12], [24, 2], [18, 10]];

  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let color = null;
      const dx = (px - 16) / 10.6;
      const dy = (py - 18) / 8.8;
      const head = dx * dx + dy * dy <= 1;
      const inLeftEar = pointInTriangle(px, py, leftEar[0], leftEar[1], leftEar[2]);
      const inRightEar = pointInTriangle(px, py, rightEar[0], rightEar[1], rightEar[2]);

      if (inLeftEar || inRightEar) {
        color = (inLeftEar && px < 10 && py > 6) || (inRightEar && px > 22 && py > 6)
          ? innerEar
          : furDark;
        if (!head) {
          const tipDistance = inLeftEar ? Math.abs(px - 8) + Math.abs(py - 2) : Math.abs(px - 24) + Math.abs(py - 2);
          if (tipDistance < 2.4) color = outline;
        }
      }

      if (head) {
        color = dy > 0.5 ? furDark : fur;
        const edge = dx * dx + dy * dy;
        if (edge > 0.83) color = outline;
        if (py > 18 && edge < 0.8) color = [255, 224, 238, 255];
      }

      // Rosy cheeks.
      if (Math.hypot(px - 9.4, py - 20.5) < 2 || Math.hypot(px - 22.6, py - 20.5) < 2) color = blush;
      // Eyes with shiny baby-blue glints.
      if (Math.hypot(px - 12, py - 17.3) < 1.5 || Math.hypot(px - 20, py - 17.3) < 1.5) color = eye;
      if (Math.hypot(px - 11.4, py - 16.6) < 0.6 || Math.hypot(px - 19.4, py - 16.6) < 0.6) color = white;
      // Tiny mouth.
      if (py > 20.3 && py < 22.6 && px > 14.2 && px < 17.8 && py > 20.3 + Math.abs(px - 16) * 0.6) {
        color = [196, 83, 118, 255];
      }

      const index = row + 1 + x * 4;
      if (color) {
        raw[index] = color[0];
        raw[index + 1] = color[1];
        raw[index + 2] = color[2];
        raw[index + 3] = color[3];
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
  return 'data:image/png;base64,' + png.toString('base64');
}

function trayIcon() {
  const image = nativeImage.createFromDataURL(createTrayPngDataUrl());
  return image.isEmpty() ? nativeImage.createEmpty() : image;
}

function applyCharacterFromTray(character) {
  if (!Save.CHARACTERS.includes(character)) return;
  state = Save.mergeState(state, { character });
  writeStateNow();
  if (mainWindow && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send('state:sync', state);
    mainWindow.webContents.send('tray:command', { type: 'character', character });
  }
  showMainWindow();
  rebuildTrayMenu();
}

function setClickThroughFromTray(enabled) {
  state = Save.mergeState(state, { clickThrough: Boolean(enabled) });
  hoverInteractive = false;
  writeStateNow();
  applyIgnoreMouse();
  broadcastSync();
  rebuildTrayMenu();
}

function toggleSoundFromTray(enabled) {
  state = Save.mergeState(state, { soundEnabled: Boolean(enabled) });
  writeStateNow();
  broadcastSync();
  rebuildTrayMenu();
}

function broadcastSync() {
  if (mainWindow && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send('state:sync', state);
  }
}

function rebuildTrayMenu() {
  if (!tray || tray.isDestroyed()) return;
  const menu = Menu.buildFromTemplate([
    {
      label: '召唤到屏幕中央',
      click: () => summonToCenter()
    },
    {
      label: windowHidden ? '显示桌宠' : '隐藏桌宠',
      click: () => (windowHidden ? showMainWindow() : hideMainWindow())
    },
    {
      label: '切换角色',
      submenu: [
        {
          label: '白毛雪乃 · Live2D',
          type: 'radio',
          checked: state.character === 'yuki',
          click: () => applyCharacterFromTray('yuki')
        },
        {
          label: '粉毛桃桃 · Q版原画',
          type: 'radio',
          checked: state.character === 'momo',
          click: () => applyCharacterFromTray('momo')
        },
        {
          label: '魔法少女 Mao · Live2D',
          type: 'radio',
          checked: state.character === 'mao',
          click: () => applyCharacterFromTray('mao')
        }
      ]
    },
    { type: 'separator' },
    {
      label: '鼠标穿透模式',
      type: 'checkbox',
      checked: state.clickThrough,
      click: (item) => setClickThroughFromTray(item.checked)
    },
    {
      label: '强力置顶（覆盖任务栏/弹窗）',
      type: 'checkbox',
      checked: topMostLevel === 'screen-saver',
      click: (item) => {
        topMostLevel = item.checked ? 'screen-saver' : 'floating';
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.setAlwaysOnTop(true, topMostLevel);
        }
        rebuildTrayMenu();
      }
    },
    {
      label: '静音切换',
      type: 'checkbox',
      checked: !state.soundEnabled,
      click: (item) => toggleSoundFromTray(!item.checked)
    },
    { type: 'separator' },
    {
      label: '退出桌宠',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  const image = trayIcon();
  const size = image.getSize();
  trayIconInfo = { empty: image.isEmpty(), width: size.width, height: size.height };
  if (isSmokeTest) return;
  tray = new Tray(image);
  tray.setToolTip('Momo & Yuki 二次元桌宠');
  tray.on('click', () => summonToCenter());
  rebuildTrayMenu();
}

// ---------------------------------------------------------------------------
// Window
// ---------------------------------------------------------------------------

function createWindow() {
  const savedPosition = state.position ? clampWindowPosition(state.position.x, state.position.y) : defaultWindowPosition();
  state.position = savedPosition;

  mainWindow = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    x: savedPosition.x,
    y: savedPosition.y,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    resizable: false,
    movable: true,
    useContentSize: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: true,
    show: false,
    roundedCorners: false,
    title: 'Momo & Yuki 二次元桌宠',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false
    }
  });

  // Windows may give a transparent frameless window a couple of pixels of
  // invisible border; re-clamp once the real outer bounds are known so the
  // pet still rests exactly on the work-area edge (never behind the taskbar).
  mainWindow.setContentSize(WINDOW_WIDTH, WINDOW_HEIGHT);
  const correctedPosition = clampWindowPosition(savedPosition.x, savedPosition.y);
  mainWindow.setPosition(correctedPosition.x, correctedPosition.y);
  state.position = correctedPosition;

  mainWindow.setAlwaysOnTop(true, topMostLevel);
  mouseStateApplied = null;
  applyIgnoreMouse();

  mainWindow.loadURL(APP_ORIGIN + '/renderer/index.html');

  mainWindow.once('ready-to-show', () => {
    if (isSmokeTest || windowHidden) return;
    mainWindow.showInactive();
    mainWindow.setAlwaysOnTop(true, topMostLevel);
    notifyVisibility(true);
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      hideMainWindow();
    }
  });

  mainWindow.on('show', () => {
    mainWindow.setAlwaysOnTop(true, topMostLevel);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[Momo] Renderer gone:', details.reason);
    rendererGone = true;
    stopCursorBroadcast();
    if (isSmokeTest) {
      writeSmokeMarker({ ok: false, error: 'renderer-gone:' + details.reason });
      app.exit(2);
      return;
    }
    if (isQuitting) return;
    const now = Date.now();
    crashTimestamps = crashTimestamps.filter((ts) => now - ts < 60000);
    if (crashTimestamps.length < 2) {
      crashTimestamps.push(now);
      setTimeout(() => {
        if (!isQuitting && rendererGone) showMainWindow();
      }, 600);
    }
  });

  if (isSmokeTest) {
    smokeTimer = setTimeout(() => {
      console.error('MOMO_SMOKE_TIMEOUT: renderer never signalled readiness');
      writeSmokeMarker({ ok: false, error: 'renderer-timeout' });
      app.exit(2);
    }, 25000);
  }
}

// ---------------------------------------------------------------------------
// IPC
// ---------------------------------------------------------------------------

function isTrustedSender(event) {
  if (!event || !mainWindow || mainWindow.isDestroyed()) return false;
  if (event.sender !== mainWindow.webContents) return false;
  if (event.senderFrame && mainWindow.webContents.mainFrame && event.senderFrame !== mainWindow.webContents.mainFrame) {
    return false;
  }
  const url = (event.senderFrame && event.senderFrame.url) || (event.sender && event.sender.getURL && event.sender.getURL()) || '';
  return url.startsWith(APP_ORIGIN + '/');
}

function registerIpc() {
  ipcMain.handle('state:load', (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender');
    return state;
  });

  ipcMain.handle('state:save', (event, patch) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender');
    const safePatch = patch && typeof patch === 'object' ? patch : {};
    const before = state;
    state = Save.mergeState(state, safePatch);
    if (safePatch.position && Number.isFinite(Number(safePatch.position.x)) && Number.isFinite(Number(safePatch.position.y))) {
      const clamped = clampWindowPosition(Number(safePatch.position.x), Number(safePatch.position.y));
      state.position = clamped;
    }
    if (state.clickThrough !== before.clickThrough) {
      hoverInteractive = false;
      applyIgnoreMouse();
    }
    if (state.character !== before.character || state.clickThrough !== before.clickThrough || state.soundEnabled !== before.soundEnabled) {
      rebuildTrayMenu();
    }
    scheduleStateSave();
    return state;
  });

  ipcMain.handle('screen:get-info', (event) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender');
    return collectScreenInfo();
  });

  ipcMain.handle('window:set-pos', (event, position) => {
    if (!isTrustedSender(event)) throw new Error('Untrusted IPC sender');
    if (!mainWindow || mainWindow.isDestroyed() || !position || typeof position !== 'object') return null;
    const x = Number(position.x);
    const y = Number(position.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const target = clampWindowPosition(x, y);
    mainWindow.setPosition(target.x, target.y);
    state.position = target;
    scheduleStateSave();
    return target;
  });

  ipcMain.on('mouse:hover', (event, active) => {
    if (!isTrustedSender(event)) return;
    setHoverInteractive(Boolean(active));
  });

  ipcMain.on('app:smoke-ready', (event, rendererReport) => {
    if (!isSmokeTest || !isTrustedSender(event)) return;
    if (smokeTimer) clearTimeout(smokeTimer);
    console.log('MOMO_SMOKE_READY');
    console.log('MOMO_SMOKE_STATE=' + JSON.stringify({ characters: Save.CHARACTERS, accessories: Save.ACCESSORIES }));
    let contentSize = null;
    if (mainWindow && !mainWindow.isDestroyed()) {
      const size = mainWindow.getContentSize();
      contentSize = { width: size[0], height: size[1] };
    }
    writeSmokeMarker({
      ok: true,
      characters: Save.CHARACTERS,
      accessories: Save.ACCESSORIES,
      configured: { width: WINDOW_WIDTH, height: WINDOW_HEIGHT },
      contentSize,
      trayIcon: trayIconInfo,
      renderer: rendererReport && typeof rendererReport === 'object' ? rendererReport : null,
      window: mainWindow && !mainWindow.isDestroyed() ? mainWindow.getBounds() : null
    });
    setTimeout(() => app.exit(0), 80);
  });

  ipcMain.on('app:quit', (event) => {
    if (!isTrustedSender(event)) return;
    isQuitting = true;
    app.quit();
  });

  ipcMain.on('window:center', (event) => {
    if (!isTrustedSender(event)) return;
    summonToCenter();
  });
}

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------

if (gotSingleInstanceLock && !isSmokeTest) {
  app.on('second-instance', () => {
    summonToCenter();
  });
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.momo.yuki.desktop-pet');
  Menu.setApplicationMenu(null);
  registerAppProtocol();
  registerDisplayListeners();
  state = loadStateFromDisk();
  registerIpc();
  createWindow();
  createTray();
  if (!skipInitialWrite) writeStateNow();
  startCursorBroadcast();

  app.on('activate', () => {
    if (!mainWindow) createWindow();
    else summonToCenter();
  });
});

app.on('window-all-closed', () => {
  if (isQuitting) app.quit();
});

app.on('before-quit', () => {
  isQuitting = true;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (cursorTimer) clearInterval(cursorTimer);
  if (mainWindow && !mainWindow.isDestroyed()) {
    const bounds = mainWindow.getBounds();
    state.position = clampWindowPosition(bounds.x, bounds.y);
  }
  writeStateNow();
});

process.on('uncaughtException', (error) => {
  console.error('[Momo] Uncaught exception:', error);
  if (isSmokeTest) {
    writeSmokeMarker({ ok: false, error: 'uncaught-exception:' + error.message });
    app.exit(2);
  }
});
