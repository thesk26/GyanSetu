import React from 'react';
import {StyleSheet, View} from 'react-native';
import colors from '../../theme/colors';
import {radii, shadows} from '../../theme/layout';

export default function AppCard({children, style}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
});
