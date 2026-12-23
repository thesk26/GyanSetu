import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
} from 'react-native';

import {SafeAreaView} from 'react-native-safe-area-context';
import {
  getProfile,
  logoutSession,
} from '../services/storage';

const COLORS = {
  primary: '#2563EB',
  navy: '#172554',
  background: '#F5F8FF',
  white: '#FFFFFF',
  text: '#1E293B',
  secondary: '#64748B',
  border: '#E2E8F0',
  lightBlue: '#EFF6FF',
  red: '#DC2626',
  lightRed: '#FEF2F2',
};

export default function ProfileScreen({profile = {}, navigation}) {
  const [loading, setLoading] = useState(false);
  const [studentProfile, setStudentProfile] = useState(profile);

  useEffect(() => {
    let active = true;

    const refreshProfile = async () => {
        setStudentProfile(null);
      try {
        const userId = profile.backendUserId || profile.id || profile.uid;
        const savedProfile = await getProfile(userId);
        if (active && savedProfile) {
          setStudentProfile(savedProfile);
        }
      } catch (error) {
        if (active) setStudentProfile(null);
        console.error('Profile refresh error:', error);
      }
    };

    const unsubscribe = navigation?.addListener?.('focus', refreshProfile);
    refreshProfile();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [profile.backendUserId, profile.id, profile.uid, navigation]);

  const displayProfile = studentProfile || {};

  const fullName = displayProfile.fullName || 'Student';
  const initial = fullName.charAt(0).toUpperCase();

  const details = [
    {label: 'Email Address', value: displayProfile.email},
    {label: 'Mobile Number', value: displayProfile.mobile},
    {label: 'University', value: displayProfile.university},
    {label: 'College', value: displayProfile.college},
    {label: 'Academic Pattern', value: displayProfile.academicPattern},
    {label: 'Academic Year', value: displayProfile.year},
    {label: 'Branch', value: displayProfile.branch},
    {label: 'Semester', value: displayProfile.semester},
    {label: 'Division', value: displayProfile.division},
    {label: 'Roll Number', value: displayProfile.rollNumber},
  ];

  const handleLogout = () => {
  Alert.alert(
    'Logout',
    'Are you sure you want to logout from GyanSetu?',
    [
      {
        text: 'Cancel',
        style: 'cancel',
      },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            setLoading(true);

            await logoutSession();

            navigation.reset({
              index: 0,
              routes: [{name: 'Login'}],
            });
          } catch (error) {
            console.error('Logout error:', error);
            setLoading(false);
            navigation.reset({
              index: 0,
              routes: [{name: 'Login'}],
            });
            Alert.alert(
              'Signed Out',
              error.message || 'The session was cleared on this device, but server logout could not be confirmed.',
            );
          }
        },
      },
    ],
  );
};

  const handleEditProfile = () => {
    if (!displayProfile.uid) {
      Alert.alert(
        'Profile Unavailable',
        'Your saved profile could not be loaded. Please login again.',
      );
      return;
    }

    navigation.navigate('Registration', {
      basicProfile: displayProfile,
      mode: 'edit',
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={[]}>
      <View style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>

          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>My Profile</Text>
            <Text style={styles.headerSubtitle}>
              Your personal and academic information
            </Text>
          </View>

          {/* Profile Card */}
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>

            <Text style={styles.studentName}>{fullName}</Text>

            <Text style={styles.studentBranch}>
              {displayProfile.branch || 'Engineering Student'}
            </Text>

            <View style={styles.studentBadge}>
              <Text style={styles.studentBadgeText}>
                GyanSetu Student
              </Text>
            </View>
          </View>

          {/* Academic Information */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Academic Information</Text>
          </View>

          <View style={styles.detailsCard}>
            {details.map((item, index) => (
              <View
                key={item.label}
                style={[
                  styles.detailRow,
                  index === details.length - 1 && styles.lastDetailRow,
                ]}>
                <Text style={styles.detailLabel}>{item.label}</Text>
                <Text style={styles.detailValue}>
                  {item.value || 'Not provided'}
                </Text>
              </View>
            ))}
          </View>

          {/* App Information */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>About GyanSetu</Text>
          </View>

          <View style={styles.aboutCard}>
            <Text style={styles.aboutTitle}>GyanSetu</Text>
            <Text style={styles.aboutSubtitle}>
              Learn · Grow · Achieve
            </Text>
            <Text style={styles.aboutDescription}>
              Your engineering learning companion for academic study
              materials and resources.
            </Text>
            <Text style={styles.versionText}>Version 1.0.0</Text>
          </View>

          <Pressable
            style={styles.editButton}
            onPress={handleEditProfile}
            disabled={loading}>
            <Text style={styles.editButtonText}>
              {displayProfile.academicIncomplete ? 'Complete Academic Profile' : 'Add Academic Enrollment'}
            </Text>
          </Pressable>

          <Pressable
            style={styles.settingsButton}
            onPress={() => navigation.navigate('PremiumPackages', {profile: displayProfile})}>
            <Text style={styles.settingsButtonText}>Premium Packages &amp; Purchases</Text>
          </Pressable>

          <Pressable
            style={styles.settingsButton}
            onPress={() => navigation.navigate('AccountSettings')}>
            <Text style={styles.settingsButtonText}>Account Settings</Text>
          </Pressable>

          {/* Logout */}
          <Pressable
            style={styles.logoutButton}
            onPress={handleLogout}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator color={COLORS.red} />
            ) : (
              <>
                <Text style={styles.logoutIcon}>↪</Text>
                <Text style={styles.logoutText}>Logout</Text>
              </>
            )}
          </Pressable>

          <Text style={styles.footer}>
            Made for Engineering Students
          </Text>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 120,
    paddingTop: 10,
  },
  header: {
    paddingTop: 0,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 25,
    fontWeight: '900',
    color: COLORS.navy,
  },
  headerSubtitle: {
    fontSize: 13,
    color: COLORS.secondary,
    marginTop: 5,
  },
  profileCard: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 25,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  avatar: {
    width: 85,
    height: 85,
    borderRadius: 43,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 36,
    fontWeight: '900',
    color: COLORS.white,
  },
  studentName: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.navy,
    marginTop: 15,
    textAlign: 'center',
  },
  studentBranch: {
    fontSize: 13,
    color: COLORS.secondary,
    marginTop: 5,
  },
  studentBadge: {
    backgroundColor: COLORS.lightBlue,
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderRadius: 20,
    marginTop: 13,
  },
  studentBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  sectionHeader: {
    marginTop: 27,
    marginBottom: 13,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.navy,
  },
  detailsCard: {
    backgroundColor: COLORS.white,
    borderRadius: 19,
    paddingHorizontal: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  detailRow: {
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  lastDetailRow: {
    borderBottomWidth: 0,
  },
  detailLabel: {
    fontSize: 11,
    color: COLORS.secondary,
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '700',
    marginTop: 5,
  },
  aboutCard: {
    backgroundColor: COLORS.white,
    borderRadius: 19,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  aboutTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.primary,
  },
  aboutSubtitle: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 4,
  },
  aboutDescription: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.text,
    marginTop: 15,
  },
  versionText: {
    fontSize: 11,
    color: COLORS.secondary,
    marginTop: 14,
  },
  editButton: {
    height: 54,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 27,
  },
  editButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  settingsButton: {
    height: 54,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  settingsButtonText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '800',
  },
  logoutButton: {
    height: 54,
    borderRadius: 16,
    backgroundColor: COLORS.lightRed,
    borderWidth: 1,
    borderColor: '#FECACA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 27,
  },
  logoutIcon: {
    fontSize: 22,
    color: COLORS.red,
    marginRight: 9,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.red,
  },
  footer: {
    textAlign: 'center',
    fontSize: 11,
    color: COLORS.secondary,
    marginTop: 22,
  },
});
