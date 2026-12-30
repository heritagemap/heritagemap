'use client';

import { fireEvent, render, screen } from '@testing-library/react';

import MonumentSearch from './MonumentSearch';
import MonumentInterface from '@/app/lib/interfaces/Monument';

jest.mock('@/app/lib/analytics', () => ({
  GOALS: { searchMonument: 'search_monument', shareObject: 'share_object' },
  reachGoal: jest.fn(),
}));

import { reachGoal } from '@/app/lib/analytics';

const monument = (overrides: Partial<MonumentInterface>): MonumentInterface => ({
  id: '1',
  name: 'Дом Некрасова',
  address: 'ул. Большая Покровская, 1',
  lat: 56.32,
  lon: 44.0,
  ...overrides,
});

describe('MonumentSearch', () => {
  const monuments = [
    monument({ id: '1', name: 'Дом Некрасова' }),
    monument({ id: '2', name: 'Тестовый собор', address: undefined }),
  ];

  beforeEach(() => {
    (reachGoal as jest.Mock).mockClear();
  });

  test('renders search input', () => {
    render(<MonumentSearch monuments={monuments} onSelect={jest.fn()} />);
    expect(screen.getByLabelText('Поиск по объектам')).toBeInTheDocument();
  });

  test('shows filtered results after typing', () => {
    render(<MonumentSearch monuments={monuments} onSelect={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('Поиск по объектам'), { target: { value: 'некрасова' } });

    expect(screen.getByText('Дом Некрасова')).toBeInTheDocument();
    expect(screen.queryByText('Тестовый собор')).not.toBeInTheDocument();
  });

  test('calls onSelect and reachGoal on result click', () => {
    const onSelect = jest.fn();
    render(<MonumentSearch monuments={monuments} onSelect={onSelect} />);

    fireEvent.change(screen.getByLabelText('Поиск по объектам'), { target: { value: 'собор' } });
    fireEvent.click(screen.getByText('Тестовый собор'));

    expect(onSelect).toHaveBeenCalledWith(monuments[1]);
    expect(reachGoal).toHaveBeenCalledWith('search_monument');
  });

  test('keeps a gap below the geocoder when sidebar closed (#81)', () => {
    const { container } = render(<MonumentSearch monuments={monuments} onSelect={jest.fn()} />);
    const root = container.firstElementChild as HTMLElement;

    expect(root.className).toContain('top-16');
    expect(root.className).toContain('left-2');
    expect(root.className).not.toContain('md:left-[368px]');
    expect(root.className).not.toContain('max-md:hidden');
  });

  test('sidebar open: shifts right of the panel on desktop, hides on mobile (#81)', () => {
    const { container } = render(<MonumentSearch monuments={monuments} onSelect={jest.fn()} sidebarOpen />);
    const root = container.firstElementChild as HTMLElement;

    expect(root.className).toContain('md:left-[368px]');
    expect(root.className).toContain('max-md:hidden');
  });
});
