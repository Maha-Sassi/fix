import { Box } from "@mui/material";
import { AppProvider } from "@toolpad/core/AppProvider";
import type { Navigation, Router } from "@toolpad/core/AppProvider";
import { PageContainer } from "@toolpad/core/PageContainer";
import { useMemo, useState, type PropsWithChildren } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { APP_NAME, AUTH_BYPASS } from "../app/constants";
import { navigation, navPermissions } from "../app/navigation";
import { createImsAppTheme } from "../app/theme";
import { useAuth } from "../auth/useAuth";
import {
  AppSidebar,
  SIDEBAR_COMPACT_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
  SIDEBAR_HEADER_HEIGHT,
  SIDEBAR_TRANSITION
} from "./AppSidebar";

const FULL_WIDTH_DATA_PATHS = new Set([
  "/setup/general/location",
  "/setup/general/departments",
  "/setup/general/epsas",
  "/setup/finance/banks",
  "/setup/finance/bank-generals",
  "/setup/finance/bank-serial-checks",
  "/setup/finance/chart-groups",
  "/setup/finance/chart-of-accounts",
  "/setup/finance/account-mappings",
  "/setup/hr/time-sheet-codes",
  "/setup/hr/holidays",
  "/afe/afes",
  "/human-resources/timesheets-attendance/timesheets"
]);

const EmptyPageHeader = () => null;

const filterNavigation = (
  items: Navigation,
  permissions: string[],
  parentPath = ""
): Navigation => {
  if (AUTH_BYPASS) return items;

  return items.flatMap((item) => {
    if (item.kind && item.kind !== "page") return [item];

    const segment = item.segment ?? "";
    const path =
      parentPath && !segment.includes("/") ? `${parentPath}/${segment}` : `/${segment}`;
    const permissionConfig = navPermissions.find((entry) => entry.path === path);
    const allowed = !permissionConfig?.permissions?.length
      ? true
      : permissionConfig.requireAll
        ? permissionConfig.permissions.every((permission) => permissions.includes(permission))
        : permissionConfig.permissions.some((permission) => permissions.includes(permission));

    if (!allowed) return [];

    return [
      {
        ...item,
        children: item.children
          ? filterNavigation(item.children, permissions, path)
          : undefined
      }
    ];
  });
};

export const DashboardShell = ({ children }: PropsWithChildren) => {
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useMemo(() => createImsAppTheme(), []);
  const { user, roles, permissions, logout } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const isEmployeesListPage = location.pathname === "/ellabib/employees/employees-list";
  const isEmployeeProfilePage = location.pathname.startsWith(
    "/ellabib/employees/employee-profile/"
  );
  const isHrDashboardPage = location.pathname === "/ellabib/hr-dashboard";
  const isReportsPage = location.pathname === "/ellabib/reports";
  const isJobsPage =
    location.pathname === "/ellabib/jobs" || location.pathname.startsWith("/ellabib/jobs/");
  const isEllabibDataPage =
    isEmployeesListPage ||
    isEmployeeProfilePage ||
    isHrDashboardPage ||
    isReportsPage ||
    isJobsPage;
  const isFullWidthDataPage =
    isEllabibDataPage || FULL_WIDTH_DATA_PATHS.has(location.pathname);
  const isDepartmentsPage = location.pathname === "/setup/general/departments";

  const router: Router = useMemo(
    () => ({
      pathname: location.pathname,
      searchParams: new URLSearchParams(location.search),
      navigate: (to) => navigate(typeof to === "string" ? to : to.toString())
    }),
    [location.pathname, location.search, navigate]
  );

  const filteredNavigation = useMemo(
    () => filterNavigation(navigation, permissions),
    [permissions]
  );
  const sidebarWidth = sidebarCollapsed ? SIDEBAR_COMPACT_WIDTH : SIDEBAR_EXPANDED_WIDTH;

  return (
    <AppProvider
      theme={theme}
      navigation={filteredNavigation}
      router={router}
      branding={{ title: APP_NAME, homeUrl: "/dashboard" }}
      session={{ user: { name: user?.displayName, email: user?.email } }}
      authentication={{ signIn: () => navigate("/login"), signOut: () => void logout() }}
    >
      <Box
        sx={{
          minHeight: "100vh",
          bgcolor: "background.default",
          "--app-sidebar-header-height": `${SIDEBAR_HEADER_HEIGHT}px`
        }}
      >
        <AppSidebar
          navigation={filteredNavigation}
          pathname={location.pathname}
          displayName={user?.displayName ?? "Unknown User"}
          roles={roles}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          onCollapsedChange={setSidebarCollapsed}
          onMobileOpenChange={setMobileSidebarOpen}
          onNavigate={navigate}
          onLogout={() => void logout()}
        />

        <Box
          component="main"
          sx={{
            minWidth: 0,
            width: { xs: "100%", md: `calc(100% - ${sidebarWidth}px)` },
            minHeight: "100vh",
            ml: { xs: 0, md: `${sidebarWidth}px` },
            pt: { xs: 6.5, md: 0 },
            bgcolor: "background.default",
            transition: `margin-left ${SIDEBAR_TRANSITION}, width ${SIDEBAR_TRANSITION}`
          }}
        >
          <PageContainer
            maxWidth={isFullWidthDataPage ? false : "lg"}
            slots={isEllabibDataPage ? { header: EmptyPageHeader } : undefined}
            sx={
              isEllabibDataPage
                ? { pt: 0, pb: 1, "& > .MuiStack-root": { my: 0, gap: 0 } }
                : isDepartmentsPage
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
        </Box>
      </Box>
    </AppProvider>
  );
};
