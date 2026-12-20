const { withAndroidManifest } = require('expo/config-plugins');

/** The Zenith apps this one opens; Android 11+ only lets an app see the apps it declares. */
const SCHEMES = ['zenithstreaming', 'zenithreader'];

/**
 * Declares the sibling apps' link schemes, so Zenith can tell whether Zenith Streaming and Zenith
 * Reader are installed (Settings' Streaming row, the Read tab's "Open Zenith Reader").
 */
module.exports = function withSiblingApps(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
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
    return cfg;
  });
};
