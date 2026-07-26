import { Box, Button, Typography } from "@mui/material";
import type { PropsWithChildren } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { AppProvider } from "@toolpad/core/AppProvider";
import { DashboardLayout } from "@toolpad/core/DashboardLayout";
import { PageContainer } from "@toolpad/core/PageContainer";
import type { Navigation, Router } from "@toolpad/core/AppProvider";
import { useMemo } from "react";
import { APP_NAME, AUTH_BYPASS } from "../app/constants";
import { navigation, navPermissions } from "../app/navigation";
import { createImsAppTheme } from "../app/theme";
import { DashboardThemeToggle } from "../components/DashboardThemeToggle";
import { useAuth } from "../auth/useAuth";

const AppTitle = () => (
  <Box component={RouterLink} to="/dashboard" sx={{ display: "flex", alignItems: "center", gap: 1, textDecoration: "none" }}>
    <Box component="img" src="/logo.png" alt="IMS" sx={{ width: 40, height: 40 }} />
    <Typography color="text.primary" fontWeight={700}>
      {APP_NAME}
    </Typography>
  </Box>
);

const filterNavigation = (items: Navigation, permissions: string[]): Navigation => {
  if (AUTH_BYPASS) {
    return items;
  }

  return items
    .map((item) => {
      if (item.kind && item.kind !== "page") return item;
      const segment = item.segment ?? "";
      const path = `/${segment}`;
      const permissionConfig = navPermissions.find((entry) => entry.path === path);
      if (!permissionConfig?.permissions?.length) {
        return item;
      }
      const allowed = permissionConfig.requireAll
        ? permissionConfig.permissions.every((permission) => permissions.includes(permission))
        : permissionConfig.permissions.some((permission) => permissions.includes(permission));
      return allowed ? item : null;
    }).filter(Boolean) as Navigation;
};

