"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  CircularProgress,
  Paper,
  Chip,
  List,
  ListItem,
  ListItemText,
  Divider,
  Avatar,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { Dayjs } from "dayjs";
import "dayjs/locale/ja";
import Grid from '@mui/material/Grid';
import {
  LocationOn as LocationOnIcon,
  TrendingUp as TrendingUpIcon,
  Map as MapIcon,
  AccessTime as AccessTimeIcon,
  CalendarToday as CalendarTodayIcon,
  Straighten as StraightenIcon,
  CompareArrows as CompareArrowsIcon,
} from "@mui/icons-material";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useDashboard } from "./contexts/DashboardContext";

// 地図コンポーネントを動的インポート
const MapComponent = dynamic(() => import("./location/MapComponent"), {
  ssr: false,
});

type Location = {
  id: number;
  latitude: number;
  longitude: number;
  timestamp: string;
};

type WeeklyActivity = {
  hour: number;
  count: number;
};

type DailyActivity = {
  day: number; // 0=月曜日, 6=日曜日
  date: string; // YYYY-MM-DD形式
  label: string; // 表示用ラベル（例: "12/1(月)"）
  count: number;
};

type SpotActivity = {
  spotName: string; // 場所名（例: "映画館", "ラーメン屋"）
  count: number; // 訪問回数
  lat: number; // 代表座標
  lng: number;
};

type LocationByHour = {
  hour: number;
  areas: Array<{
    lat: number;
    lng: number;
    count: number;
  }>;
};

