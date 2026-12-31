import { render, screen, fireEvent } from '@testing-library/react';
import PhotoGallery from './PhotoGallery';

const photos = [
  { thumb: 'http://thumb.example/1.jpg', full: 'http://full.example/1.jpg', title: 'File:Один.jpg' },
  {
    thumb: 'http://thumb.example/2.tif.jpg',
    full: 'http://full.example/2.tif.jpg',
    title: 'File:Два.tif',
  },
];

describe('PhotoGallery', () => {
  test('renders thumbnails', () => {
    render(<PhotoGallery photos={photos} alt="Объект" />);

    expect(screen.getByAltText('Один.jpg')).toBeInTheDocument();
    expect(screen.getByAltText('Два.tif')).toBeInTheDocument();
  });

  test('broken thumbnail -> fallback placeholder (#41)', () => {
    render(<PhotoGallery photos={photos} alt="Объект" />);

    fireEvent.error(screen.getByAltText('Один.jpg'));

    expect(screen.getByTestId('gallery-thumb-fallback')).toBeInTheDocument();
    expect(screen.getByText('Фото недоступно')).toBeInTheDocument();
    // второе фото не задето
    expect(screen.getByAltText('Два.tif')).toBeInTheDocument();
  });

  test('broken full image in lightbox -> fallback placeholder (#41)', () => {
    render(<PhotoGallery photos={photos} alt="Объект" />);

    fireEvent.click(screen.getAllByTestId('gallery-thumb')[1]);

    const lightbox = screen.getByTestId('gallery-lightbox');
    expect(lightbox).toBeInTheDocument();

    // [1] - img в lightbox (thumb и lightbox share alt)
    fireEvent.error(screen.getAllByAltText('Два.tif')[1]);

    expect(screen.getByTestId('gallery-lightbox-fallback')).toBeInTheDocument();
  });

  test('renders nothing without photos', () => {
    const { container } = render(<PhotoGallery photos={[]} alt="Объект" />);

    expect(container).toBeEmptyDOMElement();
  });
});
