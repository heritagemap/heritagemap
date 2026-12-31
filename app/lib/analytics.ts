'use client';

const COUNTER_ID = process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID ?? '60367102';

declare global {
  interface Window {
    ym?: (...args: unknown[]) => void;
  }
}

export const GOALS = {
  searchMonument: 'search_monument',
  shareObject: 'share_object',
  routeObject: 'route_object',
  editObject: 'edit_object',
} as const;

export function reachGoal(goal: string): void {
  if (typeof window !== 'undefined' && typeof window.ym === 'function') {
    window.ym(Number(COUNTER_ID), 'reachGoal', goal);
  }
}
