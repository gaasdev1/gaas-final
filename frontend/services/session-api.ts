import { CanceledError, type AxiosInstance } from 'axios';
import type { SessionManager } from './session-manager';

declare module 'axios' {
  interface InternalAxiosRequestConfig { gaasRevision?: number; gaasRetried?: boolean; }
}

export function installSessionInterceptors(api: AxiosInstance, authSession: SessionManager) {
  api.interceptors.request.use(async config => {
    const revision = config.gaasRevision ?? authSession.revision;
    if (revision !== authSession.revision) throw new CanceledError('Previous account request');
    const token = await authSession.token();
    if (revision !== authSession.revision) throw new CanceledError('Previous account request');
    config.gaasRevision = revision;
    config.signal ??= authSession.signal;
    config.headers.Authorization = `Bearer ${token}`;
    return config;
  });
  api.interceptors.response.use(response => {
    if (response.config.gaasRevision !== authSession.revision) throw new CanceledError('Previous account response');
    return response;
  }, async error => {
    const config = error.config;
    if (!config || config.gaasRevision !== authSession.revision) throw new CanceledError('Previous account request');
    if (error.response?.status !== 401) throw error;
    if (config.gaasRetried) { await authSession.expire(); throw error; }
    if (config.headers.Authorization === `Bearer ${authSession.getState().session?.access_token}`) await authSession.refresh();
    if (config.gaasRevision !== authSession.revision) throw new CanceledError('Previous account request');
    // Mutations, especially decisions, are never replayed automatically.
    if (!['get', 'head'].includes(config.method || 'get')) throw error;
    config.gaasRetried = true;
    return api.request(config);
  });
}
