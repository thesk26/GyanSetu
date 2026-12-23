import React, {useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';
import {apiRequest} from '../services/api/client';

export default function AnnouncementsScreen({navigation}) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', async () => {
      try {
        const data = await apiRequest('/api/announcements?limit=100');
        setItems((data?.rows||[]).map(item=>({...item,message:item.description,date:item.publishedAt||item.createdAt,category:item.status?.toLowerCase()||'general'})));
      } catch { setItems([]); }
    });
    return unsubscribe;
  }, [navigation]);

  return (
    <View style={styles.container}>
      <AppHeader title="Announcements" subtitle="College updates" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        {items.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📢</Text>
            <Text style={styles.emptyTitle}>No announcements</Text>
            <Text style={styles.emptyText}>College announcements will appear here when they are available.</Text>
          </View>
        ) : items.map(item => (
          <Pressable key={item.id} style={styles.card} onPress={() => navigation.navigate('AnnouncementDetails', {announcement: item})}>
            <Text style={styles.category}>{item.category || 'General'}</Text>
            <Text style={styles.title}>{item.title}</Text>
            <Text numberOfLines={2} style={styles.message}>{item.message}</Text>
            <Text style={styles.date}>{item.date}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {padding: 20},
  empty: {alignItems: 'center', marginTop: 90, paddingHorizontal: 25},
  emptyIcon: {fontSize: 38, marginBottom: 12},
  emptyTitle: {fontSize: 17, fontWeight: '800', color: colors.navy},
  emptyText: {fontSize: 12, lineHeight: 18, color: colors.secondary, textAlign: 'center', marginTop: 7},
  card: {backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, marginBottom: 12},
  category: {fontSize: 10, fontWeight: '800', color: colors.primary, textTransform: 'uppercase'},
  title: {fontSize: 15, fontWeight: '800', color: colors.navy, marginTop: 8},
  message: {fontSize: 12, lineHeight: 18, color: colors.secondary, marginTop: 6},
  date: {fontSize: 10, color: colors.muted, marginTop: 10},
});
