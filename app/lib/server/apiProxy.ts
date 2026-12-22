import { unstable_cache } from 'next/cache';

export interface CachedUpstream {
  status: number;
  body: string;
  contentType: string | null;
}

// #63: клиенские /_api/* вызовы шли через rewrites: каждый биллит латентность Toolforge
// (~800ms) как vCPU-секунды. Route handler + unstable_cache по query: повторные вызовы
// из кэша, холодный miss один раз на TTL на инстанс.
export function makeCachedProxy(
  name: string,
  upstream: string,
  ttlSec: number,
): (query: string) => Promise<Response> {
  const fetchUpstream = async (query: string): Promise<CachedUpstream> => {
    const res = await fetch(`${upstream}${query}`, {
      signal: AbortSignal.timeout(15000),
    });
    // 5xx не кэшируем: выброс не попадает в unstable_cache, идёт как 502 без записи
    if (res.status >= 500) {
      throw new Error(`upstream ${res.status}`);
    }
    const body = await res.text();
    return { status: res.status, body, contentType: res.headers.get('content-type') };
  };

  const cached = unstable_cache(fetchUpstream, [name], { revalidate: ttlSec });

  return async (query: string): Promise<Response> => {
    let out: CachedUpstream;
    try {
      out = await cached(query);
    } catch {
      return new Response('upstream unavailable', { status: 502 });
    }
    const headers = new Headers();
    if (out.contentType) {
      headers.set('Content-Type', out.contentType);
    }
    headers.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return new Response(out.body, { status: out.status, headers });
  };
}
