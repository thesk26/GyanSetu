import React, {useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';
import {apiRequest} from '../services/api/client';

export default function NotificationsScreen({navigation}) {
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', async () => {
      try {
        const data = await apiRequest('/api/notifications?limit=100');
        setNotifications((data?.rows||[]).map(row=>({id:row.notificationId,category:row.notification?.type||'GENERAL',title:row.notification?.title||'Notification',message:row.notification?.message||'',date:row.createdAt,read:row.isRead})));
      } catch { setNotifications([]); }
    });
    return unsubscribe;
  }, [navigation]);

  const markAllRead = async () => {
    try { await apiRequest('/api/notifications/read-all',{method:'PUT'}); setNotifications(notifications.map(item=>({...item,read:true}))); } catch {}
  };

  const unreadCount = notifications.filter(item => !item.read).length;

  return (
    <View style={styles.container}>
      <AppHeader title="Notifications" subtitle={unreadCount ? `${unreadCount} unread` : 'All caught up'} navigation={navigation} rightText={notifications.length ? 'Mark all read' : null} onRightPress={markAllRead} />
      <ScrollView contentContainerStyle={styles.content}>
        {notifications.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🔔</Text>
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptyText}>Academic and college notifications will appear here when they are added.</Text>
          </View>
        ) : notifications.map(item => (
          <Pressable key={item.id} style={[styles.card, !item.read && styles.unread]} onPress={() => navigation.navigate('NotificationDetails', {notification: item})}>
            <View style={styles.cardTop}>
              <Text style={styles.category}>{item.category}</Text>
              {!item.read ? <View style={styles.dot} /> : null}
            </View>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text numberOfLines={2} style={styles.cardMessage}>{item.message}</Text>
            <Text style={styles.date}>{item.date}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {paddingHorizontal: 20, paddingBottom: 40},
  empty: {marginTop: 90, alignItems: 'center', paddingHorizontal: 30},
  emptyIcon: {fontSize: 38, marginBottom: 14},
  emptyTitle: {fontSize: 17, fontWeight: '800', color: colors.navy},
  emptyText: {fontSize: 12, lineHeight: 18, color: colors.secondary, textAlign: 'center', marginTop: 8},
  card: {backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, marginBottom: 12},
  unread: {borderColor: '#BFDBFE', backgroundColor: '#F8FBFF'},
  cardTop: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  category: {fontSize: 10, fontWeight: '800', color: colors.primary, textTransform: 'uppercase'},
  dot: {width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary},
  cardTitle: {fontSize: 15, fontWeight: '800', color: colors.navy, marginTop: 8},
  cardMessage: {fontSize: 12, lineHeight: 18, color: colors.secondary, marginTop: 5},
  date: {fontSize: 10, color: colors.muted, marginTop: 10},
});
