import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { LoadingState } from "../../../components/ui/spinner.jsx";
import { getMeApi } from "../services/authApi.js";
import { useAuthStore } from "../stores/authStore.js";

export default function ProtectedRoute({ allowedRoles }) {
  const location = useLocation();
  const { clearAuth, isAuthenticated, isVerified, setVerifiedUser, token, user } = useAuthStore();

  const allowedRolesKey = (allowedRoles || []).join(",");

  useEffect(() => {
    if (!isAuthenticated || !token || isVerified) return undefined;

    let active = true;
    const roles = allowedRolesKey ? allowedRolesKey.split(",") : [];
    getMeApi()
      .then((response) => {
        if (!active) return;
        const freshUser = response.data?.data?.user || response.data?.data;
        if (freshUser && (!roles.length || roles.includes(freshUser.role))) {
          setVerifiedUser(freshUser);
        } else {
          clearAuth();
        }
      })
      .catch(() => {
        if (active) clearAuth();
      });

    return () => {
      active = false;
    };
  }, [allowedRolesKey, clearAuth, isAuthenticated, isVerified, setVerifiedUser, token]);

  if (!isAuthenticated || !token) {
    return <Navigate replace state={{ from: location }} to="/login" />;
  }

  if (!isVerified) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <LoadingState label="Đang xác thực tài khoản..." />
      </div>
    );
  }

  if (allowedRoles?.length && !allowedRoles.includes(user?.role)) {
    return <Navigate replace state={{ from: location }} to="/login" />;
  }

  return <Outlet />;
}
