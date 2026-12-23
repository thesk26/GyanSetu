import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import colors from '../theme/colors';
import {
  getMyEntitlements,
  getPremiumPackages,
  purchasePackageWithRazorpay,
} from '../services/api/paymentApi';

function formatInr(amountPaise) {
  const rupees = Number(amountPaise || 0) / 100;
  return `₹${rupees.toFixed(rupees % 1 === 0 ? 0 : 2)}`;
}

export default function PremiumPackagesScreen({navigation, route}) {
  const subject = route?.params?.subject || null;
  const profile = route?.params?.profile || {};
  const [packages, setPackages] = useState([]);
  const [entitlements, setEntitlements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [buyingId, setBuyingId] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pkgRows, entRows] = await Promise.all([
        getPremiumPackages(subject?.id),
        getMyEntitlements(),
      ]);
      setPackages(Array.isArray(pkgRows) ? pkgRows : []);
      setEntitlements(Array.isArray(entRows) ? entRows : []);
    } catch (e) {
      setError(e.message || 'Unable to load premium packages.');
    } finally {
      setLoading(false);
    }
  }, [subject?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const hasPackageAccess = pkg =>
    entitlements.some(
      ent =>
        ent.packageId === pkg.id ||
        (!ent.package?.subjectOfferingId && ent.package?.collegeId === (pkg.collegeId || profile.collegeId)),
    );

  const handleBuy = async pkg => {
    if (buyingId) return;
    setBuyingId(pkg.id);
    try {
      const result = await purchasePackageWithRazorpay({pkg, profile});
      await loadData();
      Alert.alert(
        'Payment Verified',
        result.expiresAt
          ? `Premium access is now active until ${new Date(result.expiresAt).toLocaleDateString()}.`
          : 'Your premium access is now active.',
        [
          {
            text: 'Continue',
            onPress: () => {
              if (subject) navigation.goBack();
            },
          },
        ],
      );
    } catch (e) {
      if (e.code === 'PAYMENT_CANCELLED') {
        Alert.alert('Payment Cancelled', 'No payment was charged.');
      } else {
        Alert.alert('Payment Error', e.message || 'Unable to complete purchase.');
      }
    } finally {
      setBuyingId('');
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
            <Text style={styles.headerTitle}>Premium Access</Text>
            <Text style={styles.headerSubtitle}>
              {subject?.name || subject?.title || 'Study packages & subscriptions'}
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.stateText}>Loading premium packages...</Text>
            </View>
          ) : error ? (
            <View style={styles.stateCard}>
              <Text style={styles.stateTitle}>Unable to load packages</Text>
              <Text style={styles.stateText}>{error}</Text>
              <Pressable style={styles.retryButton} onPress={loadData}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {entitlements.length > 0 ? (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Active Purchases</Text>
                  {entitlements.map(ent => (
                    <View key={ent.id} style={styles.activeCard}>
                      <Text style={styles.activeBadge}>ACTIVE</Text>
                      <Text style={styles.pkgTitle}>{ent.package?.name || 'Premium Package'}</Text>
                      <Text style={styles.pkgMeta}>
                        Valid until {new Date(ent.expiresAt).toLocaleDateString()}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Available Packages</Text>
                {packages.length === 0 ? (
                  <View style={styles.stateCard}>
                    <Text style={styles.stateTitle}>No premium packages available</Text>
                    <Text style={styles.stateText}>
                      Your college administrator has not published any premium packages for this selection yet.
                    </Text>
                  </View>
                ) : (
                  packages.map(pkg => {
                    const owned = hasPackageAccess(pkg);
                    const busy = buyingId === pkg.id;
                    return (
                      <View key={pkg.id} style={styles.pkgCard}>
                        <View style={styles.pkgHeader}>
                          <Text style={styles.pkgTitle}>{pkg.name}</Text>
                          <Text style={styles.pkgPrice}>{formatInr(pkg.amountPaise)}</Text>
                        </View>
                        {pkg.description ? (
                          <Text style={styles.pkgDesc}>{pkg.description}</Text>
                        ) : null}
                        <Text style={styles.pkgMeta}>
                          {pkg.subjectOffering?.subject?.title
                            ? `Subject: ${pkg.subjectOffering.subject.title}`
                            : 'All eligible subjects in your college'}
                          {` · ${pkg.durationDays || 365} days`}
                        </Text>
                        <Pressable
                          testID={`buy-package-${pkg.id}`}
                          style={[
                            styles.buyButton,
                            (owned || busy) && styles.buyButtonDisabled,
                          ]}
                          disabled={owned || Boolean(buyingId)}
                          onPress={() => handleBuy(pkg)}>
                          {busy ? (
                            <ActivityIndicator color={colors.white} />
                          ) : (
                            <Text style={styles.buyButtonText}>
                              {owned ? 'Already Unlocked' : `Buy Now · ${formatInr(pkg.amountPaise)}`}
                            </Text>
                          )}
                        </Pressable>
                      </View>
                    );
                  })
                )}
              </View>

              <Text style={styles.note}>
                Payments are processed securely via Razorpay and unlocked only after server-side signature verification.
              </Text>
            </>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {flex: 1, backgroundColor: colors.background},
  container: {flex: 1, backgroundColor: colors.background},
  header: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14},
  backButton: {width: 42, height: 42, borderRadius: 12, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center'},
  backArrow: {fontSize: 24, color: colors.navy},
  headerText: {flex: 1, marginLeft: 12},
  headerTitle: {fontSize: 20, fontWeight: '800', color: colors.navy},
  headerSubtitle: {fontSize: 12, color: colors.secondary, marginTop: 2},
  scrollContent: {paddingHorizontal: 20, paddingBottom: 36},
  section: {marginBottom: 20},
  sectionTitle: {fontSize: 17, fontWeight: '800', color: colors.navy, marginBottom: 12},
  stateCard: {backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 22, alignItems: 'center'},
  stateTitle: {fontSize: 15, fontWeight: '800', color: colors.navy, textAlign: 'center'},
  stateText: {fontSize: 12, color: colors.secondary, textAlign: 'center', lineHeight: 18, marginTop: 8},
  retryButton: {marginTop: 14, backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 10},
  retryText: {color: colors.white, fontWeight: '700', fontSize: 12},
  activeCard: {backgroundColor: '#ECFDF5', borderRadius: 14, borderWidth: 1, borderColor: '#A7F3D0', padding: 14, marginBottom: 10},
  activeBadge: {color: '#047857', fontSize: 10, fontWeight: '800', letterSpacing: 0.8, marginBottom: 4},
  pkgCard: {backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: 12},
  pkgHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10},
  pkgTitle: {fontSize: 15, fontWeight: '800', color: colors.navy, flex: 1},
  pkgPrice: {fontSize: 17, fontWeight: '900', color: colors.primary},
  pkgDesc: {fontSize: 12, color: colors.secondary, lineHeight: 18, marginTop: 8},
  pkgMeta: {fontSize: 11, color: colors.secondary, marginTop: 8},
  buyButton: {height: 48, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 14},
  buyButtonDisabled: {backgroundColor: '#94A3B8'},
  buyButtonText: {color: colors.white, fontSize: 14, fontWeight: '800'},
  note: {fontSize: 11, color: colors.muted, textAlign: 'center', lineHeight: 17, marginTop: 8},
});
