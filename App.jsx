import React, {useEffect} from 'react';
import {Alert} from 'react-native';
import AppNavigator, {navigationRef} from './src/navigation/AppNavigator';
import {onSessionExpired} from './src/services/api/client';
import {
  getInitialNotification,
  onForegroundNotification,
  onNotificationOpenedApp,
  onTokenRefresh,
  registerDeviceToken,
  requestNotificationPermission,
} from './src/services/firebaseMessaging';

export default function App() {
  useEffect(() => {
    const unsubscribeSessionExpired = onSessionExpired(() => {
      if (navigationRef.isReady()) {
        navigationRef.resetRoot({
          index: 0,
          routes: [{name: 'Login'}],
        });
      }
    });
    let unsubscribeForeground;
    let unsubscribeOpened;
    let unsubscribeRefresh;

    (async () => {
      try {
        await requestNotificationPermission();
        await registerDeviceToken();
        const initial = await getInitialNotification();
        if (initial && navigationRef.isReady()) navigationRef.navigate('Notifications');
      } catch (error) {
        console.warn('Firebase Messaging startup unavailable:', error.message);
      }
    })();

    try {
      unsubscribeForeground = onForegroundNotification(message => {
        const title = message.notification?.title || 'GyanSetu update';
        const body = message.notification?.body || 'You have a new notification.';
        Alert.alert(title, body, [
          {text: 'Dismiss', style: 'cancel'},
          {text: 'View', onPress: () => {
            if (navigationRef.isReady()) navigationRef.navigate('Notifications');
          }},
        ]);
      });
      unsubscribeOpened = onNotificationOpenedApp(() => {
        if (navigationRef.isReady()) navigationRef.navigate('Notifications');
      });
      unsubscribeRefresh = onTokenRefresh(async () => {
        try { await registerDeviceToken(); } catch {}
      });
    } catch (error) {
      console.warn('Firebase Messaging listeners unavailable:', error.message);
    }

    return () => {
      unsubscribeForeground?.();
      unsubscribeOpened?.();
      unsubscribeRefresh?.();
      unsubscribeSessionExpired();
    };
  }, []);

  return <AppNavigator />;
}

