import { router } from 'expo-router';
import { Walkthrough } from '../../components/Walkthrough';

/** First-launch intro: what Snippets is for, in four calm slides, then sign up. */
export default function Intro() {
  return (
    <Walkthrough
      finishTitle="Get started"
      onFinish={() => router.push('/sign-in')}
      onSkip={() => router.push('/sign-in')}
      secondary={{ title: 'I already have an account', onPress: () => router.push('/sign-in') }}
    />
  );
}
