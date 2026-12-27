import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldOff, ArrowLeft, Loader2 } from 'lucide-react';
import { ROLE_LABELS, getHomePathForRole, useAuth } from '../../context/AuthContext';

export function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F5EF] text-[#18231F]">
        <Loader2 className="h-6 w-6 animate-spin text-[#D97745]" />
        <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-[#526B52]">
          Verifying Session
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (
    Array.isArray(allowedRoles) &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(user.role)
  ) {
    const homePath = getHomePathForRole(user.role);
    return (
      <div className="flex min-h-[65vh] items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-[2px] border border-[#B84D43]/40 border-l-[3px] border-l-[#B84D43] bg-[#FCFCF8] p-7">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] bg-[#B84D43]/12 text-[#B84D43]">
              <ShieldOff className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#B84D43]">
                403 · Access Restricted
              </p>
              <h1 className="mt-1 font-serif text-[28px] leading-tight text-[#18231F]">
                Unauthorized Workspace
              </h1>
              <p className="mt-2 text-[13px] leading-relaxed text-[#4E5B53]">
                Your current role (
                <strong className="text-[#18231F]">
                  {ROLE_LABELS[user.role] || user.role}
                </strong>
                ) does not have permission to open{' '}
                <code className="font-mono text-[11.5px] text-[#18231F]">
                  {location.pathname}
                </code>
                . Backend endpoints enforce the same role checks.
              </p>
              <Link
                to={homePath}
                className="mt-5 inline-flex items-center gap-2 rounded-[2px] bg-[#18231F] px-4 py-2 font-mono text-[11.5px] font-medium text-[#F5F5EF] transition-colors hover:bg-[#2E4039]"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#D97745]" />
                Return to My Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
