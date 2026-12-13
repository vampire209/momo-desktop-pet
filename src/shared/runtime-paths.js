'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ALLOWED_ROOTS = Object.freeze([
  'renderer',
  path.join('src', 'shared'),
  path.join('assets', 'live2d'),
  path.join('assets', 'sprites')
]);

function normalizePrefix(dirPath) {
  const resolved = path.resolve(dirPath);
  const sep = path.sep;
  const withSep = resolved.endsWith(sep) ? resolved : resolved + sep;
  return process.platform === 'win32' ? withSep.toLowerCase() : withSep;
}

function isWithinDir(targetPath, dirPath) {
  const resolvedTarget = path.resolve(targetPath);
  const resolvedDir = path.resolve(dirPath);
  const cmpTarget = process.platform === 'win32' ? resolvedTarget.toLowerCase() : resolvedTarget;
  const cmpDir = process.platform === 'win32' ? resolvedDir.toLowerCase() : resolvedDir;
  return cmpTarget === cmpDir || cmpTarget.startsWith(normalizePrefix(resolvedDir));
}

function resolveAllowedRuntimeFile(projectRoot, rawPathname, options) {
  const opts = options || {};
  let pathname;
  try {
    pathname = decodeURIComponent(String(rawPathname || ''));
  } catch (_error) {
    return null;
  }
  if (!pathname || pathname === '/') pathname = '/renderer/index.html';
  if (pathname.includes('\0') || pathname.includes('\\')) return null;

  const relative = pathname.replace(/^\/+/, '');
  const root = path.resolve(projectRoot);
  const candidate = path.resolve(root, relative);
  if (!isWithinDir(candidate, root)) return null;

  const allowedDirs = ALLOWED_ROOTS.map((rel) => path.resolve(root, rel));
  const matchedDir = allowedDirs.find((dir) => isWithinDir(candidate, dir));
  if (!matchedDir) return null;

  if (opts.checkRealpath !== false) {
    try {
      const realDir = fs.realpathSync(matchedDir);
      let realTarget = fs.realpathSync(candidate);
      const stat = fs.statSync(realTarget);
      if (stat.isDirectory()) {
        realTarget = fs.realpathSync(path.join(realTarget, 'index.html'));
      }
      if (!isWithinDir(realTarget, realDir)) return null;
      return realTarget;
    } catch (_error) {
      return null;
    }
  }

  return candidate;
}

module.exports = {
  ALLOWED_ROOTS,
  resolveAllowedRuntimeFile
};
