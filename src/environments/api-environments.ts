/** A WebApi deployment the WebApp can talk to; switchable at runtime from the status bar. */
export interface ApiEnvironment {
  id: string;
  name: string;
  apiUrl: string;
}

export const API_ENVIRONMENTS: readonly ApiEnvironment[] = [
  { id: 'gcp', name: 'GCP', apiUrl: 'https://spendings-api.productivitytools.top' },
  { id: 'ubuntu', name: 'Ubuntu', apiUrl: 'https://spendings-api-ubuntu.productivitytools.top' },
  { id: 'm910q-u', name: 'M910q-u', apiUrl: 'https://spendings-api-m910q-u.productivitytools.top' },
  { id: 'local', name: 'Local', apiUrl: 'http://localhost:8086' },
];

const STORAGE_KEY = 'spendings.apiEnvironment';

/** Environment picked in the status bar (remembered in this browser), else the build's default. */
export function resolveApiEnvironment(defaultId: string): ApiEnvironment {
  const byId = (id: string | null) => API_ENVIRONMENTS.find((e) => e.id === id);
  return byId(readStoredId()) ?? byId(defaultId) ?? API_ENVIRONMENTS[0];
}

/** Remembers the choice; it takes effect on the next page load (services read the URL once). */
export function storeApiEnvironment(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // storage unavailable (private mode) – the choice just does not persist
  }
}

function readStoredId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
