import AsyncStorage from '@react-native-async-storage/async-storage';
import {getSession as readSession, saveSession} from './api/client';
import * as authApi from './api/authApi';

const ACADEMIC_REGISTRATION_SKIPPED_KEY = '@gyansetu_academic_registration_skipped_v1';

function academicRegistrationSkippedKey(userId) {
  return `${ACADEMIC_REGISTRATION_SKIPPED_KEY}:${encodeURIComponent(userId)}`;
}

const loadFirebaseAuth = () => require('./firebaseAuth');

export const skipAcademicRegistration = async userId => {
  if (!userId) throw new Error('The authenticated account could not be identified.');
  await AsyncStorage.setItem(academicRegistrationSkippedKey(userId), 'true');
};

export const hasSkippedAcademicRegistration = async userId => {
  if (!userId) return false;
  return (await AsyncStorage.getItem(academicRegistrationSkippedKey(userId))) === 'true';
};

export const clearSkippedAcademicRegistration = async userId => {
  if (!userId) return;
  await AsyncStorage.removeItem(academicRegistrationSkippedKey(userId));
};

function persistBackendSession(data) {
  if (!data?.tokens?.accessToken || !data?.tokens?.refreshToken || !data.user?.id) {
    throw new Error('The authentication service returned an incomplete session.');
  }
  return saveSession({...data.tokens, user: data.user}).then(async () => {
    require('./firebaseMessaging').registerDeviceToken().catch(error =>
      console.warn('Unable to register this device for notifications:', error.message),
    );
    return data.user;
  });
}

export const registerUser = async input => {
  const data = await authApi.register(input);
  return persistBackendSession(data);
};

export const loginUser = async (identifier, password) => {
  try {
    const data = await authApi.login(identifier, password);
    const user = await persistBackendSession(data);
    loadFirebaseAuth().signOutFirebase().catch(error =>
      console.warn('Unable to clear the legacy Firebase session:', error.message),
    );
    return user;
  } catch (backendError) {
    if (
      backendError.status !== 401 ||
      backendError.code !== 'INVALID_CREDENTIALS' ||
      !identifier.includes('@')
    ) {
      await saveSession(null);
      throw backendError;
    }

    try {
      const firebaseAuth = loadFirebaseAuth();
      await firebaseAuth.signInWithEmailPassword(identifier, password);
      const idToken = await firebaseAuth.getFirebaseIdToken(true);
      const data = await authApi.firebaseLogin(idToken);
      return await persistBackendSession(data);
    } catch (legacyError) {
      await saveSession(null);
      if (legacyError.code === 'LOCAL_ACCOUNT_NOT_FOUND') throw legacyError;
      throw backendError;
    }
  }
};

export const getCurrentUser = async () => {
  try {
    const data = await authApi.me();
    return data?.user || null;
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
};

export const getSession = async () => Boolean(await readSession());

function yearFromSemester(semesterNumber) {
  if (!semesterNumber) return '';
  const year = Math.ceil(Number(semesterNumber) / 2);
  return ['First Year', 'Second Year', 'Third Year', 'Fourth Year'][year - 1] || '';
}

function toStudentProfile(user) {
  const studentProfile = user?.studentProfile;
  const enrollment = studentProfile?.enrollments?.[0];
  const semesterNumber = enrollment?.semester?.semesterNumber;
  const branch = enrollment?.collegeBranch?.branch;

  return {
    id: user.id,
    uid: user.id,
    backendUserId: user.id,
    studentProfileId: studentProfile?.id || null,
    academicEnrollmentId: enrollment?.id || null,
    fullName: user.fullName || '',
    email: user.email || '',
    mobile: user.mobile || '',
    collegeId: studentProfile?.collegeId || '',
    college: studentProfile?.college?.name || '',
    university: studentProfile?.college?.university?.name || enrollment?.collegeBranch?.college?.university?.name || '',
    academicPattern: enrollment?.semester?.academicPattern?.name || '',
    branchId: branch?.id || '',
    branch: branch?.name || '',
    semesterId: enrollment?.semesterId || '',
    semester: semesterNumber ? String(semesterNumber) : '',
    year: yearFromSemester(semesterNumber),
    academicYear: enrollment?.academicYear || '',
    divisionId: enrollment?.divisionId || '',
    division: enrollment?.division?.name || '',
    rollNumber: studentProfile?.rollNumber || '',
    academicIncomplete: !enrollment || !branch || !semesterNumber,
  };
}

export const getProfile = async userId => {
  const data = await authApi.me();
  const user = data?.user;
  if (!user) return null;
  if (userId && userId !== user.id) {
    throw new Error('The requested profile does not belong to the authenticated account.');
  }
  return toStudentProfile(user);
};

export const logoutUser = async () => {
  await logoutSession();
};

export const logoutSession = async () => {
  try {
    const messaging = require('./firebaseMessaging');
    const token = await messaging.getDeviceToken();
    await messaging.unregisterDeviceToken(token);
  } catch (error) {
    console.warn('Unable to unregister the notification device:', error.message);
  }

  let logoutError;
  try {
    await authApi.logout();
  } catch (error) {
    logoutError = error;
  }

  try {
    await loadFirebaseAuth().signOutFirebase();
  } catch (error) {
    console.warn('Unable to clear the legacy Firebase session:', error.message);
  }

  if (logoutError) throw logoutError;
};

export const changePassword = (currentPassword, newPassword) =>
  authApi.updatePassword(currentPassword, newPassword);

export const changePhoneNumber = async idToken => {
  const data = await authApi.changePhoneNumber(idToken);
  if (data?.user) {
    const current = await readSession();
    if (current?.accessToken && current?.refreshToken) {
      await saveSession({...current, user: data.user});
    }
  }
  return data;
};