export default function Home() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const { selectedView } = useDashboard();
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [weeklyData, setWeeklyData] = useState<WeeklyActivity[]>([]);
  const [dailyData, setDailyData] = useState<DailyActivity[]>([]);
  const [spotData, setSpotData] = useState<SpotActivity[]>([]);
  const [recentLocations, setRecentLocations] = useState<Location[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [weeklyTotal, setWeeklyTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [todayDistance, setTodayDistance] = useState(0);
  const [weeklyDistance, setWeeklyDistance] = useState(0);
  const [prevWeekTotal, setPrevWeekTotal] = useState(0);
  const [locationByHour, setLocationByHour] = useState<LocationByHour[]>([]);
  const [selectedHour, setSelectedHour] = useState<number | null>(null);
  const [todayLocations, setTodayLocations] = useState<Location[]>([]);
  const [placeNames, setPlaceNames] = useState<Record<string, string>>({});

  // 2点間の距離を計算（ハーバーサイン公式）
  const calculateDistance = useCallback((lat1: number, lon1: number, lat2: number, lon2: number): number => {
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
  }, []);

  // 移動距離の合計を計算
  const calculateTotalDistance = useCallback((locations: Location[]): number => {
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
    return Math.round(total * 100) / 100; // 小数点第2位まで
  }, [calculateDistance]);

  // ダッシュボードデータを取得
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      // 選択した日付を使用（今日のデータの場合）
      const selectedDateStr = selectedDate.format("YYYY-MM-DD");

      // 選択した日付の位置情報を取得（今日のデータの場合）
      if (selectedView === "today") {
        const todayRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/location/daily?date=${selectedDateStr}`
        );
        if (todayRes.ok) {
          const todayData: Location[] = await todayRes.json();
          // タイムスタンプでソート
          const sortedData = todayData.sort((a, b) => 
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          );
          console.log(`[Dashboard] 取得した位置情報数: ${sortedData.length}件 (日付: ${selectedDateStr})`);
          if (sortedData.length > 0) {
            console.log(`[Dashboard] 最初の記録: ${new Date(sortedData[0].timestamp).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}`);
            console.log(`[Dashboard] 最後の記録: ${new Date(sortedData[sortedData.length - 1].timestamp).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}`);
          }
          setTodayLocations(sortedData);
          setTotalCount(sortedData.length);
          setTodayDistance(calculateTotalDistance(sortedData));
        }
      } else {
        setTodayLocations([]);
      }

      // 選択した日付が含まれる週の月曜日を計算（週のデータの場合）
      const selectedDateObj = selectedDate.toDate();
      const day = selectedDateObj.getDay();
      const diff = selectedDateObj.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(selectedDateObj);
      monday.setDate(diff);
      const weekStart = monday.toISOString().split("T")[0];

      // 週の行動データを取得（週のデータの場合のみ）
      if (selectedView === "week") {
        // 週の各日のデータを取得（各日についてAPIを呼び出す）
        const chartData: DailyActivity[] = [];
        let total = 0;
        const dayLabels = ["月", "火", "水", "木", "金", "土", "日"];
        
        // 各日について並列でデータを取得
        const dailyPromises = [];
        for (let i = 0; i < 7; i++) {
          const currentDate = new Date(monday);
          currentDate.setDate(currentDate.getDate() + i);
          const dateStr = currentDate.toISOString().split("T")[0];
          
          dailyPromises.push(
            fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/location/daily?date=${dateStr}`)
              .then((res) => res.ok ? res.json() : [])
              .then((data: Location[]) => ({
                day: i,
                date: dateStr,
                label: `${currentDate.getMonth() + 1}/${currentDate.getDate()}(${dayLabels[i]})`,
                count: data.length,
              }))
          );
        }
        
        const dailyResults = await Promise.all(dailyPromises);
        dailyResults.forEach((result) => {
          chartData.push(result);
          total += result.count;
        });
        
        setDailyData(chartData);
        setWeeklyTotal(total);

        // 週のスポット別データを取得
        const spotRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/location/weekly-spot-activity?weekStart=${weekStart}`
        );
        if (spotRes.ok) {
          const spotDataMap: Record<string, number> = await spotRes.json();
          const spotChartData: SpotActivity[] = Object.entries(spotDataMap)
            .map(([spotName, count]) => {
              // 座標から緯度・経度を抽出（フォールバック用）
              const coordMatch = spotName.match(/(\d+\.\d+),\s*(\d+\.\d+)/);
              const lat = coordMatch ? parseFloat(coordMatch[1]) : 0;
              const lng = coordMatch ? parseFloat(coordMatch[2]) : 0;
              
              return {
                spotName,
                count,
                lat,
                lng,
              };
            })
            .sort((a, b) => b.count - a.count);
          
          setSpotData(spotChartData);
        } else {
          setSpotData([]);
        }
      } else {
        // 今日のデータの場合、選択した日付の時間帯別データを取得
        const todayRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/location/daily?date=${selectedDateStr}`
        );
        if (todayRes.ok) {
          const todayData: Location[] = await todayRes.json();
          // 時間帯別に集計
          const activityMap: Record<number, number> = {};
          todayData.forEach((loc) => {
            const date = new Date(loc.timestamp);
            const hour = date.getHours();
            activityMap[hour] = (activityMap[hour] || 0) + 1;
          });
          const chartData: WeeklyActivity[] = [];
          let total = 0;
          for (let hour = 0; hour < 24; hour++) {
            const count = activityMap[hour] || 0;
            chartData.push({
              hour,
              count,
            });
            total += count;
          }
          setWeeklyData(chartData);
          setWeeklyTotal(total);
        }
      }

      // 週の全位置情報を取得して移動距離を計算（週のデータの場合）
      if (selectedView === "week") {
        const weekEnd = new Date(monday);
        weekEnd.setDate(weekEnd.getDate() + 6);
        const weekEndStr = weekEnd.toISOString().split("T")[0];
        
        const allRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/location`);
        if (allRes.ok) {
          const allData: Location[] = await allRes.json();
          const weekLocations = allData.filter((loc) => {
            const locDate = new Date(loc.timestamp).toISOString().split("T")[0];
            return locDate >= weekStart && locDate <= weekEndStr;
          });
          setWeeklyDistance(calculateTotalDistance(weekLocations.sort((a, b) => 
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          )));

          // 前週のデータを取得
          const prevMonday = new Date(monday);
          prevMonday.setDate(prevMonday.getDate() - 7);
          const prevWeekStart = prevMonday.toISOString().split("T")[0];
          const prevWeekEnd = new Date(prevMonday);
          prevWeekEnd.setDate(prevWeekEnd.getDate() + 6);
          const prevWeekEndStr = prevWeekEnd.toISOString().split("T")[0];
          
          const prevWeekLocations = allData.filter((loc) => {
            const locDate = new Date(loc.timestamp).toISOString().split("T")[0];
            return locDate >= prevWeekStart && locDate <= prevWeekEndStr;
          });
          setPrevWeekTotal(prevWeekLocations.length);
        }
      }

      // 最近の位置情報を取得（最新10件）
      const allRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/location`);
      if (allRes.ok) {
        const allData: Location[] = await allRes.json();
        const recent = allData.slice(0, 10).reverse();
        setRecentLocations(recent);
        
        // 最近の位置情報のスポット名を一括取得
        if (recent.length > 0) {
          const coordinates = recent
            .map((loc) => `${loc.latitude.toFixed(6)},${loc.longitude.toFixed(6)}`)
            .join(";");
          
          try {
            const placeNamesRes = await fetch(
              `${process.env.NEXT_PUBLIC_API_URL}/api/location/place-names?coordinates=${encodeURIComponent(coordinates)}`
            );
            if (placeNamesRes.ok) {
              const placeNamesMap: Record<string, string> = await placeNamesRes.json();
              setPlaceNames(placeNamesMap);
            }
          } catch (err) {
            console.error("Failed to fetch place names:", err);
          }
        }
      }

      // 時間帯別の位置情報集計を取得（今日のデータの場合のみ）
      if (selectedView === "today") {
        const locationByHourRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/location/location-by-hour-daily?date=${selectedDateStr}`
        );
        if (locationByHourRes.ok) {
          const locationByHourData: Record<string, Record<string, number>> = await locationByHourRes.json();
          console.log(`[Dashboard] 今日のデータ - 時間帯別位置統計取得:`, locationByHourData);

          // データをフォーマット
          const formattedData: LocationByHour[] = [];
          for (let hour = 0; hour < 24; hour++) {
            const hourStr = hour.toString();
            const areas = locationByHourData[hourStr] || {};
            const areaArray = Object.entries(areas)
              .map(([key, count]) => {
                const [latStr, lngStr] = key.split(",");
                const lat = parseFloat(latStr);
                const lng = parseFloat(lngStr);
                // 有効な数値であることを確認
                if (isNaN(lat) || isNaN(lng)) {
                  return null;
                }
                return { lat, lng, count };
              })
              .filter((area): area is { lat: number; lng: number; count: number } => area !== null);
            
            if (areaArray.length > 0) {
              formattedData.push({
                hour,
                areas: areaArray,
              });
            }
          }
          
          setLocationByHour(formattedData);
          console.log(`[Dashboard] フォーマット後の時間帯別位置統計:`, formattedData);
          // 最も活動的な時間帯を初期選択
          if (formattedData.length > 0) {
            const mostActiveHour = formattedData.reduce((max, item) => {
              const totalCount = item.areas.reduce((sum, area) => sum + area.count, 0);
              const maxTotalCount = max.areas.reduce((sum, area) => sum + area.count, 0);
              return totalCount > maxTotalCount ? item : max;
            });
            setSelectedHour(mostActiveHour.hour);
            console.log(`[Dashboard] 初期選択時間帯: ${mostActiveHour.hour}時`);
          } else {
            setSelectedHour(null);
            console.log(`[Dashboard] 時間帯別位置統計のデータがありません`);
          }
        } else {
          console.error(`[Dashboard] 時間帯別位置統計の取得に失敗:`, locationByHourRes.status);
          setLocationByHour([]);
          setSelectedHour(null);
        }
      } else {
        // 週のデータの場合、時間帯別位置統計は表示しない
        setLocationByHour([]);
        setSelectedHour(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [calculateTotalDistance, selectedDate, selectedView]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 日付やビューが変更されたときにデータを再取得
  useEffect(() => {
    if (mounted) {
      fetchDashboardData();
    }
  }, [selectedDate, selectedView, mounted, fetchDashboardData]);

  // 最も活動的な時間帯を計算
  const getMostActiveHour = () => {
    if (weeklyData.length === 0) return null;
    const maxCount = Math.max(...weeklyData.map((d) => d.count));
    const activeHour = weeklyData.find((d) => d.count === maxCount);
    return activeHour && maxCount > 0 ? activeHour.hour : null;
  };

  const mostActiveHour = getMostActiveHour();
  const avgDailyCount = weeklyTotal > 0 ? Math.round(weeklyTotal / 7) : 0;
  
  // 週間比較の計算
  const weekComparison = prevWeekTotal > 0 
    ? Math.round(((weeklyTotal - prevWeekTotal) / prevWeekTotal) * 100)
    : 0;


  if (!mounted) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="ja">
      {/* メインコンテンツ */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 2, sm: 3 },
          overflow: "auto",
          bgcolor: "#f5f5f5",
          width: { xs: "100%", md: `calc(100% - 280px)` },
          maxWidth: "none",
          ml: { xs: 0, md: "280px" },
        }}
      >
          <Box display="flex" alignItems="center" justifyContent="space-between" mb={3} flexWrap="wrap" gap={2}>
            <Typography variant="h4" fontWeight={600} sx={{ mt: { xs: 5, md: 0 }, fontSize: { xs: "1.5rem", sm: "2rem" } }}>
              {selectedView === "today" ? "今日のダッシュボード" : "週のダッシュボード"}
            </Typography>
            <DatePicker
              label={selectedView === "today" ? "日付を選択" : "週の開始日を選択"}
              value={selectedDate}
              onChange={(newValue) => {
                if (newValue) {
                  setSelectedDate(newValue);
                }
              }}
              format="YYYY年MM月DD日"
              sx={{ minWidth: { xs: 200, sm: 250 } }}
              slotProps={{
                textField: {
                  size: "medium",
                },
              }}
            />
          </Box>

        {/* 統計カード */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
            <Card elevation={2}>
              <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
                <Box display="flex" alignItems="center" justifyContent="space-between">
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" color="text.secondary" mb={0.5} fontSize={{ xs: "0.65rem", sm: "0.75rem" }}>
                      {selectedView === "today" ? "今日の記録数" : "週の記録数"}
                    </Typography>
                    <Typography variant="h5" fontWeight={700} color="primary" sx={{ fontSize: { xs: "1.2rem", sm: "1.5rem" } }}>
                      {selectedView === "today" ? totalCount : weeklyTotal}
                    </Typography>
                  </Box>
                  <CalendarTodayIcon sx={{ fontSize: { xs: 24, sm: 32 }, color: "primary.main", opacity: 0.3, ml: 1 }} />
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
            <Card elevation={2}>
              <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
                <Box display="flex" alignItems="center" justifyContent="space-between">
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" color="text.secondary" mb={0.5} fontSize={{ xs: "0.65rem", sm: "0.75rem" }}>
                      移動距離
                    </Typography>
                    <Typography variant="h5" fontWeight={700} color="secondary.main" sx={{ fontSize: { xs: "1.2rem", sm: "1.5rem" } }}>
                      {selectedView === "today" ? `${todayDistance}km` : `${weeklyDistance}km`}
                    </Typography>
                  </Box>
                  <StraightenIcon sx={{ fontSize: { xs: 24, sm: 32 }, color: "secondary.main", opacity: 0.3, ml: 1 }} />
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
            <Card elevation={2}>
              <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
                <Box display="flex" alignItems="center" justifyContent="space-between">
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" color="text.secondary" mb={0.5} fontSize={{ xs: "0.65rem", sm: "0.75rem" }}>
                      {selectedView === "today" ? "平均記録数" : "週間比較"}
                    </Typography>
                    <Typography variant="h5" fontWeight={700} color={selectedView === "today" ? "info.main" : weekComparison >= 0 ? "success.main" : "error.main"} sx={{ fontSize: { xs: "1.2rem", sm: "1.5rem" } }}>
                      {selectedView === "today" 
                        ? avgDailyCount 
                        : `${weekComparison >= 0 ? "+" : ""}${weekComparison}%`}
                    </Typography>
                  </Box>
                  {selectedView === "today" ? (
                    <TrendingUpIcon sx={{ fontSize: { xs: 24, sm: 32 }, color: "info.main", opacity: 0.3, ml: 1 }} />
                  ) : (
                    <CompareArrowsIcon sx={{ fontSize: { xs: 24, sm: 32 }, color: weekComparison >= 0 ? "success.main" : "error.main", opacity: 0.3, ml: 1 }} />
                  )}
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
            <Card elevation={2}>
              <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
                <Box display="flex" alignItems="center" justifyContent="space-between">
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" color="text.secondary" mb={0.5} fontSize={{ xs: "0.65rem", sm: "0.75rem" }}>
                      最活動時間帯
                    </Typography>
                    <Typography variant="h5" fontWeight={700} color="success.main" sx={{ fontSize: { xs: "1.2rem", sm: "1.5rem" } }}>
                      {mostActiveHour !== null ? `${mostActiveHour}時` : "-"}
                    </Typography>
                  </Box>
                  <AccessTimeIcon sx={{ fontSize: { xs: 24, sm: 32 }, color: "success.main", opacity: 0.3, ml: 1 }} />
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 6, sm: 4, md: 2.4 }}>
            <Card elevation={2}>
              <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
                <Box display="flex" alignItems="center" justifyContent="space-between">
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" color="text.secondary" mb={0.5} fontSize={{ xs: "0.65rem", sm: "0.75rem" }}>
                      最新更新
                    </Typography>
                    <Typography variant="h5" fontWeight={700} color="info.main" sx={{ fontSize: { xs: "1.2rem", sm: "1.5rem" } }}>
                      {recentLocations.length > 0
                        ? new Date(recentLocations[0].timestamp).toLocaleTimeString("ja-JP", {
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone: "Asia/Tokyo",
                          })
                        : "-"}
                    </Typography>
                  </Box>
                  <LocationOnIcon sx={{ fontSize: { xs: 24, sm: 32 }, color: "info.main", opacity: 0.3, ml: 1 }} />
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* データがない場合の警告メッセージ */}
        {(selectedView === "today" && totalCount === 0) || 
         (selectedView === "week" && weeklyTotal === 0) ? (
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              mb: 3,
              bgcolor: "grey.50",
            }}
          >
            <Typography variant="body1" color="text.secondary">
              {selectedView === "today"
                ? "⚠️ この日付には位置情報がありません"
                : "⚠️ この週には位置情報がありません"}
            </Typography>
          </Paper>
        ) : null}

        {/* 時間帯別位置統計（今日のデータのみ表示） */}
        {selectedView === "today" && locationByHour.length > 0 && (
          <Card elevation={2} sx={{ mb: 3 }}>
            <CardContent>
              <Box mb={2}>
                <Box display="flex" alignItems="center" mb={2}>
                  <MapIcon color="primary" sx={{ mr: 1, fontSize: { xs: 20, sm: 24 } }} />
                  <Typography variant="h6" fontWeight={600} sx={{ fontSize: { xs: "1rem", sm: "1.25rem" } }}>
                    時間帯別位置統計
                  </Typography>
                </Box>
                <Box display="flex" gap={1} flexWrap="wrap">
                  {locationByHour.map((item) => {
                    const totalCount = item.areas.reduce((sum, area) => sum + area.count, 0);
                    return (
                      <Chip
                        key={item.hour}
                        label={`${item.hour}時 (${totalCount})`}
                        onClick={() => setSelectedHour(item.hour)}
                        color={selectedHour === item.hour ? "primary" : "default"}
                        variant={selectedHour === item.hour ? "filled" : "outlined"}
                        size="small"
                        sx={{ 
                          fontSize: { xs: "0.7rem", sm: "0.75rem" },
                          height: { xs: 24, sm: 32 },
                        }}
                      />
                    );
                  })}
                </Box>
              </Box>
              {selectedHour !== null && (
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, md: selectedView === "today" ? 6 : 12 }}>
                    <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mb: { xs: 2, md: 2 } }}>
                      <Typography variant="subtitle2" color="text.secondary" mb={1.5} sx={{ fontSize: { xs: "0.85rem", sm: "0.875rem" } }}>
                        {selectedHour}時の位置分布
                      </Typography>
                      <Box sx={{ maxHeight: { xs: 250, sm: 300 }, overflowY: "auto" }}>
                        {locationByHour
                          .find((item) => item.hour === selectedHour)
                          ?.areas.sort((a, b) => b.count - a.count)
                          .slice(0, 10)
                          .map((area, index) => (
                            <Box
                              key={index}
                              sx={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                py: { xs: 1, sm: 1.5 },
                                px: { xs: 0.5, sm: 1 },
                                borderBottom: "1px solid #e0e0e0",
                                "&:last-child": {
                                  borderBottom: "none",
                                },
                              }}
                            >
                              <Box sx={{ flex: 1, minWidth: 0, pr: 1 }}>
                                <Typography variant="body2" fontWeight={500} sx={{ mb: 0.5, fontSize: { xs: "0.8rem", sm: "0.875rem" } }}>
                                  エリア {index + 1}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: "0.65rem", sm: "0.7rem" } }}>
                                  {area?.lat?.toFixed(2) ?? "N/A"}, {area?.lng?.toFixed(2) ?? "N/A"}
                                </Typography>
                              </Box>
                              <Chip
                                label={`${area.count}回`}
                                color="primary"
                                size="small"
                                sx={{ 
                                  ml: 1, 
                                  fontSize: { xs: "0.7rem", sm: "0.75rem" },
                                  height: { xs: 20, sm: 24 },
                                }}
                              />
                            </Box>
                          ))}
                      </Box>
                    </Paper>
                  </Grid>
                  {/* 今日のデータの場合のみマップを表示 */}
                  {selectedView === "today" && (
                    <Grid size={{ xs: 12, md: 6 }}>
                      <Paper
                        variant="outlined"
                        sx={{
                          width: "100%",
                          height: isMobile ? 250 : 400,
                          overflow: "hidden",
                          borderRadius: 1,
                        }}
                      >
                        {(() => {
                          const selectedData = locationByHour.find(
                            (item) => item.hour === selectedHour
                          );
                          if (selectedData) {
                            // エリアデータをLocation形式に変換
                            const locationsForMap: Location[] = selectedData.areas.flatMap(
                              (area) =>
                                Array(area.count)
                                  .fill(null)
                                  .map((_, i) => ({
                                    id: i,
                                    latitude: area.lat,
                                    longitude: area.lng,
                                    timestamp: new Date().toISOString(),
                                  }))
                            );
                            return <MapComponent locations={locationsForMap} />;
                          }
                          return (
                            <Paper
                              variant="outlined"
                              sx={{
                                width: "100%",
                                height: "100%",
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
                          );
                        })()}
                      </Paper>
                    </Grid>
                  )}
                </Grid>
              )}
            </CardContent>
          </Card>
        )}

        {/* 活動グラフ */}
        {((selectedView === "today" && weeklyData.length > 0) || 
          (selectedView === "week" && weeklyTotal > 0 && (dailyData.length > 0 || spotData.length > 0))) && (
          <Card elevation={2} sx={{ mb: 3 }}>
            <CardContent sx={{ p: { xs: 1.5, sm: 2 }, pb: 1 }}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
                <Typography variant="h6" fontWeight={600} sx={{ fontSize: { xs: "1rem", sm: "1.25rem" } }}>
                  {selectedView === "today" ? "時間帯別活動グラフ" : "週の活動グラフ"}
                </Typography>
                <Button
                  component={Link}
                  href="/history"
                  variant="outlined"
                  size="small"
                  sx={{ fontSize: { xs: "0.75rem", sm: "0.875rem" } }}
                >
                  詳細
                </Button>
              </Box>
              {loading ? (
                <Box
                  sx={{ 
                    width: "100%", 
                    height: isMobile ? 300 : 400,
                    minHeight: isMobile ? 300 : 400,
                  }}
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                >
                  <CircularProgress />
                </Box>
              ) : (
                <Box 
                  sx={{ 
                    width: "100%", 
                    height: isMobile ? 300 : 400,
                    minHeight: isMobile ? 300 : 400,
                  }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    {selectedView === "today" ? (
                      <BarChart 
                        data={weeklyData} 
                        margin={isMobile ? { top: 20, right: 10, left: 30, bottom: 60 } : { top: 20, right: 30, left: 50, bottom: 80 }}
                      >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                      <XAxis
                        dataKey="hour"
                        tickFormatter={(value) => `${value}時`}
                        stroke="#666"
                        fontSize={isMobile ? 9 : 11}
                        interval={2}
                        angle={-45}
                        textAnchor="end"
                        height={isMobile ? 80 : 100}
                        tick={{ fontSize: isMobile ? 9 : 11 }}
                        dy={10}
                      />
                      <YAxis 
                        stroke="#666" 
                        fontSize={isMobile ? 10 : 14} 
                        width={isMobile ? 40 : 60}
                        label={false}
                      />
                      <Tooltip
                        formatter={(value: number) => [`${value}件`, "記録数"]}
                        labelFormatter={(label) => `${label}時`}
                        contentStyle={{
                          backgroundColor: "white",
                          border: "1px solid #e0e0e0",
                          borderRadius: "4px",
                          fontSize: isMobile ? "12px" : "14px",
                        }}
                      />
                      <Bar dataKey="count" fill="#1976d2" radius={[4, 4, 0, 0]} name="" />
                    </BarChart>
                  ) : spotData.length > 0 ? (
                    <BarChart 
                      data={spotData} 
                      margin={isMobile ? { top: 20, right: 10, left: 30, bottom: 100 } : { top: 20, right: 30, left: 50, bottom: 120 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                      <XAxis
                        dataKey="spotName"
                        stroke="#666"
                        fontSize={isMobile ? 8 : 10}
                        angle={-45}
                        textAnchor="end"
                        height={isMobile ? 100 : 120}
                        tick={{ fontSize: isMobile ? 8 : 10 }}
                        dy={10}
                      />
                      <YAxis 
                        stroke="#666" 
                        fontSize={isMobile ? 10 : 14} 
                        width={isMobile ? 40 : 60}
                        label={false}
                      />
                      <Tooltip
                        formatter={(value: number) => [`${value}回`, "訪問回数"]}
                        labelFormatter={(label) => label}
                        contentStyle={{
                          backgroundColor: "white",
                          border: "1px solid #e0e0e0",
                          borderRadius: "4px",
                          fontSize: isMobile ? "12px" : "14px",
                        }}
                      />
                      <Bar dataKey="count" fill="#1976d2" radius={[4, 4, 0, 0]} name="" />
                    </BarChart>
                  ) : (
                    <Paper
                      variant="outlined"
                      sx={{
                        width: "100%",
                        height: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        bgcolor: "grey.50",
                      }}
                    >
                      <Typography color="text.secondary">
                        スポットデータがありません
                      </Typography>
                    </Paper>
                  )}
                  </ResponsiveContainer>
                </Box>
              )}
          </CardContent>
        </Card>
        )}

        {/* 最近の活動履歴 */}
        <Card elevation={2}>
          <CardContent>
            <Box display="flex" alignItems="center" mb={2}>
              <AccessTimeIcon color="primary" sx={{ mr: 1 }} />
              <Typography variant="h6" fontWeight={600}>
                最近の活動履歴
              </Typography>
            </Box>
            {loading ? (
              <Box display="flex" justifyContent="center" py={4}>
                <CircularProgress />
              </Box>
            ) : recentLocations.length > 0 ? (
              <List>
                {recentLocations.map((location, index) => (
                  <Box key={location.id}>
                    <ListItem>
                      <Avatar sx={{ bgcolor: "primary.main", mr: 2 }}>
                        <LocationOnIcon />
                      </Avatar>
                      <ListItemText
                        primary={
                          <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
                            <Typography variant="body1" fontWeight={500}>
                              {new Date(location.timestamp).toLocaleString("ja-JP", {
                                timeZone: "Asia/Tokyo",
                                year: "numeric",
                                month: "2-digit",
                                day: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                                second: "2-digit",
                              })}
                            </Typography>
                            {(() => {
                              const coordKey = `${location.latitude.toFixed(6)},${location.longitude.toFixed(6)}`;
                              const placeName = placeNames[coordKey];
                              return (
                                <Chip
                                  label={placeName || `${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}`}
                                  size="small"
                                  variant="outlined"
                                  color={placeName ? "primary" : "default"}
                                />
                              );
                            })()}
                          </Box>
                        }
                        secondary={`ID: ${location.id}`}
                      />
                    </ListItem>
                    {index < recentLocations.length - 1 && <Divider />}
                  </Box>
                ))}
              </List>
            ) : (
              <Paper
                variant="outlined"
                sx={{
                  p: 4,
                  bgcolor: "grey.50",
                  textAlign: "center",
                }}
              >
                <Typography color="text.secondary">
                  位置情報がありません
                </Typography>
              </Paper>
            )}
          </CardContent>
        </Card>
      </Box>
    </LocalizationProvider>
  );
}
