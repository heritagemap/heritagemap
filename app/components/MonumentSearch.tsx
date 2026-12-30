'use client';

import { useMemo, useState } from 'react';

import MonumentInterface from '@/app/lib/interfaces/Monument';
import filterMonuments from '@/app/lib/utils/filterMonuments';
import { GOALS, reachGoal } from '@/app/lib/analytics';

interface MonumentSearchProps {
  monuments: MonumentInterface[];
  onSelect: (monument: MonumentInterface) => void;
  /** Панель объекта открыта: на десктопе сдвигаем поиск правее сайдбара, на мобайле прячем (#81). */
  sidebarOpen?: boolean;
}

export default function MonumentSearch({ monuments, onSelect, sidebarOpen }: MonumentSearchProps) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => filterMonuments(monuments, query), [monuments, query]);
  const isOpen = query.trim().length >= 2 && results.length > 0;

  return (
    <div
      className={`absolute left-2 top-16 z-(--z-map-overlay) w-72 max-w-[80vw] ${
        sidebarOpen ? 'max-md:hidden md:left-[368px]' : ''
      }`}
    >
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Поиск по объектам"
        aria-label="Поиск по объектам"
        className="w-full rounded-md border-0 bg-white px-3 py-2 text-sm text-surface-foreground shadow-md outline-none focus:ring-2 focus:ring-blue-500"
      />

      {isOpen && (
        <ul className="mt-1 max-h-72 overflow-auto rounded-md bg-white py-1 text-sm text-surface-foreground shadow-md">
          {results.map((monument) => (
            <li key={monument.id}>
              <button
                type="button"
                onClick={() => {
                  reachGoal(GOALS.searchMonument);
                  onSelect(monument);
                  setQuery('');
                }}
                className="block w-full px-3 py-2 text-left hover:bg-gray-100"
              >
                <span className="block truncate font-medium">{monument.name}</span>
                {monument.address && (
                  <span className="block truncate text-xs text-gray-500">{monument.address}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
