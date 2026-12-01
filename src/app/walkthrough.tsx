import { router } from 'expo-router';
import { Walkthrough } from '../components/Walkthrough';

/** "How Snippets works": the intro slides again, from Profile. */
export default function WalkthroughScreen() {
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <Walkthrough finishTitle="Done" onFinish={close} onSkip={close} />;
}
