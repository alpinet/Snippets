import AsyncStorage from '@react-native-async-storage/async-storage';

// Demo convenience: open "How Snippets works" every time the app starts, for showing it to someone.
const KEY = 'walkthrough-on-launch';

export const walkthroughOnLaunch = async () => (await AsyncStorage.getItem(KEY).catch(() => null)) === '1';
export const setWalkthroughOnLaunch = (on: boolean) =>
  (on ? AsyncStorage.setItem(KEY, '1') : AsyncStorage.removeItem(KEY)).catch(() => {});
