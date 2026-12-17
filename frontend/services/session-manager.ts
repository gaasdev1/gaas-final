export type AuthSession = { access_token: string; refresh_token?: string | null; expires_at?: number | null; expires_in?: number | null; user_id?: string | null };
export type AuthProfile = { id: string; username?: string; email?: string; onboarding_completed: boolean };
export type AuthState = { status: 'loading' | 'signedOut' | 'ready' | 'error'; revision: number; session?: AuthSession; profile?: AuthProfile; message?: string };
type Storage = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<unknown>; removeItem(key: string): Promise<unknown> };
type Transport = { post(path: string, data?: unknown, config?: any): Promise<any>; get(path: string, config?: any): Promise<any> };
const STORAGE_KEY = 'gaas_session';
export const errorStatus = (error: any): number | undefined => error?.response?.status;
export const errorCode = (error: any): string | undefined => error?.response?.data?.detail?.code;

export function authMessage(error: any) {
  const code = errorCode(error);
  if (code === 'invalid_credentials') return 'Email o password non corrette.';
  if (code === 'email_not_confirmed') return 'Conferma prima l’indirizzo email, poi accedi.';
  if (code === 'user_already_exists' || code === 'email_exists') return 'L’account esiste già. Usa Accedi.';
  if (code === 'weak_password') return 'Scegli una password più sicura, di almeno 8 caratteri.';
  if (code === 'signup_disabled') return 'La registrazione non è disponibile al momento.';
  if (code === 'profile_conflict') return 'Non è stato possibile inizializzare il profilo. Contatta il supporto.';
  if (code === 'recovery_not_configured') return 'Il recupero password non è disponibile al momento. Non creare un altro account: chiedi assistenza per recuperare quello esistente.';
  if (errorStatus(error) === 429) return 'Troppi tentativi. Attendi qualche minuto prima di riprovare.';
  if (errorStatus(error) === 401) return 'La sessione non è più valida. Accedi di nuovo.';
  if (errorStatus(error) === 422) return 'Controlla email, nome utente e lunghezza della password.';
  return 'Il servizio non è raggiungibile o non risponde correttamente. I tuoi dati non sono stati cancellati. Riprova.';
}

