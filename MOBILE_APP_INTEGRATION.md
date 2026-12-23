# GyanSetu Mobile Integration

The React Native app uses `src/services/api/client.js` for the backend base URL and authenticated requests.

The default emulator URL is `http://10.0.2.2:5000`. For a physical Android device, set the base URL through app storage or update the default to the development computer LAN address.

Authentication uses the backend `/api/auth` endpoints. Access and refresh tokens are stored with `react-native-keychain`; profile and API responses are not duplicated in a second database.

Backend login is the normal flow for new and existing PostgreSQL accounts. For a legacy Firebase account, the client can exchange a Firebase ID token only after backend password login fails; backend linking requires one unique verified-email match and preserves the existing database profile. The global legacy AsyncStorage profile is ignored. `/api/auth/me` supplies the authenticated user's college and valid enrollment, and academic registration options are restricted to that college's active branch/pattern data. An existing college is retained from the student's profile; the app does not let the student switch colleges or invent an academic mapping.

The existing Login, Signup, Registration, Home, Learn, Profile, Notifications, Announcements, Calendar and Material screens remain in use.

The My Subjects and Learn flows call authenticated `GET /api/my-subjects`. The API scopes subjects to the student's current valid enrollment, college academic pattern, branch, semester, division, published content, and college overrides. Optional curriculum alternatives are marked separately from compulsory subjects. The app renders loading, error, retry, and informative empty/configuration states and uses subject units returned by the backend. Choosing to complete academic registration later is remembered per account on the device; students can complete it from Home, Learn, or Profile.

## Firebase and FCM

Android retains React Native Firebase Messaging 27.2.0 with the existing `gyansetu-ce934` project and `com.gyansetu` package. Firebase Authentication is a compatibility bridge for older linked accounts only; PostgreSQL owns the application's identity and student profile.

The app requests Android notification permission, registers FCM tokens after login, refreshes changed tokens, and unregisters the device token during logout. Notification taps open the existing Notifications screen. Real-device token, foreground, background, and tap behavior still require manual verification.
