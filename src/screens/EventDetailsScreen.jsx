import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';

export default function EventDetailsScreen({navigation, route}) {
  const event = route?.params?.event || {};
  return (
    <View style={styles.container}>
      <AppHeader title="Event Details" subtitle="Academic calendar" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.category}>{event.category || 'General'}</Text>
          <Text style={styles.title}>{event.title || 'Event'}</Text>
          <Text style={styles.label}>Date</Text><Text style={styles.value}>{event.date || 'Not supplied'}</Text>
          {event.time ? <><Text style={styles.label}>Time</Text><Text style={styles.value}>{event.time}</Text></> : null}
          <Text style={styles.label}>Description</Text>
          <Text style={styles.description}>{event.description || 'No description has been supplied.'}</Text>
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
  title: {fontSize: 21, fontWeight: '800', color: colors.navy, marginTop: 9, marginBottom: 18},
  label: {fontSize: 10, fontWeight: '700', color: colors.secondary, marginTop: 12},
  value: {fontSize: 14, fontWeight: '700', color: colors.navy, marginTop: 4},
  description: {fontSize: 13, lineHeight: 21, color: colors.navy, marginTop: 5},
});
