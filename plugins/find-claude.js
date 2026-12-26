const { withAndroidManifest } = require('expo/config-plugins');

/** Since Android 11 an app can only open another app by name if its manifest lists it. */
module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const { manifest } = c.modResults;
    manifest.queries ??= [];
    if (manifest.queries.length === 0) manifest.queries.push({});
    const [queries] = manifest.queries;
    queries.package = [...(queries.package ?? []), { $: { 'android:name': 'com.anthropic.claude' } }];
    return c;
  });
