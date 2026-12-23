const admin = require('firebase-admin');

let app = null;

function isConfigured() {
  return Boolean(process.env.FIREBASE_PROJECT_ID && (
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON
    || (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY)
  )) || Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS);
}

function getApp() {
  if (app) return app;
  if (!isConfigured()) return null;

  try {
    app = admin.getApp();
  } catch {
    if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      const credentials = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
      app = admin.initializeApp({ credential: admin.cert(credentials), projectId: process.env.FIREBASE_PROJECT_ID || credentials.project_id });
    } else if (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
      app = admin.initializeApp({
        credential: admin.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
        projectId: process.env.FIREBASE_PROJECT_ID,
      });
    } else {
      app = admin.initializeApp({
        credential: admin.applicationDefault(),
        projectId: process.env.FIREBASE_PROJECT_ID,
      });
    }
  }
  return app;
}

async function verifyIdToken(idToken) {
  if (!idToken) throw Object.assign(new Error('Firebase ID token is required'), { status: 400, code: 'VALIDATION_ERROR' });
  const firebaseApp = getApp();
  if (!firebaseApp) throw Object.assign(new Error('Firebase Admin is not configured'), { status: 503, code: 'FIREBASE_NOT_CONFIGURED' });
  const { getAuth } = require('firebase-admin/auth');
  const decoded = await getAuth(firebaseApp).verifyIdToken(idToken, true);
  if (process.env.FIREBASE_PROJECT_ID && decoded.aud !== process.env.FIREBASE_PROJECT_ID) {
    throw Object.assign(new Error('Firebase ID token belongs to an unexpected project'), { status: 401, code: 'INVALID_FIREBASE_TOKEN' });
  }
  return decoded;
}

module.exports = { isConfigured, verifyIdToken, getApp };
