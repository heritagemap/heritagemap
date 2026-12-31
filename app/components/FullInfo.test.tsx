import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import FullInfo from './FullInfo';

describe('FullInfo', () => {
  test('renders loading state initially', () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({ ok: true, text: () => Promise.resolve('<response></response>') } as Response),
    );

    render(<FullInfo image="Test.jpg" />);
    expect(screen.getByText('Загрузка...')).toBeInTheDocument();
  });

  test('renders image and metadata after fetch', async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        text: () =>
          Promise.resolve(`
            <response>
              <file>
                <name>Test.jpg</name>
                <urls><file>http://example.com/test.jpg</file></urls>
                <author>Author</author>
                <date>2020</date>
              </file>
              <licenses><license><name>CC-BY</name></license></licenses>
            </response>
          `),
      } as Response),
    );

    render(<FullInfo image="Test.jpg" />);

    await waitFor(() => {
      expect(screen.getByAltText('Test.jpg')).toBeInTheDocument();
    });

    expect(screen.getByText('CC-BY')).toBeInTheDocument();
    expect(screen.getByText('Author,')).toBeInTheDocument();
    expect(screen.getByText('2020')).toBeInTheDocument();
  });

  test('requests thumbwidth and prefers renderable thumbnail (#41)', async () => {
    const fetchMock = jest.fn(() =>
      Promise.resolve({
        ok: true,
        text: () =>
          Promise.resolve(
            '<response><file><name>Foo.tif</name>' +
              '<urls><file>http://example.com/foo.tif</file>' +
              '<thumbnail>http://thumb.example/foo.tif.jpg</thumbnail></urls>' +
              '</file></response>',
          ),
      } as Response),
    );
    global.fetch = fetchMock;

    render(<FullInfo image="Foo.tif" />);

    await waitFor(() => {
      expect(screen.getByAltText('Foo.tif')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('thumbwidth=640'),
      expect.anything(),
    );

    // next/image прогоняет src через loader: проверяем закодированный тимб в src
    const src = screen.getByAltText('Foo.tif').getAttribute('src');
    expect(src).toContain(encodeURIComponent('http://thumb.example/foo.tif.jpg'));
  });

  test('shows fallback placeholder when image fails to load (#41)', async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        text: () =>
          Promise.resolve(
            '<response><file><name>Foo.tif</name>' +
              '<urls><file>http://example.com/foo.tif</file>' +
              '<thumbnail>http://thumb.example/foo.tif.jpg</thumbnail></urls>' +
              '</file></response>',
          ),
      } as Response),
    );

    render(<FullInfo image="Foo.tif" />);

    await waitFor(() => {
      expect(screen.getByAltText('Foo.tif')).toBeInTheDocument();
    });

    fireEvent.error(screen.getByAltText('Foo.tif'));

    await waitFor(() => {
      expect(screen.getByLabelText('Foo.tif')).toBeInTheDocument();
    });
    expect(screen.getByText('Фото недоступно')).toBeInTheDocument();
  });
});
