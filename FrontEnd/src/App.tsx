import { Outlet, useLocation } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { DashboardShell } from "./layouts/DashboardShell";
import { PublicLayout } from "./layouts/PublicLayout";

const publicPaths = new Set(["/login", "/signing-in"]);

function App() {
  const location = useLocation();
  const isPublic = publicPaths.has(location.pathname);

  if (isPublic) {
    return (
      <AuthProvider>
        <PublicLayout>
          <Outlet />
        </PublicLayout>
      </AuthProvider>
    );
  }

  return (
    <AuthProvider>
      <ProtectedRoute>
        <DashboardShell>
          <Outlet />
        </DashboardShell>
      </ProtectedRoute>
    </AuthProvider>
  );
}

export default App;
