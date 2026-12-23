/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

jest.mock('react-native-quick-crypto', () =>
  require('react-native-quick-crypto/jest'),
);
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-pdf', () => 'Pdf');
jest.mock('react-native-blob-util', () => ({
  fs: {
    dirs: {DocumentDir: '/data/document'},
    exists: jest.fn(() => Promise.resolve(false)),
    mkdir: jest.fn(() => Promise.resolve()),
  },
  config: jest.fn(() => ({
    fetch: jest.fn(() => ({
      progress: jest.fn(),
    })),
  })),
}));

import App from '../App';
import LoginScreen from '../src/screens/LoginScreen';
import RegistrationScreen from '../src/screens/RegistrationScreen';
import {Text, TextInput} from 'react-native';
import {registerWithEmailPassword} from '../src/services/firebaseAuth';
import * as authApi from '../src/services/api/authApi';
import {apiRequest, getSession, saveSession} from '../src/services/api/client';
import * as storage from '../src/services/storage';

jest.setTimeout(30000);

test('renders correctly', async () => {
  let renderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  await ReactTestRenderer.act(async () => {
    renderer.unmount();
  });
});

test('signup resumes an existing Firebase account and resends verification', async () => {
  const firebaseAuth = require('@react-native-firebase/auth');
  const user = {
    email: 'student@example.com',
    emailVerified: false,
    reload: jest.fn(() => Promise.resolve()),
    sendEmailVerification: jest.fn(() => Promise.resolve()),
  };

  firebaseAuth.createUserWithEmailAndPassword.mockRejectedValueOnce({
    code: 'auth/email-already-in-use',
  });
  firebaseAuth.signInWithEmailAndPassword.mockResolvedValueOnce({user});

  await expect(registerWithEmailPassword(user.email, 'password123')).resolves.toBe(user);
  expect(user.reload).toHaveBeenCalledTimes(1);
  expect(user.sendEmailVerification).toHaveBeenCalledTimes(1);
});

test('profile data is fetched for the authenticated backend user', async () => {
  const me = jest.spyOn(authApi, 'me').mockResolvedValue({
    user: {
      id: 'student-123',
      fullName: 'Test Student',
      email: 'student@example.com',
      studentProfile: {
        id: 'profile-123',
        collegeId: 'college-1',
        rollNumber: 'R-123',
        college: {name: 'R. H. Sapat College'},
        enrollments: [{
          id: 'enrollment-123',
          semesterId: 'semester-4',
          academicYear: '2026-27',
          collegeBranch: {
            branch: {id: 'branch-1', name: 'Computer Engineering'},
          },
          semester: {semesterNumber: 4},
          division: {id: 'division-a', name: 'A'},
        }],
      },
    },
  });
  try {
    await expect(storage.getProfile('student-123')).resolves.toMatchObject({
      backendUserId: 'student-123',
      uid: 'student-123',
      fullName: 'Test Student',
      college: 'R. H. Sapat College',
      branchId: 'branch-1',
      branch: 'Computer Engineering',
      semesterId: 'semester-4',
      semester: '4',
      division: 'A',
      rollNumber: 'R-123',
      academicIncomplete: false,
    });
    await expect(storage.getProfile('student-456')).rejects.toThrow(
      'does not belong to the authenticated account',
    );
    expect(me).toHaveBeenCalledTimes(2);
  } finally {
    me.mockRestore();
  }
});

test('academic registration skip is saved per authenticated account', async () => {
  await storage.skipAcademicRegistration('student-123');

  await expect(storage.hasSkippedAcademicRegistration('student-123')).resolves.toBe(true);
  await expect(storage.hasSkippedAcademicRegistration('student-456')).resolves.toBe(false);

  await storage.clearSkippedAcademicRegistration('student-123');
  await expect(storage.hasSkippedAcademicRegistration('student-123')).resolves.toBe(false);
});

test.each([
  ['an enrolled account', {branchId: 'branch-1', semesterId: 'semester-1'}, false, 'Home'],
  ['an account that skipped registration', {}, true, 'Home'],
  ['an incomplete account without a saved skip', {}, false, 'Registration'],
])('login routes %s correctly', async (_description, profile, skipped, expectedScreen) => {
  const user = {id: 'student-123'};
  const navigation = {reset: jest.fn(), navigate: jest.fn()};
  const login = jest.spyOn(storage, 'loginUser').mockResolvedValue(user);
  const fetchProfile = jest.spyOn(storage, 'getProfile').mockResolvedValue(profile);
  const readSkip = jest.spyOn(storage, 'hasSkippedAcademicRegistration').mockResolvedValue(skipped);
  let renderer;

  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<LoginScreen navigation={navigation} />);
    });
    const inputs = renderer.root.findAllByType(TextInput);
    await ReactTestRenderer.act(async () => {
      inputs[0].props.onChangeText('student@example.com');
      inputs[1].props.onChangeText('ValidPass1');
    });
    const submit = renderer.root.findByProps({accessibilityLabel: 'Login'});
    await ReactTestRenderer.act(async () => {
      await submit.props.onPress();
    });

    expect(navigation.reset).toHaveBeenCalledWith(expect.objectContaining({
      routes: [expect.objectContaining({name: expectedScreen})],
    }));
    expect(fetchProfile).toHaveBeenCalledWith(user.id);
    if (profile.branchId && profile.semesterId) {
      expect(readSkip).not.toHaveBeenCalled();
    } else {
      expect(readSkip).toHaveBeenCalledWith(user.id);
    }
  } finally {
    if (renderer) {
      await ReactTestRenderer.act(async () => {
        renderer.unmount();
      });
    }
    login.mockRestore();
    fetchProfile.mockRestore();
    readSkip.mockRestore();
  }
});

