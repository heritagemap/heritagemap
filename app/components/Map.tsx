'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { Map as MapGL, Marker, NavigationControl, GeolocateControl, useControl } from 'react-map-gl/mapbox';
// @ts-expect-error — no type declarations available for @mapbox/mapbox-gl-geocoder
import MapboxGeocoder from '@mapbox/mapbox-gl-geocoder';
import Supercluster from 'supercluster';
import type { MapRef } from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import '@mapbox/mapbox-gl-geocoder/dist/mapbox-gl-geocoder.css';

import { ACCESS_TOKEN, PAGES_RESOURCE, MIN_ZOOM_LEVEL } from '@/app/lib/constants/map';
import getBbox from '@/app/lib/utils/getBbox';
import getRoute from '@/app/lib/utils/getRoute';
import MonumentInterface from '@/app/lib/interfaces/Monument';
import MarkerButton from './MarkerButton';
import MonumentSearch from './MonumentSearch';
import Sidebar from './Sidebar';
import { useAlert } from './AlertProvider';
import { getLogger } from '@/app/lib/logger';
import styles from './Map.module.css';

const logger = getLogger('Map');

interface ViewState {
  longitude: number;
  latitude: number;
  zoom: number;
}

interface ClusterFeature {
  type: 'Feature';
  properties: {
    cluster?: boolean;
    cluster_id?: number;
    point_count?: number;
    id?: string;
    name?: string;
  };
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
}

function GeocoderControl({
  accessToken,
  onResult,
}: {
  accessToken: string;
  onResult: (result: unknown) => void;
}) {
  useControl(
    () => {
      const geocoder = new MapboxGeocoder({
        accessToken,
        placeholder: 'Поиск',
        countries: 'ru',
        language: 'ru',
        marker: false,
      });
      geocoder.on('result', (e: { result: unknown }) => onResult(e.result));
      return geocoder;
    },
    { position: 'top-left' },
  );
  return null;
}

