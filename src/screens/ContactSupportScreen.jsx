import React, {useState} from 'react';
import {ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';

export default function ContactSupportScreen({navigation}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('Account');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = () => {
    if (!name.trim() || !email.trim() || !message.trim()) {
      Alert.alert('Missing Details', 'Please complete name, email and issue message.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      Alert.alert('Backend Not Connected', 'Your form is valid, but support submission is not connected to a backend yet.');
    }, 300);
  };

  return (
    <View style={styles.container}>
      <AppHeader title="Contact Support" subtitle="Describe your issue" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {[
          ['Name', name, setName, 'default'],
          ['Email', email, setEmail, 'email-address'],
        ].map(([label, value, setter, keyboard]) => (
          <View key={label} style={styles.field}><Text style={styles.label}>{label}</Text><TextInput style={styles.input} value={value} onChangeText={setter} keyboardType={keyboard} autoCapitalize={keyboard === 'email-address' ? 'none' : 'words'} placeholderTextColor={colors.muted} /></View>
        ))}
        <View style={styles.field}>
          <Text style={styles.label}>Issue Category</Text>
          <View style={styles.chips}>{['Account', 'Login', 'Profile', 'Learning'].map(item => <Pressable key={item} style={[styles.chip, category === item && styles.activeChip]} onPress={() => setCategory(item)}><Text style={[styles.chipText, category === item && styles.activeChipText]}>{item}</Text></Pressable>)}</View>
        </View>
        <View style={styles.field}><Text style={styles.label}>Message</Text><TextInput style={[styles.input, styles.message]} value={message} onChangeText={setMessage} multiline textAlignVertical="top" placeholder="Describe the issue..." placeholderTextColor={colors.muted} /></View>
        <Pressable style={styles.button} onPress={submit} disabled={loading}>{loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.buttonText}>Submit</Text>}</Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {padding: 20},
  field: {marginBottom: 16},
  label: {fontSize: 13, fontWeight: '700', color: colors.navy, marginBottom: 8},
  input: {height: 52, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 14, color: colors.navy},
  message: {height: 130, paddingTop: 14},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  chip: {borderWidth: 1, borderColor: colors.border, borderRadius: 20, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 8},
  activeChip: {backgroundColor: colors.primary, borderColor: colors.primary},
  chipText: {fontSize: 11, color: colors.secondary, fontWeight: '700'},
  activeChipText: {color: colors.white},
  button: {height: 52, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center'},
  buttonText: {fontSize: 15, fontWeight: '800', color: colors.white},
});
