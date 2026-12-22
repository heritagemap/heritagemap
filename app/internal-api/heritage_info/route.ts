import { makeCachedProxy } from '@/app/lib/server/apiProxy';

// /_api/heritage_info -> ru-monuments.toolforge.org/wikivoyage1.php (кэш 1h)
const proxy = makeCachedProxy(
  'api-heritage-info',
  'https://ru-monuments.toolforge.org/wikivoyage1.php',
  3600,
);

export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).search;
  return proxy(query);
}
