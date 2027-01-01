import { NextRequest, NextResponse } from 'next/server';

// #65: сканер-трафик (wp-*, *.php, .env, .git) проходил полный рендер и апстрим-фетч
// до 404: ~277ms billed vCPU на каждый junk-запрос (#55). Блок-лист только по явным
// паттернам сканеров: легитимные пути не затронуты.
const JUNK: RegExp[] = [
  /\.php$/i,
  /\/wp-(login|admin|content|includes|signup|json|cron)/i,
  /\/xmlrpc\.php/i,
  /\/\.env/i,
  /\/\.git/i,
  /\/cgi-bin\//i,
  /\/vendor\/phpunit/i,
  /\/etc\/passwd/i,
  /\/(phpmyadmin|pma|mysql|sqlmanager)/i,
];

// #50: /_api/* — неограниченный прокси к Toolforge: внешний скрипт может гнать через
// него постоянный поток запросов, каждый биллит vCPU контейнера. Фиксированное окно
// per-IP только на /_api/*: лимит срабатывает на абьюз, легитимные вызовы сайта
// (единицы на сессию, повторы гасит клиентский кэш max-age=60) не задеты.
// Ключ — последний адрес X-Forwarded-For: его дописывает шлюз, клиентский спуф
// слева не влияет. Лимит per-instance: шлюз держит мало инстансов, окно 60с —
// абьюз гасится уже на первом.
export const API_RATE_LIMIT = 120;
export const API_RATE_WINDOW_MS = 60_000;
const MAX_TRACKED_IPS = 4096;

const hits = new Map<string, { count: number; resetAt: number }>();

export function isRateLimited(key: string, now: number = Date.now()): boolean {
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    if (hits.size >= MAX_TRACKED_IPS) {
      for (const [k, v] of hits) {
        if (v.resetAt <= now) {
          hits.delete(k);
        }
      }
    }
    hits.set(key, { count: 1, resetAt: now + API_RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > API_RATE_LIMIT;
}

/** Сброс состояния лимитера (тесты). */
export function resetRateLimit(): void {
  hits.clear();
}

function clientKey(request: NextRequest): string {
  const xff = request.headers.get('x-forwarded-for');
  const ip = xff ? xff.split(',').pop()?.trim() : '';
  return ip || 'unknown';
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (JUNK.some((re) => re.test(path))) {
    return new NextResponse(null, { status: 404 });
  }
  if (path.startsWith('/_api/')) {
    if (isRateLimited(clientKey(request))) {
      return new NextResponse('too many requests', {
        status: 429,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Retry-After': String(Math.ceil(API_RATE_WINDOW_MS / 1000)),
        },
      });
    }
  }
  return NextResponse.next();
}

export const config = {
  // все пути, кроме статики Next: ассеты не должны проходить proxy зря
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
