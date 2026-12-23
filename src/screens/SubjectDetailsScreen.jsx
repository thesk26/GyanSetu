
import React from 'react';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  StatusBar,
} from 'react-native';

import {SafeAreaView} from 'react-native-safe-area-context';
import colors from '../theme/colors';

const MATERIALS = [
  {icon: '📝', title: 'Notes', subtitle: 'Unit-wise notes'},
  {icon: '📄', title: 'PDFs', subtitle: 'Study documents'},
  {icon: '📋', title: 'PYQs', subtitle: 'Previous papers'},
  {icon: '🧪', title: 'Practicals', subtitle: 'Lab resources'},
  {icon: '📚', title: 'References', subtitle: 'Extra resources'},
];

export default function SubjectDetailsScreen({navigation, route}) {
  const subject = route?.params?.subject || {};
  const profile = route?.params?.profile || {};
  const semester = route?.params?.semester || '';
  const units = Array.isArray(subject.units) ? subject.units : [];

  const handleMaterialPress = item => {
  navigation.navigate('MaterialList', {
    subject,
    profile,
    semester,
    materialType: item.title,
  });
};

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        backgroundColor={colors.background}
        barStyle="dark-content"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>

        {/* Header */}
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => navigation.goBack()}>
            <Text style={styles.backArrow}>←</Text>
          </Pressable>

          <View>
            <Text style={styles.brand}>GyanSetu</Text>
            <Text style={styles.greeting}>Subject Details</Text>
          </View>
        </View>

        {/* Subject Card */}
        <View style={styles.subjectCard}>
          <View style={styles.subjectIcon}>
            <Text style={styles.bookIcon}>📘</Text>
          </View>

          <Text style={styles.subjectCode}>
            {subject.code || 'Subject code not available'}
          </Text>

          <Text style={styles.subjectName}>
            {subject.name || 'Subject'}
          </Text>

          <Text style={styles.academicInfo}>
            {profile.branch || 'Branch'} · Semester {semester}
          </Text>

          {subject.isPremium ? (
            <Pressable
              style={[
                styles.premiumBanner,
                subject.hasAccess && styles.premiumUnlockedBanner,
              ]}
              onPress={() =>
                navigation.navigate('PremiumPackages', {subject, profile})
              }>
              <Text
                style={[
                  styles.premiumBannerText,
                  subject.hasAccess && styles.premiumUnlockedText,
                ]}>
                {subject.hasAccess
                  ? '✓ Premium Unlocked'
                  : '🔒 Premium Subject · Buy Now'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Overview */}
        <Text style={styles.sectionTitle}>Subject Overview</Text>

        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Branch</Text>
            <Text style={styles.infoValue}>
              {profile.branch || '—'}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Academic Year</Text>
            <Text style={styles.infoValue}>
              {profile.year || '—'}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Semester</Text>
            <Text style={styles.infoValue}>
              {semester || '—'}
            </Text>
          </View>
        </View>

        {/* Syllabus */}
        <Text style={styles.sectionTitle}>Unit-wise Syllabus</Text>

        <Pressable
          style={styles.emptyCard}
          onPress={() =>
            navigation.navigate('UnitList', {
              subject,
              profile,
              semester,
              materialType: 'Syllabus',
            })
          }>
          <Text style={styles.emptyIcon}>📖</Text>

          <Text style={styles.emptyTitle}>
            {units.length
              ? `${units.length} published units available`
              : 'No published units available'}
          </Text>

          <Text style={styles.emptySubtitle}>
            {units.length
              ? 'Open the unit list to view the unit titles and study resources returned by your college.'
              : 'Your college has not published any units for this subject yet.'}
          </Text>
        </Pressable>

        {/* Study Materials */}
        <Text style={styles.sectionTitle}>Study Materials</Text>

        {MATERIALS.map(item => (
          <Pressable
            key={item.title}
            style={styles.materialCard}
            onPress={() => handleMaterialPress(item)}>

            <View style={styles.materialIcon}>
              <Text style={styles.materialEmoji}>
                {item.icon}
              </Text>
            </View>

            <View style={styles.materialInfo}>
              <Text style={styles.materialTitle}>
                {item.title}
              </Text>

              <Text style={styles.materialSubtitle}>
                {item.subtitle}
              </Text>
            </View>

            <Text style={styles.arrow}>›</Text>
          </Pressable>
        ))}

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
    marginBottom: 25,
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

  subjectCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    alignItems: 'center',
    marginBottom: 25,
  },

  subjectIcon: {
    width: 62,
    height: 62,
    borderRadius: 18,
    backgroundColor: colors.paleBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },

  bookIcon: {
    fontSize: 30,
  },

  subjectCode: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  subjectName: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.navy,
    textAlign: 'center',
    marginTop: 8,
  },

  academicInfo: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 9,
    textAlign: 'center',
  },

  premiumBanner: {
    marginTop: 14,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },

  premiumUnlockedBanner: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },

  premiumBannerText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '800',
  },

  premiumUnlockedText: {
    color: '#047857',
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.navy,
    marginBottom: 13,
    marginTop: 5,
  },

  infoCard: {
    backgroundColor: colors.white,
    borderRadius: 15,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 25,
  },

  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },

  infoLabel: {
    fontSize: 12,
    color: colors.secondary,
  },

  infoValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.navy,
    flexShrink: 1,
    textAlign: 'right',
    marginLeft: 12,
  },

  divider: {
    height: 1,
    backgroundColor: colors.border,
  },

  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: 15,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 25,
  },

  emptyIcon: {
    fontSize: 32,
    marginBottom: 10,
  },

  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.navy,
  },

  emptySubtitle: {
    fontSize: 11,
    color: colors.secondary,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 7,
  },

  materialCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },

  materialIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.paleBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  materialEmoji: {
    fontSize: 21,
  },

  materialInfo: {
    flex: 1,
  },

  materialTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.navy,
  },

  materialSubtitle: {
    fontSize: 10,
    color: colors.secondary,
    marginTop: 4,
  },

  arrow: {
    fontSize: 25,
    color: colors.secondary,
  },

  footer: {
    textAlign: 'center',
    color: colors.muted,
    fontSize: 10,
    marginTop: 25,
  },
});
