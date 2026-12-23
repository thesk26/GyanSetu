const crypto = require('crypto');
const path = require('path');
const firebaseAdmin = require('../config/firebaseAdmin');

function getBucket() {
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET;
  if (!bucketName) throw Object.assign(new Error('Firebase Storage bucket is not configured'), { status: 503, code: 'FIREBASE_STORAGE_NOT_CONFIGURED' });
  if (!firebaseAdmin.isConfigured()) throw Object.assign(new Error('Firebase Admin is not configured'), { status: 503, code: 'FIREBASE_NOT_CONFIGURED' });
  const app = firebaseAdmin.getApp();
  const { getStorage } = require('firebase-admin/storage');
  return getStorage(app).bucket(bucketName);
}

function safeObjectPath(materialId, originalName) {
  const extension = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  return `materials/${materialId}/${crypto.randomBytes(18).toString('hex')}${extension}`;
}

async function uploadFile({ materialId, originalName, mimeType, buffer, metadata = {} }) {
  const bucket = getBucket();
  const objectPath = safeObjectPath(materialId, originalName);
  const file = bucket.file(objectPath);
  await file.save(buffer, {
    resumable: false,
    metadata: { contentType: mimeType, metadata: { ...metadata, originalName } },
  });
  return { bucket: bucket.name, objectPath };
}

async function deleteFile({ bucket: bucketName, objectPath }) {
  if (!objectPath) return false;
  const app = firebaseAdmin.getApp();
  const { getStorage } = require('firebase-admin/storage');
  const bucket = getStorage(app).bucket(bucketName || process.env.FIREBASE_STORAGE_BUCKET);
  const [exists] = await bucket.file(objectPath).exists();
  if (!exists) return false;
  await bucket.file(objectPath).delete();
  return true;
}

async function fileExists({ bucket: bucketName, objectPath }) {
  if (!objectPath) return false;
  const app = firebaseAdmin.getApp();
  const { getStorage } = require('firebase-admin/storage');
  const bucket = getStorage(app).bucket(bucketName || process.env.FIREBASE_STORAGE_BUCKET);
  const [exists] = await bucket.file(objectPath).exists();
  return exists;
}

async function getFileMetadata({ bucket: bucketName, objectPath }) {
  const app = firebaseAdmin.getApp();
  const { getStorage } = require('firebase-admin/storage');
  const bucket = getStorage(app).bucket(bucketName || process.env.FIREBASE_STORAGE_BUCKET);
  const [metadata] = await bucket.file(objectPath).getMetadata();
  return metadata;
}

async function getAuthorizedDownload({ bucket: bucketName, objectPath, originalName, expiresMs = 5 * 60 * 1000 }) {
  const app = firebaseAdmin.getApp();
  const { getStorage } = require('firebase-admin/storage');
  const bucket = getStorage(app).bucket(bucketName || process.env.FIREBASE_STORAGE_BUCKET);
  const [url] = await bucket.file(objectPath).getSignedUrl({
    version: 'v4',
    action: 'read',
    expires: Date.now() + expiresMs,
    responseDisposition: `attachment; filename="${String(originalName).replace(/["\r\n]/g, '_')}"`,
  });
  return url;
}

module.exports = { uploadFile, deleteFile, getFileMetadata, getAuthorizedDownload, fileExists, safeObjectPath };
