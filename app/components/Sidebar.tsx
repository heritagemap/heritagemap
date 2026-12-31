'use client';

import { useEffect, useState } from 'react';

import { InfoInterface } from '@/app/lib/interfaces/FullInfo';
import getStatus from '@/app/lib/utils/getStatus';
import getSource, { SOURCE } from '@/app/lib/utils/getSource';
import getProtection from '@/app/lib/utils/getProtegtion';
import { RESOURCE } from '@/app/lib/constants/map';
import { getLogger } from '@/app/lib/logger';
import { GOALS, reachGoal } from '@/app/lib/analytics';
import { buildRouteTarget, navigateToRoute } from '@/app/lib/utils/navigation';
import getWikivoyageEditUrl from '@/app/lib/utils/getWikivoyageEditUrl';
import { useAlert } from './AlertProvider';

import FullInfo from './FullInfo';
import {
  Destroyed,
  Close,
  Status,
  Address,
  Wiki,
  Sobory,
  LinkIcon,
  ExtraLink,
  Templates,
  RouteIcon,
} from '@/app/components/icons';

const logger = getLogger('Sidebar');

interface SidebarProps {
  id: string;
  /** source-поле объекта из API карты (страница-источник в Викигиде), для ссылки на правку (#42). */
  wikivoyageSource?: string;
  onClose: () => void;
}

