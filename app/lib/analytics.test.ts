import { GOALS, reachGoal } from './analytics';

describe('reachGoal', () => {
  const originalYm = window.ym;

  afterEach(() => {
    window.ym = originalYm;
  });

  test('calls ym with counter id and goal name', () => {
    const ym = jest.fn();
    window.ym = ym;

    reachGoal('search_monument');

    expect(ym).toHaveBeenCalledTimes(1);
    expect(ym).toHaveBeenCalledWith(60367102, 'reachGoal', 'search_monument');
  });

  test('does not throw when ym is not defined', () => {
    delete window.ym;

    expect(() => reachGoal(GOALS.shareObject)).not.toThrow();
  });
});

describe('GOALS', () => {
  test('goal identifiers are stable', () => {
    expect(GOALS.searchMonument).toBe('search_monument');
    expect(GOALS.shareObject).toBe('share_object');
  });
});
