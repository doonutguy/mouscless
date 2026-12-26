// The GPS task has to exist before anything else: Android can wake the app for a
// new position without opening a screen.
import './src/devices/track-task';
import 'expo-router/entry';