test('academic registration exposes a retry after an API failure and shows configuration guidance', async () => {
  const profile = {
    id: 'student-123',
    uid: 'student-123',
    backendUserId: 'student-123',
    fullName: 'Test Student',
    academicIncomplete: true,
  };
  const navigation = {reset: jest.fn()};
  const fetchProfile = jest.spyOn(storage, 'getProfile').mockResolvedValue(profile);
  const fetchOptions = jest.spyOn(authApi, 'getAcademicOptions')
    .mockRejectedValueOnce(new Error('API unavailable'))
    .mockResolvedValue({
      college: {id: 'college-1', name: 'Test College', university: null},
      branches: [],
      academicPatterns: [],
      configurationIssues: ['No active academic mapping exists for this college.'],
    });
  let renderer;

  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <RegistrationScreen
          navigation={navigation}
          route={{params: {basicProfile: profile}}}
        />,
      );
      await new Promise(resolve => setImmediate(resolve));
    });

    const text = () => renderer.root.findAllByType(Text)
      .map(node => String(node.props.children || ''))
      .join(' ');
    expect(text()).toContain('API unavailable');

    const retry = renderer.root.findByProps({testID: 'academic-options-retry-button'});
    expect(retry).toBeDefined();
    await ReactTestRenderer.act(async () => {
      await retry.props.onPress();
      await new Promise(resolve => setImmediate(resolve));
    });

    expect(fetchOptions).toHaveBeenCalledTimes(2);
    expect(text()).toContain('No active academic mapping exists for this college.');
  } finally {
    if (renderer) {
      await ReactTestRenderer.act(async () => {
        renderer.unmount();
      });
    }
    fetchProfile.mockRestore();
    fetchOptions.mockRestore();
  }
});

test('expired access tokens are refreshed and the original request is retried', async () => {
  const keychain = require('react-native-keychain');
  keychain.__reset();
  await saveSession({
    accessToken: 'expired-access',
    refreshToken: 'refresh-1',
    user: {id: 'student-123'},
  });
  const originalFetch = global.fetch;
  const response = (status, data) => ({
    status,
    ok: status >= 200 && status < 300,
    text: async () => JSON.stringify(status < 400 ? {data} : {error: {message: 'Unauthorized'}}),
  });
  global.fetch = jest.fn()
    .mockResolvedValueOnce(response(401))
    .mockResolvedValueOnce(response(200, {
      user: {id: 'student-123'},
      tokens: {accessToken: 'new-access', refreshToken: 'refresh-2'},
    }))
    .mockResolvedValueOnce(response(200, {rows: []}));

  try {
    await expect(apiRequest('/api/my-subjects')).resolves.toEqual({rows: []});
    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(global.fetch.mock.calls[2][1].headers.Authorization).toBe('Bearer new-access');
    await expect(getSession()).resolves.toMatchObject({
      accessToken: 'new-access',
      refreshToken: 'refresh-2',
      user: {id: 'student-123'},
    });
  } finally {
    global.fetch = originalFetch;
    await saveSession(null);
  }
});

test('refresh-token failure clears the secure session', async () => {
  const keychain = require('react-native-keychain');
  keychain.__reset();
  await saveSession({
    accessToken: 'expired-access',
    refreshToken: 'invalid-refresh',
    user: {id: 'student-123'},
  });
  const originalFetch = global.fetch;
  const unauthorized = {
    status: 401,
    ok: false,
    text: async () => JSON.stringify({error: {message: 'Refresh token is invalid'}}),
  };
  global.fetch = jest.fn().mockResolvedValue(unauthorized);

  try {
    await expect(apiRequest('/api/my-subjects')).rejects.toThrow('Refresh token is invalid');
    await expect(getSession()).resolves.toBeNull();
  } finally {
    global.fetch = originalFetch;
    await saveSession(null);
  }
});

test('Razorpay checkout verifies signature on backend before returning success', async () => {
  const RazorpayMock = {
    open: jest.fn(() => Promise.resolve({
      razorpay_order_id: 'order_123',
      razorpay_payment_id: 'pay_456',
      razorpay_signature: 'sig_789',
    })),
  };
  jest.doMock('react-native-razorpay', () => ({__esModule: true, default: RazorpayMock}));
  const paymentApi = require('../src/services/api/paymentApi');
  const originalFetch = global.fetch;
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      status: 201,
      ok: true,
      text: async () => JSON.stringify({
        data: {orderId: 'order_123', amountPaise: 19900, currency: 'INR', keyId: 'rzp_test_123', packageName: 'Pro Pack'},
      }),
    })
    .mockResolvedValueOnce({
      status: 200,
      ok: true,
      text: async () => JSON.stringify({
        data: {verified: true, paymentId: 'local_pay_1', entitlementId: 'ent_1'},
      }),
    });

  try {
    const result = await paymentApi.purchasePackageWithRazorpay({
      pkg: {id: 'pkg_1', name: 'Pro Pack'},
      profile: {fullName: 'Student A', email: 'a@example.com', mobile: '9999999999'},
    });
    expect(RazorpayMock.open).toHaveBeenCalledWith(expect.objectContaining({
      order_id: 'order_123',
      key: 'rzp_test_123',
      amount: '19900',
    }));
    expect(result).toEqual(expect.objectContaining({verified: true, entitlementId: 'ent_1'}));
  } finally {
    global.fetch = originalFetch;
    jest.dontMock('react-native-razorpay');
  }
});
