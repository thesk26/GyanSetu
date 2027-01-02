import {apiRequest, getSession, saveSession} from './client';

export const login = (identifier, password) =>
  apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({identifier, password}),
  });

export const register = input =>
  apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const me = () => apiRequest('/api/auth/me');

export const refresh = async () => {
  const session = await getSession();
  if (!session?.refreshToken) throw new Error('No refresh token is available.');
  const data = await apiRequest('/api/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({refreshToken: session.refreshToken}),
  });
  await saveSession({...data.tokens, user: data.user});
  return data;
};

export const logout = async () => {
  let logoutError;
  try {
    await me();
    const session = await getSession();
    if (session?.refreshToken) {
      await apiRequest('/api/auth/logout', {
        method: 'POST',
        body: JSON.stringify({refreshToken: session.refreshToken}),
      });
    }
  } catch (error) {
    logoutError = error;
  } finally {
    await saveSession(null);
  }
  if (logoutError) throw logoutError;
};

export const forgotPassword = identifier =>
  apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({identifier}),
  });

export const resetPassword = (token, newPassword) =>
  apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({token, newPassword}),
  });

export const firebaseRegister = input =>
  apiRequest('/api/auth/firebase/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const getSignupColleges = () =>
  apiRequest('/api/public/colleges');

export const firebaseLogin = idToken =>
  apiRequest('/api/auth/firebase/login', {
    method: 'POST',
    body: JSON.stringify({idToken}),
  });

export const getAcademicOptions = () =>
  apiRequest('/api/auth/me/academic-options');

export const completeAcademicRegistration = input =>
  apiRequest('/api/auth/me/academic-enrollment', {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const updatePassword = async (currentPassword, newPassword) => {
  const data = await apiRequest('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({currentPassword, newPassword}),
  });
  if (data?.tokens?.accessToken && data?.tokens?.refreshToken && data?.user?.id) {
    await saveSession({...data.tokens, user: data.user});
  }
  return data;
};

export const changePhoneNumber = idToken =>
  apiRequest('/api/auth/me/change-phone', {
    method: 'POST',
    body: JSON.stringify({idToken}),
  });
