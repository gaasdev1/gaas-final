import { isAxiosError } from 'axios';

export function assertDecisionSaved(value: unknown): asserts value is { interaction_saved: true } {
  if (!value || typeof value !== 'object' || !('interaction_saved' in value) || value.interaction_saved !== true) {
    throw new Error('Missing decision persistence confirmation');
  }
}

export function decisionSaveFailure(error: unknown, earlierWritePossible: boolean) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  // A timeout, server error or malformed success can follow a committed write.
  // LONG_VIEW can also have saved a decision before the swipe request failed.
  if (!earlierWritePossible && status && status >= 400 && status < 500 && status !== 408) {
    return {
      uncertain: false,
      message: status === 401
        ? 'Accesso non valido o scaduto. Accedi di nuovo prima di riprovare.'
        : `Il backend ha rifiutato la scelta (HTTP ${status}). La card resta disponibile; controlla prima di riprovare.`
    };
  }
  return {
    uncertain: true,
    message: 'Esito incerto: la scelta potrebbe essere stata salvata. Ricarica l’app e verifica lo stato prima di riprovare.'
  };
}
