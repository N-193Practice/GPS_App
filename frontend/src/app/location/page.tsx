"use client";
import { useEffect, useRef } from "react";

export default function LocationPage() {
  const mapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}`;
    script.async = true;
    script.onload = () => {
      const g = (window as unknown as { google: typeof google }).google;

      new g.maps.Map(mapRef.current!, {
        center: { lat: 35.681236, lng: 139.767125 },
        zoom: 15,
      });
    };

    document.body.appendChild(script);
  }, []);


  return (
    <main style={{ padding: 20 }}>
      <h1>地図表示テスト</h1>
      <div
        ref={mapRef}
        style={{ width: "100%", height: "400px", background: "#eee" }}
      ></div>
    </main>
  );
}
