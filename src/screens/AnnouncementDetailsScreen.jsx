import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';

export default function AnnouncementDetailsScreen({navigation, route}) {
  const item = route?.params?.announcement || {};
  return (
    <View style={styles.container}>
      <AppHeader title="Announcement" subtitle="Details" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.category}>{item.category || 'General'}</Text>
          <Text style={styles.title}>{item.title || 'Announcement'}</Text>
          <Text style={styles.date}>{item.date || 'Publication date unavailable'}</Text>
          <View style={styles.divider} />
          <Text style={styles.message}>{item.message || 'No announcement details available.'}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {padding: 20},
  card: {backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 20},
  category: {fontSize: 10, fontWeight: '800', color: colors.primary, textTransform: 'uppercase'},
  title: {fontSize: 21, fontWeight: '800', color: colors.navy, marginTop: 10},
  date: {fontSize: 11, color: colors.secondary, marginTop: 8},
  divider: {height: 1, backgroundColor: colors.border, marginVertical: 18},
  message: {fontSize: 14, lineHeight: 22, color: colors.navy},
});
