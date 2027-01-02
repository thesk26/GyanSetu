import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFetchBlob from 'react-native-blob-util';

const METADATA_KEY = '@gyansetu_offline_content_v1';

async function readMetadata() {
  try {
    return JSON.parse(await AsyncStorage.getItem(METADATA_KEY)) || {};
  } catch {
    return {};
  }
}

async function writeMetadata(metadata) {
  await AsyncStorage.setItem(METADATA_KEY, JSON.stringify(metadata));
}

function safeFileName(fileId) {
  return String(fileId || 'download').replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function getOfflinePdf(fileId) {
  if (!fileId) return null;
  const metadata = await readMetadata();
  const entry = metadata[fileId];
  if (!entry?.path) return null;
  const exists = await RNFetchBlob.fs.exists(entry.path);
  if (!exists) {
    delete metadata[fileId];
    await writeMetadata(metadata);
    return null;
  }
  return entry;
}

export async function downloadPdf({fileId, url, title, headers, onProgress}) {
  if (!fileId || !url) throw new Error('This PDF does not have a downloadable file.');
  const existing = await getOfflinePdf(fileId);
  if (existing) return existing;

  const directory = `${RNFetchBlob.fs.dirs.DocumentDir}/gyansetu`;
  await RNFetchBlob.fs.mkdir(directory);
  const path = `${directory}/${safeFileName(fileId)}.pdf`;
  const task = RNFetchBlob.config({
    fileCache: true,
    path,
  }).fetch('GET', url, headers || {});
  task.progress((written, total) => {
    if (onProgress && total > 0) onProgress(Math.min(100, Math.round((written / total) * 100)));
  });

  await task;
  const metadata = await readMetadata();
  const entry = {fileId, title: title || 'PDF Document', path, downloadedAt: new Date().toISOString()};
  metadata[fileId] = entry;
  await writeMetadata(metadata);
  return entry;
}

export async function removeOfflinePdf(fileId) {
  const metadata = await readMetadata();
  const entry = metadata[fileId];
  if (entry?.path) {
    await RNFetchBlob.fs.unlink(entry.path).catch(() => {});
  }
  delete metadata[fileId];
  await writeMetadata(metadata);
  return true;
}
