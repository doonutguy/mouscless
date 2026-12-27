const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

/**
 * Google's barcode and text readers (ML Kit) work on the phone, but report usage
 * statistics to Google. Without this service they have nowhere to send them,
 * which saves battery and mobile data. Reading works the same.
 */
const SENDER = 'com.google.android.datatransport.runtime.backends.TransportBackendDiscovery';

module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const { manifest } = c.modResults;
    manifest.$['xmlns:tools'] ??= 'http://schemas.android.com/tools';
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    app.service = [...(app.service ?? []).filter((s) => s.$['android:name'] !== SENDER), { $: { 'android:name': SENDER, 'tools:node': 'remove' } }];
    return c;
  });
