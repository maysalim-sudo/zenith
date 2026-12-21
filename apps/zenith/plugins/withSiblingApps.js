const { withAndroidManifest } = require('expo/config-plugins');

/** The Zenith apps this one opens; Android 11+ only lets an app see the apps it declares. */
const SCHEMES = ['zenithstreaming', 'zenithreader'];
/** Apps opened by their id because they have no link of their own (Zenith Music: Home's tile). */
const PACKAGES = ['app.zenith.music'];

/** Adds the declarations to a parsed AndroidManifest (once each). */
function addQueries(modResults) {
  const manifest = modResults.manifest;
  manifest.queries = manifest.queries || [{}];
  const q = manifest.queries[0];
  q.intent = q.intent || [];
  for (const scheme of SCHEMES) {
    const has = q.intent.some((i) => i.data?.some((d) => d.$['android:scheme'] === scheme));
    if (!has)
      q.intent.push({
        action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
        data: [{ $: { 'android:scheme': scheme } }],
      });
  }
  q.package = q.package || [];
  for (const name of PACKAGES) {
    if (!q.package.some((p) => p.$['android:name'] === name)) q.package.push({ $: { 'android:name': name } });
  }
  return modResults;
}

/**
 * Declares the sibling apps, so Zenith can tell whether Zenith Streaming and Zenith Reader are
 * installed (their links) and open Zenith Music (its app id).
 */
module.exports = function withSiblingApps(config) {
  return withAndroidManifest(config, (cfg) => {
    addQueries(cfg.modResults);
    return cfg;
  });
};
module.exports.addQueries = addQueries;
