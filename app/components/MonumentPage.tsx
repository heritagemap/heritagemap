import type { InfoInterface } from '@/app/lib/interfaces/FullInfo';
import getStatus from '@/app/lib/utils/getStatus';
import getSource from '@/app/lib/utils/getSource';
import getWikivoyageEditUrl from '@/app/lib/utils/getWikivoyageEditUrl';
import getProtection from '@/app/lib/utils/getProtegtion';
import MiniMap from './MiniMap';
import JsonLd from './JsonLd';
import PhotoGallery from './PhotoGallery';
import {
  getCommonsImageInfo,
  getCommonsGallery,
  singlePhotoGallery,
  EMPTY_IMAGE_INFO,
  type GalleryPhoto,
} from '@/app/lib/server/upstream';

function buildJsonLd(info: InfoInterface, photoUrl: string | null) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LandmarksOrHistoricalBuildings',
    name: info.name,
    description: info.description?.replace(/<(.*?)>/g, '') || undefined,
    address: info.address
      ? {
          '@type': 'PostalAddress',
          streetAddress: info.address,
        }
      : undefined,
    geo: {
      '@type': 'GeoCoordinates',
      latitude: info.lat,
      longitude: info.long,
    },
    ...(photoUrl ? { photo: photoUrl } : {}),
    ...(info.wiki
      ? { sameAs: `https://ru.wikipedia.org/wiki/${info.wiki}` }
      : {}),
  };
}

interface MonumentPageProps {
  info: InfoInterface;
}

export default async function MonumentPage({ info }: MonumentPageProps) {
  const status = getStatus(info.type, info.knid);
  const protection = info.protection ? getProtection(info.protection) : '';
  const source = getSource({
    region: info.region,
    municipality: info.municipality,
    district: info.district,
  });
  const wikivoyageEditUrl = getWikivoyageEditUrl(source);

  // #64: image-info и gallery независимы: параллель вместо последовательных ~650ms фетчей
  const [imageData, galleryFetched] = await Promise.all([
    info.image
      ? getCommonsImageInfo(info.image).catch(() => EMPTY_IMAGE_INFO)
      : Promise.resolve(EMPTY_IMAGE_INFO),
    getCommonsGallery(info.name).catch(() => [] as GalleryPhoto[]),
  ]);
  let gallery: GalleryPhoto[] = galleryFetched;

  if (gallery.length === 0 && (imageData.thumbUrl || imageData.imageUrl)) {
    gallery = singlePhotoGallery(info.image || '', imageData);
  }

  return (
    <>
      <JsonLd data={buildJsonLd(info, imageData.thumbUrl || imageData.imageUrl)} />
      <main id="main-content" className="min-h-screen">
        <MiniMap lat={info.lat} long={info.long} name={info.name} />

        <div className="max-w-2xl mx-auto p-4">
          <h1 className="text-xl font-bold mb-3">{info.name}</h1>

          {info.year && <p className="text-sm text-gray-600 mb-2">{info.year}</p>}

          {info.style && (
            <p className="text-sm text-gray-600 mb-2">
              Стиль: {info.style}
            </p>
          )}

          {info.author && <p className="text-sm text-gray-600 mb-2">{info.author}</p>}

          {(info.description || info.status === 'destroyed') && (
            <p className="text-sm mb-4">
              {info.status === 'destroyed' && (
                <span className="text-red-600 font-bold">
                  Утрачен
                  {info.description ? '. ' : ''}
                </span>
              )}
              {info.description && (
                <span>{info.description.replace(/<(.*?)>/g, '')}</span>
              )}
            </p>
          )}

          {status && (
            <div className="flex items-start text-sm mb-2 gap-2">
              <div className="text-gray-500 shrink-0 min-w-0">
                {status}
                {protection ? `${protection} ` : ' '}
                {info.knid_new && (
                  <span className="bg-gray-200 text-[11px] rounded px-1 inline-block whitespace-nowrap">
                    {info.knid_new}
                  </span>
                )}
              </div>
            </div>
          )}

          {info.address && (
            <p className="text-sm text-gray-500 mb-2">Адрес: {info.address}</p>
          )}

          <PhotoGallery photos={gallery} alt={info.name || 'Фотография объекта культурного наследия'} />

          {imageData?.imageUrl && (
            <div className="text-xs text-gray-400 mt-1 space-x-1">
              {imageData.license && (
                <span dangerouslySetInnerHTML={{ __html: imageData.license }} />
              )}
              {imageData.author && (
                <span dangerouslySetInnerHTML={{ __html: `${imageData.author},` }} />
              )}
              {imageData.date && (
                <span dangerouslySetInnerHTML={{ __html: imageData.date }} />
              )}
            </div>
          )}

          {info.wiki && (
            <div className="text-sm mb-2">
              <a
                href={`https://ru.wikipedia.org/wiki/${info.wiki}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                Статья в Википедии
              </a>
            </div>
          )}

          {info.sobory && (
            <div className="text-sm mb-2">
              <a
                href={`https://sobory.ru/article/?object=${info.sobory}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                Объект на сайте sobory.ru
              </a>
            </div>
          )}

          {info.temples && (
            <div className="text-sm mb-2">
              <a
                href={`http://temples.ru/card.php?ID=${info.temples}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                Объект в проекте «Храмы России»
              </a>
            </div>
          )}

          {info.link && (
            <div className="text-sm mb-2">
              <a
                href={info.link}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                Дополнительная информация
              </a>
            </div>
          )}

          {info.linkextra && (
            <div className="text-sm mb-2">
              <a
                href={info.linkextra}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                И ещё информация
              </a>
            </div>
          )}

          {wikivoyageEditUrl && (
            <div className="text-sm mb-2">
              <a
                href={wikivoyageEditUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                Редактировать на Викигиде
              </a>
            </div>
          )}

          <div className="mt-8 text-xs text-gray-400">
            Информация об объектах взята из{' '}
            <a href={source} target="_blank" rel="noopener noreferrer" className="text-gray-400 underline">
              Викигида
            </a>
            <br />
            Эти данные доступны по лицензии{' '}
            <a
              href="https://creativecommons.org/licenses/by-sa/3.0/deed.ru"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-400 underline"
            >
              CC-By-SA 3.0
            </a>
          </div>
        </div>
      </main>
    </>
  );
}