import {apiRequest} from './client';

export const getPremiumPackages = subjectOfferingId => {
  const query = subjectOfferingId
    ? `?subjectOfferingId=${encodeURIComponent(subjectOfferingId)}`
    : '';
  return apiRequest(`/api/payments/packages${query}`);
};

export const getMyEntitlements = () =>
  apiRequest('/api/payments/my-entitlements');

export const createPaymentOrder = packageId =>
  apiRequest('/api/payments/orders', {
    method: 'POST',
    body: JSON.stringify({packageId}),
  });

export const verifyPayment = payload =>
  apiRequest('/api/payments/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export async function purchasePackageWithRazorpay({pkg, profile = {}}) {
  if (!pkg?.id) {
    throw new Error('Select a valid premium package before checkout.');
  }

  const order = await createPaymentOrder(pkg.id);
  if (!order?.orderId || !order?.keyId || !order?.amountPaise) {
    throw new Error('Unable to initialize payment order from server.');
  }

  const RazorpayCheckout = require('react-native-razorpay').default;
  if (!RazorpayCheckout?.open) {
    throw new Error('Razorpay Checkout module is unavailable in this build.');
  }

  let checkoutResponse;
  try {
    checkoutResponse = await RazorpayCheckout.open({
      description: order.packageDescription || pkg.description || pkg.name || 'GyanSetu Premium',
      image: '',
      currency: order.currency || 'INR',
      key: order.keyId,
      amount: String(order.amountPaise),
      name: 'GyanSetu',
      order_id: order.orderId,
      prefill: {
        email: profile.email || '',
        contact: profile.mobile || '',
        name: profile.fullName || '',
      },
      theme: {color: '#2563EB'},
    });
  } catch (error) {
    const cancelled =
      error?.code === 0 ||
      String(error?.description || error?.message || '').toLowerCase().includes('cancel');
    const err = new Error(
      cancelled
        ? 'Payment was cancelled before completion.'
        : error?.description || error?.message || 'Payment failed or was dismissed.',
    );
    err.code = cancelled ? 'PAYMENT_CANCELLED' : 'PAYMENT_FAILED';
    err.originalError = error;
    throw err;
  }

  const verification = await verifyPayment({
    razorpay_order_id: checkoutResponse.razorpay_order_id || order.orderId,
    razorpay_payment_id: checkoutResponse.razorpay_payment_id,
    razorpay_signature: checkoutResponse.razorpay_signature,
  });

  if (!verification?.verified) {
    throw new Error('Payment could not be verified by the server.');
  }

  return verification;
}
