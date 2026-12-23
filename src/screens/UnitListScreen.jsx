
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

export default function UnitListScreen({navigation, route}) {
  const subject = route?.params?.subject || {};
  const profile = route?.params?.profile || {};
  const semester = route?.params?.semester || '';
  const materialType = route?.params?.materialType || 'Notes';

  const units = Array.isArray(subject.units) ? subject.units : [];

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
            <Text style={styles.greeting}>Unit-wise Learning</Text>
          </View>
        </View>

        {/* Subject Information */}
        <View style={styles.subjectCard}>
          <Text style={styles.subjectCode}>
            {subject.code || 'Subject'}
          </Text>

          <Text style={styles.subjectName}>
            {subject.name || 'Subject Name'}
          </Text>

          <Text style={styles.academicInfo}>
            {profile.branch || 'Branch'} · Semester {semester}
          </Text>
        </View>

        {/* Heading */}
        <View style={styles.headingSection}>
          <Text style={styles.heading}>
            {materialType}
          </Text>

          <Text style={styles.subtitle}>
            Explore learning content unit by unit.
          </Text>
        </View>

        {/* Unit List */}
        {units.length > 0 ? (
          units.map((unit, index) => (
            <Pressable
              key={unit.id || index}
              style={styles.unitCard}
              onPress={() =>
              navigation.navigate('UnitDetails', {
                subject,
                profile,
                semester,
                unit,
              })
            }>

              <View style={styles.unitNumber}>
                <Text style={styles.unitNumberText}>
                  {index + 1}
                </Text>
              </View>

              <View style={styles.unitInfo}>
                <Text style={styles.unitTitle}>
                  {unit.title || 'Unit title not provided'}
                </Text>

                <Text style={styles.unitSubtitle}>
                  View topics and study material
                </Text>
              </View>

              <Text style={styles.arrow}>›</Text>
            </Pressable>
          ))
        ) : (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconContainer}>
              <Text style={styles.emptyIcon}>📚</Text>
            </View>

            <Text style={styles.emptyTitle}>
              Units coming soon
            </Text>

            <Text style={styles.emptyDescription}>
              Unit-wise syllabus and notes for this subject
              have not been added yet. They will appear here
              once the academic content is uploaded.
            </Text>
          </View>
        )}

        {/* Information */}
        <View style={styles.infoCard}>
          <Text style={styles.infoIcon}>💡</Text>

          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>
              Learn at your own pace
            </Text>

            <Text style={styles.infoDescription}>
              Each unit will contain topics, notes, PDFs
              and other learning resources.
            </Text>
          </View>
        </View>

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
    padding: 18,
    marginBottom: 25,
  },

  subjectCode: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '800',
  },

  subjectName: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.navy,
    marginTop: 7,
  },

  academicInfo: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 8,
  },

  headingSection: {
    marginBottom: 18,
  },

  heading: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.navy,
  },

  subtitle: {
    fontSize: 12,
    color: colors.secondary,
    marginTop: 6,
  },

  unitCard: {
    backgroundColor: colors.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  unitNumber: {
    width: 45,
    height: 45,
    borderRadius: 13,
    backgroundColor: colors.paleBlue,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 13,
  },

  unitNumberText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },

  unitInfo: {
    flex: 1,
  },

  unitTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.navy,
  },

  unitSubtitle: {
    fontSize: 10,
    color: colors.secondary,
    marginTop: 5,
  },

  arrow: {
    fontSize: 25,
    color: colors.secondary,
  },

  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 25,
    alignItems: 'center',
    marginTop: 5,
  },

  emptyIconContainer: {
    width: 65,
    height: 65,
    borderRadius: 20,
    backgroundColor: colors.paleBlue,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },

  emptyIcon: {
    fontSize: 30,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.navy,
  },

  emptyDescription: {
    fontSize: 12,
    color: colors.secondary,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 9,
  },

  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 15,
    padding: 15,
    marginTop: 22,
  },

  infoIcon: {
    fontSize: 25,
    marginRight: 12,
  },

  infoContent: {
    flex: 1,
  },

  infoTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.navy,
  },

  infoDescription: {
    fontSize: 10,
    color: colors.secondary,
    lineHeight: 16,
    marginTop: 4,
  },

  footer: {
    textAlign: 'center',
    color: colors.muted,
    fontSize: 10,
    marginTop: 25,
  },
});
