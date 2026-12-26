const { withMainActivity } = require('expo/config-plugins');

const START = 'class MainActivity : ReactActivity() {';

/**
 * Android can close the app in the background and keep its place. A tap on the
 * widget then brings the app back with the link it was first opened with, and
 * hands over the new link separately, before the app can listen. React Native
 * only reads the first one, so the app would open an old screen. This puts the
 * new link in its place.
 */
module.exports = (config) =>
  withMainActivity(config, (c) => {
    if (!c.modResults.contents.includes(START)) throw new Error('MainActivity looks different: check plugins/open-asked-screen.js');
    c.modResults.contents = c.modResults.contents.replace(
      START,
      `${START}
  override fun onNewIntent(intent: android.content.Intent) {
    setIntent(intent)
    super.onNewIntent(intent)
  }
`,
    );
    return c;
  });
