"use client";
import { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  Box,
  Card,
  CardContent,
  Typography,
  CircularProgress,
  Paper,
  Grid,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { Dayjs } from "dayjs";
import "dayjs/locale/ja";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import StraightenIcon from "@mui/icons-material/Straighten";
import SpeedIcon from "@mui/icons-material/Speed";
import AccessTimeIcon from "@mui/icons-material/AccessTime";

// Google Mapsマップコンポーネントを動的インポート（クライアントサイドのみ）
const MapComponent = dynamic(() => import("./MapComponent"), { ssr: false });

type Location = {
  id: number;
  latitude: number;
  longitude: number;
  timestamp: string;
};

export default function LocationPage() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [loading, setLoading] = useState(false);
  const [totalDistance, setTotalDistance] = useState(0);
  const [avgSpeed, setAvgSpeed] = useState(0);
  const [duration, setDuration] = useState(0);

  // 2点間の距離を計算（ハーバーサイン公式）
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // 地球の半径（km）
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // 移動距離の合計を計算
  const calculateTotalDistance = (locations: Location[]): number => {
    if (locations.length < 2) return 0;
    let total = 0;
    for (let i = 1; i < locations.length; i++) {
      total += calculateDistance(
        locations[i - 1].latitude,
        locations[i - 1].longitude,
        locations[i].latitude,
        locations[i].longitude
      );
    }
    return Math.round(total * 100) / 100;
  };

  // 平均速度を計算（km/h）
  const calculateAvgSpeed = (locations: Location[]): number => {
    if (locations.length < 2) return 0;
    const totalDistance = calculateTotalDistance(locations);
    const startTime = new Date(locations[0].timestamp).getTime();
    const endTime = new Date(locations[locations.length - 1].timestamp).getTime();
    const hours = (endTime - startTime) / (1000 * 60 * 60);
    if (hours === 0) return 0;
    return Math.round((totalDistance / hours) * 100) / 100;
  };

  // 経過時間を計算（分）
  const calculateDuration = (locations: Location[]): number => {
    if (locations.length < 2) return 0;
    const startTime = new Date(locations[0].timestamp).getTime();
    const endTime = new Date(locations[locations.length - 1].timestamp).getTime();
    return Math.round((endTime - startTime) / (1000 * 60));
  };

  // 位置情報を取得
  const fetchLocations = useCallback(async (date: Dayjs) => {
    setLoading(true);
    try {
      const dateStr = date.format("YYYY-MM-DD");
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/location/daily?date=${dateStr}`
      );
      if (!res.ok) {
        throw new Error("データの取得に失敗しました");
      }
      const data = await res.json();
      setLocations(data);
      
      // 統計を計算
      if (data.length > 0) {
        const sortedData = [...data].sort((a, b) => 
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );
        setTotalDistance(calculateTotalDistance(sortedData));
        setAvgSpeed(calculateAvgSpeed(sortedData));
        setDuration(calculateDuration(sortedData));
      } else {
        setTotalDistance(0);
        setAvgSpeed(0);
        setDuration(0);
      }
    } catch (err) {
      console.error(err);
      setLocations([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLocations(selectedDate);
  }, [selectedDate, fetchLocations]);

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="ja">
      <Box
        sx={{
          maxWidth: 1400,
          margin: "0 auto",
          p: { xs: 2, sm: 3 },
          ml: { xs: 0, md: "280px" },
          width: { xs: "100%", md: `calc(100% - 280px)` },
        }}
      >
        <Card elevation={2}>
          <CardContent>
            <Box display="flex" alignItems="center" mb={3}>
              <LocationOnIcon color="primary" sx={{ mr: 1, fontSize: { xs: 24, sm: 32 } }} />
              <Typography 
                variant="h4" 
                component="h1" 
                fontWeight={600}
                sx={{ fontSize: { xs: "1.25rem", sm: "2rem" } }}
              >
                1日の移動履歴
              </Typography>
            </Box>

            <Box display="flex" alignItems="center" gap={2} mb={3} flexWrap="wrap">
              <DatePicker
                label="日付を選択"
                value={selectedDate}
                onChange={(newValue) => {
                  if (newValue) {
                    setSelectedDate(newValue);
                  }
                }}
                format="YYYY年MM月DD日"
                sx={{ minWidth: 250 }}
                slotProps={{
                  textField: {
                    size: "medium",
                  },
                }}
              />
              {loading && <CircularProgress size={24} />}
            </Box>

          {/* 統計カード */}
          {locations.length > 0 && (
            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid size={{ xs: 6, sm: 4 }}>
                <Card elevation={1}>
                  <CardContent>
                    <Box display="flex" alignItems="center" gap={1} mb={1}>
                      <StraightenIcon color="primary" fontSize="small" />
                      <Typography variant="body2" color="text.secondary">
                        移動距離
                      </Typography>
                    </Box>
                    <Typography variant="h5" fontWeight={700} color="primary">
                      {totalDistance}km
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <Card elevation={1}>
                  <CardContent>
                    <Box display="flex" alignItems="center" gap={1} mb={1}>
                      <SpeedIcon color="secondary" fontSize="small" />
                      <Typography variant="body2" color="text.secondary">
                        平均速度
                      </Typography>
                    </Box>
                    <Typography variant="h5" fontWeight={700} color="secondary.main">
                      {avgSpeed}km/h
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <Card elevation={1}>
                  <CardContent>
                    <Box display="flex" alignItems="center" gap={1} mb={1}>
                      <AccessTimeIcon color="success" fontSize="small" />
                      <Typography variant="body2" color="text.secondary">
                        経過時間
                      </Typography>
                    </Box>
                    <Typography variant="h5" fontWeight={700} color="success.main">
                      {duration}分
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          )}

          <Paper
            variant="outlined"
            sx={{
              p: 2,
              mb: 3,
              bgcolor: "grey.50",
            }}
          >
            <Typography variant="body1" color="text.secondary">
              {locations.length > 0
                ? `📍 ${locations.length}件の位置情報を表示中`
                : "⚠️ この日付には位置情報がありません"}
            </Typography>
          </Paper>

          {locations.length > 0 ? (
            <Paper
              variant="outlined"
              sx={{
                width: "100%",
                height: 600,
                overflow: "hidden",
                borderRadius: 1,
              }}
            >
              <MapComponent locations={locations} />
            </Paper>
          ) : (
            <Paper
              variant="outlined"
              sx={{
                width: "100%",
                height: 600,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                bgcolor: "grey.50",
              }}
            >
              <Typography color="text.secondary">
                地図を表示するには位置情報が必要です
              </Typography>
            </Paper>
          )}
          </CardContent>
        </Card>
      </Box>
    </LocalizationProvider>
  );
}
