import React from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import colors from '../../theme/colors';

export default function AppLoader({text = 'Loading...'}) {
  return (
    <View style={styles.wrap}>
      <ActivityIndicator size="small" color={colors.primary} />
      {text ? <Text style={styles.text}>{text}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {paddingVertical: 24, alignItems: 'center', justifyContent: 'center'},
  text: {color: colors.secondary, fontSize: 12, marginTop: 8},
});
