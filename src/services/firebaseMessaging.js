import { Platform, PermissionsAndroid } from 'react-native';
import {
  AuthorizationStatus,
  getInitialNotification as getInitialFirebaseNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp as onFirebaseNotificationOpenedApp,
  onTokenRefresh as onFirebaseTokenRefresh,
  registerDeviceForRemoteMessages,
  requestPermission,
} from '@react-native-firebase/messaging';
import { apiRequest } from './api/client';
import { getSession } from './api/client';

let messagingInstance;

function getMessagingInstance() {
  if (!messagingInstance) messagingInstance = getMessaging();
  return messagingInstance;
}

export async function requestNotificationPermission() {
  if (Platform.OS !== 'android') return requestPermission(getMessagingInstance());
  if (Platform.Version >= 33) {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (result !== PermissionsAndroid.RESULTS.GRANTED) return AuthorizationStatus.DENIED;
  }
  return requestPermission(getMessagingInstance());
}

export async function registerDeviceToken() {
  const session = await getSession();
  if (!session?.accessToken) return null;
  await registerDeviceForRemoteMessages(getMessagingInstance());
  const token = await getToken(getMessagingInstance());
  await apiRequest('/api/device-tokens', {
    method: 'POST',
    body: JSON.stringify({ token, platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID' }),
  });
  return token;
}

export function getDeviceToken() {
  return getToken(getMessagingInstance());
}

export async function unregisterDeviceToken(token) {
  if (!token) return;
  await apiRequest(`/api/device-tokens/${encodeURIComponent(token)}`, { method: 'DELETE' });
}

export function onForegroundNotification(listener) {
  return onMessage(getMessagingInstance(), listener);
}

export function onTokenRefresh(listener) {
  return onFirebaseTokenRefresh(getMessagingInstance(), listener);
}

export async function getInitialNotification() {
  return getInitialFirebaseNotification(getMessagingInstance());
}

export function onNotificationOpenedApp(listener) {
  return onFirebaseNotificationOpenedApp(getMessagingInstance(), listener);
}
