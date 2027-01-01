'use client';

import 'leaflet/dist/leaflet.css';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Box, Crosshair } from 'lucide-react';
import type { CityHub } from '@/lib/types';

export interface LiveCityHub extends CityHub {
  liveCount?: number;
}

const INDIA_CENTER: L.LatLngExpression = [21.6, 78.8];
const INDIA_DEFAULT_ZOOM = 5;

const CITY_COORDS: Record<string, [number, number]> = {
  Bengaluru: [12.9716, 77.5946],
  Hyderabad: [17.385, 78.4867],
  Pune: [18.5204, 73.8567],
  'Noida / NCR': [28.5355, 77.391],
  Chennai: [13.0827, 80.2707],
  Mumbai: [19.076, 72.8777],
  Indore: [22.7196, 75.8577],
  Jaipur: [26.9124, 75.7873],
};

const LIGHT_TILES = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const DARK_TILES = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
const TILE_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>';

function hubColor(hub: LiveCityHub, isSelected: boolean): string {
  if (isSelected) return '#2563eb';
  if (hub.roles >= 5) return '#059669';
  if (hub.roles >= 1) return '#0284c7';
  return '#64748b';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface IndiaLeafletMapProps {
  hubs: LiveCityHub[];
  selectedCityName: string;
  onSelectCity: (city: string) => void;
}

export function IndiaLeafletMap({ hubs, selectedCityName, onSelectCity }: IndiaLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [tilt3D, setTilt3D] = useState(false);

  useEffect(() => {
    const syncDark = () => setIsDark(document.documentElement.classList.contains('dark'));
    syncDark();
    const observer = new MutationObserver(syncDark);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  // Initialize Leaflet map once on client
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: INDIA_CENTER,
      zoom: INDIA_DEFAULT_ZOOM,
      minZoom: 4,
      maxZoom: 14,
      scrollWheelZoom: true,
      zoomControl: true,
    });

    const tile = L.tileLayer(
      document.documentElement.classList.contains('dark') ? DARK_TILES : LIGHT_TILES,
      { attribution: TILE_ATTR, subdomains: 'abcd', maxZoom: 19 }
    ).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    tileRef.current = tile;
    markersRef.current = group;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      markersRef.current = null;
    };
  }, []);

  // Switch light/dark basemap cleanly on theme toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    tileRef.current = L.tileLayer(isDark ? DARK_TILES : LIGHT_TILES, {
      attribution: TILE_ATTR,
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);
    tileRef.current.bringToBack();
  }, [isDark]);

  // Render glowing animated radar markers for all hiring hubs
  useEffect(() => {
    const group = markersRef.current;
    if (!group) return;
    group.clearLayers();

    hubs.forEach((hub) => {
      const coords = CITY_COORDS[hub.city];
      if (!coords) return;

      const isSelected = hub.city === selectedCityName;
      const color = hubColor(hub, isSelected);
      const size = Math.max(24, Math.min(40, 24 + hub.roles * 2));
      const ringSize = isSelected ? size + 24 : hub.roles > 0 ? size + 16 : size + 6;

      const icon = L.divIcon({
        className: 'bg-transparent border-0',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `
          <div class="dr-pin-wrap" style="width:${size}px;height:${size}px;">
            <span class="dr-pin-ring" style="width:${ringSize}px;height:${ringSize}px;background:${color};"></span>
            <span class="dr-pin-core" style="width:${size}px;height:${size}px;background:${color};">${hub.roles}</span>
            <span class="dr-pin-label">${escapeHtml(hub.city.split(' ')[0])}</span>
          </div>
        `,
      });

      const marker = L.marker(coords, { icon, title: hub.city });
      marker.bindPopup(
        `<div style="min-width:170px;font-size:12px;line-height:1.45;">
          <div style="font-weight:700;font-size:13.5px;margin-bottom:4px;">${escapeHtml(hub.city)}</div>
          <div><b>${hub.roles}</b> Live Tech Roles</div>
          <div style="color:#059669;font-weight:600;"><b>${hub.walkins}</b> Walk-In Drives</div>
          <div><b>${hub.startups}</b> Early Startups · Avg <b>${escapeHtml(hub.avgCtc)}</b></div>
        </div>`,
        { closeButton: false, offset: [0, -Math.round(size / 2)] }
      );
      marker.on('click', () => onSelectCity(hub.city));
      marker.addTo(group);
    });
  }, [hubs, selectedCityName, onSelectCity]);

  const handleResetView = () => {
    mapRef.current?.flyTo(INDIA_CENTER, INDIA_DEFAULT_ZOOM, { duration: 0.7 });
  };

  const handleFocusSelected = () => {
    const coords = CITY_COORDS[selectedCityName];
    if (!coords) return;
    mapRef.current?.flyTo(coords, 8, { duration: 0.85 });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[11px] text-[var(--fg-subtle)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
            5+ Live
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0284c7]" />
            1–4 Live
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#64748b]" />
            0 Live
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleFocusSelected}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-[11px] font-medium transition"
            title={`Zoom to ${selectedCityName}`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            Focus {selectedCityName.split(' ')[0]}
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-[11px] font-medium transition"
          >
            All India
          </button>
          <button
            type="button"
            onClick={() => setTilt3D((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition ${
              tilt3D
                ? 'bg-[var(--brand)] text-[var(--brand-fg)] border-[var(--brand)]'
                : 'bg-[var(--surface)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
            }`}
            title="Toggle 3D perspective tilt"
          >
            <Box className="w-3.5 h-3.5" />
            3D
          </button>
        </div>
      </div>

      <div className="map-stage-perspective pt-1 pb-2">
        <div
          className={`map-frame rounded-xl overflow-hidden border border-[var(--border)] ${
            tilt3D ? 'map-frame-3d' : ''
          }`}
        >
          <div ref={containerRef} className="w-full h-[390px] sm:h-[430px]" />
        </div>
      </div>
    </div>
  );
}
