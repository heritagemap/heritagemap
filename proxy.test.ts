/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import {
  API_RATE_LIMIT,
  API_RATE_WINDOW_MS,
  isRateLimited,
  proxy,
  resetRateLimit,
} from './proxy';

function req(path: string, ip?: string): NextRequest {
  const headers = new Headers();
  if (ip) {
    headers.set('x-forwarded-for', ip);
  }
  return new NextRequest(`http://localhost${path}`, { headers });
}

describe('proxy rate limit (#50, /_api/*)', () => {
  beforeEach(() => {
    resetRateLimit();
  });

  it('пропускает легитимные вызовы в пределах лимита', () => {
    for (let i = 0; i < API_RATE_LIMIT; i += 1) {
      const res = proxy(req('/_api/heritage?language=ru', '203.0.113.7'));
      expect(res.status).not.toBe(429);
    }
  });

  it('возвращает 429 с Retry-After на запрос сверх лимита', () => {
    for (let i = 0; i < API_RATE_LIMIT; i += 1) {
      proxy(req('/_api/heritage?language=ru', '203.0.113.7'));
    }
    const res = proxy(req('/_api/heritage?language=ru', '203.0.113.7'));
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe(
      String(Math.ceil(API_RATE_WINDOW_MS / 1000)),
    );
  });

  it('лимит per-IP: другой клиент не задет', () => {
    for (let i = 0; i < API_RATE_LIMIT + 5; i += 1) {
      proxy(req('/_api/heritage?language=ru', '203.0.113.7'));
    }
    expect(proxy(req('/_api/heritage?language=ru', '203.0.113.42')).status).not.toBe(429);
  });

  it('лимит только на /_api/*: остальные пути не считаются', () => {
    for (let i = 0; i < API_RATE_LIMIT + 5; i += 1) {
      proxy(req('/_api/heritage?language=ru', '203.0.113.7'));
    }
    expect(proxy(req('/privacy', '203.0.113.7')).status).not.toBe(429);
    expect(proxy(req('/_next/static/x.js', '203.0.113.7')).status).not.toBe(429);
  });

  it('окно сбрасывает счётчик', () => {
    const t0 = 1_000_000;
    for (let i = 0; i < API_RATE_LIMIT; i += 1) {
      expect(isRateLimited('9.9.9.9', t0)).toBe(false);
    }
    expect(isRateLimited('9.9.9.9', t0)).toBe(true);
    // следующее окно: счётчик с нуля
    expect(isRateLimited('9.9.9.9', t0 + API_RATE_WINDOW_MS)).toBe(false);
  });

  it('спуф слева не учитывается: ключ — последний адрес XFF', () => {
    for (let i = 0; i < API_RATE_LIMIT + 1; i += 1) {
      proxy(req('/_api/heritage?language=ru', '6.6.6.6, 203.0.113.7'));
    }
    expect(proxy(req('/_api/heritage?language=ru', '203.0.113.7')).status).toBe(429);
    expect(proxy(req('/_api/heritage?language=ru', '6.6.6.6, 198.51.100.1')).status).not.toBe(429);
  });

  it('нет XFF: общий бакет unknown ограничен тем же лимитом', () => {
    for (let i = 0; i < API_RATE_LIMIT + 1; i += 1) {
      proxy(req('/_api/heritage?language=ru'));
    }
    expect(proxy(req('/_api/heritage?language=ru')).status).toBe(429);
  });

  it('сканер-мусор по-прежнему 404 до лимитера', () => {
    expect(proxy(req('/wp-login.php', '203.0.113.7')).status).toBe(404);
  });
});
