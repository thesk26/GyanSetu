import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';
import {apiRequest} from '../services/api/client';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarScreen({navigation}) {
  const [today] = useState(new Date());
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(today);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await apiRequest('/api/events?limit=100');
        setEvents((data?.rows||[]).map(event=>({id:event.id,title:event.title,category:event.eventType?.toLowerCase()||'other',date:event.startDate?.slice(0,10),...event})));
      } catch { setEvents([]); }
    };
    load();
  }, []);

  const selectedKey = [
    selected.getFullYear(),
    String(selected.getMonth() + 1).padStart(2, '0'),
    String(selected.getDate()).padStart(2, '0'),
  ].join('-');

  const selectedEvents = events.filter(event => event.date === selectedKey);
  const upcoming = useMemo(() => events
    .filter(event => event.date >= today.toISOString().slice(0, 10))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5), [events, today]);

  const days = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const count = new Date(year, month + 1, 0).getDate();
    const offset = new Date(year, month, 1).getDay();
    return [...Array(offset).fill(null), ...Array.from({length: count}, (_, i) => i + 1)];
  }, [cursor]);

  const changeMonth = delta => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1));

  return (
    <View style={styles.container}>
      <AppHeader title="Academic Calendar" subtitle="Events and important dates" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.monthRow}>
          <Pressable onPress={() => changeMonth(-1)} style={styles.monthButton}><Text style={styles.monthArrow}>‹</Text></Pressable>
          <Text style={styles.monthTitle}>{cursor.toLocaleDateString('en-IN', {month: 'long', year: 'numeric'})}</Text>
          <Pressable onPress={() => changeMonth(1)} style={styles.monthButton}><Text style={styles.monthArrow}>›</Text></Pressable>
        </View>
        <View style={styles.calendar}>
          <View style={styles.weekRow}>
            {WEEKDAYS.map(day => <Text key={day} style={styles.weekday}>{day}</Text>)}
          </View>
          <View style={styles.grid}>
            {days.map((day, index) => {
              if (!day) return <View key={`blank-${index}`} style={styles.day} />;
              const selectedDay = day === selected.getDate() && cursor.getMonth() === selected.getMonth() && cursor.getFullYear() === selected.getFullYear();
              return (
                <Pressable key={day} style={[styles.day, selectedDay && styles.selectedDay]} onPress={() => setSelected(new Date(cursor.getFullYear(), cursor.getMonth(), day))}>
                  <Text style={[styles.dayText, selectedDay && styles.selectedDayText]}>{day}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={styles.sectionTitle}>Events for {selected.toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'})}</Text>
        {selectedEvents.length === 0 ? (
          <View style={styles.emptyCard}><Text style={styles.emptyTitle}>No events on this date</Text><Text style={styles.emptyText}>There are no calendar entries for the selected day.</Text></View>
        ) : selectedEvents.map(event => (
          <Pressable key={event.id} style={styles.eventCard} onPress={() => navigation.navigate('EventDetails', {event})}>
            <View><Text style={styles.eventCategory}>{event.category}</Text><Text style={styles.eventTitle}>{event.title}</Text></View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}

        <Text style={styles.sectionTitle}>Upcoming Events</Text>
        {upcoming.length === 0 ? (
          <View style={styles.emptyCard}><Text style={styles.emptyText}>No upcoming academic events have been added.</Text></View>
        ) : upcoming.map(event => (
          <Pressable key={event.id} style={styles.eventCard} onPress={() => navigation.navigate('EventDetails', {event})}>
            <View><Text style={styles.eventCategory}>{event.category}</Text><Text style={styles.eventTitle}>{event.title}</Text><Text style={styles.eventDate}>{event.date}</Text></View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {paddingHorizontal: 20, paddingBottom: 40},
  monthRow: {height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  monthButton: {width: 40, height: 40, borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center'},
  monthArrow: {fontSize: 26, color: colors.navy, marginTop: -4},
  monthTitle: {fontSize: 16, fontWeight: '800', color: colors.navy},
  calendar: {backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 12},
  weekRow: {flexDirection: 'row', marginBottom: 8},
  weekday: {width: '14.28%', textAlign: 'center', fontSize: 10, fontWeight: '700', color: colors.secondary},
  grid: {flexDirection: 'row', flexWrap: 'wrap'},
  day: {width: '14.28%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center'},
  selectedDay: {backgroundColor: colors.primary, borderRadius: 10},
  dayText: {fontSize: 12, color: colors.navy},
  selectedDayText: {color: colors.white, fontWeight: '800'},
  sectionTitle: {fontSize: 16, fontWeight: '800', color: colors.navy, marginTop: 22, marginBottom: 10},
  emptyCard: {backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 16},
  emptyTitle: {fontSize: 13, fontWeight: '800', color: colors.navy},
  emptyText: {fontSize: 12, color: colors.secondary, marginTop: 5},
  eventCard: {minHeight: 68, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10},
  eventCategory: {fontSize: 9, fontWeight: '800', color: colors.primary, textTransform: 'uppercase'},
  eventTitle: {fontSize: 14, fontWeight: '800', color: colors.navy, marginTop: 4},
  eventDate: {fontSize: 10, color: colors.secondary, marginTop: 4},
  chevron: {fontSize: 25, color: colors.muted},
});
