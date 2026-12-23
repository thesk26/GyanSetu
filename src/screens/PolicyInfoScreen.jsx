import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';

export default function PolicyInfoScreen({navigation, route}) {
  const kind = route?.params?.kind === 'terms' ? 'terms' : 'privacy';
  const isTerms = kind === 'terms';
  return (
    <View style={styles.container}>
      <AppHeader title={isTerms ? 'Terms and Conditions' : 'Privacy Policy'} subtitle="Draft for review" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.badge}>DRAFT — REVIEW BEFORE PRODUCTION</Text>
          <Text style={styles.title}>{isTerms ? 'Terms and Conditions' : 'Privacy Policy'}</Text>
          <Text style={styles.body}>{isTerms
            ? 'GyanSetu is an academic learning application prototype. Features and content may change as the application is developed. Users should not treat this prototype as an official college policy or production service.'
            : 'GyanSetu stores registered account, profile and preference information locally on the current device using app storage. This prototype does not provide a production privacy backend. Device owners should review local data handling before public release.'}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {padding: 20},
  card: {backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 20},
  badge: {alignSelf: 'flex-start', fontSize: 9, fontWeight: '800', color: colors.warning, backgroundColor: '#FFFBEB', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7},
  title: {fontSize: 21, fontWeight: '800', color: colors.navy, marginTop: 18},
  body: {fontSize: 13, lineHeight: 21, color: colors.navy, marginTop: 12},
});
