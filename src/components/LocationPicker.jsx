import React, { useState, useEffect, useRef } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import { IconNavigation, IconCheck, IconExternalLink } from './Icons';
import { getYandexRouteUrl, getGoogleRouteUrl } from '../utils/geo';

const GOOGLE_MAPS_API_KEY =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_MAPS_API_KEY
    ? String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY).trim()
    : '';

let googleMapsLoaderPromise = null;

function loadGoogleMapsScript(apiKey) {
  if (!apiKey || typeof window === 'undefined') return Promise.resolve(null);
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (googleMapsLoaderPromise) return googleMapsLoaderPromise;

  googleMapsLoaderPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-qurtop-gmaps="1"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google?.maps || null));
      existing.addEventListener('error', reject);
      return;
    }
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
    script.async = true;
    script.defer = true;
    script.dataset.qurtopGmaps = '1';
    script.onload = () => resolve(window.google?.maps || null);
    script.onerror = (err) => {
      googleMapsLoaderPromise = null;
      reject(err);
    };
    document.head.appendChild(script);
  });

  return googleMapsLoaderPromise;
}

export default function LocationPicker({ location, onLocationChange, onAddressFound, autoDetect = true }) {
  const [loading, setLoading] = useState(false);
  const [geoError, setGeoError] = useState(null);
  const [needsPermissionSettings, setNeedsPermissionSettings] = useState(false);
  const [needsGpsEnable, setNeedsGpsEnable] = useState(false);
  const [resolvedAddress, setResolvedAddress] = useState('');
  const [manualMode, setManualMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [googleMapReady, setGoogleMapReady] = useState(false);

  const autoAttemptedRef = useRef(false);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerInstanceRef = useRef(null);

  const isNativeAndroid = typeof window !== 'undefined' && Boolean(window.AndroidNative);
  const isNativeCapacitor = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());

  // Reverse geocoding: mamlakat, shahar, tuman va ko'chani aniqlash
  const fetchAddressName = async (lat, lng) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return '';
    }
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=uz,ru,en`,
        { headers: { 'User-Agent': 'OftobQurtApp/1.0' } }
      );
      if (res.ok) {
        const data = await res.json();
        const displayName = data.display_name || '';
        const addr = data.address || {};
        const shortAddr = [
          addr.country,
          addr.state || addr.region,
          addr.city || addr.town || addr.village,
          addr.city_district || addr.district || addr.suburb || addr.quarter,
          addr.road || addr.street,
        ]
          .filter(Boolean)
          .join(', ') || displayName;

        setResolvedAddress(shortAddr);
        if (onAddressFound && shortAddr) {
          onAddressFound(shortAddr);
        }
        return shortAddr;
      }
    } catch (e) {
      console.warn('Reverse geocode warning:', e);
    }
    return '';
  };

  // Qidiruv orqali manzil topish (Forward Geocoding)
  const handleSearchAddress = async () => {
    if (!searchQuery.trim()) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setGeoError("Internet aloqasi mavjud emas.");
      return;
    }
    setSearching(true);
    setGeoError(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery.trim())}&format=json&limit=1&accept-language=uz,ru,en`,
        { headers: { 'User-Agent': 'OftobQurtApp/1.0' } }
      );
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          const item = data[0];
          const newLat = Number(parseFloat(item.lat).toFixed(6));
          const newLng = Number(parseFloat(item.lon).toFixed(6));
          setResolvedAddress(item.display_name);
          if (onAddressFound) onAddressFound(item.display_name);

          onLocationChange({
            lat: newLat,
            lng: newLng,
            accuracy: 50,
            addressText: item.display_name,
            source: 'Qidiruv orqali belgilandi',
            timestamp: new Date().toISOString(),
          });
          setManualMode(false);
          setSearching(false);
          return;
        }
      }
      setGeoError("Joylashuv aniqlanmadi. Shahar yoki ko'cha nomini aniqroq yozib ko'ring.");
    } catch {
      setGeoError("Internet aloqasi mavjud emas.");
    }
    setSearching(false);
  };

  // ─── HAQIQIY GPS JOYLASHUVNI ANIQLASH ───────────────────────────────────
  const handleGetCurrentLocation = async () => {
    setLoading(true);
    setGeoError(null);
    setNeedsPermissionSettings(false);
    setNeedsGpsEnable(false);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setGeoError("Internet aloqasi mavjud emas.");
      setLoading(false);
      return;
    }

    // 1. Android APK da telefon GPS moduli yoqilganligini tekshirish
    try {
      if (isNativeAndroid && typeof window.AndroidNative.isLocationEnabled === 'function') {
        const gpsOn = window.AndroidNative.isLocationEnabled();
        if (!gpsOn) {
          setNeedsGpsEnable(true);
          setGeoError("Telefon GPS xizmati o'chirilgan.");
          setLoading(false);
          return;
        }
      }
    } catch {
      // ignore bridge error
    }

    // 2. Native Android/iOS runtime ruxsatnomasini tekshirish / so'rash
    if (isNativeCapacitor || isNativeAndroid) {
      try {
        const checked = await Geolocation.checkPermissions();
        if (checked?.location !== 'granted' && checked?.coarseLocation !== 'granted') {
          const requested = await Geolocation.requestPermissions();
          if (requested?.location === 'denied' && requested?.coarseLocation === 'denied') {
            if (isNativeAndroid) setNeedsPermissionSettings(true);
            setGeoError("GPS ruxsati berilmagan.");
            setLoading(false);
            return;
          }
        }
      } catch {
        if (isNativeAndroid && typeof window.AndroidNative.hasLocationPermission === 'function' && !window.AndroidNative.hasLocationPermission()) {
          setNeedsPermissionSettings(true);
          setGeoError("GPS ruxsati berilmagan.");
          setLoading(false);
          return;
        }
      }
    }

    let lat = null;
    let lng = null;
    let accuracy = null;
    let lastErr = null;

    // 3. navigator.geolocation.getCurrentPosition() (High Accuracy, hech qanday keshsiz)
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      try {
        const webPos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
          });
        });
        if (webPos?.coords) {
          lat = webPos.coords.latitude;
          lng = webPos.coords.longitude;
          accuracy = webPos.coords.accuracy;
        }
      } catch (err) {
        lastErr = err;
      }
    }

    // 4. Native Android/iOS Capacitor fallback (faqat High Accuracy)
    if ((lat === null || lng === null) && (isNativeCapacitor || isNativeAndroid)) {
      try {
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        });
        if (pos?.coords) {
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
          accuracy = pos.coords.accuracy;
        }
      } catch (capErr) {
        lastErr = capErr;
      }
    }

    if (lat === null || lng === null) {
      if (lastErr?.code === 1 || String(lastErr?.message || '').toLowerCase().includes('permission')) {
        setNeedsPermissionSettings(true);
        setGeoError("GPS ruxsati berilmagan.");
      } else if (lastErr?.code === 2 || String(lastErr?.message || '').toLowerCase().includes('disabled')) {
        setNeedsGpsEnable(true);
        setGeoError("Telefon GPS xizmati o'chirilgan.");
      } else {
        setGeoError("Joylashuv aniqlanmadi.");
      }
      setLoading(false);
      return;
    }

    const fixedLat = Number(lat.toFixed(6));
    const fixedLng = Number(lng.toFixed(6));
    const fixedAcc = accuracy ? Math.round(accuracy) : null;

    // Web/desktop da provayder IP orqali taxminiy joylashuv (>5 km) bo'lsa, haqiqiy GPS sifatida qabul qilmaymiz
    if (fixedAcc && fixedAcc > 5000 && !isNativeCapacitor && !isNativeAndroid) {
      setGeoError("Joylashuv aniqlanmadi. Qurilmada aniq GPS yo'q yoki ruxsat cheklangan.");
      setManualMode(true);
      setLoading(false);
      return;
    }

    const humanAddress = await fetchAddressName(fixedLat, fixedLng);

    onLocationChange({
      lat: fixedLat,
      lng: fixedLng,
      accuracy: fixedAcc,
      addressText: humanAddress || '',
      source: 'GPS Jonli Lokatsiya',
      timestamp: new Date().toISOString(),
    });
    setManualMode(false);
    setLoading(false);
  };

  useEffect(() => {
    if (!autoDetect || autoAttemptedRef.current) return;
    if (location?.lat && location?.lng) return;
    autoAttemptedRef.current = true;
    handleGetCurrentLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDetect]);

  const isLocated = Boolean(location?.lat && location?.lng);
  const lat = isLocated ? Number(location.lat) : null;
  const lng = isLocated ? Number(location.lng) : null;

  // Google Maps JavaScript API: mavjud xarita va markerni yangilash (takroriy marker yaratmasdan)
  useEffect(() => {
    if (!GOOGLE_MAPS_API_KEY || !isLocated || !mapContainerRef.current) return;
    let cancelled = false;

    loadGoogleMapsScript(GOOGLE_MAPS_API_KEY)
      .then((maps) => {
        if (cancelled || !maps || !mapContainerRef.current) return;
        const center = { lat, lng };

        if (!mapInstanceRef.current) {
          mapInstanceRef.current = new maps.Map(mapContainerRef.current, {
            center,
            zoom: 16,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
          });
        } else {
          mapInstanceRef.current.setCenter(center);
          mapInstanceRef.current.setZoom(16);
        }

        if (!markerInstanceRef.current) {
          markerInstanceRef.current = new maps.Marker({
            position: center,
            map: mapInstanceRef.current,
            title: resolvedAddress || location?.addressText || "Do'kon joylashuvi",
          });
        } else {
          markerInstanceRef.current.setPosition(center);
        }

        setGoogleMapReady(true);
      })
      .catch(() => {
        if (!cancelled) setGoogleMapReady(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isLocated, lat, lng, resolvedAddress, location?.addressText]);

  const mapEmbedUrl = isLocated
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.005}%2C${lat - 0.003}%2C${lng + 0.005}%2C${lat + 0.003}&layer=mapnik&marker=${lat}%2C${lng}`
    : '';

  return (
    <div
      className="location-picker-card"
      style={{
        background: '#0a0f1d',
        border: '1.5px solid #1e293b',
        borderRadius: '16px',
        padding: '16px',
        marginTop: '12px',
      }}
    >
      <div
        className="location-header"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '10px',
        }}
      >
        <div className="location-title-row" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '22px' }}>📍</span>
          <div>
            <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#f8fafc' }}>
              Do'koningiz GPS Joylashuvi
            </h4>
            <p style={{ margin: 0, fontSize: '11px', color: '#64748b' }}>
              Diller to'g'ri eshigingiz oldiga yetkazib borishi uchun
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleGetCurrentLocation}
            disabled={loading}
            style={{
              background: isLocated
                ? 'linear-gradient(135deg, #059669 0%, #10b981 100%)'
                : 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
              color: '#fff',
              border: 'none',
              borderRadius: '10px',
              padding: '9px 15px',
              fontSize: '12px',
              fontWeight: '800',
              cursor: loading ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 14px rgba(37, 99, 235, 0.35)',
              transition: 'all 0.2s',
            }}
          >
            <IconNavigation size={14} className={loading ? 'spin-icon' : ''} />
            {loading ? 'GPS Aniqlanmoqda...' : '🔄 Lokatsiyani qayta aniqlash'}
          </button>

          <button
            type="button"
            onClick={() => setManualMode(!manualMode)}
            style={{
              background: '#1e293b',
              color: '#38bdf8',
              border: '1px solid #38bdf850',
              borderRadius: '10px',
              padding: '8px 12px',
              fontSize: '11px',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            {manualMode ? '✖ Qidiruvni yopish' : '🔍 Qidirish'}
          </button>
        </div>
      </div>

      {/* Qo'lda qidirish qismi */}
      {manualMode && (
        <div
          style={{
            background: '#0f172a',
            padding: '12px',
            borderRadius: '10px',
            border: '1px solid #334155',
            marginBottom: '10px',
            display: 'flex',
            gap: '8px',
          }}
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearchAddress()}
            placeholder="Do'kon manzili yoki shaharni yozing..."
            style={{
              flex: 1,
              padding: '8px 12px',
              background: '#020617',
              border: '1px solid #334155',
              borderRadius: '8px',
              color: '#fff',
              fontSize: '13px',
              outline: 'none',
            }}
          />
          <button
            type="button"
            onClick={handleSearchAddress}
            disabled={searching}
            style={{
              background: '#0284c7',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              padding: '8px 14px',
              fontSize: '12px',
              fontWeight: '700',
              cursor: searching ? 'wait' : 'pointer',
            }}
          >
            {searching ? '...' : 'Topish'}
          </button>
        </div>
      )}

      {geoError && (
        <div
          style={{
            background: '#450a0a',
            color: '#fca5a5',
            padding: '12px 14px',
            borderRadius: '10px',
            fontSize: '12px',
            border: '1px solid #ef444480',
            marginBottom: '10px',
            lineHeight: '1.5',
          }}
        >
          <div style={{ fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
            <span>⚠️</span> {geoError}
          </div>
          {isNativeAndroid && (needsGpsEnable || needsPermissionSettings) && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
              {needsGpsEnable && (
                <button
                  type="button"
                  onClick={() => window.AndroidNative.openLocationSettings()}
                  style={{
                    background: '#2563eb',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: 'pointer',
                  }}
                >
                  📍 Telefon GPS ni Yoqish
                </button>
              )}
              {needsPermissionSettings && (
                <button
                  type="button"
                  onClick={() => window.AndroidNative.openAppSettings()}
                  style={{
                    background: '#d97706',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: 'pointer',
                  }}
                >
                  ⚙️ Parametrdan Ruxsat Berish
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {isLocated ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div
            style={{
              background: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: '10px',
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            {(resolvedAddress || location?.addressText) && (
              <div style={{ fontSize: '13px', color: '#38bdf8', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>🏢</span>
                <span>
                  Aniq Manzil: <strong>{resolvedAddress || location.addressText}</strong>
                </span>
              </div>
            )}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '12px', color: '#94a3b8' }}>
              <span>
                🌐 Kenglik: <strong style={{ color: '#f1f5f9' }}>{lat}</strong>
              </span>
              <span>•</span>
              <span>
                Uzunlik: <strong style={{ color: '#f1f5f9' }}>{lng}</strong>
              </span>
              {location.accuracy && (
                <>
                  <span>•</span>
                  <span style={{ color: '#34d399' }}>
                    🎯 Aniqlik: ±{location.accuracy >= 1000 ? `${(location.accuracy / 1000).toFixed(2)} km` : `${location.accuracy} m`}
                  </span>
                </>
              )}
            </div>
          </div>

          <div style={{ position: 'relative', borderRadius: '10px', overflow: 'hidden', border: '1px solid #334155' }}>
            {GOOGLE_MAPS_API_KEY ? (
              <div ref={mapContainerRef} style={{ width: '100%', height: '180px', display: googleMapReady ? 'block' : 'none' }} />
            ) : null}
            {(!GOOGLE_MAPS_API_KEY || !googleMapReady) && (
              <iframe
                title="Do'kon xaritada"
                width="100%"
                height="160"
                frameBorder="0"
                scrolling="no"
                marginHeight="0"
                marginWidth="0"
                src={mapEmbedUrl}
                style={{ display: 'block', border: 'none' }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                top: '8px',
                right: '8px',
                background: 'rgba(6, 95, 70, 0.9)',
                color: '#a7f3d0',
                padding: '4px 10px',
                borderRadius: '99px',
                fontSize: '11px',
                fontWeight: '800',
                backdropFilter: 'blur(4px)',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <IconCheck size={12} /> GPS Belgilandi
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <a
              href={getYandexRouteUrl(lat, lng)}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                background: '#1a1a2e',
                color: '#a78bfa',
                border: '1px solid #a78bfa40',
                borderRadius: '8px',
                padding: '6px 12px',
                fontSize: '11px',
                fontWeight: '700',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              🧭 Yo'nalish (Yandex) <IconExternalLink size={12} />
            </a>
            <a
              href={getGoogleRouteUrl(lat, lng)}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                background: '#1a2e1a',
                color: '#4ade80',
                border: '1px solid #4ade8040',
                borderRadius: '8px',
                padding: '6px 12px',
                fontSize: '11px',
                fontWeight: '700',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              🧭 Yo'nalish (Google) <IconExternalLink size={12} />
            </a>
          </div>
        </div>
      ) : (
        <div
          onClick={handleGetCurrentLocation}
          style={{
            border: '1.5px dashed #334155',
            borderRadius: '10px',
            padding: '16px',
            textAlign: 'center',
            cursor: 'pointer',
            background: '#020617',
            transition: 'border-color 0.2s',
          }}
        >
          <div style={{ fontSize: '24px', marginBottom: '4px' }}>📡</div>
          <div style={{ fontSize: '13px', fontWeight: '700', color: '#cbd5e1' }}>
            "Lokatsiyani qayta aniqlash" tugmasini bosing
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
            Telefoningiz haqiqiy GPS moduli orqali turgan joyingiz aniq belgilanadi.
          </div>
        </div>
      )}
    </div>
  );
}
