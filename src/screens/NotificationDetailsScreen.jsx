import React, {useEffect} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';

const KEY = '@gyansetu_notifications_v1';

export default function NotificationDetailsScreen({navigation, route}) {
  const notification = route?.params?.notification || {};

  useEffect(() => {
    const markRead = async () => {
      const raw = await AsyncStorage.getItem(KEY);
      const items = raw ? JSON.parse(raw) : [];
      const updated = items.map(item => item.id === notification.id ? {...item, read: true} : item);
      await AsyncStorage.setItem(KEY, JSON.stringify(updated));
    };
    if (notification.id) markRead();
  }, [notification.id]);

  return (
    <View style={styles.container}>
      <AppHeader title="Notification" subtitle="Details" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.category}>{notification.category || 'General announcement'}</Text>
          <Text style={styles.title}>{notification.title || 'Notification'}</Text>
          <Text style={styles.date}>{notification.date || 'Date unavailable'}</Text>
          <View style={styles.divider} />
          <Text style={styles.message}>{notification.message || 'No message available.'}</Text>
          <Text style={styles.status}>Read</Text>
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
  status: {alignSelf: 'flex-start', marginTop: 18, backgroundColor: colors.paleBlue, color: colors.primary, fontSize: 11, fontWeight: '700', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12},
});
