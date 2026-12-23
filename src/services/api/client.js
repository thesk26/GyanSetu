import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_KEY = '@gyansetu_api_base_url';
const SESSION_KEY = '@gyansetu_backend_session_v1';
const SESSION_FALLBACK_KEY = '@gyansetu_backend_session_fallback_v1';
const AUTH_ENDPOINTS_WITHOUT_REFRESH = new Set([
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/firebase/login',
  '/api/auth/firebase/register',
  '/api/auth/refresh',
  '/api/auth/logout',
]);

let refreshInFlight = null;
const sessionExpiredListeners = new Set();

export const DEFAULT_API_BASE_URL = 'https://gyansetu-qhne.onrender.com';

export function onSessionExpired(listener) {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

function notifySessionExpired() {
  sessionExpiredListeners.forEach(listener => listener());
}

export async function getApiBaseUrl() {
  return (await AsyncStorage.getItem(BASE_KEY)) || DEFAULT_API_BASE_URL;
}

export async function setApiBaseUrl(url) {
  await AsyncStorage.setItem(BASE_KEY, String(url).replace(/\/$/, ''));
}

export async function getSession() {
  const Keychain = require('react-native-keychain');
  const credentials = await Keychain.getGenericPassword({ service: SESSION_KEY });
  if (credentials) {
    await AsyncStorage.removeItem(SESSION_FALLBACK_KEY);
    try {
      return JSON.parse(credentials.password);
    } catch (error) {
      throw new Error(`The saved secure session is invalid: ${error.message}`);
    }
  }

  const legacySession = await AsyncStorage.getItem(SESSION_FALLBACK_KEY);
  if (!legacySession) return null;

  let session;
  try {
    session = JSON.parse(legacySession);
  } catch (error) {
    await AsyncStorage.removeItem(SESSION_FALLBACK_KEY);
    throw new Error(`The saved legacy session is invalid: ${error.message}`);
  }

  if (!session?.accessToken || !session?.refreshToken) {
    await AsyncStorage.removeItem(SESSION_FALLBACK_KEY);
    return null;
  }

  const stored = await Keychain.setGenericPassword(
    'gyansetu-session',
    JSON.stringify(session),
    { service: SESSION_KEY },
  );
  if (!stored) throw new Error('Secure session storage is unavailable.');
  await AsyncStorage.removeItem(SESSION_FALLBACK_KEY);
  return session;
}

export async function saveSession(session) {
  const Keychain = require('react-native-keychain');
  if (session) {
    const stored = await Keychain.setGenericPassword(
      'gyansetu-session',
      JSON.stringify(session),
      { service: SESSION_KEY },
    );
    if (!stored) throw new Error('Secure session storage is unavailable.');
  } else {
    await Keychain.resetGenericPassword({ service: SESSION_KEY });
  }
  await AsyncStorage.removeItem(SESSION_FALLBACK_KEY);
}

function isFormData(body) {
  return typeof FormData !== 'undefined' && body instanceof FormData;
}

async function readResponse(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!response.ok) {
    const error = new Error(
      body?.error?.message || 'Unable to reach GyanSetu API.',
    );
    error.status = response.status;
    error.code = body?.error?.code;
    throw error;
  }
  return body?.data;
}

function requestHeaders(options, accessToken) {
  const headers = { ...(options.headers || {}) };
  if (!isFormData(options.body)) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  else delete headers.Authorization;
  return headers;
}

async function sendRequest(baseUrl, path, options, accessToken) {
  return fetch(`${baseUrl}${path}`, {
    ...options,
    headers: requestHeaders(options, accessToken),
  });
}

async function clearSessionIfCurrent(session) {
  const current = await getSession();
  if (current?.refreshToken === session.refreshToken) {
    await saveSession(null);
    notifySessionExpired();
    return true;
  }
  return false;
}

async function refreshSession(session) {
  if (refreshInFlight) {
    if (refreshInFlight.refreshToken === session.refreshToken) {
      return refreshInFlight.promise;
    }
    try {
      await refreshInFlight.promise;
    } catch {
      // The other account's refresh cannot be used for this session.
    }
    const current = await getSession();
    if (current?.refreshToken !== session.refreshToken) {
      if (session.user?.id && current?.user?.id === session.user.id) return current;
      throw new Error('The active account changed while its session was refreshing.');
    }
  }

  const promise = (async () => {
    const baseUrl = await getApiBaseUrl();
    const response = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });

    let data;
    try {
      data = await readResponse(response);
    } catch (error) {
      if (response.status === 401) await clearSessionIfCurrent(session);
      throw error;
    }

    if (!data?.tokens?.accessToken || !data?.tokens?.refreshToken || !data.user?.id) {
      throw new Error('The refresh endpoint returned an incomplete session.');
    }

    const current = await getSession();
    if (current?.refreshToken !== session.refreshToken) {
      if (current?.user?.id === data.user.id) return current;
      throw new Error('The active account changed while its session was refreshing.');
    }

    const nextSession = { ...data.tokens, user: data.user };
    await saveSession(nextSession);
    return nextSession;
  })();

  refreshInFlight = { refreshToken: session.refreshToken, promise };
  try {
    return await promise;
  } finally {
    if (refreshInFlight?.promise === promise) refreshInFlight = null;
  }
}

export async function apiRequest(path, options = {}) {
  const baseUrl = await getApiBaseUrl();
  const session = await getSession();
  let response = await sendRequest(
    baseUrl,
    path,
    options,
    AUTH_ENDPOINTS_WITHOUT_REFRESH.has(path) ? null : session?.accessToken,
  );

  if (
    response.status === 401 &&
    session &&
    !AUTH_ENDPOINTS_WITHOUT_REFRESH.has(path)
  ) {
    if (!session.refreshToken) {
      await clearSessionIfCurrent(session);
      return readResponse(response);
    }

    const refreshed = await refreshSession(session);
    response = await sendRequest(baseUrl, path, options, refreshed.accessToken);
    if (response.status === 401) {
      await clearSessionIfCurrent(refreshed);
    }
  }

  return readResponse(response);
}

export { SESSION_KEY };
