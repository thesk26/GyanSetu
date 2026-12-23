import React, {useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Image,
  Animated,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import {
  getSession,
  getCurrentUser,
  getProfile,
  hasSkippedAcademicRegistration,
} from '../services/storage';

import colors from '../theme/colors';

export default function SplashScreen({navigation}) {
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.94)).current;

  // Logo animation
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 650,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        damping: 14,
        stiffness: 120,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, scale]);

  // Session check with minimum 5-second splash duration
  useEffect(() => {
    let active = true;
    let minimumDelayTimer;

    const checkSession = async () => {
      try {
        const sessionCheck = async () => {
          const isLoggedIn = await getSession();

          if (!isLoggedIn) {
            return {screen: 'Login'};
          }

          const user = await getCurrentUser();

          if (!user) {
            return {screen: 'Login'};
          }

          const profile = await getProfile(user.id);

          if (profile && profile.branchId && profile.semesterId) {
            return {
              screen: 'Home',
              params: {profile},
            };
          }

          if (profile && await hasSkippedAcademicRegistration(user.id)) {
            return {
              screen: 'Home',
              params: {profile},
            };
          }

          return {
            screen: 'Registration',
            params: {basicProfile: profile || user},
          };
        };

        // Run session check and 5-second timer together
        const minimumSplashDelay = new Promise(resolve => {
          minimumDelayTimer = setTimeout(resolve, 5000);
        });
        const [result] = await Promise.all([sessionCheck(), minimumSplashDelay]);

        if (!active) {
          return;
        }

        navigation.reset({
          index: 0,
          routes: [
            {
              name: result.screen,
              params: result.params,
            },
          ],
        });
      } catch (error) {
        console.error('Local session error:', error);

        if (active) {
          navigation.reset({
            index: 0,
            routes: [{name: 'Login'}],
          });
        }
      }
    };

    checkSession();

    return () => {
      active = false;
      if (minimumDelayTimer) clearTimeout(minimumDelayTimer);
    };
  }, [navigation]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        backgroundColor={colors.background}
        barStyle="dark-content"
      />

      <View style={styles.content}>
        <Animated.View
          style={[
            styles.brandBlock,
            {opacity: fade, transform: [{scale}]},
          ]}>
          <View style={styles.logoFrame}>
            <Image
              source={require('../assets/images/logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.brandName}>GyanSetu</Text>

          <Text style={styles.tagline}>
            Learn. Connect. Grow.
          </Text>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandBlock: {
    alignItems: 'center',
  },
  logoFrame: {
    width: 132,
    height: 132,
    borderRadius: 34,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.navy,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.10,
    shadowRadius: 18,
    elevation: 5,
  },
  logo: {
    width: 104,
    height: 104,
  },
  brandName: {
    fontSize: 27,
    fontWeight: '800',
    color: colors.navy,
    marginTop: 15,
  },
  tagline: {
    fontSize: 12,
    color: colors.secondary,
    marginTop: 5,
  },
  loader: {
    marginTop: 35,
  },
  loadingText: {
    fontSize: 12,
    color: colors.secondary,
    marginTop: 12,
  },
});
