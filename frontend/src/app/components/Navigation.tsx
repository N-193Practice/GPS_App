"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppBar, Toolbar, Typography, Button, Box, useMediaQuery, useTheme } from "@mui/material";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import HistoryIcon from "@mui/icons-material/History";
import SendIcon from "@mui/icons-material/Send";

export default function Navigation() {
  const pathname = usePathname();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const navItems = [
    { href: "/", label: "ダッシュボード", icon: <SendIcon /> },
    { href: "/location", label: "移動履歴", icon: <LocationOnIcon /> },
    { href: "/history", label: "行動グラフ", icon: <HistoryIcon /> },
  ];

  return (
    <AppBar position="fixed" elevation={2} sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
      <Toolbar sx={{ px: { xs: 1, sm: 2 }, minHeight: { xs: 56, sm: 64 } }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            mr: { xs: 1, sm: 4 },
            flexShrink: 0,
          }}
        >
          <LocationOnIcon sx={{ mr: { xs: 0.5, sm: 1 }, fontSize: { xs: 24, sm: 28 } }} />
          <Typography
            variant="h6"
            component="div"
            sx={{
              fontWeight: 600,
              fontSize: { xs: "1rem", sm: "1.25rem" },
            }}
          >
            {isMobile ? "GPS行動記録" : "GPS行動記録"}
          </Typography>
        </Box>
        {!isMobile && (
          <Box
            sx={{
              flexGrow: 1,
              display: "flex",
              gap: 1,
              overflowX: "auto",
              whiteSpace: "nowrap",
              "&::-webkit-scrollbar": { display: "none" },
              scrollbarWidth: "none",
              msOverflowStyle: "none",
            }}
          >
            {navItems.map((item) => (
              <Button
                key={item.href}
                component={Link}
                href={item.href}
                startIcon={item.icon}
                sx={{
                  color: "white",
                  flexShrink: 0,
                  px: 2,
                  backgroundColor:
                    pathname === item.href ? "rgba(255, 255, 255, 0.2)" : "transparent",
                  "&:hover": {
                    backgroundColor: "rgba(255, 255, 255, 0.15)",
                  },
                }}
              >
                {item.label}
              </Button>
            ))}
          </Box>
        )}
      </Toolbar>
    </AppBar>
  );
}
