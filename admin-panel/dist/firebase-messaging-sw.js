importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyB2xzapq3lNpREKIHYyCJZRZ2DpuDxlxxM',
  authDomain: 'gyansetu-ce934.firebaseapp.com',
  projectId: 'gyansetu-ce934',
  storageBucket: 'gyansetu-ce934.firebasestorage.app',
  messagingSenderId: '904966677134',
  appId: '1:904966677134:web:d5624ddb920956a6941fdf',
  measurementId: 'G-WX2ZCCBRGV',
});

if (firebase.messaging.isSupported()) {
  const messaging = firebase.messaging();
  messaging.onBackgroundMessage(payload => {
    const notification = payload.notification || {};
    return self.registration.showNotification(notification.title || 'GyanSetu', {
      body: notification.body || '',
      icon: '/vite.svg',
      data: payload.data || {},
    });
  });
}

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
    if (clientList.length) {
      const client = clientList[0];
      client.postMessage({ type: 'GYANSETU_NOTIFICATION_CLICK', data: event.notification.data || {} });
      return client.focus();
    }
    return clients.openWindow('/notifications');
  }));
});
