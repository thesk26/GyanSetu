import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';

export default function AboutScreen({navigation}) {
  return (
    <View style={styles.container}>
      <AppHeader title="About GyanSetu" subtitle="Engineering learning companion" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.logo}><Text style={styles.logoText}>G</Text></View>
          <Text style={styles.name}>GyanSetu</Text>
          <Text style={styles.tagline}>Learn · Grow · Achieve</Text>
          <Text style={styles.description}>GyanSetu helps engineering students navigate academic subjects, units and future study resources through a consistent local-first student experience.</Text>
          <Text style={styles.version}>Version 1.0.0</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {padding: 20},
  card: {backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 24, alignItems: 'center'},
  logo: {width: 72, height: 72, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center'},
  logoText: {fontSize: 44, fontWeight: '800', color: colors.white},
  name: {fontSize: 24, fontWeight: '900', color: colors.navy, marginTop: 14},
  tagline: {fontSize: 12, color: colors.secondary, marginTop: 5},
  description: {fontSize: 13, lineHeight: 21, color: colors.navy, textAlign: 'center', marginTop: 22},
  version: {fontSize: 11, color: colors.secondary, marginTop: 18},
});
