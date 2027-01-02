import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  NativeModules,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Pdf from 'react-native-pdf';
import colors from '../theme/colors';
import {getApiBaseUrl, getSession} from '../services/api/client';
import {downloadPdf, getOfflinePdf} from '../services/offlineContent';

const isValidPdfUrl = url =>
  typeof url === 'string' &&
  (/^https?:\/\//i.test(url) || /^file:\/\/\//i.test(url));

export default function PDFViewerScreen({navigation, route}) {
  const {
    subject = {},
    semester = '',
    unit = {},
    pdf = {},
  } = route?.params || {};

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pdfSource, setPdfSource] = useState(null);
  const [offlineEntry, setOfflineEntry] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const retryKey = useRef(0);

  useEffect(() => {
    NativeModules.SecureScreen?.setEnabled(true);
    return () => {
      NativeModules.SecureScreen?.setEnabled(false);
    };
  }, []);

  const subjectName = subject.name || subject.title || 'Study Material';
  const pdfTitle = pdf.title || pdf.name || 'PDF Document';
  const directUrl = pdf.url || pdf.uri || pdf.link || '';
  const firstFileId = Array.isArray(pdf.files) && pdf.files[0]?.id ? pdf.files[0].id : null;

  useEffect(() => {
    let active = true;
    const resolveSource = async () => {
      if (firstFileId) {
        try {
          const local = await getOfflinePdf(firstFileId);
          if (active && local?.path) {
            setOfflineEntry(local);
            setPdfSource({uri: `file://${local.path}`, cache: false});
            return;
          }
        } catch {}
      }
      if (isValidPdfUrl(directUrl)) {
        if (active) setPdfSource({uri: directUrl, cache: true});
        return;
      }
      if (!firstFileId) {
        if (active) {
          setPdfSource(null);
          setLoading(false);
        }
        return;
      }
      try {
        const [baseUrl, session] = await Promise.all([getApiBaseUrl(), getSession()]);
        const headers = session?.accessToken
          ? {Authorization: `Bearer ${session.accessToken}`}
          : undefined;
        if (active) {
          setPdfSource({
            uri: `${baseUrl}/api/files/${encodeURIComponent(firstFileId)}/view`,
            headers,
            cache: true,
          });
        }
      } catch (resolveError) {
        if (active) {
          setError(resolveError.message || 'Unable to prepare this PDF.');
          setLoading(false);
        }
      }
    };
    resolveSource();
    return () => { active = false; };
  }, [directUrl, firstFileId]);

  const sourceUri = pdfSource?.uri || '';
  const canRender = isValidPdfUrl(sourceUri);

  const retry = () => {
    setError('');
    setLoading(true);
    retryKey.current += 1;
  };

  const saveOffline = async () => {
    if (!firstFileId || !pdfSource?.uri) return;
    try {
      setDownloading(true);
      setDownloadProgress(0);
      const entry = await downloadPdf({
        fileId: firstFileId,
        url: pdfSource.uri,
        title: pdfTitle,
        headers: pdfSource.headers,
        onProgress: setDownloadProgress,
      });
      setOfflineEntry(entry);
      setDownloadProgress(100);
    } catch (downloadError) {
      setError(downloadError.message || 'Unable to download this PDF.');
    } finally {
      setDownloading(false);
    }
  };


  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar backgroundColor={colors.background} barStyle="dark-content" />

      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
            <Text style={styles.backArrow}>←</Text>
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>PDF Viewer</Text>
            <Text style={styles.headerSubtitle}>Study document</Text>
          </View>
        </View>

        <View style={styles.documentInfo}>
          <View style={styles.pdfIcon}>
            <Text style={styles.pdfIconText}>PDF</Text>
          </View>
          <View style={styles.documentDetails}>
            <Text style={styles.documentTitle}>{pdfTitle}</Text>
            <Text style={styles.subjectName}>{subjectName}</Text>
            {semester ? <Text style={styles.metadata}>Semester {semester}</Text> : null}
            {unit.title || unit.name ? (
              <Text style={styles.metadata}>{unit.title || unit.name}</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.viewer}>
          {canRender ? (
            <>
              {loading && !error ? (
                <View style={styles.loadingOverlay}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={styles.loadingText}>Loading PDF...</Text>
                </View>
              ) : null}
              <Pdf
                key={retryKey.current}
                source={pdfSource}
                trustAllCerts={false}
                onLoadComplete={() => {
                  setLoading(false);
                  setError('');
                }}
                onError={pdfError => {
                  setLoading(false);
                  setError(pdfError?.message || 'Unable to load this PDF.');
                }}
                style={styles.pdf}
              />
              {error ? (
                <View style={styles.errorOverlay}>
                  <Text style={styles.errorTitle}>PDF could not be opened</Text>
                  <Text style={styles.errorMessage}>{error}</Text>
                  <Pressable style={styles.retryButton} onPress={retry}>
                    <Text style={styles.retryText}>Retry</Text>
                  </Pressable>
                </View>
              ) : null}
            </>
          ) : (
            <View style={styles.emptyViewer}>
              <Text style={styles.emptyIcon}>📄</Text>
              <Text style={styles.emptyTitle}>PDF not available</Text>
              <Text style={styles.emptyMessage}>
                No valid PDF link has been supplied for this resource.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.bottomSection}>
          {offlineEntry ? (
            <View style={styles.downloadButton}>
              <Text style={styles.downloadText}>Available offline</Text>
            </View>
          ) : (
            <Pressable
              style={[styles.downloadButton, downloading && styles.downloadButtonDisabled]}
              disabled={downloading || !firstFileId}
              onPress={saveOffline}>
              <Text style={styles.downloadText}>
                {downloading ? `Downloading ${downloadProgress}%` : 'Download for offline'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  backArrow: {
    fontSize: 27,
    color: colors.navy,
  },
  headerText: {
    marginLeft: 14,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.navy,
  },
  headerSubtitle: {
    fontSize: 12,
    color: colors.secondary,
    marginTop: 3,
  },
  documentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pdfIcon: {
    width: 52,
    height: 58,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfIconText: {
    color: colors.error,
    fontSize: 15,
    fontWeight: '900',
  },
  documentDetails: {
    flex: 1,
    marginLeft: 14,
  },
  documentTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.navy,
  },
  subjectName: {
    fontSize: 12,
    color: colors.navy,
    marginTop: 5,
  },
  metadata: {
    fontSize: 11,
    color: colors.secondary,
    marginTop: 4,
  },
  viewer: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 20,
    marginBottom: 20,
    overflow: 'hidden',
  },
  pdf: {
    flex: 1,
    backgroundColor: colors.white,
  },
  loadingOverlay: {
    position: 'absolute',
    zIndex: 2,
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  loadingText: {
    color: colors.secondary,
    fontSize: 12,
    marginTop: 10,
  },
  errorOverlay: {
    position: 'absolute',
    zIndex: 3,
    left: 20,
    right: 20,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: {
    color: colors.navy,
    fontSize: 16,
    fontWeight: '800',
  },
  errorMessage: {
    color: colors.secondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 8,
  },
  retryButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 14,
  },
  retryText: {
    color: colors.white,
    fontWeight: '700',
  },
  emptyViewer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 25,
  },
  emptyIcon: {
    fontSize: 40,
  },
  emptyTitle: {
    color: colors.navy,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 16,
  },
  emptyMessage: {
    color: colors.secondary,
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
  },
  bottomSection: {
    paddingBottom: 20,
  },
  downloadButton: {
    height: 54,
    borderRadius: 16,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadDisabled: {
    opacity: 0.65,
  },
  downloadButtonDisabled: {
    opacity: 0.65,
  },
  downloadIcon: {
    color: colors.white,
    fontSize: 23,
    fontWeight: '700',
    marginRight: 9,
  },
  downloadText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
});
