import { makeCachedProxy } from '@/app/lib/server/apiProxy';

// /_api/ru_monument_image -> magnustools.toolforge.org/commonsapi.php (кэш 24h per image)
const proxy = makeCachedProxy(
  'api-ru-monument-image',
  'https://magnustools.toolforge.org/commonsapi.php',
  86400,
);

export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).search;
  return proxy(query);
}