export class SessionManager {
  private state: AuthState = { status: 'loading', revision: 0 };
  private listeners = new Set<() => void>();
  private initFlight?: Promise<void>;
  private refreshFlight?: Promise<string>;
  private controller = new AbortController();
  private writes: Promise<unknown> = Promise.resolve();
  private entryBootstrap?:{owner:string;revision:number;receivedAt:number;value:unknown};
  constructor(private storage: Storage, private transport: Transport, private now = () => Date.now(),private bootstrapForEntry=()=>false) {}
  clearBootstrap=()=>{this.entryBootstrap=undefined;};
  takeBootstrap=()=>{const saved=this.entryBootstrap;this.entryBootstrap=undefined;
    if(saved&&this.state.status==='ready'&&saved.owner===this.state.profile?.id&&saved.revision===this.revision&&this.now()>=saved.receivedAt&&this.now()-saved.receivedAt<=5000)return saved.value;
    return undefined;
  };
  getState = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  get signal() { return this.controller.signal; }
  get revision() { return this.state.revision; }
  clearMessage = () => { this.publish({ ...this.state, message: undefined }); };
  private publish(next: AuthState) { this.state = next; this.listeners.forEach(listener => listener()); }
  private persist(session?: AuthSession) {
    this.writes = this.writes.catch(() => {}).then(async () => {
      if (session) await this.storage.setItem(STORAGE_KEY, JSON.stringify(session));
      else await this.storage.removeItem(STORAGE_KEY);
      await this.storage.removeItem('gaas_token');
    });
    return this.writes;
  }
  private boundary(status: AuthState['status'], session?: AuthSession, message?: string) {
    this.clearBootstrap();this.controller.abort(); this.controller = new AbortController();
    this.refreshFlight = undefined;
    this.publish({ status, revision: this.revision + 1, session, message });
    return this.revision;
  }
  private current(revision: number) { if (revision !== this.revision) throw new Error('Obsolete auth operation'); }
  expire = async (message = 'La sessione non è più valida. Accedi di nuovo.') => {
    this.boundary('signedOut', undefined, message);
    await this.persist();
  };
  initialize = () => {
    if (!this.initFlight) this.initFlight = this.restore();
    return this.initFlight;
  };
  private async restore() {
    const revision = this.revision;
    try {
      const raw = await this.storage.getItem(STORAGE_KEY);
      const legacy = raw ? null : await this.storage.getItem('gaas_token');
      this.current(revision);
      const session = raw ? JSON.parse(raw) as AuthSession : legacy ? { access_token: legacy } : undefined;
      if (!session?.access_token) { this.publish({ status: 'signedOut', revision }); return; }
      this.publish({ status: 'loading', revision, session });
      await this.loadProfile();
    } catch (error) {
      if (revision === this.revision) this.publish({ ...this.state, status: 'error', message: authMessage(error) });
    }
  }
  accept = async (session: AuthSession) => {
    if (!session?.access_token) throw new Error('Missing session');
    const revision = this.boundary('loading', session);
    try {
      await this.persist(session); this.current(revision);
      await this.loadProfile();
    } catch (error) {
      if (revision === this.revision) this.publish({ ...this.state, status: 'error', message: authMessage(error) });
      throw error;
    }
  };
  token = async (): Promise<string> => {
    await this.initialize();
    const session = this.state.session;
    if (!session) throw new Error('Authentication required');
    if (session.expires_at && session.expires_at * 1000 <= this.now() + 30000) return this.refresh();
    return session.access_token;
  };
  refresh = (): Promise<string> => {
    if (this.refreshFlight) return this.refreshFlight;
    const revision = this.revision;
    const session = this.state.session;
    if (!session?.refresh_token) return this.expire().then(() => { throw new Error('Authentication required'); });
    const flight = (async () => {
      try {
        const { data } = await this.transport.post('/auth/refresh', { refresh_token: session.refresh_token });
        this.current(revision);
        if (!data?.access_token || !data?.refresh_token) throw new Error('Invalid refresh response');
        if (session.user_id && data.user_id && session.user_id !== data.user_id) throw new Error('Refresh identity mismatch');
        await this.persist(data); this.current(revision);
        this.publish({ ...this.state, session: data });
        return data.access_token as string;
      } catch (error) {
        if (revision === this.revision) {
          if ([400, 401, 403].includes(errorStatus(error) || 0)) await this.expire();
          else this.publish({ ...this.state, status: 'error', message: authMessage(error) });
        }
        throw error;
      }
    })();
    this.refreshFlight = flight;
    void flight.finally(() => { if (this.refreshFlight === flight) this.refreshFlight = undefined; }).catch(() => {});
    return flight;
  };
  private async loadProfile() {
    this.clearBootstrap();
    const revision = this.revision;
    let session = this.state.session;
    if (!session) return;
    let token = session.access_token;
    if (session.expires_at && session.expires_at * 1000 <= this.now() + 30000) token = await this.refresh();
    let includeDiscovery = this.bootstrapForEntry();
    const read = async () => {
      const request = { headers: { Authorization: `Bearer ${token}` }, signal: this.signal };
      if (!includeDiscovery) return this.transport.get('/profile', request);
      try {
        return await this.transport.get('/profile', {
          ...request, params: { include_discovery: true }, timeout: 5000,
        });
      } catch (error) {
        this.current(revision);
        const status = errorStatus(error);
        if (request.signal.aborted || (status !== undefined && status < 500)) throw error;
        // The Feed bootstrap is optional. Verify the profile independently.
        includeDiscovery = false;
        return this.transport.get('/profile', request);
      }
    };
    const readExisting = async () => {
      try { return await read(); }
      catch (error) {
        this.current(revision);
        if (errorStatus(error) !== 404 || errorCode(error) !== 'profile_missing') throw error;
        await this.transport.post('/profile/ensure', {}, { headers: { Authorization: `Bearer ${token}` }, signal: this.signal });
        this.current(revision);
        return read();
      }
    };
    let result;
    try { result = await readExisting(); }
    catch (error) {
      this.current(revision);
      if (errorStatus(error) === 401) {
        token = await this.refresh(); this.current(revision);
        try { result = await readExisting(); }
        catch (again) { this.current(revision); if (errorStatus(again) === 401) await this.expire(); throw again; }
      } else throw error;
    }
    this.current(revision);
    const {discovery_bootstrap,discovery_bootstrap_error,...bareProfile}=result.data;
    const profile = bareProfile as AuthProfile;
    session = this.state.session!;
    if (!profile?.id || typeof profile.onboarding_completed !== 'boolean' || (session.user_id && profile.id !== session.user_id)) throw new Error('Invalid profile response');
    const updated = { ...session, user_id: profile.id };
    await this.persist(updated); this.current(revision);
    if(discovery_bootstrap&&profile.onboarding_completed)this.entryBootstrap={owner:profile.id,revision,receivedAt:this.now(),value:discovery_bootstrap};
    this.publish({ status: 'ready', revision, session: updated, profile });
    return profile;
  }
  reloadProfile = async () => {
    return this.loadProfile();
  };
  retry = async () => {
    if (!this.state.session) { this.initFlight = undefined; return this.initialize(); }
    const revision = this.revision;
    this.publish({ ...this.state, status: 'loading', message: undefined });
    try { await this.loadProfile(); }
    catch (error) { if (revision === this.revision) this.publish({ ...this.state, status: 'error', message: authMessage(error) }); }
  };
  logout = async () => {
    const token = this.state.session?.access_token;
    const revision = this.revision + 1;
    await this.expire('');
    if (token) {
      try { await this.transport.post('/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } }); }
      catch { if (revision === this.revision) this.publish({ ...this.state, message: 'Sei uscito da questa app. Il servizio non ha confermato la chiusura della sessione remota.' }); }
    }
  };
}
