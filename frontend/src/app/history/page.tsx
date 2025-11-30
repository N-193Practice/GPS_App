"use client";

import { useEffect, useState } from "react";

type Location = {
  id: number;
  latitude: number;
  longitude: number;
  timestamp: string;
};

export default function HistoryPage() {
  const [data, setData] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/location`)
      .then((res) => res.json())
      .then((locations) => {
        setData(locations);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  if (loading) return <p>読み込み中...</p>;

  return (
    <main style={{ padding: 24 }}>
      <h1>位置情報履歴</h1>

      <table
        style={{
          width: "100%",
          marginTop: 20,
          borderCollapse: "collapse",
        }}
      >
        <thead>
          <tr>
            <th>ID</th>
            <th>緯度</th>
            <th>経度</th>
            <th>時刻</th>
          </tr>
        </thead>
        <tbody>
          {data.map((loc) => (
            <tr key={loc.id}>
              <td>{loc.id}</td>
              <td>{loc.latitude}</td>
              <td>{loc.longitude}</td>
              <td>{new Date(loc.timestamp).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}