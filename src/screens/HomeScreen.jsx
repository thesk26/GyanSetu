
import React, {useState, useRef, useEffect} from 'react';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  StatusBar,
  Alert,
  Image,
  Animated,
} from 'react-native';

import {SafeAreaView} from 'react-native-safe-area-context';

import colors from '../theme/colors';
import AppCard from '../components/common/AppCard';
import LearnScreen from './LearnScreen';
import ProfileScreen from './ProfileScreen';

const QUICK_LINKS = [
  {
    icon: '📚',
    title: 'My Subjects',
    subtitle: 'Notes and resources',
    color: '#2563EB',
  },
  {
    icon: '✨',
    title: 'Ask AI',
    subtitle: 'Your study assistant',
    color: '#7C3AED',
  },
  {
    icon: '🎯',
    title: 'My Goals',
    subtitle: 'Track your progress',
    color: '#EA580C',
  },
  {
    icon: '📥',
    title: 'Downloads',
    subtitle: 'Saved resources',
    color: '#0D9488',
  },
  {
    icon: '📅',
    title: 'Calendar',
    subtitle: 'Academic dates',
    color: '#2563EB',
  },
  {
    icon: '📢',
    title: 'Announcements',
    subtitle: 'College updates',
    color: '#EA580C',
  },
];

const TABS = [
  {icon: '🏠', label: 'Home'},
  {icon: '📖', label: 'Learn'},
  {icon: '👤', label: 'Profile'},
];

