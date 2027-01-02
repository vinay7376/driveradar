'use client';

import 'leaflet/dist/leaflet.css';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Box, Crosshair, Globe, Layers, Map as MapIcon, MapPin, Moon } from 'lucide-react';
import type { CityHub } from '@/lib/types';

export interface LiveCityHub extends CityHub {
  liveCount?: number;
}

type MapLayerMode = 'street' | 'satellite' | 'dark' | 'google';

const INDIA_CENTER: L.LatLngExpression = [22.0, 78.9];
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

const OSM_STREET_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

const ESRI_SAT_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const ESRI_ATTR =
  'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noreferrer">Esri</a> &mdash; Source: Esri, Maxar, Earthstar Geographics';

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
  const baseLayerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const [layerMode, setLayerMode] = useState<MapLayerMode>('street');
  const [tilt3D, setTilt3D] = useState(false);

  // Initialize Leaflet map once on client
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: INDIA_CENTER,
      zoom: INDIA_DEFAULT_ZOOM,
      minZoom: 4,
      maxZoom: 18,
      scrollWheelZoom: true,
      zoomControl: true,
    });

    L.control.scale({ metric: true, imperial: false, position: 'bottomleft' }).addTo(map);
    const indiaHubBounds = L.latLngBounds([11.8, 71.2], [29.8, 82.0]);
    map.fitBounds(indiaHubBounds, { padding: [18, 18] });

    const baseGroup = L.layerGroup().addTo(map);
    const markerGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    baseLayerRef.current = baseGroup;
    markersRef.current = markerGroup;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
      map.fitBounds(indiaHubBounds, { padding: [18, 18] });
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      markersRef.current = null;
    };
  }, []);

  // Swap real basemap layer cleanly (Street / Satellite / Dark — zero API key watermarks)
  useEffect(() => {
    const baseGroup = baseLayerRef.current;
    if (!baseGroup || layerMode === 'google') return;
    baseGroup.clearLayers();

    if (layerMode === 'street') {
      L.tileLayer(OSM_STREET_URL, { attribution: OSM_ATTR, maxZoom: 19 }).addTo(baseGroup);
    } else if (layerMode === 'satellite') {
      L.tileLayer(ESRI_SAT_URL, { attribution: ESRI_ATTR, maxZoom: 18 }).addTo(baseGroup);
      L.tileLayer(ESRI_LABELS_URL, { maxZoom: 18, opacity: 0.92 }).addTo(baseGroup);
    } else {
      L.tileLayer(OSM_STREET_URL, {
        attribution: OSM_ATTR,
        maxZoom: 19,
        className: 'dr-dark-tiles',
      }).addTo(baseGroup);
    }

    const timer = window.setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [layerMode]);

  // Render glowing animated radar markers for all hiring hubs with non-overlapping radial labels
  useEffect(() => {
    const group = markersRef.current;
    if (!group) return;
    group.clearLayers();

    const labelSide: Record<string, 'left' | 'right' | 'top' | 'bottom'> = {
      'Noida / NCR': 'right',
      Jaipur: 'left',
      Indore: 'right',
      Mumbai: 'left',
      Pune: 'bottom',
      Hyderabad: 'right',
      Bengaluru: 'left',
      Chennai: 'right',
    };

    hubs.forEach((hub) => {
      const coords = CITY_COORDS[hub.city];
      if (!coords) return;

      const isSelected = hub.city === selectedCityName;
      const color = hubColor(hub, isSelected);
      const size = Math.max(22, Math.min(34, 22 + Math.round(hub.roles / 6)));
      const ringSize = isSelected ? size + 20 : hub.roles > 0 ? size + 12 : size + 4;
      const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${coords[0]},${coords[1]}`;
      const side = labelSide[hub.city] ?? 'bottom';

      const icon = L.divIcon({
        className: 'bg-transparent border-0',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `
          <div class="dr-pin-wrap" style="width:${size}px;height:${size}px;">
            <span class="dr-pin-ring" style="width:${ringSize}px;height:${ringSize}px;background:${color};"></span>
            <span class="dr-pin-core" style="width:${size}px;height:${size}px;background:${color};">${hub.roles}</span>
            <span class="dr-pin-label dr-lbl-${side}">${escapeHtml(hub.city.split(' ')[0])}</span>
          </div>
        `,
      });

      const marker = L.marker(coords, {
        icon,
        title: hub.city,
        zIndexOffset: isSelected ? 1000 : hub.roles > 0 ? 500 : 100,
      });
      marker.bindPopup(
        `<div style="min-width:190px;font-size:12px;line-height:1.5;">
          <div style="font-weight:700;font-size:13.5px;margin-bottom:4px;">${escapeHtml(hub.city)}</div>
          <div><b>${hub.roles}</b> Live Tech Roles</div>
          <div style="color:#059669;font-weight:600;"><b>${hub.walkins}</b> Walk-In Drives</div>
          <div><b>${hub.startups}</b> Early Startups · Est. <b>${escapeHtml(hub.avgCtc)}</b></div>
          <a href="${gmapsUrl}" target="_blank" rel="noreferrer" style="display:inline-block;margin-top:6px;color:#2563eb;font-weight:600;text-decoration:none;">Open in Google Maps &rarr;</a>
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
    mapRef.current?.flyTo(coords, 11, { duration: 0.9 });
  };

  const layers: Array<{ key: MapLayerMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'street', label: 'Street', icon: MapIcon },
    { key: 'satellite', label: 'Satellite', icon: Globe },
    { key: 'dark', label: 'Dark', icon: Moon },
    { key: 'google', label: 'Google Map', icon: MapPin },
  ];

  const selectedCoords = CITY_COORDS[selectedCityName] ?? [12.9716, 77.5946];
  const googleEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(`${selectedCityName}, India tech hub`)}&ll=${selectedCoords[0]},${selectedCoords[1]}&z=11&output=embed`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Real Map Layer Switcher */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)]">
          <Layers className="w-3.5 h-3.5 text-[var(--fg-subtle)] ml-1.5 mr-0.5" />
          {layers.map(({ key, label, icon: Icon }) => {
            const active = layerMode === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setLayerMode(key)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                  active
                    ? 'bg-[var(--surface)] text-[var(--fg)] shadow-sm border border-[var(--border)]'
                    : 'text-[var(--fg-subtle)] hover:text-[var(--fg)]'
                }`}
              >
                <Icon className="w-3 h-3" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Camera & Legend Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="hidden sm:flex items-center gap-2.5 mr-2 text-[11px] text-[var(--fg-subtle)]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#059669]" />
              5+
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#0284c7]" />
              1–4
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#64748b]" />
              0
            </span>
          </div>

          <button
            type="button"
            onClick={handleFocusSelected}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-[11px] font-medium transition"
            title={`Zoom street-level into ${selectedCityName}`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            Zoom {selectedCityName.split(' ')[0]}
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-[11px] font-medium transition"
          >
            All India
          </button>
          <button
            type="button"
            onClick={() => setTilt3D((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition ${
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
          className={`map-frame rounded-xl overflow-hidden border border-[var(--border)] relative h-[420px] sm:h-[460px] ${
            tilt3D ? 'map-frame-3d' : ''
          }`}
        >
          <div
            ref={containerRef}
            className={`w-full h-full ${
              layerMode === 'google' ? 'invisible pointer-events-none absolute inset-0' : 'block relative z-10'
            }`}
          />
          {layerMode === 'google' && (
            <iframe
              title={`Google Maps — ${selectedCityName}`}
              src={googleEmbedUrl}
              className="w-full h-full border-0 relative z-20"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          )}
        </div>
      </div>
    </div>
  );
}
