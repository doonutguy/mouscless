const builtFeatures = require('./plugins/built-features');

/**
 * app.json holds the settings. This only adds the build number, and the list of
 * features the how-to notes may talk about.
 *
 * Android refuses an update whose number isn't higher, and several branches are
 * built at once, so GitHub counts instead of a person: see BUILD_NUMBER in
 * .github/workflows/android.yml.
 */
module.exports = ({ config }) => {
  const build = Number(process.env.BUILD_NUMBER);
  return {
    ...config,
    extra: { ...config.extra, features: builtFeatures() },
    ...(build > 0 ? { android: { ...config.android, versionCode: build } } : {}),
  };
};
