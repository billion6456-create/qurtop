import { Geolocation } from '@capacitor/geolocation';

/**
 * Ikki koordinata orasidagi to'g'ri chiziqli masofani kilometrda (km) hisoblash (Haversine).
 */
export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  const aLat = Number(lat1);
  const aLng = Number(lng1);
  const bLat = Number(lat2);
  const bLng = Number(lng2);
  if (![aLat, aLng, bLat, bLng].every(Number.isFinite)) return null;

  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const a =
    sinDLat * sinDLat +
    Math.cos((aLat * Math.PI) / 180) *
      Math.cos((bLat * Math.PI) / 180) *
      sinDLng *
      sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceKm(km) {
  if (km === null || km === undefined || !Number.isFinite(km)) return '';
  if (km < 1) return `${km.toFixed(2)} km`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km * 10) / 10} km`;
}

export function getYandexRouteUrl(lat, lng, fromLat, fromLng) {
  if (Number.isFinite(Number(fromLat)) && Number.isFinite(Number(fromLng))) {
    return `https://yandex.uz/maps/?rtext=${fromLat},${fromLng}~${lat},${lng}&rtt=auto`;
  }
  return `https://yandex.uz/maps/?rtext=~${lat},${lng}&rtt=auto`;
}

export function getGoogleRouteUrl(lat, lng, fromLat, fromLng) {
  if (Number.isFinite(Number(fromLat)) && Number.isFinite(Number(fromLng))) {
    return `https://www.google.com/maps/dir/?api=1&origin=${fromLat},${fromLng}&destination=${lat},${lng}&travelmode=driving`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}

/**
 * Haydovchi / Admin / Mijozning joriy haqiqiy GPS joylashuvini olish.
 * Hech qachon Toshkent yoki soxta koordinata qaytarmaydi.
 */
export async function getCurrentGpsPosition() {
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const webPos = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        });
      });
      if (webPos?.coords?.latitude && webPos?.coords?.longitude) {
        const acc = webPos.coords.accuracy ? Math.round(webPos.coords.accuracy) : null;
        if (!acc || acc <= 5000) {
          return {
            lat: Number(webPos.coords.latitude.toFixed(6)),
            lng: Number(webPos.coords.longitude.toFixed(6)),
            accuracy: acc,
          };
        }
      }
    } catch {
      // Capacitor native fallback
    }
  }

  try {
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
    if (pos?.coords?.latitude && pos?.coords?.longitude) {
      return {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
        accuracy: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null,
      };
    }
  } catch {
    return null;
  }

  return null;
}
