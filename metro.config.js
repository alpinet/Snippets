// Sentry's Metro config adds debug IDs so production stack traces map back to source.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

const config = getSentryExpoConfig(__dirname);

// assets/demo-mine holds your own photos for the "My photos" demo set. It's git-ignored, so
// EAS cloud builds never see it, but a local preview or production build would bundle it.
// Only development builds may include it.
if ((process.env.APP_VARIANT ?? 'development') !== 'development') {
  const mine = /[/\\]assets[/\\]demo-mine[/\\].*/;
  const existing = config.resolver.blockList;
  config.resolver.blockList = existing
    ? [...(Array.isArray(existing) ? existing : [existing]), mine]
    : mine;
}

module.exports = config;
