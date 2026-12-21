import { Link, Stack } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/ui/text';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View className="flex-1 items-center justify-center bg-background px-5">
        <AppText variant="heading-lg" className="mb-2">
          This screen doesn&apos;t exist.
        </AppText>
        <Link href="/">
          <AppText variant="body-emphasis" className="text-accent-600">
            Go home
          </AppText>
        </Link>
      </View>
    </>
  );
}
