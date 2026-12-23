
import React, {useState} from 'react';

import {
  View,
  Text,
  StyleSheet,
  Pressable,
  StatusBar,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';

import {SafeAreaView} from 'react-native-safe-area-context';

import {
  loginUser,
  getProfile,
  hasSkippedAcademicRegistration,
} from '../services/storage';
import {forgotPassword} from '../services/api/authApi';

import colors from '../theme/colors';
import AppInput from '../components/common/AppInput';
import AppButton from '../components/common/AppButton';

export default function LoginScreen({navigation}) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const cleanIdentifier = identifier.trim();

    if (!cleanIdentifier || !password) {
      Alert.alert(
        'Required',
        'Please enter your email/mobile number and password.',
      );
      return;
    }

    try {
      setLoading(true);

      const user = await loginUser(cleanIdentifier, password);
      const profile = await getProfile(user.id);

      if (
        profile &&
        (profile.branchId && profile.semesterId ||
          await hasSkippedAcademicRegistration(user.id))
      ) {
        navigation.reset({
          index: 0,
          routes: [
            {
              name: 'Home',
              params: {profile},
            },
          ],
        });
      } else if (profile) {
        navigation.reset({
          index: 0,
          routes: [
            {
              name: 'Registration',
              params: {basicProfile: profile},
            },
          ],
        });
      } else {
        throw new Error('Your student profile could not be loaded. Please sign in again.');
      }
    } catch (error) {
      if (error?.code === 'LOCAL_ACCOUNT_NOT_FOUND') {
        Alert.alert(
          'Complete Your Account',
          'Your Firebase sign-in worked, but account setup is incomplete. Continue sign up with the same email and password to finish linking your GyanSetu account.',
          [
            {text: 'Not now', style: 'cancel'},
            {
              text: 'Continue sign up',
              onPress: () =>
                navigation.navigate('Signup', {
                  email: cleanIdentifier.includes('@') ? cleanIdentifier : '',
                }),
            },
          ],
        );
        return;
      }

      Alert.alert(
        'Login Failed',
        error?.code === 'LOCAL_ACCOUNT_NOT_FOUND'
          ? 'This Firebase account has no matching GyanSetu account. Create a new account with the same email and password.'
          : error?.message || 'Unable to sign in. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    if (!identifier.trim()) {
      Alert.alert('Forgot Password', 'Enter your email or mobile number first.');
      return;
    }
    forgotPassword(identifier.trim())
      .then(data => Alert.alert('Forgot Password', data?.message || 'Password reset requested.'))
      .catch(async error => {
        if (error.code === 'PASSWORD_RESET_NOT_CONFIGURED' && identifier.trim().includes('@')) {
          try {
            await require('../services/firebaseAuth').sendPasswordReset(identifier.trim());
            Alert.alert('Forgot Password', 'If this is an older Firebase account, reset instructions will be sent to its email.');
            return;
          } catch (firebaseError) {
            Alert.alert('Forgot Password', firebaseError.message || error.message);
            return;
          }
        }
        Alert.alert('Forgot Password', error.message || 'Unable to request a password reset.');
      });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        backgroundColor={colors.background}
        barStyle="dark-content"
      />

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>

          {/* Branding */}
          <View style={styles.brandContainer}>
            <View style={styles.logoFrame}>
              <Image
                source={require('../assets/images/logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>

            <Text style={styles.brandName}>GyanSetu</Text>

            <Text style={styles.tagline}>
              Learn · Grow · Achieve
            </Text>
          </View>

          {/* Heading */}
          <View style={styles.headingContainer}>
            <Text style={styles.heading}>Welcome Back!</Text>

            <Text style={styles.subtitle}>
              Sign in to continue your learning journey.
            </Text>
          </View>

          <AppInput
            label="Email Address or Mobile Number"
            placeholder="Enter registered email or mobile"
            value={identifier}
            onChangeText={setIdentifier}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading}
          />

          <AppInput
            label="Password"
            placeholder="Enter your password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading}
          />

          {/* Remember Me / Forgot Password */}
          <View style={styles.optionsRow}>
            <Pressable
              onPress={handleForgotPassword}
              disabled={loading}>
              <Text style={styles.forgotText}>Forgot Password?</Text>
            </Pressable>
          </View>

          {/* Login Button */}
          <AppButton
            title="Login"
            onPress={handleLogin}
            loading={loading}
          />

          {/* Signup */}
          <View style={styles.signupContainer}>
            <Text style={styles.signupText}>
              Don't have an account?{' '}
            </Text>

            <Pressable
              onPress={() => navigation.navigate('Signup')}
              disabled={loading}>
              <Text style={styles.signupLink}>Sign Up</Text>
            </Pressable>
          </View>

          <Text style={styles.terms}>
            Sign in securely using your GyanSetu account.
          </Text>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 25,
    paddingBottom: 25,
  },

  brandContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },

  logoFrame: {
    width: 82,
    height: 82,
    borderRadius: 24,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.navy,
    shadowOffset: {width: 0, height: 5},
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },

  logo: {
    width: 66,
    height: 66,
  },

  brandName: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.navy,
    marginTop: 10,
  },

  tagline: {
    fontSize: 12,
    color: colors.secondary,
    letterSpacing: 1,
    marginTop: 3,
  },

  headingContainer: {
    marginBottom: 27,
  },

  heading: {
    fontSize: 27,
    fontWeight: '800',
    color: colors.navy,
  },

  subtitle: {
    fontSize: 13,
    color: colors.secondary,
    marginTop: 7,
  },

  fieldContainer: {
    marginBottom: 19,
  },

  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.navy,
    marginBottom: 9,
  },

  inputContainer: {
    height: 53,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
  },

  input: {
    flex: 1,
    fontSize: 13,
    color: colors.navy,
    height: '100%',
  },

  passwordToggle: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
    paddingLeft: 10,
  },

  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },

  forgotText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
  },

  loginButton: {
    height: 52,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  loginButtonDisabled: {
    opacity: 0.7,
  },

  loginButtonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },

  loginArrow: {
    color: colors.white,
    fontSize: 18,
    marginLeft: 10,
  },

  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 27,
  },

  signupText: {
    fontSize: 13,
    color: colors.secondary,
  },

  signupLink: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },

  terms: {
    fontSize: 10,
    color: colors.secondary,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 27,
  },
});
