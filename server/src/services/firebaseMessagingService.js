const firebaseAdmin = require('../config/firebaseAdmin');

async function sendToTokens(tokens, payload) {
  if (!firebaseAdmin.isConfigured()) throw Object.assign(new Error('Firebase Admin messaging is not configured'), { status: 503, code: 'FIREBASE_MESSAGING_NOT_CONFIGURED' });
  if (!tokens.length) return { successCount: 0, failureCount: 0, responses: [], invalidTokens: [] };
  const app = firebaseAdmin.getApp();
  const { getMessaging } = require('firebase-admin/messaging');
  const messaging = getMessaging(app);
  const response = await messaging.sendEachForMulticast({
    tokens,
    notification: { title: payload.title, body: payload.message },
    data: {
      notificationId: String(payload.notificationId || ''),
      type: String(payload.type || 'GENERAL'),
      ...(payload.data || {}),
    },
    android: {
      priority: 'high',
      notification: { channelId: 'gyansetu_notifications', clickAction: 'FLUTTER_NOTIFICATION_CLICK' },
    },
  });
  const invalidTokens = [];
  response.responses.forEach((item, index) => {
    if (!item.success) {
      const code = item.error?.code || '';
      if (code.includes('registration-token-not-registered') || code.includes('invalid-registration-token')) invalidTokens.push(tokens[index]);
    }
  });
  return { successCount: response.successCount, failureCount: response.failureCount, responses: response.responses, invalidTokens };
}

module.exports = { sendToTokens };
