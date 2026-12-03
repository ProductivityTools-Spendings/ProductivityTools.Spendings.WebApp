import { resolveApiEnvironment, storeApiEnvironment } from './api-environments';

describe('api environments', () => {
  beforeEach(() => localStorage.clear());

  it('uses the build default when nothing was picked', () => {
    expect(resolveApiEnvironment('gcp').apiUrl).toBe('https://spendings-api.productivitytools.top');
    expect(resolveApiEnvironment('local').apiUrl).toBe('http://localhost:8086');
  });

  it('uses the stored choice over the default', () => {
    storeApiEnvironment('ubuntu');

    expect(resolveApiEnvironment('gcp').apiUrl).toBe(
      'https://spendings-api-ubuntu.productivitytools.top',
    );

    storeApiEnvironment('m910q-u');

    expect(resolveApiEnvironment('gcp').apiUrl).toBe(
      'https://spendings-api-m910q-u.productivitytools.top',
    );
  });

  it('falls back to the default when the stored choice is unknown', () => {
    storeApiEnvironment('no-such-environment');

    expect(resolveApiEnvironment('gcp').id).toBe('gcp');
  });
});