export default function Sidebar({ id, wikivoyageSource, onClose }: SidebarProps) {
  const alert = useAlert();
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<InfoInterface | undefined>(undefined);
  const [source, setSource] = useState<string>(SOURCE);

  const handleShare = async () => {
    const url = `${window.location.origin}/${id}`;
    const shareData = {
      title: info?.name ?? 'Объект культурного наследия',
      url,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(url);
        alert.show('Ссылка на объект скопирована');
      }
      reachGoal(GOALS.shareObject);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      const error = err instanceof Error ? err : new Error(String(err));
      logger.warn({ err: error }, 'Не удалось поделиться ссылкой');
    }
  };


  // heritage_info отдаёт lat/long строками - нормализуем на границе.
  const lat = Number(info?.lat);
  const long = Number(info?.long);
  const hasCoords = info != null && Number.isFinite(lat) && Number.isFinite(long);

  const handleRoute = () => {
    if (!info || !hasCoords) return;

    navigateToRoute(buildRouteTarget(lat, long, navigator.userAgent));
    reachGoal(GOALS.routeObject);
  };

  useEffect(() => {
    const abortController = new AbortController();

    const fetchInfo = async () => {
      setLoading(true);
      setInfo(undefined);

      try {
        logger.debug({ id }, 'Загрузка info');

        const response = await fetch(`${RESOURCE}?id=${id}`, {
          signal: abortController.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const text = await response.text();
        const infoJSON: InfoInterface = JSON.parse(text);

        logger.info({ id, name: infoJSON.name }, 'Info загружено');

        setInfo(infoJSON);
        setSource(
          getSource({
            region: infoJSON?.region,
            municipality: infoJSON?.municipality,
            district: infoJSON?.district,
          }),
        );
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        const error = err instanceof Error ? err : new Error(String(err));
        logger.error({ id, err: error }, 'Ошибка загрузки info');
      } finally {
        setLoading(false);
      }
    };

    fetchInfo();

    return () => {
      abortController.abort();
    };
  }, [id]);

  const status = info ? getStatus(info.type, info.knid) : '';
  const protection = info?.protection ? getProtection(info.protection) : '';
  const wikivoyageEditUrl = getWikivoyageEditUrl(wikivoyageSource);

  return (
    <aside className="fixed top-0 bottom-0 left-0 z-(--z-sidebar) w-full max-w-[360px] p-4 bg-white text-surface-foreground shadow-md box-border overflow-auto text-sm leading-[18px]" aria-label="Информация об объекте">
      {loading && 'Загрузка... '}

      {/* Кнопки в потоке заголовка, не абсолютные: название получает ровно место левее кнопок (#82). */}
      <div className="flex items-start mb-4">
        <h1 className="m-0 min-w-0 flex-1 text-base leading-5">{info?.name}</h1>

        <button
          type="button"
          onClick={handleShare}
          aria-label="Поделиться ссылкой"
          className="-mt-3 w-12 h-12 shrink-0 bg-transparent border-0 cursor-pointer opacity-80 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1"
        >
          <LinkIcon />
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="-mt-3 -mr-3 w-12 h-12 shrink-0 bg-transparent border-0 cursor-pointer opacity-80 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1"
        >
          <Close />
        </button>
      </div>

      {info?.year && <p className="block my-0 mb-2.5">{info.year}</p>}

      {info?.style && (
        <p className="block my-0 mb-2.5">
          Стиль:
          {info?.style}
        </p>
      )}

      {info?.author && <p className="block my-0 mb-2.5">{info?.author}</p>}

      {(info?.description || info?.status === 'destroyed') && (
        <p className="block my-0 mb-4">
          {info?.status === 'destroyed' && (
            <span className="text-red-600 font-bold mb-4">
              <Destroyed />

              <span className="ml-0.5">
                Утрачен
                {info?.description ? '. ' : ''}
              </span>
            </span>
          )}

          {info?.description && <span>{info?.description.replace(/<(.*?)>/g, '')}</span>}
        </p>
      )}

      {status && (
        <div className="flex items-start text-sm leading-[18px]">
          <Status />

          <div className="ml-3.5 opacity-60">
            {status}
            {protection ? `${protection} ` : ' '}
            {info?.knid_new && (
              <span
                className="bg-[#ddd] text-[11px] leading-4 rounded px-[3px] inline-block whitespace-nowrap cursor-help tracking-wide"
                title="Номер в Едином государственном реестре объектов культурного наследия"
              >
                {info.knid_new}
              </span>
            )}
          </div>
        </div>
      )}

      {info?.address && (
        <div className="flex items-start text-sm leading-[18px] mt-2.5">
          <Address />

          <div className="ml-3.5 opacity-60">{info.address}</div>
        </div>
      )}

      {hasCoords && (
        <div className="flex items-start text-sm leading-[18px] mt-2.5">
          <RouteIcon />

          <button
            type="button"
            onClick={handleRoute}
            className="ml-3.5 opacity-60 py-1 cursor-pointer bg-transparent border-0 p-0 text-left hover:opacity-100 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1"
          >
            <span>Построить маршрут</span>
          </button>
        </div>
      )}

      {info?.image && <FullInfo image={info.image} />}

      {info?.wiki && (
        <div className="flex items-start text-sm leading-[18px] mt-2.5">
          <Wiki />

          <a
            href={`https://ru.wikipedia.org/wiki/${info.wiki}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-3.5 opacity-60 py-1"
          >
            <span>Статья в Википедии</span>
          </a>
        </div>
      )}

      {info?.sobory && (
        <div className="flex items-start text-sm leading-[18px] mt-2.5">
          <Sobory />

          <a
            href={`https://sobory.ru/article/?object=${info.sobory}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-3.5 opacity-60 py-1"
          >
            <span>Объект на сайте sobory.ru</span>
          </a>
        </div>
      )}

      {info?.temples && (
        <div className="flex items-start text-sm leading-[18px] mt-2.5">
          <Templates />

          <a
            href={`http://temples.ru/card.php?ID=${info.temples}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-3.5 opacity-60 py-1"
          >
            <span>Объект в проекте «Храмы России»</span>
          </a>
        </div>
      )}

      {info?.link && (
        <div className="flex items-start text-sm leading-[18px] mt-2.5">
          <LinkIcon />

          <a
            href={info.link}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-3.5 opacity-60 py-1"
          >
            <span>Дополнительная информация</span>
          </a>
        </div>
      )}

      {info?.linkextra && (
        <div className="flex items-start text-sm leading-[18px] mt-2.5">
          <ExtraLink />

          <a
            href={info.linkextra}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-3.5 opacity-60 py-1"
          >
            <span>И ещё информация</span>
          </a>
        </div>
      )}

      {wikivoyageEditUrl && (
        <div className="flex items-start text-sm leading-[18px] mt-2.5">
          <Wiki />

          <a
            href={wikivoyageEditUrl}
            onClick={() => reachGoal(GOALS.editObject)}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-3.5 opacity-60 py-1"
          >
            <span>Редактировать на Викигиде</span>
          </a>
        </div>
      )}

      <div className="mt-10 text-[#767676] text-xs">
        Информация об объектах взята из{' '}
        <a href={source} target="_blank" rel="noopener noreferrer" className="text-[#767676] py-1">
          Викигида
        </a>
        <br />
        Эти данные доступны по лицензии{' '}
        <a
          href="https://creativecommons.org/licenses/by-sa/3.0/deed.ru"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#767676] py-1"
        >
          CC-By-SA 3.0
        </a>
      </div>
    </aside>
  );
}