export default function Map({ initialId }: { initialId?: string }) {
  const params = useParams();
  const alert = useAlert();

  const lat = Number(params.lat) || 55.7522;
  const lon = Number(params.lon) || 37.6155;
  const zoom = Number(params.zoom) || MIN_ZOOM_LEVEL;

  const [viewState, setViewState] = useState<ViewState>({
    longitude: lon,
    latitude: lat,
    zoom,
  });
  const [settledViewState, setSettledViewState] = useState<ViewState>({
    longitude: lon,
    latitude: lat,
    zoom,
  });
  const [selectedId, setSelectedId] = useState<string | undefined>(initialId);
  const [monuments, setMonuments] = useState<MonumentInterface[]>([]);
  const [loading, setLoading] = useState(false);

  const mapRef = useRef<MapRef>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moveEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('viewport', JSON.stringify(settledViewState));
    }
  }, [settledViewState]);

  const loadPoints = useCallback(
    async ({
      latitude,
      longitude,
      zoom,
    }: {
      latitude: number;
      longitude: number;
      zoom: number;
    }) => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      abortControllerRef.current = new AbortController();

      setLoading(true);

      const width = document.body.offsetWidth;
      const height = document.body.offsetHeight;

      const bbox = getBbox({
        width,
        height,
        latitude,
        longitude,
        zoom,
      });

      try {
        logger.debug({ latitude, longitude, zoom, bbox }, 'Загрузка точек');

        const response = await fetch(
          PAGES_RESOURCE + bbox.map((item) => String(item).slice(0, 7)).join(),
          { signal: abortControllerRef.current.signal },
        );

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const { monuments } = await response.json();
        setMonuments(monuments || []);

        logger.info({ count: monuments?.length || 0 }, 'Точки загружены');

        if (!monuments || monuments.length === 0) {
          logger.warn('Достопримечательности не найдены');
          alert.show('Достопримечательности не найдены');
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;

        alert.error('Что-то пошло не так');
        const error = err instanceof Error ? err : new Error(String(err));
        logger.error({ err: error }, 'Ошибка загрузки точек');
      } finally {
        setLoading(false);
      }
    },
    [alert],
  );

  const loadPointsWithDebounce = useCallback(
    (params: { latitude: number; longitude: number; zoom: number }) => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => loadPoints(params), 1000);
    },
    [loadPoints],
  );

  const replaceUrl = useCallback(
    ({
      latitude,
      longitude,
      zoom,
      id,
    }: {
      latitude: number;
      longitude: number;
      zoom: number;
      id?: string;
    }) => {
      window.history.replaceState(null, '', getRoute({ lat: latitude, lon: longitude, zoom, id }));
    },
    [],
  );

  const handleMove = useCallback(
    (evt: { viewState: ViewState }) => {
      const { longitude, latitude, zoom } = evt.viewState;
      const maxZoom = Math.max(MIN_ZOOM_LEVEL, Number(zoom));

      setViewState({ longitude, latitude, zoom: maxZoom });
      loadPointsWithDebounce({ latitude, longitude, zoom: maxZoom });
    },
    [loadPointsWithDebounce],
  );

  const handleMoveEnd = useCallback(
    (evt: { viewState: ViewState }) => {
      const { longitude, latitude, zoom } = evt.viewState;
      const maxZoom = Math.max(MIN_ZOOM_LEVEL, Number(zoom));

      if (moveEndTimerRef.current) clearTimeout(moveEndTimerRef.current);
      moveEndTimerRef.current = setTimeout(() => {
        setSettledViewState({ longitude, latitude, zoom: maxZoom });
        replaceUrl({ latitude, longitude, zoom: maxZoom, id: selectedId });
      }, 400);
    },
    [replaceUrl, selectedId],
  );

  const handleGeolocate = useCallback(
    (evt: { coords: { latitude: number; longitude: number } }) => {
      const { longitude, latitude } = evt.coords;
      const currentZoom = viewState.zoom || MIN_ZOOM_LEVEL;

      logger.info({ lat: latitude, lon: longitude }, 'Геолокация получена');
      setViewState({ longitude, latitude, zoom: currentZoom });
      setSettledViewState({ longitude, latitude, zoom: currentZoom });
      loadPointsWithDebounce({ latitude, longitude, zoom: currentZoom });
      replaceUrl({ latitude, longitude, zoom: currentZoom, id: selectedId });
    },
    [viewState, replaceUrl, selectedId, loadPointsWithDebounce],
  );

  const handleMapLoad = useCallback(() => {
    logger.info('Карта загружена');
    loadPoints({ longitude: lon, latitude: lat, zoom: viewState.zoom || MIN_ZOOM_LEVEL });
  }, [lon, lat, viewState.zoom, loadPoints]);

  const supercluster = useMemo(() => {
    const sc = new Supercluster({
      radius: 40,
      extent: 512,
      maxZoom: 20,
    });

    const points: ClusterFeature[] = monuments.map((m) => ({
      type: 'Feature',
      properties: { id: m.id, name: m.name },
      geometry: { type: 'Point', coordinates: [m.lon, m.lat] },
    }));

    sc.load(points);
    return sc;
  }, [monuments]);

  const clusters = useMemo(() => {
    const width = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const height = typeof window !== 'undefined' ? window.innerHeight : 768;
    const bbox = getBbox({
      latitude: settledViewState.latitude,
      longitude: settledViewState.longitude,
      zoom: settledViewState.zoom,
      width,
      height,
    });

    return supercluster.getClusters(bbox as [number, number, number, number], Math.floor(settledViewState.zoom)) as ClusterFeature[];
  }, [supercluster, settledViewState]);

  const handleSidebarClose = useCallback(() => {
    setSelectedId(undefined);
    replaceUrl({
      latitude: viewState.latitude,
      longitude: viewState.longitude,
      zoom: viewState.zoom,
    });
  }, [viewState, replaceUrl]);

  // source-поле выбранного объекта из API карты - для ссылки на правку в Викигиде (#42).
  // Реактивно: покрывает клик по маркеру, выбор в поиске и прямое открытие /:id
  // (после загрузки точек области объект попадает в monuments).
  const selectedWikivoyageSource = useMemo(
    () => (selectedId ? monuments.find((m) => m.id === selectedId)?.source : undefined),
    [monuments, selectedId],
  );

  const handleMarkerClick = useCallback(
    (id: string) => {
      setSelectedId(id);
      replaceUrl({
        latitude: viewState.latitude,
        longitude: viewState.longitude,
        zoom: viewState.zoom,
        id,
      });
    },
    [viewState, replaceUrl],
  );

  const handleClusterClick = useCallback(
    (clusterId: number, longitude: number, latitude: number) => {
      const expansionZoom = Math.min(supercluster.getClusterExpansionZoom(clusterId), 18);
      logger.debug({ clusterId, expansionZoom }, 'Клик по кластеру');

      // zoom-to-cluster (#37): рамка по реальному разбросу листьев, а не прыжок в центр кластера
      const leaves = supercluster.getLeaves(clusterId, 2000) as ClusterFeature[];

      if (leaves.length > 0 && mapRef.current) {
        let minLon = 180;
        let maxLon = -180;
        let minLat = 90;
        let maxLat = -90;

        for (const leaf of leaves) {
          const [leafLon, leafLat] = leaf.geometry.coordinates;
          minLon = Math.min(minLon, leafLon);
          maxLon = Math.max(maxLon, leafLon);
          minLat = Math.min(minLat, leafLat);
          maxLat = Math.max(maxLat, leafLat);
        }

        mapRef.current.fitBounds(
          [
            [minLon, minLat],
            [maxLon, maxLat],
          ],
          { padding: 60, maxZoom: expansionZoom, duration: 500 },
        );
        return;
      }

      setViewState({ longitude, latitude, zoom: expansionZoom });
      setSettledViewState({ longitude, latitude, zoom: expansionZoom });
      replaceUrl({ latitude, longitude, zoom: expansionZoom, id: selectedId });
    },
    [supercluster, replaceUrl, selectedId],
  );

  const handleGeocoderResult = useCallback(
    (result: unknown) => {
      const [newLon, newLat] = (result as { center: [number, number] }).center;
      const maxZoom = Math.max(MIN_ZOOM_LEVEL, 12);
      logger.info({ lat: newLat, lon: newLon }, 'Результат геокодера');
      setViewState({ longitude: newLon, latitude: newLat, zoom: maxZoom });
      setSettledViewState({ longitude: newLon, latitude: newLat, zoom: maxZoom });
      replaceUrl({ latitude: newLat, longitude: newLon, zoom: maxZoom, id: selectedId });
      loadPointsWithDebounce({ latitude: newLat, longitude: newLon, zoom: maxZoom });
    },
    [replaceUrl, selectedId, loadPointsWithDebounce],
  );

  const handleSearchSelect = useCallback(
    (monument: MonumentInterface) => {
      const zoom = Math.max(MIN_ZOOM_LEVEL, viewState.zoom || MIN_ZOOM_LEVEL, 14);
      setViewState({ longitude: monument.lon, latitude: monument.lat, zoom });
      setSettledViewState({ longitude: monument.lon, latitude: monument.lat, zoom });
      setSelectedId(monument.id);
      replaceUrl({ latitude: monument.lat, longitude: monument.lon, zoom, id: monument.id });
      loadPointsWithDebounce({ latitude: monument.lat, longitude: monument.lon, zoom });
    },
    [viewState.zoom, replaceUrl, setSelectedId, loadPointsWithDebounce],
  );

  const markers = useMemo(() => {
    return clusters.map((feature) => {
      const [longitude, latitude] = feature.geometry.coordinates;

      if (feature.properties.cluster) {
        return (
          <Marker
            key={`cluster-${feature.properties.cluster_id}`}
            longitude={longitude}
            latitude={latitude}
          >
            <button
              type="button"
              data-testid="cluster"
              className={styles.cluster}
              onClick={() =>
                handleClusterClick(
                  feature.properties.cluster_id!,
                  longitude,
                  latitude,
                )
              }
            >
              {feature.properties.point_count}
            </button>
          </Marker>
        );
      }

      const monument = monuments.find((m) => m.id === feature.properties.id);
      if (!monument) return null;

      return (
        <Marker
          key={feature.properties.id}
          longitude={longitude}
          latitude={latitude}
        >
          <MarkerButton item={monument} isActive={selectedId === feature.properties.id} onClick={handleMarkerClick} />
        </Marker>
      );
    });
  }, [clusters, monuments, handleClusterClick, selectedId, handleMarkerClick]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (moveEndTimerRef.current) clearTimeout(moveEndTimerRef.current);
    };
  }, []);

  return (
    <main id="main-content" className={selectedId ? 'sidebar-open' : undefined}>
      <h1 className="sr-only">Карта культурного наследия России</h1>
      <MapGL
        ref={mapRef}
        {...viewState}
        dragRotate={false}
        pitch={0}
        pitchWithRotate={false}
        style={{ width: '100vw', height: '100vh' }}
        mapStyle="mapbox://styles/mapbox/streets-v9"
        onMove={handleMove}
        onMoveEnd={handleMoveEnd}
        onLoad={handleMapLoad}
        mapboxAccessToken={ACCESS_TOKEN}
      >
        <GeocoderControl accessToken={ACCESS_TOKEN} onResult={handleGeocoderResult} />

        <MonumentSearch monuments={monuments} onSelect={handleSearchSelect} sidebarOpen={Boolean(selectedId)} />

        <GeolocateControl
          position="bottom-right"
          positionOptions={{ enableHighAccuracy: true }}
          trackUserLocation
          onGeolocate={handleGeolocate}
        />

        <NavigationControl position="bottom-right" showZoom />

        {markers}

        {loading && (
          <div className="absolute top-2 left-1/2 z-(--z-map-overlay) -translate-x-1/2 text-[13px] bg-white text-surface-foreground rounded px-1.5 py-0.5">
            Поиск объектов...
          </div>
        )}
      </MapGL>

      {selectedId && (
        <Sidebar
          id={selectedId}
          wikivoyageSource={selectedWikivoyageSource}
          onClose={handleSidebarClose}
        />
      )}
    </main>
  );
}