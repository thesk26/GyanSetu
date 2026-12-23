const messaging = () => ({
  registerDeviceForRemoteMessages: jest.fn(() => Promise.resolve()),
  getToken: jest.fn(() => Promise.resolve('test-fcm-token')),
  requestPermission: jest.fn(() => Promise.resolve(1)),
  onMessage: jest.fn(() => jest.fn()),
  onTokenRefresh: jest.fn(() => jest.fn()),
  onNotificationOpenedApp: jest.fn(() => jest.fn()),
  getInitialNotification: jest.fn(() => Promise.resolve(null)),
  setBackgroundMessageHandler: jest.fn(),
});

messaging.AuthorizationStatus = { DENIED: 0, AUTHORIZED: 1, PROVISIONAL: 2 };

module.exports = {
  AuthorizationStatus: messaging.AuthorizationStatus,
  getInitialNotification: instance => instance.getInitialNotification(),
  getMessaging: messaging,
  getToken: instance => instance.getToken(),
  onMessage: (instance, listener) => instance.onMessage(listener),
  onNotificationOpenedApp: (instance, listener) => instance.onNotificationOpenedApp(listener),
  onTokenRefresh: (instance, listener) => instance.onTokenRefresh(listener),
  registerDeviceForRemoteMessages: instance => instance.registerDeviceForRemoteMessages(),
  requestPermission: instance => instance.requestPermission(),
  setBackgroundMessageHandler: (instance, handler) => instance.setBackgroundMessageHandler(handler),
};
