import { Box, Button, Typography } from "@mui/material";
import type { PropsWithChildren } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { AppProvider } from "@toolpad/core/AppProvider";
import { DashboardLayout } from "@toolpad/core/DashboardLayout";
import { PageContainer } from "@toolpad/core/PageContainer";
import type { Navigation, Router } from "@toolpad/core/AppProvider";
import { useMemo } from "react";
import { APP_NAME } from "../app/constants";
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

const filterNavigation = (items: Navigation, permissions: string[]): Navigation =>
  items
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

export const DashboardShell = ({ children }: PropsWithChildren) => {
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useMemo(() => createImsAppTheme(), []);
  const { user, roles, permissions, logout } = useAuth();
  const isFullWidthGeneralPage =
    location.pathname === "/setup/general/location" ||
    location.pathname === "/setup/general/departments";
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
        slots={{
          appTitle: AppTitle,
          toolbarActions: () => <DashboardThemeToggle />,
          sidebarFooter: () => (
            <Box sx={{ px: 2, py: 1.5, borderTop: 1, borderColor: "divider" }}>
              <Typography variant="body2" fontWeight={600} noWrap>
                {user?.displayName ?? "Unknown User"}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 1 }} noWrap>
                {roles.join(", ") || "No role"}
              </Typography>
              <Button fullWidth variant="outlined" color="secondary" onClick={() => void logout()}>
                Logout
              </Button>
            </Box>
          )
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
