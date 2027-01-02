import React, {useEffect, useState} from 'react';
import {Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View} from 'react-native';
import AppHeader from '../components/common/AppHeader';
import colors from '../theme/colors';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {changePhoneNumber, getCurrentUser, getProfile, logoutSession} from '../services/storage';
import {getFirebaseIdToken, sendPhoneOtp} from '../services/firebaseAuth';

const NOTIFICATION_KEY = '@gyansetu_notification_preferences';

function SettingsRow({title, subtitle, onPress, right}) {
  return (
    <Pressable style={settingsStyles.row} onPress={onPress}>
      <View style={settingsStyles.rowText}>
        <Text style={settingsStyles.rowTitle}>{title}</Text>
        {subtitle ? (
          <Text style={settingsStyles.rowSubtitle}>{subtitle}</Text>
        ) : null}
      </View>
      {right || <Text style={settingsStyles.chevron}>›</Text>}
    </Pressable>
  );
}

const settingsStyles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowText: {flex: 1},
  rowTitle: {fontSize: 14, fontWeight: '700', color: colors.navy},
  rowSubtitle: {fontSize: 11, color: colors.secondary, marginTop: 4},
  chevron: {fontSize: 26, color: colors.muted},
});

export default function AccountSettingsScreen({navigation}) {
  const [account, setAccount] = useState(null);
  const [notifications, setNotifications] = useState(true);
  const [phoneModal, setPhoneModal] = useState(false);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [phoneLoading, setPhoneLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const user = await getCurrentUser();
        const profile = user ? await getProfile(user.id) : null;
        const saved = await AsyncStorage.getItem(NOTIFICATION_KEY);
        if (active) {
          setAccount(profile);
          setNotifications(saved ? JSON.parse(saved) : true);
        }
      } catch (error) {
        console.error('Account settings load error:', error);
        if (active) setAccount(null);
      }
    };
    load();
    return () => {active = false};
  }, []);

  const toggleNotifications = async value => {
    setNotifications(value);
    await AsyncStorage.setItem(NOTIFICATION_KEY, JSON.stringify(value));
  };

  const sendOtp = async () => {
    const normalized = phone.trim();
    if (!/^\+[1-9][0-9]{7,14}$/.test(normalized)) {
      Alert.alert('Invalid Phone', 'Enter a valid phone number with country code, for example +919876543210.');
      return;
    }
    try {
      setPhoneLoading(true);
      setConfirmation(await sendPhoneOtp(normalized));
      setOtp('');
    } catch (error) {
      Alert.alert('OTP Not Sent', error.message || 'Unable to send the verification code.');
    } finally {
      setPhoneLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (!confirmation || !otp.trim()) {
      Alert.alert('Verification Required', 'Enter the OTP sent to your phone.');
      return;
    }
    try {
      setPhoneLoading(true);
      await confirmation.confirm(otp.trim());
      const idToken = await getFirebaseIdToken(true);
      await changePhoneNumber(idToken);
      setPhoneModal(false);
      setConfirmation(null);
      setPhone('');
      setOtp('');
      const refreshed = await getProfile(account?.backendUserId || account?.id);
      if (refreshed) setAccount(refreshed);
      Alert.alert('Phone Updated', 'Your verified phone number is now associated with this account.');
    } catch (error) {
      Alert.alert('Verification Failed', error.message || 'The OTP could not be verified.');
    } finally {
      setPhoneLoading(false);
    }
  };

  const logout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await logoutSession();
            navigation.reset({index: 0, routes: [{name: 'Login'}]});
          } catch (error) {
            console.error('Logout error:', error);
            navigation.reset({index: 0, routes: [{name: 'Login'}]});
            Alert.alert(
              'Signed Out',
              error.message || 'The session was cleared on this device, but server logout could not be confirmed.',
            );
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <AppHeader title="Account Settings" subtitle="Manage your GyanSetu account" navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Account Information</Text>
        <View style={styles.card}>
          <Text style={styles.accountName}>{account?.fullName || 'Student'}</Text>
          <Text style={styles.accountDetail}>{account?.email || 'Email not provided'}</Text>
          <Text style={styles.accountDetail}>{account?.mobile || 'Mobile not provided'}</Text>
        </View>

        <Text style={styles.sectionTitle}>Security & Preferences</Text>
        <View style={styles.card}>
          <SettingsRow title="Change Password" subtitle="Update your backend account password" onPress={() => navigation.navigate('ChangePassword')} />
          <SettingsRow title="Change Phone Number" subtitle="Verify a new number with Firebase OTP" onPress={() => setPhoneModal(true)} />
          <SettingsRow
            title="Notifications"
            subtitle="Preferences are stored on this device"
            right={<Switch value={notifications} onValueChange={toggleNotifications} trackColor={{false: colors.border, true: colors.primary}} />}
          />
        </View>

        <Text style={styles.sectionTitle}>Support & Information</Text>
        <View style={styles.card}>
          <SettingsRow title="Help & Support" onPress={() => navigation.navigate('HelpSupport')} />
          <SettingsRow title="About GyanSetu" onPress={() => navigation.navigate('About')} />
          <SettingsRow title="Privacy Policy" onPress={() => navigation.navigate('PolicyInfo', {kind: 'privacy'})} />
          <SettingsRow title="Terms and Conditions" onPress={() => navigation.navigate('PolicyInfo', {kind: 'terms'})} />
        </View>

        <Pressable style={styles.logoutButton} onPress={logout}>
          <Text style={styles.logoutText}>Logout</Text>
        </Pressable>
      </ScrollView>
      <Modal
        visible={phoneModal}
        transparent
        animationType="fade"
        onRequestClose={() => setPhoneModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Change Phone Number</Text>
            <Text style={styles.modalSubtitle}>
              {confirmation ? 'Enter the OTP sent by Firebase.' : 'Use the full international format.'}
            </Text>
            {!confirmation ? (
              <TextInput
                style={styles.phoneInput}
                value={phone}
                onChangeText={setPhone}
                placeholder="+919876543210"
                keyboardType="phone-pad"
                editable={!phoneLoading}
                autoComplete="tel"
              />
            ) : (
              <TextInput
                style={styles.phoneInput}
                value={otp}
                onChangeText={setOtp}
                placeholder="6-digit OTP"
                keyboardType="number-pad"
                editable={!phoneLoading}
              />
            )}
            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancel}
                onPress={() => {
                  setPhoneModal(false);
                  setConfirmation(null);
                  setOtp('');
                }}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.modalConfirm, phoneLoading && styles.modalDisabled]}
                disabled={phoneLoading}
                onPress={confirmation ? verifyOtp : sendOtp}>
                <Text style={styles.modalConfirmText}>
                  {phoneLoading ? 'Please wait...' : confirmation ? 'Verify' : 'Send OTP'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.background},
  content: {paddingHorizontal: 20, paddingBottom: 40},
  sectionTitle: {fontSize: 15, fontWeight: '800', color: colors.navy, marginTop: 18, marginBottom: 10},
  card: {backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 16},
  accountName: {fontSize: 16, fontWeight: '800', color: colors.navy, marginTop: 16},
  accountDetail: {fontSize: 12, color: colors.secondary, marginTop: 5, marginBottom: 4},
  logoutButton: {height: 52, borderRadius: 14, borderWidth: 1, borderColor: '#FECACA', backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center', marginTop: 24},
  logoutText: {fontSize: 15, fontWeight: '800', color: colors.error},
  modalBackdrop: {flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', paddingHorizontal: 24},
  modalCard: {backgroundColor: colors.white, borderRadius: 18, padding: 20},
  modalTitle: {fontSize: 18, fontWeight: '800', color: colors.navy},
  modalSubtitle: {fontSize: 12, color: colors.secondary, marginTop: 6, marginBottom: 16},
  phoneInput: {height: 52, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, color: colors.navy},
  modalActions: {flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 18},
  modalCancel: {height: 44, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center'},
  modalCancelText: {color: colors.secondary, fontWeight: '700'},
  modalConfirm: {height: 44, borderRadius: 12, backgroundColor: colors.primary, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center'},
  modalDisabled: {opacity: 0.6},
  modalConfirmText: {color: colors.white, fontWeight: '800'},
});
