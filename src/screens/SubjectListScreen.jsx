
import React, {useCallback, useEffect, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  StatusBar,
  ActivityIndicator,
  
} from 'react-native';

import {SafeAreaView} from 'react-native-safe-area-context';
import colors from '../theme/colors';
import {
  getSemesterNumber,
  getMySubjects,
} from '../services/academicData';
import {getAcademicOptions} from '../services/api/authApi';
import AppHeader from '../components/common/AppHeader';

const EMPTY_PROFILE = {};
const selectedSemesterKey = userId =>
  `@gyansetu_selected_study_semester:${encodeURIComponent(userId || 'anonymous')}`;

export default function SubjectListScreen({navigation, route}) {
  const profile = route?.params?.profile || EMPTY_PROFILE;
  const materialType = route?.params?.materialType || '';
  const backendUserId = profile.backendUserId || profile.id;

  const [search, setSearch] = useState('');
  const [subjects,setSubjects]=useState([]);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState('');
  const [semesterOptions,setSemesterOptions]=useState([]);
  const [selectedSemesterId,setSelectedSemesterId]=useState(profile.semesterId || '');

  const loadAcademicOptions = useCallback(async () => {
    try {
      const options = await getAcademicOptions();
      const matchingPattern = (options?.academicPatterns || []).find(
        item => item.id === profile.academicPatternId || item.academicYear === profile.academicYear,
      );
      const semesters = matchingPattern?.semesters || [];
      setSemesterOptions(semesters);

      const saved = await AsyncStorage.getItem(selectedSemesterKey(backendUserId));
      if (saved && semesters.some(item => item.id === saved)) {
        setSelectedSemesterId(saved);
      } else {
        setSelectedSemesterId(profile.semesterId || '');
      }
    } catch (error) {
      setSemesterOptions(profile.semesterId ? [{id: profile.semesterId, semesterNumber: getSemesterNumber(profile.semester)}] : []);
    }
  }, [backendUserId, profile.academicPatternId, profile.academicYear, profile.semesterId, profile.semester]);

  const loadSubjects = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setSubjects([]);
    try {
      if (!backendUserId) throw new Error('Your authenticated student profile is unavailable.');
      const rows = await getMySubjects(selectedSemesterId);
      setSubjects(rows.map(row => ({
        ...row,
        offeringId: row.id,
        code: row.code || '',
        name: row.title || row.name || 'Subject',
        description: row.description || '',
        units: Array.isArray(row.units) ? row.units : [],
      })));
    } catch (error) {
      setLoadError(error.message || 'Unable to load subjects.');
    } finally {
      setLoading(false);
    }
  }, [backendUserId, selectedSemesterId]);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  useEffect(() => {
    loadAcademicOptions();
  }, [loadAcademicOptions]);

  const changeStudySemester = async semesterId => {
    setSelectedSemesterId(semesterId);
    await AsyncStorage.setItem(selectedSemesterKey(backendUserId), semesterId);
  };

  const semesterNumber = getSemesterNumber(profile.semester);


  const filteredSubjects = subjects.filter(subject => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return true;
    }

    return (
      subject.name.toLowerCase().includes(query) ||
      subject.code.toLowerCase().includes(query)
    );
  });
  const requiredSubjectCount = filteredSubjects.filter(subject => !subject.isAlternative).length;
  const displaySubjects = [
    ...filteredSubjects.filter(subject => !subject.isAlternative),
    ...filteredSubjects.filter(subject => subject.isAlternative),
  ];

  const firstName = profile.fullName
    ? profile.fullName.trim().split(' ')[0]
    : 'Student';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        backgroundColor={colors.background}
        barStyle="dark-content"
      />
      <AppHeader
        title="My Subjects"
        subtitle={`Hello, ${firstName}`}
        navigation={navigation}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>

        {/* Heading */}
        <View style={styles.headingSection}>
          <Text style={styles.heading}>My Subjects</Text>
          <Text style={styles.subtitle}>
            Explore your semester subjects and learning resources.
          </Text>
        </View>

        {/* Academic Information */}
        <View style={styles.academicCard}>
          <Text style={styles.academicLabel}>
            YOUR ACADEMIC DETAILS
          </Text>

          <Text style={styles.branch}>
            {profile.branch || 'Branch not available'}
          </Text>

          <Text style={styles.academicDetails}>
            {profile.year || 'Year not available'}  ·  {profile.semester || 'Semester not available'}
          </Text>

          {profile.division ? (
            <Text style={styles.academicDetails}>
              Division: {profile.division}
            </Text>
          ) : null}

          {semesterOptions.length > 0 ? (
            <View style={styles.semesterSwitchRow}>
              <Text style={styles.semesterSwitchLabel}>Study semester</Text>
              <View style={styles.semesterSwitchButtons}>
                {semesterOptions.map(option => {
                  const active = selectedSemesterId === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      style={[styles.semesterSwitchButton, active && styles.semesterSwitchButtonActive]}
                      onPress={() => changeStudySemester(option.id)}>
                      <Text style={[styles.semesterSwitchText, active && styles.semesterSwitchTextActive]}>
                        Semester {option.semesterNumber}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        {/* Subject Count */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Semester Subjects
          </Text>

          <Text style={styles.subjectCount}>
            {subjects.length} Subjects
          </Text>
        </View>

        {/* Search */}
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>⌕</Text>

          <TextInput
            style={styles.searchInput}
            placeholder="Search subject or subject code..."
            placeholderTextColor={colors.muted}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* Subject Cards */}
        {loading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.emptyTitle}>Loading subjects...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Unable to load subjects</Text>
            <Text style={styles.emptyDescription}>{loadError}</Text>
            <Pressable onPress={loadSubjects}>
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : filteredSubjects.length > 0 ? (
          displaySubjects.map((subject, index) => (
            <React.Fragment key={`${subject.code}-${subject.id || index}`}>
              {subject.isAlternative && index === requiredSubjectCount ? (
                <View style={styles.alternativeSection}>
                  <Text style={styles.sectionTitle}>Curriculum alternatives</Text>
                  <Text style={styles.alternativeNote}>
                    These options are not all compulsory. Follow your college’s subject-group selection.
                  </Text>
                </View>
              ) : null}
              <Pressable
                style={styles.subjectCard}
                onPress={() =>
                  materialType
                    ? navigation.navigate('MaterialList', {
                        subject,
                        profile,
                        semester: semesterNumber,
                        materialType,
                      })
                    : navigation.navigate('SubjectDetails', {
                        subject: subject,
                        profile: profile,
                        semester: semesterNumber,
                      })
                }>

                <View style={styles.subjectNumber}>
                  <Text style={styles.subjectNumberText}>
                    {String(index + 1).padStart(2, '0')}
                  </Text>
                </View>

                <View style={styles.subjectInfo}>
                  {subject.code ? (
                    <Text style={styles.subjectCode}>
                      {subject.isAlternative
                        ? `${subject.alternativeGroup || 'Optional alternative'} · ${subject.code}`
                        : subject.code}
                    </Text>
                  ) : null}

                  <Text style={styles.subjectName}>
                    {subject.name}
                  </Text>

                  <Text style={styles.subjectHint}>
                    {subject.units.length} published units · View subject materials
                  </Text>
                </View>

                <Text style={styles.subjectArrow}>›</Text>
              </Pressable>
            </React.Fragment>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📚</Text>

            <Text style={styles.emptyTitle}>
              {subjects.length === 0
                ? 'No subjects assigned yet'
                : 'No matching subjects'}
            </Text>

            <Text style={styles.emptyDescription}>
              {subjects.length === 0
                ? 'Published subjects will appear here after your college assigns your academic enrollment.'
                : 'Try searching with another subject name or code.'}
            </Text>
          </View>
        )}

        <Text style={styles.footer}>
          GyanSetu · Learn · Grow · Achieve
        </Text>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 30,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },

  backArrow: {
    fontSize: 25,
    color: colors.navy,
  },

  brand: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
  },

  greeting: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 2,
  },

  headingSection: {
    marginTop: 28,
    marginBottom: 20,
  },

  heading: {
    fontSize: 27,
    fontWeight: '800',
    color: colors.navy,
  },

  subtitle: {
    fontSize: 12,
    color: colors.secondary,
    lineHeight: 19,
    marginTop: 6,
  },

  academicCard: {
    backgroundColor: colors.paleBlue,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 15,
    padding: 16,
    marginBottom: 25,
  },

  academicLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 1,
    marginBottom: 8,
  },

  branch: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.navy,
  },

  academicDetails: {
    fontSize: 12,
    color: colors.secondary,
    marginTop: 5,
  },

  semesterSwitchRow: {
    marginTop: 12,
  },
  semesterSwitchLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.secondary,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  semesterSwitchButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  semesterSwitchButton: {
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: colors.white,
  },
  semesterSwitchButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  semesterSwitchText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  semesterSwitchTextActive: {
    color: colors.white,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.navy,
  },

  subjectCount: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '700',
  },
  alternativeSection: {
    marginTop: 16,
    marginBottom: 8,
  },
  alternativeNote: {
    color: colors.secondary,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
  },

  searchBox: {
    height: 49,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    marginBottom: 17,
  },

  searchIcon: {
    fontSize: 24,
    color: colors.secondary,
    marginRight: 9,
  },

  searchInput: {
    flex: 1,
    fontSize: 12,
    color: colors.navy,
  },

  subjectCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 11,
  },

  subjectNumber: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: colors.paleBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  subjectNumberText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },

  subjectInfo: {
    flex: 1,
  },

  subjectCode: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 5,
  },

  subjectName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.navy,
    lineHeight: 19,
  },

  subjectHint: {
    fontSize: 10,
    color: colors.secondary,
    marginTop: 5,
  },

  subjectArrow: {
    fontSize: 27,
    color: colors.secondary,
    marginLeft: 8,
  },

  emptyState: {
    backgroundColor: colors.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 25,
    alignItems: 'center',
    marginTop: 5,
  },

  emptyIcon: {
    fontSize: 35,
    marginBottom: 12,
  },

  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.navy,
    textAlign: 'center',
  },

  emptyDescription: {
    fontSize: 11,
    color: colors.secondary,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 7,
  },
  retryText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
  },

  footer: {
    textAlign: 'center',
    color: colors.muted,
    fontSize: 10,
    marginTop: 25,
  },
});
