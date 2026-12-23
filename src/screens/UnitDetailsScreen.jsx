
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

const COLORS = {
  primary: '#2563EB',
  navy: '#172554',
  background: '#F5F8FF',
  white: '#FFFFFF',
  text: '#1E293B',
  secondary: '#64748B',
  border: '#E2E8F0',
  lightBlue: '#EFF6FF',
};

const RESOURCES = [
  {icon: '📝', title: 'Notes', subtitle: 'Unit-wise study notes'},
  {icon: '📄', title: 'PDFs', subtitle: 'PDF documents'},
  {icon: '📋', title: 'PYQs', subtitle: 'Previous questions'},
  {icon: '🧪', title: 'Practicals', subtitle: 'Practical resources'},
  {icon: '📚', title: 'References', subtitle: 'Additional learning'},
];

export default function UnitDetailsScreen({navigation, route}) {
  const {
    subject = {},
    profile = {},
    semester = '',
    unit = {},
  } = route?.params || {};

  const subjectName = subject.name || subject.title || 'Selected Subject';
  const subjectCode = subject.code || '';

  const unitNumber = unit.number || unit.unitNumber || '';
  const unitName =
    unit.title || unit.name || (unitNumber ? `Unit ${unitNumber}` : 'Selected Unit');

  const handleResourcePress = item => {
    navigation.navigate('MaterialList', {
      subject,
      profile,
      semester,
      unit,
      materialType: item.title,
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar
        backgroundColor={COLORS.background}
        barStyle="dark-content"
      />

      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => navigation.goBack()}>
            <Text style={styles.backArrow}>←</Text>
          </Pressable>

          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Unit Details</Text>
            <Text style={styles.headerSubtitle}>
              Explore your unit resources
            </Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>

          {/* Subject Card */}
          <View style={styles.subjectCard}>
            <View style={styles.subjectIcon}>
              <Text style={styles.subjectIconText}>📘</Text>
            </View>

            <View style={styles.subjectInfo}>
              <Text style={styles.subjectName}>{subjectName}</Text>

              {subjectCode ? (
                <Text style={styles.subjectCode}>{subjectCode}</Text>
              ) : null}

              <Text style={styles.semesterText}>
                {semester ? `Semester ${semester}` : 'Subject Resources'}
              </Text>
            </View>
          </View>

          {/* Unit Banner */}
          <View style={styles.unitBanner}>
            <View style={styles.unitLabel}>
              <Text style={styles.unitLabelText}>
                {unitNumber ? `UNIT ${unitNumber}` : 'SELECTED UNIT'}
              </Text>
            </View>

            <Text style={styles.unitTitle}>{unitName}</Text>

            <Text style={styles.unitDescription}>
              Study the topics and access learning resources for this unit.
            </Text>
          </View>

          {/* Topics Section */}
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>Unit Syllabus</Text>
            <Text style={styles.sectionSubtitle}>
              Topics covered in this unit
            </Text>
          </View>

          <View style={styles.topicsCard}>
            <View style={styles.topicsIcon}>
              <Text style={styles.topicsIconText}>📖</Text>
            </View>
            {Array.isArray(unit.topics) && unit.topics.length > 0 ? (
              unit.topics.map(topic => (
                <Text key={String(topic)} style={styles.topicItem}>
                  • {topic}
                </Text>
              ))
            ) : (
              <>
                <Text style={styles.topicsTitle}>Topics coming soon</Text>
                <Text style={styles.topicsMessage}>
                  The official unit-wise topics have not been supplied yet.
                </Text>
              </>
            )}
          </View>

          {/* Resources */}
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>Study Resources</Text>
            <Text style={styles.sectionSubtitle}>
              Select a resource to continue learning
            </Text>
          </View>

          <View style={styles.resourceList}>
            {RESOURCES.map(item => (
              <Pressable
                key={item.title}
                style={({pressed}) => [
                  styles.resourceCard,
                  pressed && styles.pressedCard,
                ]}
                onPress={() => handleResourcePress(item)}>

                <View style={styles.resourceIcon}>
                  <Text style={styles.resourceEmoji}>{item.icon}</Text>
                </View>

                <View style={styles.resourceInfo}>
                  <Text style={styles.resourceTitle}>{item.title}</Text>
                  <Text style={styles.resourceSubtitle}>
                    {item.subtitle}
                  </Text>
                </View>

                <Text style={styles.chevron}>›</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.footer}>
            GyanSetu · Learn · Grow · Achieve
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  backArrow: {
    fontSize: 27,
    color: COLORS.navy,
    marginTop: -3,
  },
  headerText: {
    marginLeft: 14,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.navy,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 3,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 35,
  },
  subjectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 17,
    marginTop: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  subjectIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectIconText: {
    fontSize: 27,
  },
  subjectInfo: {
    flex: 1,
    marginLeft: 13,
  },
  subjectName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy,
  },
  subjectCode: {
    fontSize: 12,
    color: COLORS.primary,
    marginTop: 4,
    fontWeight: '600',
  },
  semesterText: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 4,
  },
  unitBanner: {
    backgroundColor: COLORS.primary,
    borderRadius: 22,
    padding: 22,
    marginTop: 20,
  },
  unitLabel: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  unitLabelText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  unitTitle: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: '800',
    marginTop: 16,
  },
  unitDescription: {
    color: '#DBEAFE',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
  },
  sectionHeading: {
    marginTop: 27,
    marginBottom: 13,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.navy,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 5,
  },
  topicsCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 22,
    alignItems: 'center',
  },
  topicsIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicsIconText: {
    fontSize: 27,
  },
  topicsTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy,
    marginTop: 14,
  },
  topicsMessage: {
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondary,
    textAlign: 'center',
    marginTop: 7,
  },
  topicItem: {
    width: '100%',
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.text,
    marginTop: 8,
  },
  resourceList: {
    gap: 12,
  },
  resourceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: 15,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pressedCard: {
    opacity: 0.75,
  },
  resourceIcon: {
    width: 47,
    height: 47,
    borderRadius: 15,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resourceEmoji: {
    fontSize: 23,
  },
  resourceInfo: {
    flex: 1,
    marginLeft: 13,
  },
  resourceTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
  resourceSubtitle: {
    fontSize: 11,
    color: COLORS.secondary,
    marginTop: 4,
  },
  chevron: {
    fontSize: 27,
    color: COLORS.secondary,
    marginLeft: 8,
  },
  footer: {
    textAlign: 'center',
    fontSize: 11,
    color: COLORS.secondary,
    marginTop: 28,
  },
});
