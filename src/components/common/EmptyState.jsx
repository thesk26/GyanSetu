import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import colors from '../../theme/colors';

export default function EmptyState({icon = '📚', title, description}) {
  return (
    <View style={styles.wrap}>
      {icon ? <Text style={styles.icon}>{icon}</Text> : null}
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  icon: {fontSize: 34, marginBottom: 10},
  title: {fontSize: 15, fontWeight: '800', color: colors.navy, textAlign: 'center'},
  description: {
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 7,
    textAlign: 'center',
  },
});
