import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { type Session, sessionSchema } from '@europass/shared';
import { ApiError } from './api-error';

/**
 * The access token lives only in memory, where injected scripts and other tabs cannot read it from
 * storage. The refresh token is an HttpOnly cookie this code never sees.
 */
let accessToken: string | null = null;
let refreshing: Promise<Session> | null = null;
let handleSessionLost: () => void = () => {};

const baseURL = `${import.meta.env.VITE_API_URL ?? ''}/api`;
// Free-tier servers can take the best part of a minute to wake up.
const timeout = 75_000;

/** For the sign-in endpoints, which must not trigger the refresh logic below. */
export const authHttp = axios.create({ baseURL, timeout, withCredentials: true });
export const http = axios.create({ baseURL, timeout });

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/** Called when the server says the session is over. */
export function setSessionLostHandler(handler: () => void): void {
  handleSessionLost = handler;
}

/** Simultaneous callers share one request, because each refresh token works once. */
export function refreshSession(): Promise<Session> {
  refreshing ??= authHttp
    .post('/auth/refresh')
    .then(({ data }) => {
      const session = sessionSchema.parse(data);
      setAccessToken(session.accessToken);
      return session;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

http.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

/** A request for a file gets its error as a file too. Turn that back into the usual JSON. */
async function withReadableBody(error: AxiosError): Promise<AxiosError> {
  const { response } = error;
  if (response?.data instanceof Blob) {
    const text = await response.data.text();
    try {
      response.data = JSON.parse(text) as unknown;
    } catch {
      response.data = text;
    }
  }
  return error;
}

type RetriedConfig = InternalAxiosRequestConfig & { isRetry?: boolean };

http.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as RetriedConfig | undefined;
  if (error.response?.status !== 401 || !config || config.isRetry) {
    throw ApiError.from(await withReadableBody(error));
  }
  try {
    await refreshSession();
  } catch (refreshError) {
    const failure = ApiError.from(refreshError);
    if (failure.status === 401 || failure.status === 403) handleSessionLost();
    throw failure;
  }
  config.isRetry = true;
  return http.request(config);
});

authHttp.interceptors.response.use(undefined, (error: unknown) => {
  throw ApiError.from(error);
});
