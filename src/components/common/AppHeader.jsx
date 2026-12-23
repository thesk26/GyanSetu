import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import colors from '../../theme/colors';

export default function AppHeader({
  title,
  subtitle,
  navigation,
  onBack,
  rightText,
  onRightPress,
}) {
  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View style={styles.header}>
        {navigation ? (
          <Pressable
            style={styles.backButton}
            onPress={onBack || (() => navigation.goBack())}
            hitSlop={8}>
            <Text style={styles.backArrow}>←</Text>
          </Pressable>
        ) : (
          <View style={styles.backPlaceholder} />
        )}
        <View style={styles.titleWrap}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightText ? (
          <Pressable onPress={onRightPress} hitSlop={8}>
            <Text style={styles.rightText}>{rightText}</Text>
          </Pressable>
        ) : (
          <View style={styles.backPlaceholder} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {backgroundColor: colors.background},
  header: {
    height: 68,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPlaceholder: {width: 42, height: 42},
  backArrow: {fontSize: 24, color: colors.navy, marginTop: -3},
  titleWrap: {flex: 1, marginHorizontal: 12},
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.navy,
  },
  subtitle: {fontSize: 11, color: colors.secondary, marginTop: 2},
  rightText: {fontSize: 12, fontWeight: '700', color: colors.primary},
});
