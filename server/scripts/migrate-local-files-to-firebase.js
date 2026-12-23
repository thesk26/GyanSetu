require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const prisma = require('../src/config/prisma');
const storage = require('../src/services/firebaseStorageService');

const dryRun = process.argv.includes('--dry-run');

async function main() {
  if (!process.env.FIREBASE_STORAGE_BUCKET) throw new Error('FIREBASE_STORAGE_BUCKET is required');
  const uploadRoot = path.resolve(process.env.FILE_STORAGE_PATH || path.join(__dirname, '..', 'uploads'));
  const records = await prisma.materialFile.findMany({ where: { storageProvider: 'LOCAL' }, include: { material: true } });
  const summary = { total: records.length, success: 0, failed: 0, missing: 0, dryRun };

  for (const record of records) {
    const localPath = path.join(uploadRoot, record.storageKey);
    if (!fs.existsSync(localPath)) {
      summary.missing++;
      console.log(JSON.stringify({ status: 'missing', materialFileId: record.id, localPath }));
      continue;
    }
    if (dryRun) {
      summary.success++;
      console.log(JSON.stringify({ status: 'dry-run', materialFileId: record.id, localPath }));
      continue;
    }

    try {
      const buffer = fs.readFileSync(localPath);
      const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
      const stored = await storage.uploadFile({
        materialId: record.materialId,
        originalName: record.originalName,
        mimeType: record.mimeType,
        buffer,
        metadata: { uploadedById: record.uploadedById || record.material.uploadedById, migration: 'local-upload-migration' },
      });
      const exists = await storage.fileExists({ bucket: stored.bucket, objectPath: stored.objectPath });
      if (!exists) throw new Error('Uploaded object verification failed');
      await prisma.materialFile.update({
        where: { id: record.id },
        data: {
          storageProvider: 'FIREBASE_STORAGE',
          storageKey: stored.objectPath,
          bucket: stored.bucket,
          objectPath: stored.objectPath,
          checksum: record.checksum || checksum,
        },
      });
      summary.success++;
      console.log(JSON.stringify({ status: 'success', materialFileId: record.id, objectPath: stored.objectPath }));
    } catch (error) {
      summary.failed++;
      console.log(JSON.stringify({ status: 'failed', materialFileId: record.id, error: error.message }));
    }
  }

  console.log(JSON.stringify({ status: 'complete', ...summary }));
  await prisma.$disconnect();
}

main().catch(async error => {
  console.error(JSON.stringify({ status: 'fatal', error: error.message }));
  await prisma.$disconnect();
  process.exit(1);
});
