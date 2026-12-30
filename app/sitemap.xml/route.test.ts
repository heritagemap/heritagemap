/**
 * @jest-environment node
 */
import { HEAD } from '@/app/sitemap.xml/route';

// sitemapData тянет next/cache (unstable_cache на уровне модуля) - мокаем,
// HEAD его не использует
jest.mock('next/cache', () => ({
  unstable_cache: (fn: unknown) => fn,
}));

describe('app/sitemap.xml route', () => {
  it('HEAD: 200 без тела с xml content-type', () => {
    const res = HEAD();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/xml');
  });
});
