import React, {useEffect} from 'react';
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
      unsubscribeForeground = onForegroundNotification(() => {});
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

