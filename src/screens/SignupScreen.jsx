import React, {useEffect, useState} from 'react';

import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Alert,
  ActivityIndicator,
  FlatList,
  Modal,
} from 'react-native';

import {SafeAreaView} from 'react-native-safe-area-context';

import {registerUser} from '../services/storage';
import {getSignupColleges} from '../services/api/authApi';
import colors from '../theme/colors';

export default function SignupScreen({navigation, route}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(route?.params?.email || '');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [colleges, setColleges] = useState([]);
  const [collegeSearch, setCollegeSearch] = useState('');
  const [collegePickerVisible, setCollegePickerVisible] = useState(false);
  const [collegeLoading, setCollegeLoading] = useState(true);
  const [collegeLoadError, setCollegeLoadError] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    getSignupColleges()
      .then(rows => {
        if (mounted) setColleges(rows);
      })
      .catch(() => {
        if (mounted) setCollegeLoadError('Unable to load active colleges. Check your connection and retry.');
      })
      .finally(() => {
        if (mounted) setCollegeLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const selectedCollege = colleges.find(college => college.id === collegeId);
  const filteredColleges = colleges.filter(college =>
    `${college.name} ${college.code || ''} ${college.city || ''} ${college.state || ''}`
      .toLowerCase()
      .includes(collegeSearch.trim().toLowerCase()),
  );

  const retryCollegeLoad = async () => {
    setCollegeLoading(true);
    setCollegeLoadError('');
    try {
      setColleges(await getSignupColleges());
    } catch {
      setCollegeLoadError('Unable to load active colleges. Check your connection and retry.');
    } finally {
      setCollegeLoading(false);
    }
  };

  const handleSignup = async () => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanMobile = mobile.replace(/\D/g, '');

    if (!collegeLoading && colleges.length === 0 && !collegeLoadError) {
      Alert.alert(
        'No Colleges Available',
        'College setup is unavailable right now. Please try again later.',
      );
      return;
    }

    // Validate required fields
    if (
      !cleanName ||
      !cleanEmail ||
      !cleanMobile ||
      !collegeId.trim() ||
      !password ||
      !confirmPassword
    ) {
      Alert.alert('Missing Details', 'Please complete all fields.');
      return;
    }

    if (cleanName.length < 2) {
      Alert.alert('Invalid Name', 'Please enter your full name.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }

    if (cleanMobile.length !== 10) {
      Alert.alert('Invalid Mobile', 'Enter a valid 10-digit mobile number.');
      return;
    }

    if (password.length < 8) {
      Alert.alert(
        'Weak Password',
        'Password must contain at least 8 characters.',
      );
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Password Mismatch', 'Both passwords must match.');
      return;
    }

    if (!acceptedTerms) {
      Alert.alert(
        'Terms Required',
        'Please accept the Terms and Privacy Policy.',
      );
      return;
    }

    if (!selectedCollege) {
      Alert.alert('College Required', 'Select an active college from the list.');
      setCollegePickerVisible(true);
      return;
    }

    try {
      setLoading(true);

      const basicProfile = await registerUser({
        fullName: cleanName,
        email: cleanEmail,
        mobile: cleanMobile,
        password,
        collegeId: selectedCollege.id,
      });

      // Continue to academic registration
      navigation.replace('Registration', {
        basicProfile,
      });
    } catch (error) {
      console.error('Signup error:', error);

      Alert.alert(
        'Signup Failed',
        error.message || 'Unable to create your account. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const renderInput = (
    label,
    placeholder,
    value,
    setter,
    options = {},
  ) => (
    <View style={styles.fieldContainer}>
      <Text style={styles.label}>{label}</Text>

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          value={value}
          onChangeText={setter}
          secureTextEntry={options.secure || false}
          keyboardType={options.keyboardType || 'default'}
          autoCapitalize={options.autoCapitalize || 'sentences'}
          autoCorrect={false}
          maxLength={options.maxLength}
          editable={!loading}
        />

        {options.toggle && (
          <Pressable
            onPress={options.toggle}
            hitSlop={10}
            disabled={loading}>
            <Text style={styles.showText}>
              {options.visible ? 'HIDE' : 'SHOW'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        backgroundColor={colors.background}
        barStyle="dark-content"
      />

      <KeyboardAvoidingView
        style={styles.flexFill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>

          {/* Back Button */}
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            disabled={loading}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>

          {/* Heading */}
          <View style={styles.headingContainer}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>G</Text>
            </View>

            <Text style={styles.heading}>Create Account</Text>

            <Text style={styles.subtitle}>
              Join GyanSetu and start learning smarter.
            </Text>
          </View>

          {/* Full Name */}
          {renderInput(
            'Full Name',
            'Enter your full name',
            fullName,
            setFullName,
          )}

          {/* Email */}
          {renderInput(
            'Email Address',
            'Enter your email address',
            email,
            setEmail,
            {
              keyboardType: 'email-address',
              autoCapitalize: 'none',
            },
          )}

          {/* Mobile */}
          {renderInput(
            'Mobile Number',
            'Enter 10-digit mobile number',
            mobile,
            setMobile,
            {
              keyboardType: 'phone-pad',
              maxLength: 10,
            },
          )}

          <View style={styles.fieldContainer}>
            <Text style={styles.label}>College</Text>
            <Pressable
              style={styles.inputContainer}
              onPress={() => setCollegePickerVisible(true)}
              disabled={loading || collegeLoading}>
              <Text style={[styles.input, !selectedCollege && styles.placeholder]}>
                {collegeLoading
                  ? 'Loading active colleges...'
                  : selectedCollege
                    ? `${selectedCollege.name}${selectedCollege.code ? ` (${selectedCollege.code})` : ''}`
                    : 'Select your college'}
              </Text>
              <Text style={styles.collegeChevron}>⌄</Text>
            </Pressable>
            {collegeLoadError ? (
              <Pressable onPress={retryCollegeLoad} disabled={collegeLoading}>
                <Text style={styles.collegeError}>
                  {collegeLoading ? 'Loading colleges...' : `${collegeLoadError} Tap to retry.`}
                </Text>
              </Pressable>
            ) : !collegeLoading && colleges.length === 0 ? (
              <Text style={styles.collegeError}>
                No active colleges are available right now. Please try again later.
              </Text>
            ) : null}
          </View>

          {/* Password */}
          {renderInput(
            'Password',
            'Create a password',
            password,
            setPassword,
            {
              secure: !showPassword,
              toggle: () => setShowPassword(!showPassword),
              visible: showPassword,
              autoCapitalize: 'none',
            },
          )}

          {/* Confirm Password */}
          {renderInput(
            'Confirm Password',
            'Re-enter your password',
            confirmPassword,
            setConfirmPassword,
            {
              secure: !showConfirm,
              toggle: () => setShowConfirm(!showConfirm),
              visible: showConfirm,
              autoCapitalize: 'none',
            },
          )}

          {/* Terms and Conditions */}
          <Pressable
            style={styles.termsRow}
            onPress={() => setAcceptedTerms(!acceptedTerms)}
            disabled={loading}>

            <View
              style={[
                styles.checkbox,
                acceptedTerms && styles.checkboxActive,
              ]}>
              {acceptedTerms && (
                <Text style={styles.checkmark}>✓</Text>
              )}
            </View>

            <Text style={styles.termsText}>
              I agree to the{' '}
              <Text style={styles.link}>Terms of Service</Text>
              {' '}and{' '}
              <Text style={styles.link}>Privacy Policy</Text>.
            </Text>
          </Pressable>

          {/* Create Account Button */}
          <Pressable
            style={[
              styles.signupButton,
              loading && styles.disabledButton,
            ]}
            onPress={handleSignup}
            disabled={loading}>

            {loading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Text style={styles.signupButtonText}>
                  Create Account
                </Text>
                <Text style={styles.arrow}>→</Text>
              </>
            )}
          </Pressable>

          {/* Login Link */}
          <View style={styles.loginRow}>
            <Text style={styles.loginText}>
              Already have an account?{' '}
            </Text>

            <Pressable
              onPress={() => navigation.navigate('Login')}
              disabled={loading}>
              <Text style={styles.link}>Login</Text>
            </Pressable>
          </View>

          <Text style={styles.footer}>
            GyanSetu · Learn · Grow · Achieve
          </Text>

        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={collegePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCollegePickerVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.collegeModal}>
            <View style={styles.modalHeading}>
              <Text style={styles.modalTitle}>Choose your college</Text>
              <Pressable onPress={() => setCollegePickerVisible(false)} hitSlop={10}>
                <Text style={styles.modalClose}>Close</Text>
              </Pressable>
            </View>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                value={collegeSearch}
                onChangeText={setCollegeSearch}
                placeholder="Search name, code, or city"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
            <FlatList
              data={filteredColleges}
              keyExtractor={college => college.id}
              keyboardShouldPersistTaps="handled"
              style={styles.collegeList}
              ListEmptyComponent={
                <Text style={styles.emptyColleges}>No active colleges found.</Text>
              }
              renderItem={({item}) => (
                <Pressable
                  style={styles.collegeOption}
                  onPress={() => {
                    setCollegeId(item.id);
                    setCollegePickerVisible(false);
                    setCollegeSearch('');
                  }}>
                  <Text style={styles.collegeName}>{item.name}</Text>
                  <Text style={styles.collegeMeta}>
                    {[item.code, item.city, item.state].filter(Boolean).join(' · ')}
                  </Text>
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flexFill: {
    flex: 1,
  },

  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 15,
    paddingBottom: 25,
  },

  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
  },

  backText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '600',
  },

  headingContainer: {
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 27,
  },

  logo: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },

  logoText: {
    color: colors.white,
    fontSize: 36,
    fontWeight: '800',
  },

  heading: {
    fontSize: 27,
    fontWeight: '800',
    color: colors.navy,
  },

  subtitle: {
    fontSize: 12,
    color: colors.secondary,
    marginTop: 6,
  },

  fieldContainer: {
    marginBottom: 15,
  },

  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.navy,
    marginBottom: 8,
  },

  inputContainer: {
    height: 51,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },

  input: {
    flex: 1,
    height: '100%',
    fontSize: 13,
    color: colors.navy,
  },

  placeholder: {
    color: colors.muted,
    textAlignVertical: 'center',
  },

  collegeChevron: {
    color: colors.secondary,
    fontSize: 18,
  },

  collegeError: {
    color: colors.error,
    fontSize: 11,
    marginTop: 6,
  },

  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 22,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },

  collegeModal: {
    maxHeight: '78%',
    padding: 18,
    borderRadius: 12,
    backgroundColor: colors.white,
  },

  modalHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },

  modalTitle: {
    color: colors.navy,
    fontSize: 17,
    fontWeight: '700',
  },

  modalClose: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },

  collegeList: {
    marginTop: 10,
  },

  collegeOption: {
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },

  collegeName: {
    color: colors.navy,
    fontSize: 14,
    fontWeight: '600',
  },

  collegeMeta: {
    color: colors.secondary,
    fontSize: 11,
    marginTop: 4,
  },

  emptyColleges: {
    paddingVertical: 20,
    color: colors.secondary,
    textAlign: 'center',
    fontSize: 13,
  },

  showText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
    paddingLeft: 8,
  },

  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    marginBottom: 22,
  },

  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  checkboxActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  checkmark: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '800',
  },

  termsText: {
    flex: 1,
    fontSize: 11,
    color: colors.secondary,
    lineHeight: 17,
  },

  link: {
    color: colors.primary,
    fontWeight: '700',
  },

  signupButton: {
    height: 52,
    backgroundColor: colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  disabledButton: {
    opacity: 0.7,
  },

  signupButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },

  arrow: {
    color: colors.white,
    fontSize: 18,
    marginLeft: 10,
  },

  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },

  loginText: {
    color: colors.secondary,
    fontSize: 13,
  },

  footer: {
    textAlign: 'center',
    color: colors.muted,
    fontSize: 10,
    marginTop: 30,
  },
});
