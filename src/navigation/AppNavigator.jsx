
import React from 'react';

import {NavigationContainer, createNavigationContainerRef} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/LoginScreen';
import SignupScreen from '../screens/SignupScreen';
import RegistrationScreen from '../screens/RegistrationScreen';
import HomeScreen from '../screens/HomeScreen';
import SubjectListScreen from '../screens/SubjectListScreen';
import SubjectDetailsScreen from '../screens/SubjectDetailsScreen';
import UnitListScreen from '../screens/UnitListScreen';
import MaterialListScreen from '../screens/MaterialListScreen';
import UnitDetailsScreen from '../screens/UnitDetailsScreen';
import PDFViewerScreen from '../screens/PDFViewerScreen';
import AccountSettingsScreen from '../screens/AccountSettingsScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import NotificationDetailsScreen from '../screens/NotificationDetailsScreen';
import AnnouncementsScreen from '../screens/AnnouncementsScreen';
import AnnouncementDetailsScreen from '../screens/AnnouncementDetailsScreen';
import CalendarScreen from '../screens/CalendarScreen';
import EventDetailsScreen from '../screens/EventDetailsScreen';
import HelpSupportScreen from '../screens/HelpSupportScreen';
import FAQScreen from '../screens/FAQScreen';
import ContactSupportScreen from '../screens/ContactSupportScreen';
import AboutScreen from '../screens/AboutScreen';
import PolicyInfoScreen from '../screens/PolicyInfoScreen';
import PremiumPackagesScreen from '../screens/PremiumPackagesScreen';


export const navigationRef = createNavigationContainerRef();

const Stack = createNativeStackNavigator();
export default function AppNavigator() {
  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
        }}>

        <Stack.Screen
          name="Splash"
          component={SplashScreen}
        />

        <Stack.Screen
          name="Login"
          component={LoginScreen}
        />

        <Stack.Screen
          name="Signup"
          component={SignupScreen}
        />

        <Stack.Screen
          name="Registration"
          component={RegistrationScreen}
        />

        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{
            gestureEnabled: false,
          }}
        />

        <Stack.Screen
          name="SubjectList"
          component={SubjectListScreen}
        />
  
        <Stack.Screen
          name="SubjectDetails"
          component={SubjectDetailsScreen}
        />

        <Stack.Screen
          name="UnitList"
          component={UnitListScreen}
        />

        <Stack.Screen
          name="MaterialList"
          component={MaterialListScreen}
        />

        <Stack.Screen
          name="UnitDetails"
          component={UnitDetailsScreen}
        />

        <Stack.Screen
          name="PDFViewer"
          component={PDFViewerScreen}
        />

        <Stack.Screen name="AccountSettings" component={AccountSettingsScreen} />
        <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="NotificationDetails" component={NotificationDetailsScreen} />
        <Stack.Screen name="Announcements" component={AnnouncementsScreen} />
        <Stack.Screen name="AnnouncementDetails" component={AnnouncementDetailsScreen} />
        <Stack.Screen name="Calendar" component={CalendarScreen} />
        <Stack.Screen name="EventDetails" component={EventDetailsScreen} />
        <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
        <Stack.Screen name="FAQ" component={FAQScreen} />
        <Stack.Screen name="ContactSupport" component={ContactSupportScreen} />
        <Stack.Screen name="About" component={AboutScreen} />
        <Stack.Screen name="PolicyInfo" component={PolicyInfoScreen} />
        <Stack.Screen name="PremiumPackages" component={PremiumPackagesScreen} />
        
      </Stack.Navigator>
    </NavigationContainer>
  );
}
