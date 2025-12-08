"use client";
import { useEffect, useRef } from "react";

type Location = {
  id: number;
  latitude: number;
  longitude: number;
  timestamp: string;
};

type MapComponentProps = {
  locations: Location[];
};

// Google Maps APIのロード状態をグローバルに管理
let isGoogleMapsLoading = false;
let isGoogleMapsLoaded = false;
const googleMapsLoadCallbacks: Array<() => void> = [];

function checkGoogleMapsLoaded(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.google !== "undefined" &&
    window.google?.maps &&
    typeof window.google.maps.Map === "function"
  );
}

function loadGoogleMaps(callback: () => void) {
  // 既にロード済みかチェック
  if (checkGoogleMapsLoaded()) {
    isGoogleMapsLoaded = true;
    callback();
    return;
  }

  googleMapsLoadCallbacks.push(callback);

  if (isGoogleMapsLoading) {
    return;
  }

  isGoogleMapsLoading = true;

  // 既存のスクリプトをチェック
  const existingScript = document.querySelector(
    'script[src*="maps.googleapis.com/maps/api/js"]'
  ) as HTMLScriptElement;

  if (existingScript) {
    // スクリプトが既に存在する場合、ロード状態を確認
    if (existingScript.dataset.loaded === "true" || checkGoogleMapsLoaded()) {
      isGoogleMapsLoaded = true;
      isGoogleMapsLoading = false;
      googleMapsLoadCallbacks.forEach((cb) => cb());
      googleMapsLoadCallbacks.length = 0;
      return;
    }

    // ロードイベントを待つ
    existingScript.addEventListener("load", () => {
      // 少し待ってから確認（APIが完全に初期化されるまで）
      const checkInterval = setInterval(() => {
        if (checkGoogleMapsLoaded()) {
          clearInterval(checkInterval);
          existingScript.dataset.loaded = "true";
          isGoogleMapsLoaded = true;
          isGoogleMapsLoading = false;
          googleMapsLoadCallbacks.forEach((cb) => cb());
          googleMapsLoadCallbacks.length = 0;
        }
      }, 50);

      // タイムアウト（5秒）
      setTimeout(() => {
        clearInterval(checkInterval);
        if (!isGoogleMapsLoaded) {
          isGoogleMapsLoading = false;
          console.error("Google Maps API failed to load");
        }
      }, 5000);
    });
    return;
  }

  const script = document.createElement("script");
  // mapIdがある場合のみmarkerライブラリを追加
  const hasMapId = !!process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID;
  const libraries = hasMapId ? "&libraries=marker" : "";
  script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&loading=async${libraries}`;
  script.async = true;
  script.defer = true;
  script.onload = () => {
    // APIが完全に初期化されるまで待つ
    const checkInterval = setInterval(() => {
      if (checkGoogleMapsLoaded()) {
        clearInterval(checkInterval);
        script.dataset.loaded = "true";
        isGoogleMapsLoaded = true;
        isGoogleMapsLoading = false;
        googleMapsLoadCallbacks.forEach((cb) => cb());
        googleMapsLoadCallbacks.length = 0;
      }
    }, 50);

    // タイムアウト（5秒）
    setTimeout(() => {
      clearInterval(checkInterval);
      if (!isGoogleMapsLoaded) {
        isGoogleMapsLoading = false;
        console.error("Google Maps API failed to initialize");
      }
    }, 5000);
  };
  script.onerror = () => {
    isGoogleMapsLoading = false;
    console.error("Failed to load Google Maps API");
  };
  document.head.appendChild(script);
}

export default function MapComponent({ locations }: MapComponentProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const markersRef = useRef<Array<google.maps.Marker | google.maps.marker.AdvancedMarkerElement>>([]);
  const infoWindowsRef = useRef<google.maps.InfoWindow[]>([]);

  useEffect(() => {
    if (!mapRef.current || locations.length === 0) {
      return;
    }

    loadGoogleMaps(() => {
      // コールバック内で再度確認
      if (!checkGoogleMapsLoaded()) {
        console.error("Google Maps API is not properly loaded");
        return;
      }
      initializeMap();
    });

    function initializeMap() {
      if (typeof window === "undefined" || !window.google?.maps || typeof window.google.maps.Map !== "function") {
        console.error("Google Maps API not available or not initialized");
        return;
      }
      const google = window.google;

      if (!mapRef.current) {
        console.error("Map container not available");
        return;
      }

      // 地図の中心を計算
      const avgLat =
        locations.reduce((sum, loc) => sum + loc.latitude, 0) / locations.length;
      const avgLng =
        locations.reduce((sum, loc) => sum + loc.longitude, 0) / locations.length;

      // 既存のポリラインとマーカーを削除
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
      markersRef.current.forEach((marker) => {
        if ("setMap" in marker) {
          marker.setMap(null);
        } else {
          marker.map = null;
        }
      });
      markersRef.current = [];
      infoWindowsRef.current.forEach((iw) => iw.close());
      infoWindowsRef.current = [];

      // 地図を初期化または更新
      if (!mapInstanceRef.current) {
        try {
          // mapIdはオプショナル（環境変数で設定可能）
          const mapOptions: google.maps.MapOptions = {
            center: { lat: avgLat, lng: avgLng },
            zoom: 13,
          };
          
          // 環境変数でmapIdが設定されている場合は使用
          const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID;
          if (mapId) {
            mapOptions.mapId = mapId;
          }
          
          mapInstanceRef.current = new google.maps.Map(mapRef.current, mapOptions);

          // 地図が完全に読み込まれるまで待つ
          google.maps.event.addListenerOnce(
            mapInstanceRef.current,
            "idle",
            () => {
              addMapElements();
            }
          );
        } catch (error) {
          console.error("Error creating map:", error);
        }
      } else {
        mapInstanceRef.current.setCenter({ lat: avgLat, lng: avgLng });
        addMapElements();
      }
    }

    function addMapElements() {
      if (typeof window === "undefined" || !window.google?.maps || !mapInstanceRef.current) return;
      const google = window.google;

      const hasMapId = !!process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID;
      const hasAdvancedMarker = hasMapId && google.maps.marker && google.maps.marker.AdvancedMarkerElement;

      // ポリライン用の座標配列を作成
      const path = locations.map((loc) => ({
        lat: loc.latitude,
        lng: loc.longitude,
      }));

      // ポリラインを作成
      try {
        if (mapInstanceRef.current) {
          polylineRef.current = new google.maps.Polyline({
            path: path,
            geodesic: true,
            strokeColor: "#4285F4",
            strokeOpacity: 0.7,
            strokeWeight: 4,
          });
          if (polylineRef.current) {
            polylineRef.current.setMap(mapInstanceRef.current);
          }
        }
      } catch (error) {
        console.error("Error creating polyline:", error);
      }

      // 開始地点のマーカー
      if (locations[0]) {
        try {
          if (hasAdvancedMarker) {
            // AdvancedMarkerElementを使用（mapIdがある場合）
            const startPinElement = new google.maps.marker.PinElement({
              background: "#00FF00",
              borderColor: "#FFFFFF",
              glyphColor: "#FFFFFF",
              scale: 1.2,
            });

            const startMarker = new google.maps.marker.AdvancedMarkerElement({
              map: mapInstanceRef.current,
              position: {
                lat: locations[0].latitude,
                lng: locations[0].longitude,
              },
              title: "開始地点",
              content: startPinElement.element,
            });

            const startInfoWindow = new google.maps.InfoWindow({
              content: `
                <div>
                  <strong>開始地点</strong><br/>
                  ${new Date(locations[0].timestamp).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}
                </div>
              `,
            });

            startMarker.addListener("click", () => {
              infoWindowsRef.current.forEach((iw) => iw.close());
              startInfoWindow.open({
                anchor: startMarker,
                map: mapInstanceRef.current,
              });
            });

            markersRef.current.push(startMarker);
            infoWindowsRef.current.push(startInfoWindow);
          } else {
            // 従来のMarkerを使用（mapIdがない場合）
            const startMarker = new google.maps.Marker({
              position: {
                lat: locations[0].latitude,
                lng: locations[0].longitude,
              },
              map: mapInstanceRef.current,
              title: "開始地点",
              icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: 8,
                fillColor: "#00FF00",
                fillOpacity: 1,
                strokeColor: "#FFFFFF",
                strokeWeight: 2,
              },
            });

            const startInfoWindow = new google.maps.InfoWindow({
              content: `
                <div>
                  <strong>開始地点</strong><br/>
                  ${new Date(locations[0].timestamp).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}
                </div>
              `,
            });

            startMarker.addListener("click", () => {
              infoWindowsRef.current.forEach((iw) => iw.close());
              startInfoWindow.open(mapInstanceRef.current, startMarker);
            });

            markersRef.current.push(startMarker);
            infoWindowsRef.current.push(startInfoWindow);
          }
        } catch (error) {
          console.error("Error creating start marker:", error);
        }
      }

      // 中間地点のマーカー（開始と終了以外）
      // 全ての位置情報にマーカーを表示（ただし、開始と終了は除く）
      for (let i = 1; i < locations.length - 1; i++) {
        try {
          if (hasAdvancedMarker) {
            // AdvancedMarkerElementを使用（mapIdがある場合）
            const waypointPinElement = new google.maps.marker.PinElement({
              background: "#4285F4",
              borderColor: "#FFFFFF",
              glyphColor: "#FFFFFF",
              scale: 0.8,
            });

            const waypointMarker = new google.maps.marker.AdvancedMarkerElement({
              map: mapInstanceRef.current,
              position: {
                lat: locations[i].latitude,
                lng: locations[i].longitude,
              },
              title: `経由地点 ${i}`,
              content: waypointPinElement.element,
            });

            const waypointInfoWindow = new google.maps.InfoWindow({
              content: `
                <div>
                  <strong>経由地点 ${i}</strong><br/>
                  ${new Date(locations[i].timestamp).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}
                </div>
              `,
            });

            waypointMarker.addListener("click", () => {
              infoWindowsRef.current.forEach((iw) => iw.close());
              waypointInfoWindow.open({
                anchor: waypointMarker,
                map: mapInstanceRef.current,
              });
            });

            markersRef.current.push(waypointMarker);
            infoWindowsRef.current.push(waypointInfoWindow);
          } else {
            // 従来のMarkerを使用（mapIdがない場合）
            const waypointMarker = new google.maps.Marker({
              position: {
                lat: locations[i].latitude,
                lng: locations[i].longitude,
              },
              map: mapInstanceRef.current,
              title: `経由地点 ${i}`,
              icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: 6,
                fillColor: "#4285F4",
                fillOpacity: 0.8,
                strokeColor: "#FFFFFF",
                strokeWeight: 2,
              },
            });

            const waypointInfoWindow = new google.maps.InfoWindow({
              content: `
                <div>
                  <strong>経由地点 ${i}</strong><br/>
                  ${new Date(locations[i].timestamp).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}
                </div>
              `,
            });

            waypointMarker.addListener("click", () => {
              infoWindowsRef.current.forEach((iw) => iw.close());
              waypointInfoWindow.open(mapInstanceRef.current, waypointMarker);
            });

            markersRef.current.push(waypointMarker);
            infoWindowsRef.current.push(waypointInfoWindow);
          }
        } catch (error) {
          console.error(`Error creating waypoint marker ${i}:`, error);
        }
      }

      // 終了地点のマーカー
      if (locations[locations.length - 1]) {
        try {
          if (hasAdvancedMarker) {
            // AdvancedMarkerElementを使用（mapIdがある場合）
            const endPinElement = new google.maps.marker.PinElement({
              background: "#FF0000",
              borderColor: "#FFFFFF",
              glyphColor: "#FFFFFF",
              scale: 1.2,
            });

            const endMarker = new google.maps.marker.AdvancedMarkerElement({
              map: mapInstanceRef.current,
              position: {
                lat: locations[locations.length - 1].latitude,
                lng: locations[locations.length - 1].longitude,
              },
              title: "終了地点",
              content: endPinElement.element,
            });

            const endInfoWindow = new google.maps.InfoWindow({
              content: `
                <div>
                  <strong>終了地点</strong><br/>
                  ${new Date(
                    locations[locations.length - 1].timestamp
                  ).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}
                </div>
              `,
            });

            endMarker.addListener("click", () => {
              infoWindowsRef.current.forEach((iw) => iw.close());
              endInfoWindow.open({
                anchor: endMarker,
                map: mapInstanceRef.current,
              });
            });

            markersRef.current.push(endMarker);
            infoWindowsRef.current.push(endInfoWindow);
          } else {
            // 従来のMarkerを使用（mapIdがない場合）
            const endMarker = new google.maps.Marker({
              position: {
                lat: locations[locations.length - 1].latitude,
                lng: locations[locations.length - 1].longitude,
              },
              map: mapInstanceRef.current,
              title: "終了地点",
              icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: 8,
                fillColor: "#FF0000",
                fillOpacity: 1,
                strokeColor: "#FFFFFF",
                strokeWeight: 2,
              },
            });

            const endInfoWindow = new google.maps.InfoWindow({
              content: `
                <div>
                  <strong>終了地点</strong><br/>
                  ${new Date(
                    locations[locations.length - 1].timestamp
                  ).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}
                </div>
              `,
            });

            endMarker.addListener("click", () => {
              infoWindowsRef.current.forEach((iw) => iw.close());
              endInfoWindow.open(mapInstanceRef.current, endMarker);
            });

            markersRef.current.push(endMarker);
            infoWindowsRef.current.push(endInfoWindow);
          }
        } catch (error) {
          console.error("Error creating end marker:", error);
        }
      }
    }

    // クリーンアップ
    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
      markersRef.current.forEach((marker) => {
        if ("setMap" in marker) {
          marker.setMap(null);
        } else {
          marker.map = null;
        }
      });
      markersRef.current = [];
      infoWindowsRef.current.forEach((iw) => iw.close());
      infoWindowsRef.current = [];
    };
  }, [locations]);

  return <div ref={mapRef} style={{ width: "100%", height: "100%" }} />;
}
