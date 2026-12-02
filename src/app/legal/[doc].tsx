import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { BackBar } from '../../components/BackBar';
import { Markdown } from '../../components/Markdown';
import { Screen } from '../../components/ui';
import { LEGAL, type LegalDoc } from '../../lib/legal';
import { colors, type } from '../../theme';

/** The privacy policy or terms of use, readable in the app (no browser, works offline). */
export default function LegalPage() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const page = LEGAL[(doc in LEGAL ? doc : 'privacy') as LegalDoc];
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <BackBar />
      <Screen contentStyle={{ paddingTop: 8, paddingBottom: 60 }}>
        <Text style={[type.title, { marginBottom: 12 }]}>{page.title}</Text>
        <Markdown source={page.body} />
      </Screen>
    </View>
  );
}
