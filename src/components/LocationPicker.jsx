import React, { useState } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import { IconMapPin, IconNavigation, IconCheck, IconExternalLink } from './Icons';

export default function LocationPicker({ location, onLocationChange, onAddressFound }) {
  const [loading, setLoading] = useState(false);
  const [geoError, setGeoError] = useState(null);
  const [resolvedAddress, setResolvedAddress] = useState('');
  const [manualMode, setManualMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);

  // Aniq manzil matnini topish (Reverse Geocoding)
  const fetchAddressName = async (lat, lng) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=uz,ru,en`,
        { headers: { 'User-Agent': 'QurtopMobileApp/1.0' } }
      );
      if (res.ok) {
        const data = await res.json();
        const displayName = data.display_name || '';
        const addr = data.address || {};
        const shortAddr = [
          addr.road || addr.street,
          addr.suburb || addr.quarter || addr.neighbourhood,
          addr.city_district || addr.district || addr.city,
          addr.state
        ].filter(Boolean).join(', ') || displayName;

        setResolvedAddress(shortAddr);
        if (onAddressFound && shortAddr) {
          onAddressFound(shortAddr);
        }
        return shortAddr;
      }
    } catch (e) {
      console.warn("Reverse geocode warning:", e);
    }
    return '';
  };

  // Qidiruv orqali manzil topish (Forward Geocoding)
  const handleSearchAddress = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setGeoError(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery.trim() + ", Uzbekistan")}&format=json&limit=1&accept-language=uz,ru`,
        { headers: { 'User-Agent': 'QurtopMobileApp/1.0' } }
      );
      if (res.ok) {
        const data = await res.json();
        if (data && data.length > 0) {
          const item = data[0];
          const newLat = Number(parseFloat(item.lat).toFixed(5));
          const newLng = Number(parseFloat(item.lon).toFixed(5));
          setResolvedAddress(item.display_name);
          if (onAddressFound) onAddressFound(item.display_name);

          onLocationChange({
            lat: newLat,
            lng: newLng,
            accuracy: 50,
            addressText: item.display_name,
            source: "Qidiruv orqali belgilandi",
            timestamp: new Date().toISOString()
          });
          setManualMode(false);
          setSearching(false);
          return;
        }
      }
      setGeoError("Manzil topilmadi. Shahar yoki ko'cha nomini aniqroq yozib ko'ring.");
    } catch (err) {
      setGeoError("Qidiruvda xatolik yuz berdi. Internetni tekshiring.");
    }
    setSearching(false);
  };

  // ─── GPS JOYLASHUVNI ANIQLASH (3 BOSQICHLI ISHONCHLI TIZIM) ───────────────
  const handleGetCurrentLocation = async () => {
    setLoading(true);
    setGeoError(null);

    let lat = null;
    let lng = null;
    let accuracy = null;

    // 0. Android tizimidan rasmiy ruxsatnoma so'rash
    try {
      await Geolocation.requestPermissions();
    } catch (permErr) {
      console.warn("Capacitor requestPermissions error/ignored:", permErr);
    }

    // 1-BOSQICH: Capacitor Native - High Accuracy (GPS Sun'iy yo'ldosh)
    try {
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 9000,
        maximumAge: 15000
      });
      if (pos && pos.coords) {
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
        accuracy = pos.coords.accuracy;
      }
    } catch (highErr) {
      console.warn("High accuracy failed, attempting normal accuracy (WiFi/Cell):", highErr);

      // 2-BOSQICH: Capacitor Native - Normal Accuracy (Tarmoq / Wi-Fi / Cell tower - Bino ichida tezkor)
      try {
        const pos2 = await Geolocation.getCurrentPosition({
          enableHighAccuracy: false,
          timeout: 9000,
          maximumAge: 60000
        });
        if (pos2 && pos2.coords) {
          lat = pos2.coords.latitude;
          lng = pos2.coords.longitude;
          accuracy = pos2.coords.accuracy;
        }
      } catch (normalErr) {
        console.warn("Normal accuracy Capacitor failed, attempting Web navigator:", normalErr);

        // 3-BOSQICH: Web navigator.geolocation fallback
        if (typeof navigator !== 'undefined' && navigator.geolocation) {
          try {
            const webPos = await new Promise((resolve, reject) => {
              navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: false,
                timeout: 8000,
                maximumAge: 60000
              });
            });
            if (webPos && webPos.coords) {
              lat = webPos.coords.latitude;
              lng = webPos.coords.longitude;
              accuracy = webPos.coords.accuracy;
            }
          } catch (webErr) {
            console.warn("Web geolocation failed:", webErr);
            // Xato xabari
            let msg = "GPS lokatsiyani aniqlab bo'lmadi.";
            if (webErr.code === 1) {
              msg = "Joylashuvga ruxsat berilmadi. Iltimos, telefoningiz sozlamalaridan Oftob Qurt ilovasiga GPS ruxsatini bering va 'Joylashuv'ni yoqing.";
            } else if (webErr.code === 2) {
              msg = "GPS moduli o'chiq. Iltimos, telefoningizning 'Joylashuv' (Location) xizmatini yoqing.";
            } else if (webErr.code === 3) {
              msg = "Joylashuvni aniqlash vaqti tugadi. Iltimos, Internet va GPS yoqilganini tekshirib qayta bosing.";
            }
            setGeoError(msg);
            setLoading(false);
            setManualMode(true);
            return;
          }
        } else {
          setGeoError("Qurilmangizda GPS xizmati topilmadi. Iltimos, quyidagi qidiruv orqali manzilni kiriting.");
          setLoading(false);
          setManualMode(true);
          return;
        }
      }
    }

    if (lat && lng) {
      const fixedLat = Number(lat.toFixed(5));
      const fixedLng = Number(lng.toFixed(5));
      const fixedAcc = accuracy ? Math.round(accuracy) : null;

      // Reverse geocoding orqali ko'cha va tuman nomini aniqlash
      const humanAddress = await fetchAddressName(fixedLat, fixedLng);

      onLocationChange({
        lat: fixedLat,
        lng: fixedLng,
        accuracy: fixedAcc,
        addressText: humanAddress || '',
        source: "GPS Jonli Lokatsiya",
        timestamp: new Date().toISOString()
      });
      setManualMode(false);
    }

    setLoading(false);
  };

  // Toshkent koordinatasi default
  const lat = location?.lat || 41.31108;
  const lng = location?.lng || 69.24056;
  const isLocated = Boolean(location?.lat && location?.lng);

  const mapEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.005}%2C${lat - 0.003}%2C${lng + 0.005}%2C${lat + 0.003}&layer=mapnik&marker=${lat}%2C${lng}`;

  return (
    <div className="location-picker-card" style={{
      background: '#0a0f1d',
      border: '1.5px solid #1e293b',
      borderRadius: '16px',
      padding: '16px',
      marginTop: '12px'
    }}>
      <div className="location-header" style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '10px',
        marginBottom: '10px'
      }}>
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
              background: isLocated ? 'linear-gradient(135deg, #059669 0%, #10b981 100%)' : 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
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
              transition: 'all 0.2s'
            }}
          >
            <IconNavigation size={14} className={loading ? 'spin-icon' : ''} />
            {loading ? "GPS Aniqlanmoqda..." : isLocated ? "🔄 Joylashuvni Yangilash" : "📍 Joylashuvni Aniqlash (GPS)"}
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
              cursor: 'pointer'
            }}
          >
            {manualMode ? "✖ Qidiruvni yopish" : "🔍 Qidirish"}
          </button>
        </div>
      </div>

      {/* Qo'lda qidirish qismi */}
      {manualMode && (
        <div style={{
          background: '#0f172a',
          padding: '12px',
          borderRadius: '10px',
          border: '1px solid #334155',
          marginBottom: '10px',
          display: 'flex',
          gap: '8px'
        }}>
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSearchAddress()}
            placeholder="Do'kon manzili yoki mo'ljalni yozing..."
            style={{
              flex: 1,
              padding: '8px 12px',
              background: '#020617',
              border: '1px solid #334155',
              borderRadius: '8px',
              color: '#fff',
              fontSize: '13px',
              outline: 'none'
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
              cursor: searching ? 'wait' : 'pointer'
            }}
          >
            {searching ? "..." : "Topish"}
          </button>
        </div>
      )}

      {geoError && (
        <div style={{
          background: '#450a0a',
          color: '#fca5a5',
          padding: '12px 14px',
          borderRadius: '10px',
          fontSize: '12px',
          border: '1px solid #ef444480',
          marginBottom: '10px',
          lineHeight: '1.5'
        }}>
          <div style={{ fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
            <span>⚠️</span> Joylashuv Ruxsatnomasi Eslatmasi:
          </div>
          <div>{geoError}</div>
          <div style={{ marginTop: '6px', fontSize: '11px', color: '#cbd5e1' }}>
            💡 <strong>Maslahat:</strong> Telefoningiz ekranini tepasidan tushirib <strong>"Joylashuv" (GPS)</strong> tugmasini yoqing va qayta "Joylashuvni Aniqlash" tugmasini bosing.
          </div>
        </div>
      )}

      {isLocated ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {/* Aniq manzil va koordinatalar */}
          <div style={{
            background: '#0f172a',
            border: '1px solid #1e293b',
            borderRadius: '10px',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px'
          }}>
            {(resolvedAddress || location?.addressText) && (
              <div style={{ fontSize: '13px', color: '#38bdf8', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>🏢</span>
                <span>Aniq Manzil: <strong>{resolvedAddress || location.addressText}</strong></span>
              </div>
            )}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '12px', color: '#94a3b8' }}>
              <span>🌐 Kenglik: <strong style={{ color: '#f1f5f9' }}>{lat}</strong></span>
              <span>•</span>
              <span>Uzunlik: <strong style={{ color: '#f1f5f9' }}>{lng}</strong></span>
              {location.accuracy && (
                <>
                  <span>•</span>
                  <span style={{ color: '#34d399' }}>🎯 Aniqlik: ±{location.accuracy}m</span>
                </>
              )}
            </div>
          </div>

          {/* Xarita ko'rinishi */}
          <div style={{ position: 'relative', borderRadius: '10px', overflow: 'hidden', border: '1px solid #334155' }}>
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
            <div style={{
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
              gap: '4px'
            }}>
              <IconCheck size={12} /> GPS Belgilandi
            </div>
          </div>

          {/* Tashqi navigator tugmalari */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <a
              href={`https://yandex.com/maps/?pt=${lng},${lat}&z=17&l=map`}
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
                gap: '4px'
              }}
            >
              Yandex Xarita <IconExternalLink size={12} />
            </a>
            <a
              href={`https://www.google.com/maps?q=${lat},${lng}`}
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
                gap: '4px'
              }}
            >
              Google Xarita <IconExternalLink size={12} />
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
            transition: 'border-color 0.2s'
          }}
        >
          <div style={{ fontSize: '24px', marginBottom: '4px' }}>📡</div>
          <div style={{ fontSize: '13px', fontWeight: '700', color: '#cbd5e1' }}>
            "Joylashuvni Aniqlash (GPS)" tugmasini bosing
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
            Telefoningiz GPS va Interneti orqali do'kon manzili aniq belgilanadi va dillerga uzatiladi.
          </div>
        </div>
      )}
    </div>
  );
}
