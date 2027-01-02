import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  getIdToken,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  signInWithPhoneNumber,
} from '@react-native-firebase/auth';

export async function signInWithEmailPassword(email, password) {
  const credential = await signInWithEmailAndPassword(getAuth(), email, password);
  await reload(credential.user);
  return credential.user;
}

export async function registerWithEmailPassword(email, password) {
  let user;
  try {
    const credential = await createUserWithEmailAndPassword(getAuth(), email, password);
    user = credential.user;
  } catch (error) {
    if (error?.code !== 'auth/email-already-in-use') throw error;
    const credential = await signInWithEmailAndPassword(getAuth(), email, password);
    user = credential.user;
  }
  await reload(user);
  if (!user.emailVerified) await sendEmailVerification(user);
  return user;
}

export async function sendPasswordReset(email) {
  await sendPasswordResetEmail(getAuth(), email);
}

export async function sendPhoneOtp(phoneNumber) {
  if (!phoneNumber) throw new Error('Enter a phone number first.');
  return signInWithPhoneNumber(getAuth(), phoneNumber);
}

export async function getFirebaseIdToken(forceRefresh = false) {
  const user = getAuth().currentUser;
  if (!user) throw new Error('Firebase session is unavailable.');
  return getIdToken(user, forceRefresh);
}

export async function signOutFirebase() {
  await signOut(getAuth());
}

export async function changeFirebasePassword(currentPassword, newPassword) {
  const user = getAuth().currentUser;
  if (!user?.email) throw new Error('Firebase session is unavailable.');
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

export async function reloadCurrentUser() {
  const user = getAuth().currentUser;
  if (user) await reload(user);
}

export function firebaseErrorMessage(error) {
  const code = error?.code || '';
  if (code === 'LOCAL_ACCOUNT_NOT_FOUND') return 'Signup is incomplete for this Firebase account. Choose Create Account and use the same email and password to resume.';
  if (code === 'EMAIL_NOT_VERIFIED') return 'Verify your email before logging in. If signup did not finish, choose Create Account and use the same email and password to resume.';
  if (code === 'INVALID_COLLEGE') return 'Choose an active college from the signup list and try again.';
  if (code.includes('wrong-password') || code.includes('invalid-credential') || code.includes('invalid-login')) return 'The email or password is incorrect.';
  if (code.includes('user-disabled')) return 'This account has been disabled.';
  if (code.includes('email-already-in-use')) return 'An account already exists for this email.';
  if (code.includes('too-many-requests')) return 'Too many attempts. Try again later.';
  if (code.includes('network-request-failed')) return 'Network error. Check your internet connection.';
  if (code.includes('session-expired')) return 'Your session has expired. Please sign in again.';
  return error?.message || 'Firebase authentication failed.';
}
