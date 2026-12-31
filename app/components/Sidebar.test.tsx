import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Sidebar from './Sidebar';
import * as routeUtils from '@/app/lib/utils/navigation';

// Info с координатами для теста кнопки «Построить маршрут» (#34).
// lat/long строками - как реально отдаёт heritage_info.
const infoWithCoords = JSON.stringify({
  id: 'abc123',
  name: 'Test Monument',
  knid: '123',
  type: 0,
  year: '1900',
  description: 'Test desc',
  author: 'Author',
  lat: '55.7522',
  long: '37.6156',
});

const fetchInfo = (body: string) =>
  jest.fn(() =>
    Promise.resolve({
      ok: true,
      text: () => Promise.resolve(body),
    } as Response),
  );

describe('Sidebar', () => {
  const mockClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('fetches and renders monument info', async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        text: () =>
          Promise.resolve(
            JSON.stringify({
              id: 'abc123',
              name: 'Test Monument',
              knid: '123',
              type: 0,
              year: '1900',
              description: 'Test desc',
              author: 'Author',
              address: 'Moscow',
              image: 'test.jpg',
              wiki: 'Test',
            }),
          ),
      } as Response),
    );

    render(<Sidebar id="abc123" onClose={mockClose} />);

    await waitFor(() => {
      expect(screen.getByText('Test Monument')).toBeInTheDocument();
    });

    expect(screen.getByText('1900')).toBeInTheDocument();
    expect(screen.getByText('Test desc')).toBeInTheDocument();
    expect(screen.getByText('Moscow')).toBeInTheDocument();
    expect(screen.getByText('Статья в Википедии')).toBeInTheDocument();
  });

  test('calls onClose when close button clicked', async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        text: () => Promise.resolve(JSON.stringify({ name: 'Test' })),
      } as Response),
    );

    render(<Sidebar id="abc123" onClose={mockClose} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Закрыть' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(mockClose).toHaveBeenCalled();
  });

  test('renders route button when info with coordinates loaded (#34)', async () => {
    global.fetch = fetchInfo(infoWithCoords);

    render(<Sidebar id="abc123" onClose={mockClose} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Построить маршрут' })).toBeInTheDocument();
    });
  });

  test('no route button without coordinates', async () => {
    global.fetch = fetchInfo(JSON.stringify({ name: 'No Coords' }));

    render(<Sidebar id="abc123" onClose={mockClose} />);

    await waitFor(() => {
      expect(screen.getByText('No Coords')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: 'Построить маршрут' })).not.toBeInTheDocument();
  });

  test('desktop click opens yandex maps and reaches goal (#34)', async () => {
    global.fetch = fetchInfo(infoWithCoords);
    Object.defineProperty(window.navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Gecko',
      configurable: true,
    });
    const ym = jest.fn();
    window.ym = ym;
    const navSpy = jest.spyOn(routeUtils, 'navigateToRoute').mockImplementation(() => {});

    render(<Sidebar id="abc123" onClose={mockClose} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Построить маршрут' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Построить маршрут' }));

    expect(navSpy).toHaveBeenCalledWith('https://yandex.ru/maps/?pt=37.6156,55.7522&z=17');
    expect(ym).toHaveBeenCalledWith(expect.any(Number), 'reachGoal', 'route_object');
  });

  test('android click navigates to geo: scheme (#34)', async () => {
    global.fetch = fetchInfo(infoWithCoords);
    Object.defineProperty(window.navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome',
      configurable: true,
    });
    const navSpy = jest.spyOn(routeUtils, 'navigateToRoute').mockImplementation(() => {});

    render(<Sidebar id="abc123" onClose={mockClose} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Построить маршрут' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Построить маршрут' }));

    expect(navSpy).toHaveBeenCalledWith('geo:55.7522,37.6156?q=55.7522,37.6156');
  });

  test('header buttons in flow with the title, not absolutely positioned (#82)', async () => {
    global.fetch = fetchInfo(infoWithCoords);

    render(<Sidebar id="abc123" onClose={mockClose} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Test Monument' })).toBeInTheDocument();
    });

    const share = screen.getByRole('button', { name: 'Поделиться ссылкой' });
    const close = screen.getByRole('button', { name: 'Закрыть' });
    expect(share.className).not.toContain('absolute');
    expect(close.className).not.toContain('absolute');
    expect(screen.getByRole('heading', { name: 'Test Monument' }).className).toContain('flex-1');
  });

  test('white surface carries explicit text color, dark --foreground does not leak in (#86)', async () => {
    global.fetch = fetchInfo(infoWithCoords);

    render(<Sidebar id="abc123" onClose={mockClose} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Test Monument' })).toBeInTheDocument();
    });

    // Сайдбар жёстко белый (bg-white) и остаётся светлым в обеих темах: цвет текста
    // обязан быть явным, иначе в тёмной системной теме наследуется светлый --foreground.
    const aside = screen.getByLabelText('Информация об объекте');
    expect(aside.className).toContain('text-surface-foreground');
  });

  test('renders wikivoyage edit link from map API source (#42)', async () => {
    global.fetch = fetchInfo(JSON.stringify({ name: 'With Source' }));

    render(
      <Sidebar
        id="abc123"
        wikivoyageSource="//ru.wikivoyage.org/w/index.php?title=Культурное_наследие_России/Адыгея/Майкоп&oldid=760285"
        onClose={mockClose}
      />,
    );

    const link = await screen.findByRole('link', { name: 'Редактировать на Викигиде' });
    const href = link.getAttribute('href') ?? '';
    expect(href.startsWith('https://ru.wikivoyage.org/')).toBe(true);
    expect(href).toContain('action=edit');
    expect(href).not.toContain('oldid');
  });

  test('no wikivoyage edit link without source (#42)', async () => {
    global.fetch = fetchInfo(JSON.stringify({ name: 'No Source' }));

    render(<Sidebar id="abc123" onClose={mockClose} />);

    await waitFor(() => {
      expect(screen.getByText('No Source')).toBeInTheDocument();
    });

    expect(screen.queryByRole('link', { name: 'Редактировать на Викигиде' })).not.toBeInTheDocument();
  });

  test('wikivoyage edit link click reaches goal edit_object (#93)', async () => {
    global.fetch = fetchInfo(JSON.stringify({ name: 'Goal Test' }));

    const ym = jest.fn();
    window.ym = ym;

    render(
      <Sidebar
        id="abc123"
        wikivoyageSource="//ru.wikivoyage.org/w/index.php?title=X&oldid=1"
        onClose={mockClose}
      />,
    );

    fireEvent.click(await screen.findByRole('link', { name: 'Редактировать на Викигиде' }));

    expect(ym).toHaveBeenCalledWith(expect.any(Number), 'reachGoal', 'edit_object');
  });
});
