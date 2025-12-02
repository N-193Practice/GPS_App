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
  const [weeklyData, setWeeklyData] = useState<WeeklyActivity[]>([]);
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
      const today = new Date().toISOString().split("T")[0];

      // 今日の位置情報を取得
      const todayRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/location/daily?date=${today}`
      );
      if (todayRes.ok) {
        const todayData = await todayRes.json();
        setTotalCount(todayData.length);
        setTodayDistance(calculateTotalDistance(todayData));
      }

      // 今週の行動データを取得
      const todayDate = new Date();
      const day = todayDate.getDay();
      const diff = todayDate.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(todayDate.setDate(diff));
      const weekStart = monday.toISOString().split("T")[0];

      const weeklyRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/location/weekly-activity?weekStart=${weekStart}`
      );
      if (weeklyRes.ok) {
        const activityMap = await weeklyRes.json();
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

      // 今週の全位置情報を取得して移動距離を計算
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
        
        // 最近の位置情報を取得（最新10件）
        setRecentLocations(allData.slice(0, 10).reverse());
      }

      // 時間帯別の位置情報集計を取得
      const locationByHourRes = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/location/location-by-hour?weekStart=${weekStart}`
      );
      if (locationByHourRes.ok) {
        const locationByHourData: Record<string, Record<string, number>> = await locationByHourRes.json();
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
        // 最も活動的な時間帯を初期選択
        if (formattedData.length > 0) {
          const mostActiveHour = formattedData.reduce((max, item) => {
            const totalCount = item.areas.reduce((sum, area) => sum + area.count, 0);
            const maxTotalCount = max.areas.reduce((sum, area) => sum + area.count, 0);
            return totalCount > maxTotalCount ? item : max;
          });
          setSelectedHour(mostActiveHour.hour);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [calculateTotalDistance]);

  useEffect(() => {
    setMounted(true);
    fetchDashboardData();
  }, [fetchDashboardData]);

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
    <Box>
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
        <Typography variant="h4" fontWeight={600} mb={3} sx={{ mt: { xs: 5, md: 0 }, fontSize: { xs: "1.5rem", sm: "2rem" } }}>
          {selectedView === "today" ? "今日のダッシュボード" : "週のダッシュボード"}
        </Typography>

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

        {/* 時間帯別位置統計 */}
        {locationByHour.length > 0 && (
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
                  <Grid size={{ xs: 12, md: 6 }}>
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
                          <Box
                            sx={{
                              height: "100%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Typography color="text.secondary">
                              データがありません
                            </Typography>
                          </Box>
                        );
                      })()}
                    </Paper>
                  </Grid>
                </Grid>
              )}
            </CardContent>
          </Card>
        )}

        {/* 時間帯別活動グラフ */}
        <Card elevation={2} sx={{ mb: 3 }}>
          <CardContent sx={{ p: { xs: 1.5, sm: 2 }, pb: 1 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
              <Typography variant="h6" fontWeight={600} sx={{ fontSize: { xs: "1rem", sm: "1.25rem" } }}>
                時間帯別活動グラフ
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
                </ResponsiveContainer>
              </Box>
            )}
          </CardContent>
        </Card>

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
                            <Chip
                              label={`${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}`}
                              size="small"
                              variant="outlined"
                            />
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
              <Box py={4} textAlign="center">
                <Typography color="text.secondary">位置情報がありません</Typography>
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