function SectionTitle({title, action, onActionPress}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>

      {action ? (
        <Pressable onPress={onActionPress}>
          <Text style={styles.viewAll}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// HOME CONTENT
function HomeContent({
  profile,
  navigation,
  onScrollBegin,
  onScrollEnd,
  onMomentumBegin,
  onMomentumEnd,
}) {
  const [search, setSearch] = useState('');

  const firstName = profile.fullName
    ? profile.fullName.trim().split(' ')[0]
    : 'Student';

  const handleQuickLink = title => {
    if (title === 'My Subjects') {
      navigation.navigate('SubjectList', {profile});
    } else if (title === 'Downloads') {
      navigation.navigate('SubjectList', {
        profile,
        materialType: 'PDFs',
      });
    } else if (title === 'Calendar') {
      navigation.navigate('Calendar');
    } else if (title === 'Announcements') {
      navigation.navigate('Announcements');
    } else {
      Alert.alert(
        title,
        title === 'Ask AI'
          ? 'The study assistant will be available in a future content release.'
          : 'Progress tracking will be available after learning progress features are connected.',
      );
    }
  };

  return (
    <ScrollView
      style={styles.homeScroll}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.scrollContent}
      onScrollBeginDrag={onScrollBegin}
      onScrollEndDrag={onScrollEnd}
      onMomentumScrollBegin={onMomentumBegin}
      onMomentumScrollEnd={onMomentumEnd}>

      {/* HEADER BANNER IMAGE - PRESERVED */}
      <View style={styles.bannerContainer}>
        <Image
          source={require('../assets/images/header.png')}
          style={styles.headerImage}
          resizeMode="contain"
        />
      </View>

      {/* GREETING AND NOTIFICATIONS */}
      <View style={styles.header}>
        <View style={styles.greetingContainer}>
          <Text style={styles.greeting}>
            Welcome back, {firstName} 👋
          </Text>
        </View>

        <Pressable
          style={styles.notificationButton}
          onPress={() => navigation.navigate('Notifications')}
          accessibilityRole="button"
          accessibilityLabel="Notifications">

          <Text style={styles.notificationIcon}>🔔</Text>
          <View style={styles.notificationDot} />
        </Pressable>
      </View>

      {/* WELCOME SECTION */}
      <View style={styles.welcomeSection}>
        <Text style={styles.welcomeTitle}>
          Ready to learn today?
        </Text>

        <Text style={styles.welcomeSubtitle}>
          Your engineering learning journey starts here.
        </Text>
      </View>

      {/* SEARCH */}
      <View style={styles.searchBox}>
        <Text style={styles.searchIcon}>⌕</Text>

        <TextInput
          style={styles.searchInput}
          placeholder="Search subjects, notes, topics..."
          placeholderTextColor="#94A3B8"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* ACADEMIC PROFILE */}
      <SectionTitle title="My Academic Profile" />

      <AppCard style={styles.profileCard}>
        <View style={styles.profileTop}>
          <View style={styles.profileIcon}>
            <Text style={styles.profileEmoji}>🎓</Text>
          </View>

          <View style={styles.profileInfo}>
            <Text style={styles.studentName}>
              {profile.fullName || 'Student'}
            </Text>

            <Text style={styles.collegeName}>
              {profile.college || 'College not provided'}
            </Text>
          </View>
        </View>

        <View style={styles.profileDivider} />

        <View style={styles.academicDetails}>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>YEAR</Text>
            <Text style={styles.detailValue}>
              {profile.year || '—'}
            </Text>
          </View>

          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>SEMESTER</Text>
            <Text style={styles.detailValue}>
              {profile.semester || '—'}
            </Text>
          </View>
        </View>

        <View style={styles.branchContainer}>
          <Text style={styles.detailLabel}>
            ENGINEERING BRANCH
          </Text>

          <Text style={styles.branchText}>
            {profile.branch || 'Not provided'}
          </Text>
        </View>
      </AppCard>

      {profile.academicIncomplete ? (
        <Pressable
          style={styles.academicReminder}
          onPress={() => navigation.navigate('Registration', {basicProfile: profile})}>
          <Text style={styles.academicReminderTitle}>Academic registration is incomplete</Text>
          <Text style={styles.academicReminderText}>
            You can continue using GyanSetu and finish enrollment when your college details are ready.
          </Text>
          <Text style={styles.academicReminderLink}>Complete registration →</Text>
        </Pressable>
      ) : null}

      {/* LEARNING PROGRESS */}
      <SectionTitle title="My Learning Progress" />

      <AppCard style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <View style={styles.progressHeaderText}>
            <Text style={styles.progressTitle}>
              Your Progress
            </Text>

            <Text style={styles.progressSubtitle}>
              Track your engineering learning journey
            </Text>
          </View>

          <Text style={styles.progressIcon}>📊</Text>
        </View>

        <View style={styles.progressDivider} />

        <View style={styles.progressEmpty}>
          <Text style={styles.progressEmptyIcon}>🎯</Text>

          <Text style={styles.progressEmptyTitle}>
            Your journey starts here!
          </Text>

          <Text style={styles.progressEmptyText}>
            Your completed units and learning statistics will
            appear here after study materials and progress
            tracking are connected.
          </Text>
        </View>
      </AppCard>

      {/* EXPLORE GYANSETU */}
      <SectionTitle
        title="Explore GyanSetu"
        action="Explore all"
        onActionPress={() => navigation.navigate('SubjectList', {profile})}
      />

      <View style={styles.quickGrid}>
        {QUICK_LINKS.map(item => (
          <Pressable
            key={item.title}
            style={styles.quickCard}
            onPress={() => handleQuickLink(item.title)}>

            <Text style={styles.quickIcon}>{item.icon}</Text>

            <Text style={styles.quickTitle}>
              {item.title}
            </Text>

            <Text style={styles.quickSubtitle}>
              {item.subtitle}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* MOTIVATION CARD */}
      <View style={styles.motivationCard}>
        <Text style={styles.motivationIcon}>💡</Text>

        <View style={styles.motivationContent}>
          <Text style={styles.motivationTitle}>
            Small steps. Big achievements.
          </Text>

          <Text style={styles.motivationSubtitle}>
            Stay consistent and make every study session count.
          </Text>
        </View>
      </View>

      {/* FOOTER */}
      <Text style={styles.footer}>
        GyanSetu · Learn · Grow · Achieve
      </Text>
    </ScrollView>
  );
}

// MAIN HOME SCREEN
export default function HomeScreen({navigation, route}) {

  // All hooks are unconditional and declared at the top.
  const [activeTab, setActiveTab] = useState('Home');

  const navScale = useRef(new Animated.Value(1)).current;
  const restoreTimer = useRef(null);
  const momentumActive = useRef(false);

  const profile = route?.params?.profile || {};

  // Clear timer
  const clearRestoreTimer = () => {
    if (restoreTimer.current) {
      clearTimeout(restoreTimer.current);
      restoreTimer.current = null;
    }
  };

  // Shrink navigation
  const shrinkNavigation = () => {
    clearRestoreTimer();

    Animated.spring(navScale, {
      toValue: 0.90,
      friction: 7,
      tension: 100,
      useNativeDriver: true,
    }).start();
  };

  // Restore navigation
  const restoreNavigation = () => {
    clearRestoreTimer();

    Animated.spring(navScale, {
      toValue: 1,
      friction: 6,
      tension: 90,
      useNativeDriver: true,
    }).start();
  };

  // Scroll starts
  const handleScrollBegin = () => {
    shrinkNavigation();
  };

  // Finger released
  const handleScrollEnd = () => {
    clearRestoreTimer();

    restoreTimer.current = setTimeout(() => {
      if (!momentumActive.current) {
        restoreNavigation();
      }
    }, 180);
  };

  // Momentum begins
  const handleMomentumBegin = () => {
    momentumActive.current = true;
    shrinkNavigation();
  };

  // Momentum ends
  const handleMomentumEnd = () => {
    momentumActive.current = false;
    restoreNavigation();
  };

  // Cleanup
  useEffect(() => {
    return () => {
      clearRestoreTimer();
    };
  }, []);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>

      <StatusBar
        backgroundColor={colors.background}
        barStyle="dark-content"
      />

      {/* MAIN CONTENT */}
      <View style={styles.main}>
        {activeTab === 'Home' ? (
          <HomeContent
            profile={profile}
            navigation={navigation}
            onScrollBegin={handleScrollBegin}
            onScrollEnd={handleScrollEnd}
            onMomentumBegin={handleMomentumBegin}
            onMomentumEnd={handleMomentumEnd}
          />
        ) : activeTab === 'Learn' ? (
          <LearnScreen
            profile={profile}
            navigation={navigation}
          />
        ) : (
          <ProfileScreen
            profile={profile}
            navigation={navigation}
          />
        )}
      </View>

      {/* ANIMATED FLOATING BOTTOM NAVIGATION */}
      <View
        pointerEvents="box-none"
        style={styles.floatingNavigationContainer}>

        <Animated.View
          style={[
            styles.bottomNavigation,
            {
              transform: [{scale: navScale}],
            },
          ]}>

          {TABS.map(tab => {
            const active = activeTab === tab.label;

            return (
              <Pressable
                key={tab.label}
                onPress={() => {
                  clearRestoreTimer();
                  setActiveTab(tab.label);
                  restoreNavigation();
                }}
                style={styles.tabButton}>

                <View
                  style={[
                    styles.iconContainer,
                    active && styles.activeIconContainer,
                  ]}>

                  <Text
                    style={[
                      styles.tabIcon,
                      active && styles.activeTabIcon,
                    ]}>
                    {tab.icon}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.tabLabel,
                    active && styles.activeTabLabel,
                  ]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}

        </Animated.View>
      </View>

    </SafeAreaView>
  );
}

// STYLES
const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  main: {
    flex: 1,
  },

  homeScroll: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 130,
  },

  // HEADER BANNER IMAGE
  bannerContainer: {
    width: '100%',
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },

  headerImage: {
    width: '100%',
    height: '100%',
  },

  // GREETING
  header: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },

  greetingContainer: {
    flex: 1,
    justifyContent: 'center',
  },

  greeting: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.secondary,
  },

  notificationButton: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginLeft: 12,
  },

  notificationIcon: {
    fontSize: 25,
    color: colors.navy,
  },

  notificationDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },

  // WELCOME
  welcomeSection: {
    marginBottom: 19,
  },

  welcomeTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: colors.navy,
    letterSpacing: -0.5,
  },

  welcomeSubtitle: {
    fontSize: 13,
    color: colors.secondary,
    marginTop: 6,
    lineHeight: 19,
  },

  // SEARCH
  searchBox: {
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    marginBottom: 27,
  },

  searchIcon: {
    fontSize: 25,
    color: colors.secondary,
    marginRight: 11,
  },

  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.navy,
    paddingVertical: 10,
  },

  // SECTION HEADINGS
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 2,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.navy,
  },

  viewAll: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },

  // ACADEMIC PROFILE
  profileCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 17,
    marginBottom: 27,
    borderWidth: 1,
    borderColor: colors.border,
  },
  academicReminder: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 15,
    marginTop: 12,
  },
  academicReminderTitle: {
    color: colors.navy,
    fontSize: 13,
    fontWeight: '700',
  },
  academicReminderText: {
    color: colors.secondary,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 5,
  },
  academicReminderLink: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 9,
  },

  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  profileIcon: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: colors.paleBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },

  profileEmoji: {
    fontSize: 25,
  },

  profileInfo: {
    flex: 1,
  },

  studentName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.navy,
  },

  collegeName: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 4,
  },

  profileDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 15,
  },

  academicDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 20,
  },

  detailItem: {
    flex: 1,
  },

  detailLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.secondary,
    letterSpacing: 0.7,
  },

  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 6,
  },

  branchContainer: {
    marginTop: 17,
  },

  branchText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.navy,
    marginTop: 6,
  },

  // LEARNING PROGRESS
  progressCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 17,
    marginBottom: 27,
    borderWidth: 1,
    borderColor: colors.border,
  },

  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  progressHeaderText: {
    flex: 1,
  },

  progressTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.navy,
  },

  progressSubtitle: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 5,
  },

  progressIcon: {
    fontSize: 25,
    marginLeft: 10,
  },

  progressDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 15,
  },

  progressEmpty: {
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
  },

  progressEmptyIcon: {
    fontSize: 35,
  },

  progressEmptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.navy,
    marginTop: 10,
    textAlign: 'center',
  },

  progressEmptyText: {
    fontSize: 11,
    lineHeight: 18,
    color: colors.secondary,
    textAlign: 'center',
    marginTop: 7,
  },

  // QUICK LINKS
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 12,
  },

  quickCard: {
    width: '48%',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
  },

  quickIcon: {
    fontSize: 25,
    marginBottom: 12,
  },

  quickTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.navy,
  },

  quickSubtitle: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 5,
  },

  // MOTIVATION
  motivationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e1eb1b',
    padding: 16,
    borderRadius: 16,
    gap: 12,
  },

  motivationIcon: {
    fontSize: 25,
  },

  motivationContent: {
    flex: 1,
  },

  motivationTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.navy,
  },

  motivationSubtitle: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 5,
    lineHeight: 17,
  },

  // FOOTER
  footer: {
    textAlign: 'center',
    color: colors.muted,
    fontSize: 10,
    marginTop: 25,
    marginBottom: 5,
  },

  // FLOATING BOTTOM NAVIGATION
  floatingNavigationContainer: {
    position: 'absolute',
    left: 25,
    right: 25,
    bottom: 12,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },

  bottomNavigation: {
    width: '100%',
    height: 68,
    borderRadius: 40,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 10,
    elevation: 10,
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },

  tabButton: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },

  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  activeIconContainer: {
    backgroundColor: '#2563EB',
    width: 42,
    height: 42,
    borderRadius: 21,
  },

  tabIcon: {
    fontSize: 22,
    color: '#111827',
  },

  activeTabIcon: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },

  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#111827',
    marginTop: 2,
  },

  activeTabLabel: {
    color: '#2563EB',
    fontWeight: '700',
  },
});
