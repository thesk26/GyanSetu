import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';

const FAQS = [
  ['How do I log in?', 'Use the email or mobile number and password registered on this device.'],
  ['How do I edit my profile?', 'Open Profile, then select Edit Profile and save your updated information.'],
  ['Where are subjects?', 'Open Learn or My Subjects to view subjects for the branch and semester in your profile.'],
  ['Why are no PDFs shown?', 'Actual study materials have not been uploaded yet. Resource areas show empty states until content is supplied.'],
  ['How do I change my password?', 'Open Profile, choose Account Settings, then Change Password and verify your current password.'],
];

export default function FAQScreen({navigation}) {
  const [open, setOpen] = useState(0);
  return (
    <View style={styles.container}>
      <AppHeader title="Frequently Asked Questions" subtitle="Learning and account help" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        {FAQS.map(([question, answer], index) => (
          <Pressable key={question} style={styles.card} onPress={() => setOpen(open === index ? -1 : index)}>
            <View style={styles.row}><Text style={styles.question}>{question}</Text><Text style={styles.arrow}>{open === index ? '⌃' : '⌄'}</Text></View>
            {open === index ? <Text style={styles.answer}>{answer}</Text> : null}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {padding: 20},
  card: {backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 15, marginBottom: 12},
  row: {flexDirection: 'row', alignItems: 'center'},
  question: {flex: 1, fontSize: 14, fontWeight: '800', color: colors.navy},
  arrow: {fontSize: 16, color: colors.primary},
  answer: {fontSize: 12, lineHeight: 19, color: colors.secondary, marginTop: 10},
});
