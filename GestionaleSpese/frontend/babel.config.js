module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // react-native-reanimated/plugin (which wraps react-native-worklets/plugin in
    // Reanimated 4) MUST be listed last, per the Reanimated/Expo SDK 57 docs.
    plugins: ['react-native-reanimated/plugin'],
  };
};
