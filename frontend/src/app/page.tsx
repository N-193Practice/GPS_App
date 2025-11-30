"use client";

import { useState } from "react";

export default function Home() {
  const [status, setStatus] = useState("");

  // 位置情報送信
  const sendLocation = async (lat: number, lng: number) => {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/location`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            latitude: lat,
            longitude: lng,
            timestamp: new Date().toISOString(),
          }),
        }
      );

      if (!res.ok) {
        setStatus("送信に失敗しました");
        return;
      }

      setStatus("位置情報を送信しました！");
    } catch (e) {
      console.error(e);
      setStatus("エラーが発生しました");
    }
  };

  // GPS取得
  const getLocation = () => {
    if (!navigator.geolocation) {
      setStatus("ブラウザがGPSに対応していません");
      return;
    }

    setStatus("位置情報を取得中...");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;

        console.log("Position:", lat, lng);

        sendLocation(lat, lng);
      },
      (err) => {
        console.error(err);
        setStatus("位置情報を取得できませんでした");
      }
    );
  };

  return (
    <main style={{ padding: 24 }}>
      <h1>GPS送信テスト</h1>

      <button
        onClick={getLocation}
        style={{
          padding: "10px 20px",
          marginTop: "20px",
          fontSize: "16px",
        }}
      >
        現在位置を送信
      </button>

      <p style={{ marginTop: "20px", color: "#333" }}>{status}</p>
    </main>
  );
}
