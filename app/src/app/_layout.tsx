import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { EngineProvider, useEngine } from '../engine/EngineProvider';
import { colors } from '../ui/theme';
import { VoiceProvider } from '../voice/VoiceProvider';

function VoiceRoot({ children }: { children: ReactNode }) {
  const { settings } = useEngine();
  return <VoiceProvider localeOverride={settings.localeOverride}>{children}</VoiceProvider>;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <EngineProvider>
        <VoiceRoot>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }}>
            <Stack.Screen name="index" />
            <Stack.Screen
              name="developer"
              options={{
                headerShown: true,
                title: 'Developer',
                headerStyle: { backgroundColor: colors.bg },
                headerTintColor: colors.text,
                headerShadowVisible: false,
              }}
            />
          </Stack>
        </VoiceRoot>
      </EngineProvider>
    </GestureHandlerRootView>
  );
}
