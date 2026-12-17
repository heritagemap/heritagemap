import MonumentInterface from '@/app/lib/interfaces/Monument';

const MIN_QUERY_LENGTH = 2;
const DEFAULT_LIMIT = 8;

export default function filterMonuments(
  monuments: MonumentInterface[],
  query: string,
  limit = DEFAULT_LIMIT,
): MonumentInterface[] {
  const q = query.trim().toLowerCase();
  if (q.length < MIN_QUERY_LENGTH) return [];

  return monuments
    .filter(
      (monument) =>
        monument.name.toLowerCase().includes(q) ||
        (monument.address ?? '').toLowerCase().includes(q),
    )
    .slice(0, limit);
}
