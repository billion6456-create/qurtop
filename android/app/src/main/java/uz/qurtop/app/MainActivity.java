package uz.qurtop.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {
    private ActivityResultLauncher<String[]> locationPermissionLauncher;
    private GeolocationPermissions.Callback pendingGeoCallback;
    private String pendingGeoOrigin;
    private boolean chromeClientConfigured = false;

    private boolean hasLocationPermission() {
        boolean fine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION)
            == PackageManager.PERMISSION_GRANTED;
        boolean coarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION)
            == PackageManager.PERMISSION_GRANTED;
        return fine || coarse;
    }

    private boolean isTrustedOrigin(String origin) {
        if (origin == null || origin.trim().isEmpty()) return false;
        try {
            Uri uri = Uri.parse(origin);
            String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
            String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";

            if ("https".equals(scheme) && "qurtop.onrender.com".equals(host)) {
                return true;
            }
            if (("https".equals(scheme) || "http".equals(scheme) || "capacitor".equals(scheme) || "ionic".equals(scheme))
                && ("localhost".equals(host) || "127.0.0.1".equals(host))) {
                return true;
            }
        } catch (Exception ignored) {}
        return false;
    }

    public class NativeBridge {
        @JavascriptInterface
        public void openAppSettings() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                    intent.setData(Uri.fromParts("package", getPackageName(), null));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception e) {
                    e.printStackTrace();
                }
            });
        }

        @JavascriptInterface
        public void openLocationSettings() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception e) {
                    openAppSettings();
                }
            });
        }

        @JavascriptInterface
        public boolean isLocationEnabled() {
            try {
                LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
                if (lm == null) return false;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    return lm.isLocationEnabled();
                }
                return lm.isProviderEnabled(LocationManager.GPS_PROVIDER)
                    || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean hasLocationPermission() {
            return MainActivity.this.hasLocationPermission();
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        locationPermissionLauncher = registerForActivityResult(
            new ActivityResultContracts.RequestMultiplePermissions(),
            permissions -> {
                boolean granted = Boolean.TRUE.equals(permissions.get(Manifest.permission.ACCESS_FINE_LOCATION))
                    || Boolean.TRUE.equals(permissions.get(Manifest.permission.ACCESS_COARSE_LOCATION))
                    || hasLocationPermission();

                if (pendingGeoCallback != null && pendingGeoOrigin != null) {
                    pendingGeoCallback.invoke(pendingGeoOrigin, granted && isTrustedOrigin(pendingGeoOrigin), false);
                    pendingGeoCallback = null;
                    pendingGeoOrigin = null;
                }
            }
        );

        super.onCreate(savedInstanceState);

        if (!hasLocationPermission()) {
            locationPermissionLauncher.launch(new String[] {
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION
            });
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        try {
            if (this.bridge != null && this.bridge.getWebView() != null && !chromeClientConfigured) {
                chromeClientConfigured = true;
                WebSettings settings = this.bridge.getWebView().getSettings();
                settings.setJavaScriptEnabled(true);
                settings.setDomStorageEnabled(true);
                settings.setGeolocationEnabled(true);

                this.bridge.getWebView().addJavascriptInterface(new NativeBridge(), "AndroidNative");
                this.bridge.getWebView().setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
                    @Override
                    public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                        if (!isTrustedOrigin(origin)) {
                            callback.invoke(origin, false, false);
                            return;
                        }
                        if (hasLocationPermission()) {
                            callback.invoke(origin, true, false);
                        } else {
                            pendingGeoCallback = callback;
                            pendingGeoOrigin = origin;
                            locationPermissionLauncher.launch(new String[] {
                                Manifest.permission.ACCESS_FINE_LOCATION,
                                Manifest.permission.ACCESS_COARSE_LOCATION
                            });
                        }
                    }
                });
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
