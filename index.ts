// The GPS task has to exist before anything else: Android can wake the app for a
// new position without opening a screen.
import './src/devices/track-task';
// The same goes for a tap on the home screen widget.
import './src/widget/task';
// And for the button on the rest bell.
import './src/devices/rest-bell';
import 'expo-router/entry';
