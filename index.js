/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import { name as appName } from './app.json';

try {
  setBackgroundMessageHandler(getMessaging(), async () => {});
} catch (error) {
  console.warn('Firebase Messaging background handler unavailable:', error.message);
}

AppRegistry.registerComponent(appName, () => App);
