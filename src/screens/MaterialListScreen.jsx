
import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {apiRequest} from '../services/api/client';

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

const MATERIAL_INFO = {
  Notes: {
    icon: '📝',
    title: 'Study Notes',
    subtitle: 'Unit-wise study notes',
    emptyTitle: 'No notes available yet',
    emptyMessage:
      'Study notes for this subject will appear here once they are uploaded.',
    resourceLabel: 'Notes',
  },
  PDFs: {
    icon: '📄',
    title: 'Study PDFs',
    subtitle: 'Subject notes and study documents',
    emptyTitle: 'No PDFs available yet',
    emptyMessage:
      'Study PDFs for this subject will appear here once they are uploaded.',
    resourceLabel: 'PDF Documents',
  },
  PYQs: {
    icon: '📋',
    title: 'Previous Year Questions',
    subtitle: 'Previous university question papers',
    emptyTitle: 'No question papers available yet',
    emptyMessage:
      'Previous year question papers will be added here during the content upload stage.',
    resourceLabel: 'Question Papers',
  },
  Practicals: {
    icon: '🧪',
    title: 'Practical Resources',
    subtitle: 'Lab manuals, journals and experiments',
    emptyTitle: 'No practical resources available yet',
    emptyMessage:
      'Practical manuals and experiment resources will appear here once uploaded.',
    resourceLabel: 'Practical Materials',
  },
  References: {
    icon: '📚',
    title: 'Reference Materials',
    subtitle: 'Books and additional learning resources',
    emptyTitle: 'No references available yet',
    emptyMessage:
      'Recommended books and reference materials will be added here later.',
    resourceLabel: 'Reference Resources',
  },
};

