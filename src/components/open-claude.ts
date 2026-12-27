import { setStringAsync } from 'expo-clipboard';
import { openApplication } from 'expo-intent-launcher';
import { Linking, Platform } from 'react-native';

/** Android only lets the app find Claude because plugins/find-claude.js names it. */
const CLAUDE = 'com.anthropic.claude';

/** Puts the text on the clipboard and opens Claude. The text goes nowhere until it is pasted. `where` finishes the sentence "Paste it in". */
export async function copyAndOpenClaude(text: string, where: string): Promise<string> {
  // The report is about health, so Android and the keyboard are asked not to show it in previews.
  await setStringAsync(text, { android: { isSensitive: true } });
  try {
    if (Platform.OS !== 'android') throw new Error('Only Android can open an app by name');
    openApplication(CLAUDE);
    return `Copied. Paste it in ${where}.`;
  } catch {
    // No Claude app here, so its website.
    const opened = await Linking.openURL('https://claude.ai/projects').then(() => true, () => false);
    return opened
      ? `Copied. The Claude app was not found, so its website opened instead. Paste it in ${where}.`
      : `Copied, but Claude could not be opened. Open it yourself and paste it in ${where}.`;
  }
}
