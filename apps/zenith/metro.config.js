// Metro, set up for the shared Zenith packages (packages/*, linked from node_modules/@zenith).
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const packages = path.resolve(__dirname, '../../packages');

// Watch the shared packages so edits there reload the app.
config.watchFolders = [...(config.watchFolders ?? []), packages];
// The shared code uses this app's React, React Native, Query… (never a second copy).
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

// "@zenith/host" is this app's src/host.ts: what the shared code needs from the app.
const host = path.resolve(__dirname, 'src/host.ts');
const resolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@zenith/host') return { type: 'sourceFile', filePath: host };
  return (resolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

// The desktop app's Rust build (src-tauri/target) and the web export aren't app code.
const notApp = [/src-tauri\/target\/.*/, /dist-web\/.*/];
const existing = config.resolver.blockList;
config.resolver.blockList = [...(Array.isArray(existing) ? existing : existing ? [existing] : []), ...notApp];

module.exports = config;
