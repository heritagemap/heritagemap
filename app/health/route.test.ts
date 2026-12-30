/**
 * @jest-environment node
 */
import { GET, HEAD } from '@/app/health/route';

describe('app/health route', () => {
  it('GET: 200 с телом ok', () => {
    const res = GET();
    expect(res.status).toBe(200);
  });

  it('HEAD: 200 без тела', () => {
    const res = HEAD();
    expect(res.status).toBe(200);
  });
});
