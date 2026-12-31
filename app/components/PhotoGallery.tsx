'use client';

import { useState, useEffect, useCallback } from 'react';
import PhotoFallback from './PhotoFallback';

interface GalleryPhoto {
  thumb: string;
  full: string;
  title: string;
}

function cleanTitle(title: string): string {
  return title.replace(/^File:/, '').replace(/_/g, ' ');
}

export default function PhotoGallery({ photos, alt }: { photos: GalleryPhoto[]; alt: string }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [failed, setFailed] = useState<Set<number>>(new Set());

  const markFailed = useCallback((index: number) => {
    setFailed((prev) => {
      if (prev.has(index)) return prev;
      const next = new Set(prev);
      next.add(index);
      return next;
    });
  }, []);

  const close = useCallback(() => setOpenIndex(null), []);
  const prev = useCallback(
    () => setOpenIndex((i) => (i === null ? null : (i + photos.length - 1) % photos.length)),
    [photos.length],
  );
  const next = useCallback(
    () => setOpenIndex((i) => (i === null ? null : (i + 1) % photos.length)),
    [photos.length],
  );

  useEffect(() => {
    if (openIndex === null) return undefined;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowLeft') prev();
      if (event.key === 'ArrowRight') next();
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openIndex, close, prev, next]);

  if (photos.length === 0) return null;

  return (
    <div className="my-4">
      <div className="grid grid-cols-3 gap-2">
        {photos.map((photo, index) => (
          <button
            key={photo.title}
            type="button"
            data-testid="gallery-thumb"
            onClick={() => setOpenIndex(index)}
            className="focus:outline-none"
          >
            {failed.has(index) ? (
              <div className="w-full h-24" data-testid="gallery-thumb-fallback">
                <PhotoFallback label={cleanTitle(photo.title) || alt} />
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photo.thumb}
                alt={cleanTitle(photo.title) || alt}
                loading="lazy"
                onError={() => markFailed(index)}
                className="w-full h-24 object-cover rounded cursor-zoom-in"
              />
            )}
          </button>
        ))}
      </div>

      {openIndex !== null && (
        <div
          className="fixed inset-0 z-[100000] bg-black/90 flex items-center justify-center"
          onClick={close}
          data-testid="gallery-lightbox"
        >
          <button
            type="button"
            aria-label="Закрыть"
            onClick={close}
            className="absolute top-3 right-3 text-white text-4xl leading-none px-3"
          >
            ×
          </button>
          <button
            type="button"
            aria-label="Предыдущее фото"
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            className="absolute left-2 top-1/2 -translate-y-1/2 text-white text-4xl px-3 py-2"
          >
            ‹
          </button>
          {failed.has(openIndex) ? (
            <div className="w-72 h-72" data-testid="gallery-lightbox-fallback">
              <PhotoFallback label={cleanTitle(photos[openIndex].title) || alt} />
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photos[openIndex].full}
              alt={cleanTitle(photos[openIndex].title) || alt}
              className="max-h-full max-w-full object-contain"
              onError={() => markFailed(openIndex)}
              onClick={(e) => e.stopPropagation()}
            />
          )}
          <button
            type="button"
            aria-label="Следующее фото"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-white text-4xl px-3 py-2"
          >
            ›
          </button>
          <div className="absolute bottom-4 left-0 right-0 text-center text-white/70 text-sm px-4">
            {cleanTitle(photos[openIndex].title)}
          </div>
        </div>
      )}
    </div>
  );
}
