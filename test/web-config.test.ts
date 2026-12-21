import { afterEach, expect, it, vi } from 'vitest';
import { getSupabase } from '../src/web/api';
import { createClient } from '@supabase/supabase-js';

vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({})) }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('permite nova tentativa e compartilha a inicialização entre chamadas simultâneas', async () => {
  vi.stubGlobal('location', { hostname: 'localhost' });
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json({ supabaseUrl: 'https://example.invalid', supabasePublishableKey: 'test' }),
    );
  vi.stubGlobal('fetch', request);
  await expect(getSupabase()).rejects.toThrow('.dev.vars');
  const [first, second] = await Promise.all([getSupabase(), getSupabase()]);
  expect(first).toBe(second);
  expect(request).toHaveBeenCalledTimes(2);
  expect(createClient).toHaveBeenCalledTimes(1);
});

it('preserva o diagnóstico de banco indisponível em uma API já configurada', async () => {
  vi.resetModules();
  const { api } = await import('../src/web/api');
  vi.mocked(createClient).mockReturnValueOnce({
    auth: { getSession: async () => ({ data: { session: { access_token: 'test' } } }) },
  } as unknown as ReturnType<typeof createClient>);
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ supabaseUrl: 'https://example.invalid', supabasePublishableKey: 'test' }),
      )
      .mockResolvedValueOnce(Response.json({ message: 'banco indisponível' }, { status: 503 })),
  );
  await expect(api('/api/campaigns')).rejects.toThrow('banco indisponível');
});
