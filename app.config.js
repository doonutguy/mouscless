/**
 * app.json holds the settings. This only adds the build number.
 *
 * Android refuses an update whose number isn't higher, and several branches are
 * built at once, so GitHub counts instead of a person: see BUILD_NUMBER in
 * .github/workflows/android.yml.
 */
module.exports = ({ config }) => {
  const build = Number(process.env.BUILD_NUMBER);
  return build > 0 ? { ...config, android: { ...config.android, versionCode: build } } : config;
};
