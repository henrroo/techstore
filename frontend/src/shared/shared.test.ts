import { jsonResponse } from '../../test/test-utils';
import { ApiError, httpClient } from './api/http-client';
import { clearState, loadState, saveState } from './storage/persistence';
import { formatCop } from './utils/format';

describe('formatCop', () => {
  it('formats COP cents without decimals', () => {
    expect(formatCop(34990000).replace(/\s/g, ' ')).toMatch(/349\.900/);
  });
});

describe('persistence', () => {
  it('round-trips state through localStorage', () => {
    saveState({ step: 2 });
    expect(loadState()).toEqual({ step: 2 });
    clearState();
    expect(loadState()).toBeUndefined();
  });

  it('ignores corrupted or outdated data', () => {
    window.localStorage.setItem('techstore:state', '{not json');
    expect(loadState()).toBeUndefined();
    window.localStorage.setItem('techstore:state', JSON.stringify({ version: 0, data: {} }));
    expect(loadState()).toBeUndefined();
  });

  it('does not crash when storage is unavailable', () => {
    const broken = { setItem: () => { throw new Error('quota'); } } as unknown as Storage;
    expect(() => saveState({ a: 1 }, broken)).not.toThrow();
  });
});

describe('httpClient', () => {
  const mockFetch = (impl: () => Promise<Response>) => {
    const fn = jest.fn(impl);
    globalThis.fetch = fn as unknown as typeof fetch;
    return fn;
  };

  it('GETs JSON from the API base URL', async () => {
    const fetchMock = mockFetch(() => Promise.resolve(jsonResponse([{ id: 1 }])));
    await expect(httpClient.get('/products')).resolves.toEqual([{ id: 1 }]);
    expect(fetchMock).toHaveBeenCalledWith('http://api.test/api/v1/products', expect.any(Object));
  });

  it('POSTs a JSON body', async () => {
    const fetchMock = mockFetch(() => Promise.resolve(jsonResponse({ ok: true }, { status: 201 })));
    await httpClient.post('/transactions', { a: 1 });
    expect(fetchMock.mock.calls[0]).toEqual([
      expect.any(String),
      expect.objectContaining({ method: 'POST', body: '{"a":1}' }),
    ]);
  });

  it('raises ApiError with the server message on HTTP errors', async () => {
    mockFetch(() => Promise.resolve(jsonResponse({ message: ['a', 'b'] }, { status: 400 })));
    await expect(httpClient.get('/x')).rejects.toEqual(new ApiError(400, 'a, b'));
  });

  it('falls back to the status text when the body has no message', async () => {
    mockFetch(() =>
      Promise.resolve({ ...jsonResponse(null, { status: 502, statusText: 'Bad Gateway' }), json: () => Promise.reject(new Error()) }),
    );
    await expect(httpClient.get('/x')).rejects.toMatchObject({ status: 502, message: 'Bad Gateway' });
  });

  it('raises a network ApiError when fetch fails', async () => {
    mockFetch(() => Promise.reject(new TypeError('offline')));
    await expect(httpClient.get('/x')).rejects.toMatchObject({ status: 0 });
  });
});
