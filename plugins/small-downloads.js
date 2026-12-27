const { withAppBuildGradle } = require('expo/config-plugins');

const START = '    packagingOptions {\n';

/**
 * Updates are downloaded as the difference between two install files. Android's
 * code is normally packed inside, and then one small change makes all of it look
 * different. Left unpacked, only the real change is downloaded. (The other
 * libraries are packed, with useLegacyPackaging in app.json: they rarely change,
 * and packing makes a full download smaller.)
 */
module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    if (c.modResults.contents.split(START).length !== 2) throw new Error('build.gradle looks different: check plugins/small-downloads.js');
    c.modResults.contents = c.modResults.contents.replace(START, `${START}        dex {\n            useLegacyPackaging false\n        }\n`);
    return c;
  });
