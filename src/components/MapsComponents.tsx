import React, { useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
} from '@vis.gl/react-google-maps';
import { Crosshair, ExternalLink, MapPin, Navigation, X } from 'lucide-react';
import { MADARIPUR_REGION_CENTER } from '../lib/constants';
import { getGoogleMapsDirectionsUrl, t } from '../lib/i18n';
import { Language } from '../lib/types';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

export const MapsProviderWrapper: React.FC<{ lang: Language; children: React.ReactNode }> = ({
  lang,
  children,
}) => {
  if (!MAPS_API_KEY) {
    return <>{children}</>;
  }
  return (
    <APIProvider apiKey={MAPS_API_KEY} language={lang} region="BD">
      {children}
    </APIProvider>
  );
};

interface PickerProps {
  lang: Language;
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
  label?: string;
}

export const MadaripurLocationPicker: React.FC<PickerProps> = ({
  lang,
  lat,
  lng,
  onChange,
  label,
}) => {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const hasPin = typeof lat === 'number' && typeof lng === 'number';
  const center = hasPin ? { lat, lng } : MADARIPUR_REGION_CENTER;

  const handleUseGPS = () => {
    if (!navigator.geolocation) {
      setGeoError(t(lang, 'আপনার ব্রাউজার GPS সাপোর্ট করে না।', 'Geolocation is not supported on this device.'));
      return;
    }
    setLocating(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
        setLocating(false);
      },
      () => {
        setGeoError(
          t(
            lang,
            'GPS লোকেশন পাওয়া যায়নি। ম্যাপে ট্যাপ করে পিন বসান।',
            'Could not access GPS. Please tap on the map to drop a pin.'
          )
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-[#F85606]" />
          {label || t(lang, 'ম্যাপে সঠিক লোকেশন পিন করুন', 'Pin exact location on map')}
        </span>
        <button
          type="button"
          onClick={handleUseGPS}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#0F172A] hover:bg-slate-800 text-white px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60"
        >
          <Crosshair className="h-3.5 w-3.5" />
          <span>
            {locating
              ? t(lang, 'খোঁজা হচ্ছে...', 'Locating...')
              : t(lang, 'আমার GPS ব্যবহার করুন', 'Use My GPS')}
          </span>
        </button>
      </div>

      {geoError && <p className="text-xs text-rose-600">{geoError}</p>}

      {MAPS_API_KEY ? (
        <div className="h-[240px] w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            defaultCenter={center}
            center={center}
            defaultZoom={hasPin ? 15 : 12}
            gestureHandling="greedy"
            disableDefaultUI={false}
            streetViewControl={false}
            mapTypeControl={false}
            onClick={(e) => {
              const pt = e.detail.latLng;
              if (pt) {
                onChange(Number(pt.lat.toFixed(6)), Number(pt.lng.toFixed(6)));
              }
            }}
            style={{ width: '100%', height: '100%' }}
          >
            {hasPin && (
              <AdvancedMarker
                position={{ lat, lng }}
                draggable
                onDragEnd={(e) => {
                  if (e.latLng) {
                    onChange(Number(e.latLng.lat().toFixed(6)), Number(e.latLng.lng().toFixed(6)));
                  }
                }}
              >
                <Pin background="#F85606" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            )}
          </GoogleMap>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
          {t(
            lang,
            'ম্যাপ লোড করতে VITE_GOOGLE_MAPS_API_KEY প্রয়োজন। তবে "আমার GPS ব্যবহার করুন" বাটনে ক্লিক করে লোকেশন সংরক্ষণ করতে পারেন।',
            'Configure VITE_GOOGLE_MAPS_API_KEY to preview the map. You can still use "Use My GPS" to save coordinates.'
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          {hasPin
            ? `${t(lang, 'নির্বাচিত পিন', 'Selected pin')}: ${lat.toFixed(5)}, ${lng.toFixed(5)}`
            : t(lang, 'ম্যাপে ট্যাপ করুন অথবা GPS বাটনে ক্লিক করুন', 'Tap anywhere on map or press GPS')}
        </span>
        {hasPin && (
          <a
            href={getGoogleMapsDirectionsUrl(lat, lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#F85606] font-semibold hover:underline"
          >
            <ExternalLink className="h-3 w-3" />
            {t(lang, 'Google Maps-এ দেখুন', 'Open in Google Maps')}
          </a>
        )}
      </div>
    </div>
  );
};

interface ShopMapProps {
  lang: Language;
  shopName: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
}

export const ShopLocationMap: React.FC<ShopMapProps> = ({
  lang,
  shopName,
  address,
  lat,
  lng,
}) => {
  const [infoOpen, setInfoOpen] = useState(true);
  const hasSavedPin = typeof lat === 'number' && typeof lng === 'number';
  const center = hasSavedPin ? { lat, lng } : MADARIPUR_REGION_CENTER;

  return (
    <div className="space-y-2.5">
      {MAPS_API_KEY ? (
        <div className="h-[250px] w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            defaultCenter={center}
            center={center}
            defaultZoom={hasSavedPin ? 15 : 11}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            style={{ width: '100%', height: '100%' }}
          >
            {hasSavedPin && (
              <>
                <AdvancedMarker position={{ lat, lng }} onClick={() => setInfoOpen(true)}>
                  <Pin background="#F85606" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                </AdvancedMarker>
                {infoOpen && (
                  <InfoWindow position={{ lat, lng }} onCloseClick={() => setInfoOpen(false)}>
                    <div className="text-xs max-w-[200px]">
                      <p className="font-bold text-[#0F172A]">{shopName}</p>
                      {address && <p className="text-slate-600 mt-0.5">{address}</p>}
                    </div>
                  </InfoWindow>
                )}
              </>
            )}
          </GoogleMap>
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
          {t(lang, 'গুগল ম্যাপ কী সেট না থাকায় ম্যাপ প্রিভিউ বন্ধ আছে।', 'Map preview requires Google Maps API key.')}
        </div>
      )}

      {hasSavedPin ? (
        <a
          href={getGoogleMapsDirectionsUrl(lat, lng)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 w-full rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white py-2.5 px-4 text-xs sm:text-sm font-semibold transition-colors"
        >
          <Navigation className="h-4 w-4 text-[#F85606]" />
          {t(lang, 'Google Maps ডিরেকশন নিন', 'Get Google Maps Directions')}
        </a>
      ) : (
        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          {t(
            lang,
            'এই সেলারটি এখনো ম্যাপে সঠিক পিন সংরক্ষণ করেনি — মাদারীপুর এলাকা দেখানো হচ্ছে।',
            'This seller has not pinned its exact street location yet — showing the Madaripur region.'
          )}
        </p>
      )}
    </div>
  );
};

interface DeliveryModalProps {
  lang: Language;
  title: string;
  address: string;
  phone?: string;
  lat: number;
  lng: number;
  onClose: () => void;
}

export const DeliveryMapModal: React.FC<DeliveryModalProps> = ({
  lang,
  title,
  address,
  phone,
  lat,
  lng,
  onClose,
}) => {
  const [infoOpen, setInfoOpen] = useState(true);
  const pos = { lat, lng };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-[#0F172A] text-white">
          <div className="min-w-0">
            <h3 className="text-sm font-bold truncate">{title}</h3>
            <p className="text-xs text-slate-300 truncate">{address}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {MAPS_API_KEY ? (
            <div className="h-[300px] w-full rounded-lg overflow-hidden border border-slate-200">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={ATTRIBUTION_IDS}
                defaultCenter={pos}
                center={pos}
                defaultZoom={16}
                gestureHandling="greedy"
                streetViewControl={false}
                style={{ width: '100%', height: '100%' }}
              >
                <AdvancedMarker position={pos} onClick={() => setInfoOpen(true)}>
                  <Pin background="#F85606" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                </AdvancedMarker>
                {infoOpen && (
                  <InfoWindow position={pos} onCloseClick={() => setInfoOpen(false)}>
                    <div className="text-xs max-w-[200px]">
                      <p className="font-bold text-[#0F172A]">{title}</p>
                      <p className="text-slate-600 mt-0.5">{address}</p>
                      {phone && <p className="text-slate-800 font-semibold mt-0.5">{phone}</p>}
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
              {lat.toFixed(5)}, {lng.toFixed(5)}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-mono tabular-nums">
              {lat.toFixed(6)}, {lng.toFixed(6)}
            </span>
            <a
              href={getGoogleMapsDirectionsUrl(lat, lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white px-4 py-2 text-xs font-bold transition-colors"
            >
              <Navigation className="h-3.5 w-3.5" />
              {t(lang, 'ডিরেকশন নিন (Google Maps)', 'Turn-by-Turn Directions')}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
