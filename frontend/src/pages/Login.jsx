import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, Loader2, LogIn, ShieldCheck } from 'lucide-react';
import { getHomePathForRole, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Login() {
  const { isAuthenticated, user, login, sessionExpiredNotice, clearSessionNotice } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated && user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    clearSessionNotice();

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const authenticatedUser = await login({ email: cleanEmail, password });
      addToast({
        title: `Welcome, ${authenticatedUser.name}`,
        message: `Signed in as ${authenticatedUser.role}.`,
        type: 'success',
        duration: 2800,
      });
      const fallback = getHomePathForRole(authenticatedUser.role);
      const fromPath = location.state?.from?.pathname;
      const redirectTo =
        fromPath && fromPath !== '/login' && fromPath !== '/register'
          ? fallback
          : fallback;
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Check your credentials and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F5F5EF] lg:grid-cols-12">
      {/* Left editorial charcoal brand panel */}
      <aside className="flex flex-col justify-between bg-[#18231F] px-8 py-10 text-[#F5F5EF] lg:col-span-5 lg:px-12 lg:py-14">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-[#526B52] bg-[#22302B]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
              <path
                d="M12 3.5C12 3.5 7 9.1 7 13.4C7 16.5 9.2 19 12 19C14.8 19 17 16.5 17 13.4C17 11.4 16 9.5 14.8 8.2C14.6 9.8 13.5 10.6 13.5 10.6C13.9 8.1 12 3.5 12 3.5Z"
                stroke="#D97745"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <path d="M5 20.5H19" stroke="#879B86" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <p className="text-[15px] font-semibold tracking-[-0.01em]">
              WasteWatch <span className="font-mono text-[11.5px] text-[#D97745]">AI</span>
            </p>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#879B86]">
              Air Intelligence Platform
            </p>
          </div>
        </div>

        <div className="my-12 max-w-md lg:my-0">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D97745]">
            Role-Based Monitoring Console
          </p>
          <h1 className="mt-3 font-serif text-[42px] leading-[1.06] tracking-[-0.01em] text-[#F5F5EF] sm:text-[48px]">
            Open Waste Burning Detection &amp; Hotspot Intervention
          </h1>
          <p className="mt-4 text-[13.5px] leading-relaxed text-[#BCC6BC]">
            Sign in with your verified WasteWatch AI account to access your assigned
            operational workspace — Field Operator detection uploads, Municipal Officer
            intervention management, or System Administration.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-3 border-t border-[#2E4039] pt-6 sm:grid-cols-3 lg:grid-cols-1">
            {[
              { code: '01', name: 'Administrator', desc: 'Full console & user governance' },
              { code: '02', name: 'Field Operator', desc: 'Image upload & incident tracking' },
              { code: '03', name: 'Municipal Officer', desc: 'Hotspot review & interventions' },
            ].map((item) => (
              <div key={item.code} className="flex items-start gap-3">
                <span className="font-mono text-[10.5px] text-[#D97745]">{item.code}</span>
                <div>
                  <p className="text-[12.5px] font-medium text-[#E8ECE7]">{item.name}</p>
                  <p className="text-[11.5px] text-[#879B86]">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10.5px] text-[#879B86]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#526B52]" />
          <span>Protected by scrypt hashing &amp; signed HS256 JWT sessions</span>
        </div>
      </aside>

      {/* Right form surface */}
      <main className="flex items-center justify-center px-6 py-12 lg:col-span-7 lg:px-14">
        <div className="w-full max-w-md rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] p-7 sm:p-9">
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#526B52]">
            Authentication
          </p>
          <h2 className="mt-1 font-serif text-[32px] leading-tight text-[#18231F]">
            Sign In to Console
          </h2>
          <p className="mt-1 text-[13px] text-[#5B695F]">
            Enter your registered email and password to continue.
          </p>

          {sessionExpiredNotice && !error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-[2px] border border-[#D97745]/45 border-l-[3px] border-l-[#D97745] bg-[#D97745]/8 px-3.5 py-2.5 text-[12.5px] text-[#8D441F]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97745]" />
              <span>{sessionExpiredNotice}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-[2px] border border-[#B84D43]/40 border-l-[3px] border-l-[#B84D43] bg-[#B84D43]/8 px-3.5 py-2.5 text-[12.5px] text-[#963830]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B84D43]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#3E4B43]"
              >
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@municipality.gov.in"
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2.5 text-[13.5px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#3E4B43]"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2.5 text-[13.5px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-[2px] bg-[#18231F] px-4 py-2.5 text-[13px] font-medium text-[#F5F5EF] transition-colors hover:bg-[#2E4039] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#D97745]" />
                  Verifying Credentials...
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4 text-[#D97745]" />
                  Sign In
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-[#E3E3D9] pt-5 text-center text-[12.5px] text-[#5B695F]">
            Need an Operator or Municipal Officer account?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#18231F] underline decoration-[#D97745] underline-offset-4 hover:text-[#A85326]"
            >
              Create Account
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
