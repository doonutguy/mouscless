const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

/** Parts that libraries bring along and this app has no use for. Without them there is less to send and less to knock on. */
const UNUSED = {
  // Google's barcode and text readers report how they are used through this. Without it, those reports are thrown away on the phone.
  service: ['com.google.android.datatransport.runtime.backends.TransportBackendDiscovery'],
  // Push messages from a server. The reminders are made on the phone and don't need it.
  receiver: ['com.google.firebase.iid.FirebaseInstanceIdReceiver'],
};

/** Android's own backup may hold the diary, but only when the phone's screen lock encrypts it. */
const RULES = {
  // Android 12 and newer
  'backup_rules.xml': `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup disableIfNoEncryptionCapabilities="true" />
</data-extraction-rules>
`,
  // Android 9 to 11
  'backup_rules_before_12.xml': `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
  <include domain="file" path="." requireFlags="clientSideEncryption" />
  <include domain="sharedpref" path="." requireFlags="clientSideEncryption" />
</full-backup-content>
`,
};

const withRules = (config) =>
  withDangerousMod(config, [
    'android',
    (c) => {
      const folder = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(folder, { recursive: true });
      for (const [name, text] of Object.entries(RULES)) fs.writeFileSync(path.join(folder, name), text);
      return c;
    },
  ]);

module.exports = (config) =>
  withAndroidManifest(withRules(config), (c) => {
    const { manifest } = c.modResults;
    manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    const [app] = manifest.application;
    app.$['android:dataExtractionRules'] = '@xml/backup_rules';
    app.$['android:fullBackupContent'] = '@xml/backup_rules_before_12';
    for (const [kind, names] of Object.entries(UNUSED)) {
      app[kind] = [...(app[kind] ?? []), ...names.map((name) => ({ $: { 'android:name': name, 'tools:node': 'remove' } }))];
    }
    return c;
  });
