import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** One haptic per user-caused moment, always paired with a visual change. No-op on web. */
export function haptic(kind: 'listen' | 'success' | 'error' | 'select'): void {
  if (Platform.OS === 'web') return;
  const p =
    kind === 'listen'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : kind === 'select'
        ? Haptics.selectionAsync()
        : Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  p.catch(() => undefined);
}
