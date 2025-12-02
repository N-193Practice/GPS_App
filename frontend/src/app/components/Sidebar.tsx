"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Box,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Divider,
  Button,
  Alert,
  CircularProgress,
  useMediaQuery,
  useTheme,
  IconButton,
} from "@mui/material";
import {
  LocationOn as LocationOnIcon,
  TrendingUp as TrendingUpIcon,
  Send as SendIcon,
  Menu as MenuIcon,
  Today as TodayIcon,
  DateRange as DateRangeIcon,
} from "@mui/icons-material";

const drawerWidth = 280;

type SidebarProps = {
  showViewOptions?: boolean;
  selectedView?: "today" | "week";
  onViewChange?: (view: "today" | "week") => void;
};

export default function Sidebar({ showViewOptions = false, selectedView, onViewChange }: SidebarProps) {
  const pathname = usePathname();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [status, setStatus] = useState<"success" | "error" | "loading" | "">("");
  const [isSending, setIsSending] = useState(false);
  
  // ダッシュボードページかどうかを判定（showViewOptionsがtrueの場合のみ表示）
  const isDashboard = pathname === "/";
  const shouldShowViewOptions = isDashboard && showViewOptions;

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  // 位置情報送信
  const sendLocation = async (lat: number, lng: number) => {
    setIsSending(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/location`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          latitude: lat,
          longitude: lng,
          timestamp: new Date().toISOString(),
        }),
      });

      if (!res.ok) {
        setStatus("error");
        return;
      }

      setStatus("success");
      setTimeout(() => {
        setStatus("");
        // ページをリロードしてデータを更新
        if (typeof window !== "undefined") {
          window.location.reload();
        }
      }, 1000);
    } catch (e) {
      console.error(e);
      setStatus("error");
    } finally {
      setIsSending(false);
    }
  };

  // GPS取得
  const getLocation = () => {
    if (!navigator.geolocation) {
      setStatus("error");
      return;
    }

    setStatus("loading");

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        sendLocation(lat, lng);
      },
      (err) => {
        console.error(err);
        setStatus("error");
      }
    );
  };

  const drawerContent = (
    <Box sx={{ overflow: "auto", p: 2 }}>
      {shouldShowViewOptions && (
        <>
          <Typography variant="h6" fontWeight={600} mb={2} color="text.secondary">
            表示オプション
          </Typography>
          <List>
            <ListItem disablePadding>
              <ListItemButton
                selected={selectedView === "today"}
                onClick={() => {
                  onViewChange?.("today");
                  if (isMobile) setMobileOpen(false);
                }}
                sx={{
                  borderRadius: 1,
                  mb: 1,
                  pl: 2,
                  py: 2,
                  alignItems: "flex-start",
                  "&.Mui-selected": {
                    bgcolor: "primary.main",
                    color: "white",
                    "&:hover": {
                      bgcolor: "primary.dark",
                    },
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 40, mt: 1 }}>
                  <TodayIcon />
                </ListItemIcon>
                <ListItemText 
                  primary="今日のデータ"
                  slotProps={{
                    primary: {
                      sx: { mt: 1 }
                    }
                  }}
                />
              </ListItemButton>
            </ListItem>
            <ListItem disablePadding>
              <ListItemButton
                selected={selectedView === "week"}
                onClick={() => {
                  onViewChange?.("week");
                  if (isMobile) setMobileOpen(false);
                }}
                sx={{
                  borderRadius: 1,
                  mb: 1,
                  pl: 2,
                  py: 2,
                  alignItems: "flex-start",
                  "&.Mui-selected": {
                    bgcolor: "primary.main",
                    color: "white",
                    "&:hover": {
                      bgcolor: "primary.dark",
                    },
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 40, mt: 1 }}>
                  <DateRangeIcon />
                </ListItemIcon>
                <ListItemText 
                  primary="週のデータ"
                  slotProps={{
                    primary: {
                      sx: { mt: 1 }
                    }
                  }}
                />
              </ListItemButton>
            </ListItem>
          </List>
          <Divider sx={{ my: 2 }} />
        </>
      )}

      <Typography variant="h6" fontWeight={600} mb={2} color="text.secondary">
        クイックアクション
      </Typography>
      <List>
            <ListItem disablePadding>
              <ListItemButton
                component={Link}
                href="/"
                onClick={() => {
                  if (isMobile) setMobileOpen(false);
                }}
                selected={pathname === "/"}
                sx={{
                  borderRadius: 1,
                  mb: 1,
                  pl: 2,
                  py: 2,
                  alignItems: "flex-start",
                  "&.Mui-selected": {
                    bgcolor: "primary.main",
                    color: "white",
                    "&:hover": {
                      bgcolor: "primary.dark",
                    },
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 40, color: "inherit", mt: 1 }}>
                  <SendIcon />
                </ListItemIcon>
                <ListItemText 
                  primary="ダッシュボード"
                  slotProps={{
                    primary: {
                      sx: { mt: 1 }
                    }
                  }}
                />
              </ListItemButton>
            </ListItem>
            <ListItem disablePadding>
              <ListItemButton
                component={Link}
                href="/location"
                onClick={() => {
                  if (isMobile) setMobileOpen(false);
                }}
                selected={pathname === "/location"}
                sx={{
                  borderRadius: 1,
                  mb: 1,
                  pl: 2,
                  py: 2,
                  alignItems: "flex-start",
                  "&.Mui-selected": {
                    bgcolor: "primary.main",
                    color: "white",
                    "&:hover": {
                      bgcolor: "primary.dark",
                    },
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 40, color: "inherit", mt: 1 }}>
                  <LocationOnIcon />
                </ListItemIcon>
                <ListItemText 
                  primary="移動履歴"
                  slotProps={{
                    primary: {
                      sx: { mt: 1 }
                    }
                  }}
                />
              </ListItemButton>
            </ListItem>
            <ListItem disablePadding>
              <ListItemButton
                component={Link}
                href="/history"
                onClick={() => {
                  if (isMobile) setMobileOpen(false);
                }}
                selected={pathname === "/history"}
                sx={{
                  borderRadius: 1,
                  mb: 1,
                  pl: 2,
                  py: 2,
                  alignItems: "flex-start",
                  "&.Mui-selected": {
                    bgcolor: "primary.main",
                    color: "white",
                    "&:hover": {
                      bgcolor: "primary.dark",
                    },
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 40, color: "inherit", mt: 1 }}>
                  <TrendingUpIcon />
                </ListItemIcon>
                <ListItemText 
                  primary="行動グラフ"
                  slotProps={{
                    primary: {
                      sx: { mt: 1 }
                    }
                  }}
                />
              </ListItemButton>
            </ListItem>
      </List>

      <Divider sx={{ my: 2 }} />

      <Box sx={{ p: 2, bgcolor: "grey.100", borderRadius: 1 }}>
        <Typography variant="subtitle2" fontWeight={600} mb={1}>
          位置情報送信
        </Typography>
        <Button
          variant="contained"
          fullWidth
          size="small"
          onClick={getLocation}
          disabled={isSending}
          startIcon={isSending ? <CircularProgress size={16} /> : <SendIcon />}
          sx={{ mb: 1 }}
        >
          {isSending ? "送信中..." : "送信"}
        </Button>
        {status === "success" && (
          <Alert severity="success" sx={{ mt: 1, py: 0.5 }}>
            送信完了
          </Alert>
        )}
        {status === "error" && (
          <Alert severity="error" sx={{ mt: 1, py: 0.5 }}>
            送信失敗
          </Alert>
        )}
      </Box>
    </Box>
  );

  return (
    <>
      {/* モバイル用のメニューボタン */}
      {isMobile && (
        <IconButton
          color="inherit"
          aria-label="open drawer"
          edge="start"
          onClick={handleDrawerToggle}
          sx={{
            position: "fixed",
            top: 70,
            left: 10,
            zIndex: 1300,
            bgcolor: "white",
            boxShadow: 2,
            "&:hover": {
              bgcolor: "grey.100",
            },
          }}
        >
          <MenuIcon />
        </IconButton>
      )}

      {/* サイドバー */}
      <Drawer
        variant={isMobile ? "temporary" : "permanent"}
        open={isMobile ? mobileOpen : true}
        onClose={handleDrawerToggle}
        ModalProps={{
          keepMounted: true,
        }}
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: drawerWidth,
            boxSizing: "border-box",
            borderRight: "1px solid #e0e0e0",
            ...(isMobile
              ? {}
              : {
                  top: "64px",
                  height: "calc(100vh - 64px)",
                  position: "fixed",
                }),
          },
        }}
      >
        {drawerContent}
      </Drawer>
    </>
  );
}