export default function MaterialListScreen({navigation, route}) {
  const {
    subject = {},
    semester = '',
    materialType = 'PDFs',
    unit = {},
    resources = [],
    profile = {},
  } = route?.params || {};
  const [backendResources, setBackendResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const loadResources = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setBackendResources([]);
    const categoryMap = {
      Notes: 'NOTES',
      PDFs: 'PDF',
      PYQs: 'PYQ',
      Practicals: 'PRACTICAL',
      References: 'REFERENCE',
    };
    const params = new URLSearchParams({
      status: 'PUBLISHED',
      category: categoryMap[materialType] || '',
      limit: '100',
    });
    if (subject.id) params.set('subjectOfferingId', subject.id);
    if (unit.id) params.set('unitId', unit.id);

    try {
      const data = await apiRequest(`/api/materials?${params.toString()}`);
      setBackendResources(
        (data?.rows || [])
          .filter(row => !subject.id || row.subjectOfferingId === subject.id)
          .map(row => ({
            id: row.id,
            title: row.title,
            files: row.files || [],
            description: row.description || '',
            isPremium: Boolean(row.isPremium),
            hasAccess: row.hasAccess !== false,
            locked: Boolean(row.locked),
          })),
      );
    } catch (error) {
      setLoadError(error.message || 'Unable to load study materials.');
    } finally {
      setLoading(false);
    }
  }, [materialType, subject.id, unit.id]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  const availableResources =
    Array.isArray(resources) && resources.length > 0 ? resources : backendResources;

  const info = MATERIAL_INFO[materialType] || {
    icon: '📁',
    title: materialType,
    subtitle: 'Study resources for this subject',
    emptyTitle: 'No resources available yet',
    emptyMessage:
      'Resources for this category will appear here once they are uploaded.',
    resourceLabel: 'Resources',
  };

  const subjectName = subject.name || subject.title || 'Selected Subject';
  const subjectCode = subject.code || '';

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

          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>{info.title}</Text>
            <Text style={styles.headerSubtitle}>Study Materials</Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>

          {/* Subject Information */}
          <View style={styles.subjectCard}>
            <View style={styles.subjectIcon}>
              <Text style={styles.subjectIconText}>📘</Text>
            </View>

            <View style={styles.subjectDetails}>
              <Text style={styles.subjectName}>{subjectName}</Text>

              {subjectCode ? (
                <Text style={styles.subjectCode}>{subjectCode}</Text>
              ) : null}

              <Text style={styles.semesterText}>
                {semester ? `Semester ${semester}` : 'Study Resources'}
              </Text>
            </View>
          </View>

          {/* Category Information */}
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>{info.resourceLabel}</Text>
            <Text style={styles.sectionSubtitle}>
              {info.subtitle}
            </Text>
          </View>

          <View style={styles.categoryCard}>
            <View style={styles.categoryIcon}>
              <Text style={styles.categoryIconText}>{info.icon}</Text>
            </View>

            <View style={styles.categoryText}>
              <Text style={styles.categoryTitle}>{info.title}</Text>
              <Text style={styles.categorySubtitle}>
                Resources for {subjectName}
              </Text>
            </View>
          </View>

          {/* Empty State */}
          {loading ? (
            <View style={styles.emptyCard}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.emptyMessage}>Loading study materials...</Text>
            </View>
          ) : loadError ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Unable to load study materials</Text>
              <Text style={styles.emptyMessage}>{loadError}</Text>
              <Pressable onPress={loadResources}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : availableResources.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Text style={styles.emptyIcon}>{info.icon}</Text>
            </View>

            <Text style={styles.emptyTitle}>{info.emptyTitle}</Text>

            <Text style={styles.emptyMessage}>
              {info.emptyMessage}
            </Text>

            <View style={styles.comingSoonBadge}>
              <Text style={styles.comingSoonText}>Coming Soon</Text>
            </View>
          </View>
          ) : (
            <View style={styles.resourceList}>
              {availableResources.map((resource, index) => (
                <Pressable
                  key={resource.id || `${resource.title}-${index}`}
                  style={styles.resourceCard}
                  onPress={() => {
                    if (resource.locked) {
                      navigation.navigate('PremiumPackages', {subject, profile});
                      return;
                    }
                    navigation.navigate('PDFViewer', {
                      subject,
                      profile,
                      semester,
                      unit,
                      pdf: resource,
                    });
                  }}>
                  <View style={styles.resourceIcon}>
                    <Text style={styles.resourceIconText}>
                      {resource.locked ? 'LOCK' : 'PDF'}
                    </Text>
                  </View>
                  <View style={styles.resourceDetails}>
                    <Text style={styles.resourceTitle}>
                      {resource.title || resource.name || 'PDF Document'}
                    </Text>
                    {resource.locked ? (
                      <Text style={styles.resourceDescription}>
                        Premium material · Tap to unlock with Razorpay
                      </Text>
                    ) : resource.description ? (
                      <Text style={styles.resourceDescription}>
                        {resource.description}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.resourceArrow}>›</Text>
                </Pressable>
              ))}
            </View>
          )}

          <Text style={styles.footerText}>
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
    paddingVertical: 16,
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
  headerTextContainer: {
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
    padding: 18,
    marginTop: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  subjectIcon: {
    width: 54,
    height: 54,
    borderRadius: 17,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectIconText: {
    fontSize: 27,
  },
  subjectDetails: {
    flex: 1,
    marginLeft: 14,
  },
  subjectName: {
    fontSize: 16,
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
  sectionHeading: {
    marginTop: 28,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.navy,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: COLORS.secondary,
    marginTop: 5,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  categoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryIconText: {
    fontSize: 24,
  },
  categoryText: {
    flex: 1,
    marginLeft: 13,
  },
  categoryTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  categorySubtitle: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 5,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingVertical: 35,
    alignItems: 'center',
    marginTop: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIconCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: COLORS.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyIcon: {
    fontSize: 36,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.navy,
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 13,
    lineHeight: 21,
    color: COLORS.secondary,
    textAlign: 'center',
    marginTop: 10,
  },
  retryText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
  },
  comingSoonBadge: {
    backgroundColor: COLORS.lightBlue,
    paddingHorizontal: 17,
    paddingVertical: 9,
    borderRadius: 20,
    marginTop: 22,
  },
  comingSoonText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  resourceList: {
    marginTop: 20,
    gap: 12,
  },
  resourceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
  },
  resourceIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resourceIconText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '900',
  },
  resourceDetails: {
    flex: 1,
    marginLeft: 13,
  },
  resourceTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  resourceDescription: {
    color: COLORS.secondary,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
  },
  resourceArrow: {
    color: COLORS.secondary,
    fontSize: 27,
  },
  footerText: {
    textAlign: 'center',
    fontSize: 11,
    color: COLORS.secondary,
    marginTop: 28,
  },
});
