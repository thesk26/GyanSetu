import React, {useState} from 'react';
import {ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';
import {changePassword} from '../services/storage';

export default function ChangePasswordScreen({navigation}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Missing Details', 'Complete all password fields.');
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert('Weak Password', 'New password must contain at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Password Mismatch', 'Both new passwords must match.');
      return;
    }
    try {
      setLoading(true);
      await changePassword(currentPassword, newPassword);
      Alert.alert('Password Updated', 'Your GyanSetu account password was changed successfully.', [
        {text: 'OK', onPress: () => navigation.goBack()},
      ]);
    } catch (error) {
      Alert.alert('Password Change Failed', error.message || 'Unable to change password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader title="Change Password" subtitle="Secure your GyanSetu account" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {[
          ['Current Password', currentPassword, setCurrentPassword],
          ['New Password', newPassword, setNewPassword],
          ['Confirm New Password', confirmPassword, setConfirmPassword],
        ].map(([label, value, setter]) => (
          <View key={label} style={styles.field}>
            <Text style={styles.label}>{label}</Text>
            <TextInput
              style={styles.input}
              value={value}
              onChangeText={setter}
              secureTextEntry
              editable={!loading}
              autoCapitalize="none"
              placeholderTextColor={colors.muted}
            />
          </View>
        ))}
        <Pressable style={[styles.button, loading && styles.disabled]} onPress={submit} disabled={loading}>
          {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.buttonText}>Update Password</Text>}
        </Pressable>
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
  button: {height: 52, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 8},
  disabled: {opacity: 0.7},
  buttonText: {fontSize: 15, fontWeight: '800', color: colors.white},
});
