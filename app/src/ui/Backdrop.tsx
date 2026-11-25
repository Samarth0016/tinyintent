import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { colors } from './theme';

const BLOB = require('../../assets/orb/blob.png');

/** Near-black field with a faint, static haze in the palette colors (no animation: zero cost). */
export function Backdrop() {
  const { width: W, height: H } = useWindowDimensions();
  const spots = [
    { color: colors.pink, size: 420, left: -140, top: -160, opacity: 0.14 },
    { color: colors.blue, size: 420, left: W - 260, top: -180, opacity: 0.12 },
    { color: colors.purple, size: 360, left: W / 2 - 180, top: 40, opacity: 0.1 },
    { color: colors.orange, size: 300, left: -120, top: H - 260, opacity: 0.06 },
  ];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, overflow: 'hidden' }]}>
      {spots.map((s) => (
        <Image
          key={s.color}
          source={BLOB}
          style={{ position: 'absolute', left: s.left, top: s.top, width: s.size, height: s.size, opacity: s.opacity, tintColor: s.color }}
        />
      ))}
    </View>
  );
}
