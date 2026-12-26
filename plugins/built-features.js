/**
 * Which features this build has, for the how-to notes. Several features are
 * built on their own branches, and a note about a button that isn't there would
 * only confuse. So a note can name a feature here, and it stays hidden until
 * the code of that feature is in the build. Nothing has to be switched on.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const has = (file, word = '') => {
  try {
    return fs.readFileSync(path.join(root, file), 'utf8').includes(word);
  } catch {
    return false;
  }
};

module.exports = () => ({
  sleep: has('src/app/sleep.tsx'),
  signs: has('src/app/signs.tsx'),
  gentle: has('src/lib/gentle.ts'),
  avoid: has('src/lib/avoid.ts'),
  gpsready: has('src/app/track.tsx', 'GPS is ready'),
  scale: has('src/app/devices.tsx', 'Last weigh-in shared'),
});
