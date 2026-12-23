
import React, {useCallback, useEffect, useState} from 'react';

import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Pressable,
  StatusBar,
  Alert,
  ActivityIndicator,
  Modal,
  FlatList,
} from 'react-native';

import {SafeAreaView} from 'react-native-safe-area-context';

import {
  clearSkippedAcademicRegistration,
  getProfile,
  skipAcademicRegistration,
} from '../services/storage';
import {
  completeAcademicRegistration,
  getAcademicOptions,
} from '../services/api/authApi';
import colors from '../theme/colors';

export default function RegistrationScreen({navigation, route}) {
  const basicProfile = route?.params?.basicProfile || {};
  const isEditing = route?.params?.mode === 'edit';
  const [studentProfile, setStudentProfile] = useState(basicProfile);
  const userId = studentProfile.backendUserId || studentProfile.uid || studentProfile.id;
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [academicOptions, setAcademicOptions] = useState(null);
  const [academicOptionsError, setAcademicOptionsError] = useState('');
  const [academicLoading, setAcademicLoading] = useState(true);
  const [academicYear, setAcademicYear] = useState('');
  const [collegeBranchId, setCollegeBranchId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [rollNumber, setRollNumber] = useState(studentProfile.rollNumber || '');
  const [loading, setLoading] = useState(false);

  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState('');
  const [dropdownOptions, setDropdownOptions] = useState([]);

  const loadAcademicData = useCallback(async () => {
    setAcademicLoading(true);
    setAcademicOptionsError('');
    try {
      const profile = await getProfile(userId);
      if (!profile) throw new Error('Your authenticated student profile could not be loaded.');
      setStudentProfile(profile);
      setProfileLoaded(true);
      setRollNumber(profile.rollNumber || '');
      if (profile.branchId && profile.semesterId && !isEditing) {
        navigation.reset({
          index: 0,
          routes: [{name: 'Home', params: {profile}}],
        });
        return;
      }
      setAcademicOptions(await getAcademicOptions());
    } catch (error) {
      setAcademicOptionsError(error.message || 'Unable to load your academic options.');
    } finally {
      setAcademicLoading(false);
    }
  }, [isEditing, navigation, userId]);

  useEffect(() => {
    loadAcademicData();
  }, [loadAcademicData]);

  const selectedAcademicPattern = academicOptions?.academicPatterns?.find(
    item => item.academicYear === academicYear,
  );
  const availableDivisions = (academicOptions?.divisions || []).filter(
    item =>
      item.collegeBranchId === collegeBranchId &&
      item.academicYear === academicYear,
  );
  const academicYearOptions = (academicOptions?.academicPatterns || [])
    .filter(item => item.semesters?.length)
    .map(item => ({
      value: item.academicYear,
      label: `${item.name || item.patternCode || 'Academic pattern'} · ${item.academicYear}`,
    }));
  const branchOptions = (academicOptions?.branches || []).map(item => ({
    value: item.id,
    label: item.name,
  }));
  const semesterOptions = (selectedAcademicPattern?.semesters || []).map(item => ({
    value: item.id,
    label: `Semester ${item.semesterNumber}`,
  }));
  const divisionOptions = availableDivisions.map(item => ({
    value: item.id,
    label: item.name,
  }));
  const hasAcademicOptions = academicYearOptions.length > 0 && branchOptions.length > 0;

  const openDropdown = (field, options) => {
    setActiveDropdown(field);
    setDropdownOptions(options);
    setDropdownVisible(true);
  };

  const selectOption = option => {
    if (activeDropdown === 'Academic Pattern / Year') {
      setAcademicYear(option.value);
      setSemesterId('');
      setDivisionId('');
    } else if (activeDropdown === 'Engineering Branch') {
      setCollegeBranchId(option.value);
      setDivisionId('');
    } else if (activeDropdown === 'Semester') {
      setSemesterId(option.value);
    } else if (activeDropdown === 'Division') {
      setDivisionId(option.value);
    }

    setDropdownVisible(false);
  };

  const handleRegistration = async () => {
    if (!academicYear || !collegeBranchId || !semesterId) {
      Alert.alert(
        'Missing Details',
        'Please select an academic pattern and year, branch, and semester.',
      );
      return;
    }

    if (!userId) {
      Alert.alert(
        'Authentication Error',
        'Your account information is missing. Please login again.',
      );
      return;
    }

    try {
      setLoading(true);
      await completeAcademicRegistration({
        academicYear,
        collegeBranchId,
        semesterId,
        divisionId: divisionId || null,
        rollNumber: rollNumber.trim() || undefined,
      });
      await clearSkippedAcademicRegistration(userId);
      const profile = await getProfile(userId);
      if (!profile?.branchId || !profile?.semesterId) {
        throw new Error('Your academic enrollment was saved, but your profile is still incomplete. Please retry.');
      }
      navigation.reset({
        index: 0,
        routes: [
          {
            name: 'Home',
            params: {profile},
          },
        ],
      });
    } catch (error) {
      console.error('Registration error:', error);

      Alert.alert(
        'Registration Failed',
        error.message || 'Unable to save your academic enrollment. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSkipRegistration = async () => {
    const authenticatedUserId = studentProfile.backendUserId;
    if (!profileLoaded || !authenticatedUserId) return;

    try {
      await skipAcademicRegistration(authenticatedUserId);
      navigation.reset({
        index: 0,
        routes: [{name: 'Home', params: {profile: studentProfile}}],
      });
    } catch (error) {
      Alert.alert(
        'Unable to continue',
        error.message || 'Please try again.',
      );
    }
  };

  const renderDropdown = (label, value, placeholder, options) => (
    <View style={styles.fieldContainer}>
      <Text style={styles.label}>{label}</Text>

      <Pressable
        style={styles.dropdown}
        onPress={() => openDropdown(label, options)}
        disabled={loading || academicLoading || options.length === 0}>
        <Text style={value ? styles.dropdownValue : styles.placeholder}>
          {value || placeholder}
        </Text>

        <Text style={styles.dropdownArrow}>⌄</Text>
      </Pressable>
    </View>
  );

  const renderTextField = (label, placeholder, value, setter, options = {}) => (
    <View style={styles.fieldContainer}>
      <Text style={styles.label}>{label}</Text>

      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={setter}
        keyboardType={options.keyboardType || 'default'}
        autoCapitalize={options.autoCapitalize || 'sentences'}
        autoCorrect={false}
        editable={!loading && options.editable !== false}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        backgroundColor={colors.background}
        barStyle="dark-content"
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>

        {/* Heading */}
        <View style={styles.headingContainer}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>G</Text>
          </View>

          <Text style={styles.heading}>
            {isEditing ? 'Add Academic Enrollment' : 'Academic Registration'}
          </Text>

          <Text style={styles.subtitle}>
            {isEditing
              ? 'Add an enrollment for an active academic year.'
              : 'Add academic details now, or complete them later from your profile.'}
          </Text>
        </View>

        {/* Account Information */}
        <View style={styles.accountCard}>
          <Text style={styles.accountLabel}>ACCOUNT INFORMATION</Text>

          <Text style={styles.accountName}>
            {studentProfile.fullName || 'Student'}
          </Text>

          <Text style={styles.accountEmail}>{studentProfile.email || 'Email not provided'}</Text>

          <Text style={styles.accountEmail}>{studentProfile.mobile || 'Mobile not provided'}</Text>
          <Text style={styles.accountEmail}>
            {academicOptions?.college?.university?.name
              ? `University: ${academicOptions.college.university.name}`
              : 'University: Not linked to this college'}
          </Text>
          <Text style={styles.accountEmail}>
            {academicOptions?.college?.name || studentProfile.college || 'College not available'}
          </Text>
        </View>

        {academicLoading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.emptyText}>Loading your institution's academic options...</Text>
          </View>
        ) : academicOptionsError ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>{academicOptionsError}</Text>
            <Pressable
              testID="academic-options-retry-button"
              accessibilityRole="button"
              onPress={loadAcademicData}
              disabled={loading}>
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : academicYearOptions.length === 0 || branchOptions.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>
              {academicOptions?.configurationIssues?.length
                ? academicOptions.configurationIssues.join('\n\n')
                : 'No active academic pattern with semesters and linked branches is available for your college. Ask your college administrator to complete the academic setup before registering.'}
            </Text>
          </View>
        ) : null}

        {!isEditing && profileLoaded && !academicLoading ? (
          <Pressable
            testID="skip-academic-registration-button"
            style={styles.skipButton}
            onPress={handleSkipRegistration}
            disabled={loading}>
            <Text style={styles.skipButtonText}>Continue without academic details</Text>
          </Pressable>
        ) : null}

        {hasAcademicOptions ? (
          <>
            {renderDropdown(
              'Academic Pattern / Year',
              academicYearOptions.find(item => item.value === academicYear)?.label || '',
              'Select an active pattern and academic year',
              academicYearOptions,
            )}

            {renderDropdown(
              'Engineering Branch',
              branchOptions.find(item => item.value === collegeBranchId)?.label || '',
              'Select your branch',
              branchOptions,
            )}

            {renderDropdown(
              'Semester',
              semesterOptions.find(item => item.value === semesterId)?.label || '',
              academicYear ? 'Select a semester' : 'Select an academic year first',
              semesterOptions,
            )}

            {renderDropdown(
              'Division',
              divisionOptions.find(item => item.value === divisionId)?.label || '',
              'Optional · select your division',
              divisionOptions,
            )}

            {renderTextField(
              'Roll Number',
              'Enter your roll number if provided',
              rollNumber,
              setRollNumber,
              {
                autoCapitalize: 'characters',
                editable: !studentProfile.rollNumber,
              },
            )}

            {/* Submit */}
            <Pressable
              testID="complete-registration-button"
              style={[
                styles.submitButton,
                loading && styles.disabledButton,
              ]}
              onPress={handleRegistration}
              disabled={loading || academicLoading || !academicOptions}>

              {loading ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <>
                  <Text style={styles.submitButtonText}>
                    {isEditing ? 'Add Academic Enrollment' : 'Complete Registration'}
                  </Text>

                  <Text style={styles.arrow}>→</Text>
                </>
              )}
            </Pressable>
          </>
        ) : null}

        <Text style={styles.footer}>
          GyanSetu · Learn · Grow · Achieve
        </Text>

      </ScrollView>

      {/* Dropdown Modal */}
      <Modal
        visible={dropdownVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDropdownVisible(false)}>

        <Pressable
          style={styles.modalOverlay}
          onPress={() => setDropdownVisible(false)}>

          <Pressable
            style={styles.modalSheet}
            onPress={() => {}}>

            <View style={styles.modalHandle} />

            <Text style={styles.modalTitle}>
              Select {activeDropdown}
            </Text>

            {dropdownOptions.length === 0 ? (
              <Text style={styles.emptyText}>
                Please select your academic year first.
              </Text>
            ) : (
              <FlatList
                data={dropdownOptions}
                keyExtractor={item => item.value}
                showsVerticalScrollIndicator={false}
                renderItem={({item}) => {
                  const selected = item.value === (
                    activeDropdown === 'Academic Pattern / Year'
                      ? academicYear
                      : activeDropdown === 'Engineering Branch'
                        ? collegeBranchId
                        : activeDropdown === 'Semester'
                          ? semesterId
                          : divisionId
                  );

                  return (
                    <Pressable
                      style={styles.optionRow}
                      onPress={() => selectOption(item)}>

                      <Text style={styles.optionText}>
                        {item.label}
                      </Text>

                      {selected && (
                        <Text style={styles.checkmark}>✓</Text>
                      )}
                    </Pressable>
                  );
                }}
              />
            )}

            <Pressable
              style={styles.cancelButton}
              onPress={() => setDropdownVisible(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>

          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 30,
  },

  headingContainer: {
    alignItems: 'center',
    marginBottom: 25,
  },

  logo: {
    width: 56,
    height: 56,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },

  logoText: {
    color: colors.white,
    fontSize: 37,
    fontWeight: '800',
  },

  heading: {
    fontSize: 23,
    fontWeight: '800',
    color: colors.navy,
    textAlign: 'center',
  },

  subtitle: {
    fontSize: 12,
    color: colors.secondary,
    marginTop: 7,
    textAlign: 'center',
  },

  accountCard: {
    backgroundColor: colors.white,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 22,
  },

  accountLabel: {
    fontSize: 10,
    color: colors.secondary,
    fontWeight: '700',
    letterSpacing: 0.8,
  },

  accountName: {
    fontSize: 16,
    color: colors.navy,
    fontWeight: '800',
    marginTop: 8,
  },

  accountEmail: {
    fontSize: 12,
    color: colors.secondary,
    marginTop: 4,
  },

  fieldContainer: {
    marginBottom: 16,
  },

  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.navy,
    marginBottom: 8,
  },

  input: {
    height: 51,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 13,
    color: colors.navy,
  },

  dropdown: {
    height: 51,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  dropdownValue: {
    fontSize: 13,
    color: colors.navy,
  },

  placeholder: {
    fontSize: 13,
    color: colors.muted,
  },

  dropdownArrow: {
    fontSize: 22,
    color: colors.secondary,
    marginTop: -7,
  },

  submitButton: {
    height: 53,
    backgroundColor: colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: 12,
  },

  skipButton: {
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 8,
  },

  skipButtonText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },

  disabledButton: {
    opacity: 0.7,
  },

  submitButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },

  arrow: {
    color: colors.white,
    fontSize: 18,
    marginLeft: 10,
  },

  footer: {
    textAlign: 'center',
    fontSize: 10,
    color: colors.muted,
    marginTop: 25,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 20, 40, 0.4)',
    justifyContent: 'flex-end',
  },

  modalSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 25,
    maxHeight: '70%',
  },

  modalHandle: {
    width: 42,
    height: 5,
    borderRadius: 5,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: 18,
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.navy,
    marginBottom: 15,
  },

  optionRow: {
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },

  optionText: {
    fontSize: 14,
    color: colors.navy,
    flex: 1,
    paddingRight: 10,
  },

  emptyState: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    marginBottom: 16,
  },

  checkmark: {
    color: colors.primary,
    fontSize: 20,
    fontWeight: '800',
  },

  emptyText: {
    color: colors.secondary,
    paddingVertical: 14,
    fontSize: 13,
    textAlign: 'center',
  },

  retryText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    paddingBottom: 14,
  },

  cancelButton: {
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },

  cancelText: {
    color: colors.navy,
    fontWeight: '700',
    fontSize: 14,
  },
});
