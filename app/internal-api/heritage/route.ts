import { makeCachedProxy } from '@/app/lib/server/apiProxy';

// /_api/heritage -> heritage.toolforge.org/api/api.php (кэш 1h: данные обновляются раз в сутки)
const proxy = makeCachedProxy('api-heritage', 'https://heritage.toolforge.org/api/api.php', 3600);

export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).search;
  return proxy(query);
}