export const DashboardShell = ({ children }: PropsWithChildren) => {
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useMemo(() => createImsAppTheme(), []);
  const { user, roles, permissions, logout } = useAuth();
  const isFullWidthGeneralPage =
    location.pathname === "/setup/general/location" ||
    location.pathname === "/setup/general/departments" ||
    location.pathname === "/setup/general/epsas" ||
    location.pathname === "/setup/finance/banks" ||
    location.pathname === "/setup/finance/bank-generals" ||
    location.pathname === "/setup/finance/bank-serial-checks" ||
    location.pathname === "/setup/finance/chart-groups" ||
    location.pathname === "/setup/finance/chart-of-accounts" ||
    location.pathname === "/setup/finance/account-mappings" ||
    location.pathname === "/setup/hr/time-sheet-codes" ||
    location.pathname === "/setup/hr/holidays" ||
    location.pathname === "/afe/afes" ||
    location.pathname === "/human-resources/timesheets-attendance/timesheets";
  const isDepartmentsPage = location.pathname === "/setup/general/departments";

  const router: Router = {
    pathname: location.pathname,
    searchParams: new URLSearchParams(location.search),
    navigate: (to) => {
      const url = typeof to === "string" ? to : to.toString();
      navigate(url);
    }
  };

  const filteredNavigation = filterNavigation(navigation, permissions);

  return (
    <AppProvider
      theme={theme}
      navigation={filteredNavigation}
      router={router}
      branding={{
        title: APP_NAME,
        logo: <AppTitle />, 
        homeUrl: "/dashboard"
      }}
      session={{
        user: {
          name: user?.displayName,
          email: user?.email
        }
      }}
      authentication={{
        signIn: () => navigate("/login"),
        signOut: () => void logout()
      }}
    >
      <DashboardLayout
        sidebarExpandedWidth={288}
        slots={{
          appTitle: AppTitle,
          toolbarActions: () => <DashboardThemeToggle />,
          sidebarFooter: () => (
            <Box
              sx={{
                px: 1.5,
                py: 1.25,
                borderTop: "1px dashed",
                borderColor: "divider"
              }}
            >
              <Typography
                variant="body2"
                fontWeight={650}
                noWrap
                sx={{ fontSize: "0.86rem", lineHeight: 1.3 }}
              >
                {user?.displayName ?? "Unknown User"}
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block", mb: 1, fontSize: "0.75rem" }}
                noWrap
              >
                {roles.join(", ") || "No role"}
              </Typography>
              <Button
                fullWidth
                size="small"
                variant="outlined"
                color="secondary"
                onClick={() => void logout()}
                sx={{ fontSize: "0.8rem", py: 0.65 }}
              >
                Logout
              </Button>
            </Box>
          )
        }}
        sx={{
          "& .MuiDrawer-paper": {
            borderRight: "1px solid",
            borderColor: "divider",
            color: "text.primary",
            bgcolor: "background.paper",
            backgroundImage: "none"
          },
          "[data-toolpad-color-scheme='dark'] & .MuiDrawer-paper": {
            bgcolor: "#111827",
            color: "#e5eefc"
          },
          "[data-toolpad-color-scheme='light'] & .MuiDrawer-paper": {
            bgcolor: "#f8fafc",
            color: "#0b1f3a"
          },
          "& .MuiDrawer-paper nav": {
            px: 0.75,
            pt: 1.25
          },
          // Top-level items
          "& .MuiDrawer-paper nav > .MuiList-root > .MuiListItem-root > .MuiListItemButton-root":
            {
              height: "auto",
              minHeight: 42,
              py: 0.7,
              px: 1.1,
              mb: 0.4,
              borderRadius: 1.5,
              border: "1px solid transparent",
              color: "inherit",
              transition: "background-color 140ms ease, border-color 140ms ease"
            },
          "[data-toolpad-color-scheme='dark'] & .MuiDrawer-paper nav > .MuiList-root > .MuiListItem-root > .MuiListItemButton-root:hover":
            {
              bgcolor: "rgba(143,179,255,0.08)",
              borderColor: "divider"
            },
          "[data-toolpad-color-scheme='light'] & .MuiDrawer-paper nav > .MuiList-root > .MuiListItem-root > .MuiListItemButton-root:hover":
            {
              bgcolor: "rgba(11,31,58,0.04)",
              borderColor: "divider"
            },
          "[data-toolpad-color-scheme='dark'] & .MuiDrawer-paper nav > .MuiList-root > .MuiListItem-root > .MuiListItemButton-root.Mui-selected":
            {
              bgcolor: "rgba(143,179,255,0.14)",
              borderColor: "rgba(143,179,255,0.28)"
            },
          "[data-toolpad-color-scheme='light'] & .MuiDrawer-paper nav > .MuiList-root > .MuiListItem-root > .MuiListItemButton-root.Mui-selected":
            {
              bgcolor: "rgba(11,31,58,0.07)",
              borderColor: "rgba(11,31,58,0.14)"
            },
          "& .MuiDrawer-paper .MuiListItemText-root": {
            whiteSpace: "normal",
            my: 0
          },
          // Nested / sub items: dashed guide line from parent
          "& .MuiDrawer-paper nav .MuiCollapse-root > .MuiList-root": {
            position: "relative",
            ml: 2.1,
            mt: 0.35,
            mb: 0.85,
            pl: 1.15,
            borderLeft: "1.5px dashed",
            borderColor: "divider",
            "&::before": {
              content: '""',
              position: "absolute",
              top: -4,
              left: -5,
              width: 8,
              height: 8,
              borderRadius: "50%",
              border: "1.5px dashed",
              borderColor: "divider",
              bgcolor: "background.paper"
            }
          },
          "[data-toolpad-color-scheme='dark'] & .MuiDrawer-paper nav .MuiCollapse-root > .MuiList-root":
            {
              borderColor: "rgba(148,163,184,0.35)",
              "&::before": {
                borderColor: "rgba(148,163,184,0.45)",
                bgcolor: "#111827"
              }
            },
          "[data-toolpad-color-scheme='light'] & .MuiDrawer-paper nav .MuiCollapse-root > .MuiList-root":
            {
              borderColor: "rgba(100,116,139,0.45)",
              "&::before": {
                borderColor: "rgba(100,116,139,0.5)",
                bgcolor: "#f8fafc"
              }
            },
          "& .MuiDrawer-paper nav .MuiCollapse-root .MuiListItemButton-root": {
            height: "auto",
            minHeight: 36,
            py: 0.45,
            px: 1,
            mb: 0.3,
            borderRadius: 1.25,
            position: "relative",
            color: "inherit",
            "&::before": {
              content: '""',
              position: "absolute",
              left: -10,
              top: "50%",
              width: 8,
              borderTop: "1.5px dashed",
              borderColor: "divider"
            }
          },
          "[data-toolpad-color-scheme='dark'] & .MuiDrawer-paper nav .MuiCollapse-root .MuiListItemButton-root::before":
            {
              borderColor: "rgba(148,163,184,0.35)"
            },
          "[data-toolpad-color-scheme='light'] & .MuiDrawer-paper nav .MuiCollapse-root .MuiListItemButton-root::before":
            {
              borderColor: "rgba(100,116,139,0.45)"
            },
          "& .MuiDrawer-paper .MuiListItemIcon-root": {
            minWidth: 34,
            mr: 0.9,
            color: "inherit",
            "& .MuiSvgIcon-root": {
              fontSize: 20
            }
          },
          "& .MuiDrawer-paper .MuiListItemText-primary": {
            fontSize: "0.9rem",
            fontWeight: 650,
            letterSpacing: "0.01em",
            lineHeight: 1.3,
            whiteSpace: "normal",
            color: "inherit"
          },
          "& .MuiDrawer-paper .MuiCollapse-root .MuiListItemText-primary": {
            fontSize: "0.84rem",
            fontWeight: 600,
            color: "text.secondary"
          },
          "& .MuiDrawer-paper .MuiCollapse-root .Mui-selected .MuiListItemText-primary":
            {
              color: "primary.main",
              fontWeight: 750
            },
          "& .MuiDrawer-paper .MuiDivider-root": {
            borderStyle: "dashed",
            borderColor: "divider",
            mx: 1.25,
            my: 1
          },
          "& .MuiDrawer-paper .MuiListSubheader-root": {
            fontSize: "0.72rem",
            fontWeight: 800,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            lineHeight: "30px",
            color: "text.secondary"
          }
        }}
      >
        <PageContainer
          maxWidth={isFullWidthGeneralPage ? false : "lg"}
          sx={
            isDepartmentsPage
              ? {
                  "& .MuiPageContainer-header": {
                    position: "sticky",
                    top: 0,
                    zIndex: 6,
                    pb: 1,
                    bgcolor: "background.default"
                  }
                }
              : undefined
          }
        >
          {children}
        </PageContainer>
      </DashboardLayout>
    </AppProvider>
  );
};
