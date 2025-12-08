"use client";

import { useEffect, useState } from "react";
import {
  Box,
  Card,
  CardContent,
  Typography,
  CircularProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import Grid from "@mui/material/Grid";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { Dayjs } from "dayjs";
import "dayjs/locale/ja";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

type WeeklyActivity = {
  hour: number;
  count: number;
};

export default function HistoryPage() {
  const [data, setData] = useState<WeeklyActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [weekStart, setWeekStart] = useState<Dayjs>(() => {
    // 今週の月曜日を計算
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - day + (day === 0 ? -6 : 1); // 月曜日を取得
    const monday = new Date(today.setDate(diff));
    return dayjs(monday);
  });
  const [peakHour, setPeakHour] = useState<number | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 週の活動データを取得
  const fetchWeeklyActivity = async (startDate: Dayjs) => {
    setLoading(true);
    try {
      const dateStr = startDate.format("YYYY-MM-DD");
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/location/weekly-activity?weekStart=${dateStr}`
      );
      if (!res.ok) {
        throw new Error("データの取得に失敗しました");
      }
      const activityMap = await res.json();

      // 24時間分のデータを準備（データがない時間帯は0）
      const chartData: WeeklyActivity[] = [];
      for (let hour = 0; hour < 24; hour++) {
        chartData.push({
          hour,
          count: activityMap[hour] || 0,
        });
      }

      setData(chartData);
      
      // 最も活動的な時間帯を計算
      if (chartData.length > 0) {
        const maxCount = Math.max(...chartData.map((d) => d.count));
        const activeHour = chartData.find((d) => d.count === maxCount);
        setPeakHour(maxCount > 0 && activeHour ? activeHour.hour : null);
      } else {
        setPeakHour(null);
      }
    } catch (err) {
      console.error(err);
      setData([]);
      setPeakHour(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWeeklyActivity(weekStart);
  }, [weekStart]);

  // 週の終了日を計算
  const getWeekEnd = (start: Dayjs): string => {
    return start.add(6, "day").format("YYYY-MM-DD");
  };

  const totalCount = data.reduce((sum, item) => sum + item.count, 0);

  if (!mounted) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
        <CircularProgress />
      </Box>
    );
  }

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
              <TrendingUpIcon color="primary" sx={{ mr: 1, fontSize: { xs: 24, sm: 32 } }} />
              <Typography 
                variant="h4" 
                component="h1" 
                fontWeight={600}
                sx={{ fontSize: { xs: "1.25rem", sm: "2rem" } }}
              >
                週の行動グラフ（時間帯別）
              </Typography>
            </Box>

            <Box display="flex" alignItems="center" gap={2} mb={3} flexWrap="wrap">
              <DatePicker
                label="週の開始日（月曜日）"
                value={weekStart}
                onChange={(newValue) => {
                  if (newValue) {
                    setWeekStart(newValue);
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
              <Typography variant="body2" color="text.secondary">
                ({weekStart.format("YYYY-MM-DD")} ～ {getWeekEnd(weekStart)})
              </Typography>
              {loading && <CircularProgress size={24} />}
            </Box>

            {/* データがない場合の警告メッセージ */}
            {!loading && totalCount === 0 && (
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  mb: 3,
                  bgcolor: "grey.50",
                }}
              >
                <Typography variant="body1" color="text.secondary">
                  ⚠️ この週には位置情報がありません
                </Typography>
              </Paper>
            )}

          {/* 統計カード */}
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid size={{ xs: 6, sm: 4 }}>
              <Card elevation={1}>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1} mb={1}>
                    <CalendarTodayIcon color="primary" fontSize="small" />
                    <Typography variant="body2" color="text.secondary">
                      週の記録数
                    </Typography>
                  </Box>
                  <Typography variant="h5" fontWeight={700} color="primary">
                    {totalCount}件
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 6, sm: 4 }}>
              <Card elevation={1}>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1} mb={1}>
                    <AccessTimeIcon color="secondary" fontSize="small" />
                    <Typography variant="body2" color="text.secondary">
                      ピーク時間帯
                    </Typography>
                  </Box>
                  <Typography variant="h5" fontWeight={700} color="secondary.main">
                    {peakHour !== null ? `${peakHour}時` : "-"}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Card elevation={1}>
                <CardContent>
                  <Box display="flex" alignItems="center" gap={1} mb={1}>
                    <TrendingUpIcon color="success" fontSize="small" />
                    <Typography variant="body2" color="text.secondary">
                      1日平均
                    </Typography>
                  </Box>
                  <Typography variant="h5" fontWeight={700} color="success.main">
                    {Math.round(totalCount / 7)}件
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {loading ? (
            <Box
              height={500}
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <CircularProgress />
            </Box>
          ) : totalCount === 0 ? null : (
            <>
              <Box height={500} mb={4}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data}
                    margin={{
                      top: 20,
                      right: 30,
                      left: 20,
                      bottom: 20,
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                    <XAxis
                      dataKey="hour"
                      tickFormatter={(value) => `${value}時`}
                      stroke="#666"
                    />
                    <YAxis
                      label={{
                        value: "",
                        angle: -90,
                        position: "insideLeft",
                        style: { fill: "#666" },
                      }}
                      stroke="#666"
                    />
                    <Tooltip
                      formatter={(value: number) => [`${value}件`, "記録数"]}
                      labelFormatter={(label) => `${label}時`}
                      contentStyle={{
                        backgroundColor: "white",
                        border: "1px solid #e0e0e0",
                        borderRadius: "4px",
                      }}
                    />
                    <Legend />
                    <Bar
                      dataKey="count"
                      fill="#1976d2"
                      name="時間帯別記録数"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Box>

              <Box>
                <Typography variant="h6" component="h2" mb={2} fontWeight={600}>
                  時間帯別の詳細
                </Typography>
                <TableContainer component={Paper} variant="outlined">
                  <Table>
                    <TableHead>
                      <TableRow sx={{ bgcolor: "grey.100" }}>
                        <TableCell sx={{ fontWeight: 600 }}>時間帯</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 600 }}>
                          記録数
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {data.map((item) => (
                        <TableRow
                          key={item.hour}
                          sx={{
                            bgcolor: item.count > 0 ? "white" : "grey.50",
                            "&:hover": { bgcolor: "action.hover" },
                          }}
                        >
                          <TableCell>{item.hour}時</TableCell>
                          <TableCell
                            align="right"
                            sx={{
                              fontWeight: item.count > 0 ? 500 : "normal",
                              color: item.count > 0 ? "text.primary" : "text.secondary",
                            }}
                          >
                            {item.count}件
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            </>
          )}
          </CardContent>
        </Card>
      </Box>
    </LocalizationProvider>
  );
}
