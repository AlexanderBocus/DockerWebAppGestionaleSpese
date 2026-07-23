import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export function LoadingView() {
  const { colors } = useTheme();
  return (
    <View style={styles.container} accessibilityLabel="Caricamento in corso" accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
});
