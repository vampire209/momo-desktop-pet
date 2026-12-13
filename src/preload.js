'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, callback) {
  if (typeof callback !== 'function') return function noop() {};
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

/**
 * The entire bridge is intentionally small and explicit. The renderer has no
 * Node access, and every privileged capability goes through a named channel.
 */
contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,

  // Persistence
  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (patch) => ipcRenderer.invoke('state:save', patch),
  onStateSync: (callback) => subscribe('state:sync', callback),

  // Transparent window
  setHoverState: (hovering) => ipcRenderer.send('mouse:hover', Boolean(hovering)),
  setWindowPosition: (position) => ipcRenderer.invoke('window:set-pos', position),
  getScreenInfo: () => ipcRenderer.invoke('screen:get-info'),
  onScreenUpdate: (callback) => subscribe('screen:update', callback),
  summonToCenter: () => ipcRenderer.send('window:center'),

  // Tray / app events
  onTrayCommand: (callback) => subscribe('tray:command', callback),
  onSummon: (callback) => subscribe('pet:summon', callback),
  onVisibilityChange: (callback) => subscribe('window:visibility', callback),
  quit: () => ipcRenderer.send('app:quit'),

  // Automated smoke-test handshake
  smokeReady: (report) => ipcRenderer.send('app:smoke-ready', report || null)
});
