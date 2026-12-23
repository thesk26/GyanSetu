import React, {useCallback, useEffect, useState} from 'react';

import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
} from 'react-native';

import colors from '../theme/colors';
import {getMySubjects} from '../services/academicData';

const MATERIAL_TYPES = [
  {
    id: 'Notes',
    icon: '📄',
    subtitle: 'Unit-wise notes',
    color: '#2563EB',
    background: '#EFF6FF',
  },
  {
    id: 'PYQs',
    icon: '📋',
    subtitle: 'Previous question papers',
    color: '#7C3AED',
    background: '#F5F3FF',
  },
  {
    id: 'Practicals',
    icon: '🧪',
    subtitle: 'Manuals and journals',
    color: '#EA580C',
    background: '#FFF7ED',
  },
  {
    id: 'References',
    icon: '📚',
    subtitle: 'Additional resources',
    color: '#0D9488',
    background: '#F0FDFA',
  },
];

const FILTER_CATEGORIES = [
  'All',
  'Notes',
  'PYQs',
  'Practicals',
  'References',
];

export default function LearnScreen({profile = {}, navigation}) {
  const backendUserId = profile.backendUserId || profile.id;
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [subjects, setSubjects] = useState([]);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [subjectsError, setSubjectsError] = useState('');

  const firstName = profile.fullName
    ? profile.fullName.trim().split(' ')[0]
    : 'Student';

  const hasAcademicProfile =
    profile.year && profile.branch && profile.semester;

  const openSubjects = () => {
    navigation.navigate('SubjectList', {profile});
  };

  const loadSubjects = useCallback(async () => {
    setSubjectsLoading(true);
    setSubjectsError('');
    setSubjects([]);
    try {
      if (!backendUserId) throw new Error('Your authenticated student profile is unavailable.');
      const rows = await getMySubjects();
      setSubjects(rows);
    } catch (error) {
      setSubjectsError(error.message || 'Unable to load your subjects.');
    } finally {
      setSubjectsLoading(false);
    }
  }, [backendUserId]);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  const visibleSubjects = subjects.filter(subject => {
    const query = search.trim().toLowerCase();
    return (
      !query ||
      String(subject.title || subject.name || '').toLowerCase().includes(query) ||
      String(subject.code || '').toLowerCase().includes(query)
    );
  });
  const requiredSubjects = visibleSubjects.filter(subject => !subject.isAlternative);
  const alternativeSubjects = visibleSubjects.filter(subject => subject.isAlternative);

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerBrand}>
            <Image
              source={require('../assets/images/logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
        
            <View style={styles.headerText}>
              <Text style={styles.brand}>GyanSetu</Text>
        
              <Text style={styles.greeting}>
                Study Library · {firstName}
              </Text>
            </View>
          </View>
        
          <View style={styles.headerIcon}>
            <Text style={styles.headerIconText}>📥</Text>
          </View>
        </View>
        {/* Page Heading */}
        <View style={styles.headingSection}>
          <Text style={styles.heading}>
            Study Material
          </Text>

          <Text style={styles.subtitle}>
            Everything you need for your engineering studies.
          </Text>
        </View>

        {/* Academic Profile */}
        <View style={styles.academicCard}>
          <Text style={styles.academicLabel}>
            YOUR ACADEMIC DETAILS
          </Text>

          {hasAcademicProfile ? (
            <>
              <Text style={styles.branch}>
                {profile.branch}
              </Text>

              <Text style={styles.academicDetails}>
                {profile.year} · {profile.semester}
              </Text>

              {profile.division ? (
                <Text style={styles.academicDetails}>
                  Division: {profile.division}
                </Text>
              ) : null}
            </>
          ) : (
            <>
              <Text style={styles.academicDetails}>
                Academic enrollment is not complete. You can still browse published study content.
              </Text>
              <Pressable
                onPress={() => navigation.navigate('Registration', {basicProfile: profile})}>
                <Text style={styles.exploreLink}>Complete academic registration →</Text>
              </Pressable>
            </>
          )}
        </View>

        {/* Search */}
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>⌕</Text>

          <TextInput
            style={styles.searchInput}
            placeholder="Search subjects or study material..."
            placeholderTextColor={colors.muted}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* Material Categories */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Browse Material
          </Text>
          <Pressable onPress={() => navigation.navigate('PremiumPackages', {profile})}>
            <Text style={styles.viewAll}>
              Premium Access →
            </Text>
          </Pressable>
        </View>

        <View style={styles.categoryGrid}>
          {MATERIAL_TYPES.map(item => {
            const selected = activeCategory === item.id;

            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  setActiveCategory(item.id);
                  if (visibleSubjects.length === 1) {
                    navigation.navigate('MaterialList', {
                      subject: {...visibleSubjects[0], name: visibleSubjects[0].title || visibleSubjects[0].name},
                      profile,
                      semester: visibleSubjects[0].semester || profile.semester,
                      materialType: item.id,
                    });
                  } else {
                    navigation.navigate('SubjectList', {profile, materialType: item.id});
                  }
                }}
                style={[
                  styles.categoryCard,
                  {backgroundColor: item.background},
                  selected && styles.selectedCategory,
                ]}>

                <Text style={styles.categoryIcon}>
                  {item.icon}
                </Text>

                <Text
                  style={[
                    styles.categoryTitle,
                    {color: item.color},
                  ]}>
                  {item.id}
                </Text>

                <Text style={styles.categorySubtitle}>
                  {item.subtitle}
                </Text>

              </Pressable>
            );
          })}
        </View>

        {/* Your Subjects */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Your Subjects
          </Text>

          <Pressable onPress={openSubjects}>
            <Text style={styles.viewAll}>
              View All →
            </Text>
          </Pressable>
        </View>

        {/* Category Filters */}
        <View style={styles.filterRow}>
          {FILTER_CATEGORIES.map(category => {
            const selected = activeCategory === category;

            return (
              <Pressable
                key={category}
                onPress={() => setActiveCategory(category)}
                style={[
                  styles.filterChip,
                  selected && styles.activeFilterChip,
                ]}>

                <Text
                  style={[
                    styles.filterText,
                    selected && styles.activeFilterText,
                  ]}>
                  {category}
                </Text>

              </Pressable>
            );
          })}
        </View>

        {subjectsLoading ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Loading your subjects...</Text>
          </View>
        ) : subjectsError ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Unable to load subjects</Text>
            <Text style={styles.emptyDescription}>{subjectsError}</Text>
            <Pressable onPress={loadSubjects}>
              <Text style={styles.exploreLink}>Retry</Text>
            </Pressable>
          </View>
        ) : visibleSubjects.length ? (
          <>
            {requiredSubjects.slice(0, 4).map(subject => (
              <Pressable
                key={subject.id}
                style={styles.backendSubjectCard}
                onPress={() =>
                  navigation.navigate('SubjectDetails', {
                    subject: {
                      ...subject,
                      name: subject.title || subject.name,
                    },
                    profile,
                    semester: subject.semester || profile.semester,
                  })
                }>
                <Text style={styles.backendSubjectCode}>
                  {subject.code || 'Subject'}
                  {subject.isPremium ? (subject.hasAccess ? ' · UNLOCKED' : ' · PREMIUM') : ''}
                </Text>
                <Text style={styles.backendSubjectName}>{subject.title || subject.name}</Text>
                <Text style={styles.backendSubjectUnits}>
                  {(subject.units || []).length} published units
                </Text>
              </Pressable>
            ))}
            {alternativeSubjects.length ? (
              <>
                <Text style={styles.alternativeHeading}>Curriculum alternatives · not all compulsory</Text>
                <Text style={styles.emptyDescription}>
                  Your college determines which alternative applies. These are shown separately from required subjects.
                </Text>
                {alternativeSubjects.slice(0, 4).map(subject => (
                  <Pressable
                    key={subject.id}
                    style={styles.backendSubjectCard}
                    onPress={() =>
                      navigation.navigate('SubjectDetails', {
                        subject: {
                          ...subject,
                          name: subject.title || subject.name,
                        },
                        profile,
                        semester: subject.semester || profile.semester,
                      })
                    }>
                    <Text style={styles.backendSubjectCode}>
                      {subject.alternativeGroup || 'Optional alternative'}
                    </Text>
                    <Text style={styles.backendSubjectName}>{subject.title || subject.name}</Text>
                    <Text style={styles.backendSubjectUnits}>
                      {(subject.units || []).length} published units
                    </Text>
                  </Pressable>
                ))}
              </>
            ) : null}
          </>
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Text style={styles.emptyIcon}>📚</Text>
            </View>
            <Text style={styles.emptyTitle}>
              {subjects.length ? 'No matching subjects' : 'No subjects assigned yet'}
            </Text>
            <Text style={styles.emptyDescription}>
              {subjects.length
                ? 'Try another subject name or code.'
                : 'Published subjects will appear here after your college assigns your academic enrollment.'}
            </Text>
            {!subjects.length ? (
              <Pressable onPress={openSubjects}>
                <Text style={styles.exploreLink}>Browse Subjects →</Text>
              </Pressable>
            ) : null}
          </View>
        )}

        {/* Download Information */}
        <View style={styles.downloadCard}>
          <Text style={styles.downloadIcon}>📥</Text>

          <View style={styles.flexFill}>
            <Text style={styles.downloadTitle}>
              Study Anywhere
            </Text>

            <Text style={styles.downloadDescription}>
              View PDFs online or download them for offline study.
            </Text>
          </View>
        </View>

        {/* Footer */}
        <Text style={styles.footer}>
          GyanSetu · Learn · Grow · Achieve
        </Text>

      </ScrollView>
    </View>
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
    paddingHorizontal: 20,
    paddingTop: 0,
    paddingBottom: 50,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  brand: {
    fontSize: 25,
    fontWeight: '800',
    color: colors.primary,
  },

  greeting: {
    fontSize: 12,
    color: colors.secondary,
    marginTop: 3,
  },

  headerIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerIconText: {
    fontSize: 21,
  },

  // Page Heading
  headingSection: {
    marginTop: 3,
    marginBottom: 20,
  },

  heading: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.navy,
  },

  subtitle: {
    fontSize: 15,
    color: colors.secondary,
    marginTop: 7,
    lineHeight: 18,
  },

  headerBrand: {
  flexDirection: 'row',
  alignItems: 'center',
  flex: 1,
  },
  
  logo: {
    width: 100,
    height: 100,
    marginRight: 8,
  },
  
  headerText: {
    justifyContent: 'center',
  },

  // Academic Profile
  academicCard: {
    backgroundColor: colors.paleBlue,
    borderWidth: 1,
    borderColor: '#5899ed',
    borderRadius: 15,
    padding: 16,
    marginBottom: 20,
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

  // Search
  searchBox: {
    height: 50,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    marginBottom: 26,
  },

  searchIcon: {
    fontSize: 25,
    color: colors.secondary,
    marginRight: 9,
  },

  searchInput: {
    flex: 1,
    fontSize: 12,
    color: colors.navy,
  },

  // Section Headers
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.navy,
  },

  viewAll: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },

  // Material Categories
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 25,
  },

  categoryCard: {
    width: '48%',
    minHeight: 125,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },

  selectedCategory: {
    borderColor: colors.primary,
  },

  categoryIcon: {
    fontSize: 25,
    marginBottom: 9,
  },

  categoryTitle: {
    fontSize: 14,
    fontWeight: '700',
  },

  categorySubtitle: {
    fontSize: 10,
    color: colors.secondary,
    marginTop: 5,
  },

  // Filters
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 17,
  },

  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },

  activeFilterChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },

  filterText: {
    fontSize: 11,
    color: colors.secondary,
    fontWeight: '600',
  },

  activeFilterText: {
    color: colors.white,
  },

  // Explore Subjects
  emptyState: {
    backgroundColor: colors.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 25,
    alignItems: 'center',
    marginBottom: 18,
  },

  emptyIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: colors.paleBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },

  emptyIcon: {
    fontSize: 29,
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
  backendSubjectCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  backendSubjectCode: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
  },
  backendSubjectName: {
    color: colors.navy,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 5,
  },
  backendSubjectUnits: {
    color: colors.secondary,
    fontSize: 10,
    marginTop: 5,
  },
  alternativeHeading: {
    color: colors.navy,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
  },

  exploreLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 14,
  },

  // Download Card
  downloadCard: {
    backgroundColor: '#F0FDFA',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  downloadIcon: {
    fontSize: 25,
  },

  downloadTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.navy,
  },

  downloadDescription: {
    fontSize: 10,
    color: colors.secondary,
    marginTop: 4,
    lineHeight: 16,
  },

  footer: {
    textAlign: 'center',
    fontSize: 10,
    color: colors.muted,
    marginTop: 25,
  },
});
