import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';

const ITEMS = [
  {title: 'Frequently Asked Questions', subtitle: 'Account and learning help', route: 'FAQ'},
  {title: 'Contact Support', subtitle: 'Submit a support request form', route: 'ContactSupport'},
  {title: 'About GyanSetu', subtitle: 'App information and version', route: 'About'},
];

export default function HelpSupportScreen({navigation}) {
  return (
    <View style={styles.container}>
      <AppHeader title="Help & Support" subtitle="Find answers and assistance" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        {ITEMS.map(item => (
          <Pressable key={item.title} style={styles.row} onPress={() => navigation.navigate(item.route)}>
            <View style={styles.text}><Text style={styles.title}>{item.title}</Text><Text style={styles.subtitle}>{item.subtitle}</Text></View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {padding: 20},
  row: {height: 76, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 15, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', marginBottom: 12},
  text: {flex: 1},
  title: {fontSize: 14, fontWeight: '800', color: colors.navy},
  subtitle: {fontSize: 11, color: colors.secondary, marginTop: 5},
  chevron: {fontSize: 26, color: colors.muted},
});
