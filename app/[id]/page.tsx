import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { BASE_URL, DEFAULT_LAT, DEFAULT_LON } from '@/app/lib/constants/map';
import type { InfoInterface } from '@/app/lib/interfaces/FullInfo';
import MonumentPage from '@/app/components/MonumentPage';
import JsonLd from '@/app/components/JsonLd';
import { getLogger } from '@/app/lib/logger';
import {
  getMonumentInfo,
  getCommonsImageInfo,
  EMPTY_IMAGE_INFO,
  MonumentNotFoundError,
} from '@/app/lib/server/upstream';

const logger = getLogger('MonumentPage');

interface MonumentPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: MonumentPageProps): Promise<Metadata> {
  const { id } = await params;

  try {
    const info = await getMonumentInfo(id);
    const description = info.description
      ? info.description.replace(/<(.*?)>/g, '').slice(0, 160)
      : info.address
        ? `Адрес: ${info.address}`
        : 'Объект культурного наследия России';

    let ogImage = EMPTY_IMAGE_INFO.thumbUrl;
    if (info.image) {
      try {
        // thumbnail рендерим для любых форматов Commons (TIF оригиналом не рендерится, #41)
        const imageData = await getCommonsImageInfo(info.image);
        ogImage = imageData.thumbUrl || imageData.imageUrl;
      } catch {
        // og-картинка не критична: сбой Commons не должен ломать метаданные
      }
    }

    return {
      title: info.name || 'Объект культурного наследия',
      description,
      alternates: {
        canonical: `${BASE_URL}/${id}`,
      },
      openGraph: {
        title: info.name || 'Объект культурного наследия',
        description,
        url: `${BASE_URL}/${id}`,
        images: ogImage
          ? [{ url: ogImage }]
          : [{ url: `${BASE_URL}/heritagemap.png`, width: 512, height: 512 }],
      },
      twitter: {
        card: ogImage ? 'summary_large_image' : 'summary',
        title: info.name || 'Объект культурного наследия',
        description,
        images: ogImage ? [ogImage] : [`${BASE_URL}/heritagemap.png`],
      },
    };
  } catch {
    logger.warn({ id }, 'Не удалось получить метаданные памятника');
    return {
      title: 'Объект не найден',
      robots: { index: false },
    };
  }
}

function buildBreadcrumbJsonLd(id: string, info: InfoInterface) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'HeritageMap',
        item: BASE_URL,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: info.name || id,
        item: `${BASE_URL}/${id}`,
      },
    ],
  };
}

export default async function MonumentPageRoute({ params }: MonumentPageProps) {
  const { id } = await params;

  // id числовой по природе данных (идентификаторы КН); отсекает мусорные пути вида /wp-login.php
  if (!/^\d+$/.test(id)) {
    notFound();
  }

  let info: InfoInterface;

  try {
    info = await getMonumentInfo(id);
  } catch (err) {
    if (err instanceof MonumentNotFoundError) {
      notFound();
    }
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error({ id, err: error }, 'Ошибка загрузки памятника');
    // Транзиентный сбой upstream: 500 (error.tsx), а не 404 - краулеры пережидают 5xx, 404 выкидывают из индекса
    throw error;
  }

  if (!info?.lat || !info?.long) {
    info = {
      ...info,
      lat: DEFAULT_LAT,
      long: DEFAULT_LON,
    };
  }

  return (
    <>
      <JsonLd data={buildBreadcrumbJsonLd(id, info)} />
      <MonumentPage info={info} />
    </>
  );
}