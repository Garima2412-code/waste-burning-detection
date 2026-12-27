import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertTriangle, Loader2, ShieldCheck, UserPlus } from 'lucide-react';
import { getHomePathForRole, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const PUBLIC_ROLE_OPTIONS = [
  {
    value: 'operator',
    label: 'Field Operator',
    description: 'Upload images, run AI detection, and submit/track incident reports.',
  },
  {
    value: 'officer',
    label: 'Municipal Officer',
    description: 'Review hotspots, create/assign interventions, and update response status.',
  },
];

export default function Register() {
  const { isAuthenticated, user, register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('operator');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated && user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password must be at least 8 characters and include a letter and a number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const createdUser = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      });
      addToast({
        title: 'Account created',
        message: `Signed in as ${createdUser.name} (${createdUser.role}).`,
        type: 'success',
      });
      navigate(getHomePathForRole(createdUser.role), { replace: true });
    } catch (err) {
      setError(err.message || 'Could not create account. Please verify your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F5F5EF] lg:grid-cols-12">
      {/* Left brand panel */}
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
              Account Provisioning
            </p>
          </div>
        </div>

        <div className="my-12 max-w-md lg:my-0">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#D97745]">
            Access Policy
          </p>
          <h1 className="mt-3 font-serif text-[40px] leading-[1.08] text-[#F5F5EF] sm:text-[46px]">
            Join the Environmental Response Network
          </h1>
          <p className="mt-4 text-[13.5px] leading-relaxed text-[#BCC6BC]">
            Public registration is limited to Field Operator and Municipal Officer accounts.
            Administrator accounts are provisioned strictly by system administrators or
            backend environment initialization.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10.5px] text-[#879B86]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#526B52]" />
          <span>Admin self-registration is blocked at both API and schema levels</span>
        </div>
      </aside>

      {/* Right registration form */}
      <main className="flex items-center justify-center px-6 py-10 lg:col-span-7 lg:px-14">
        <div className="w-full max-w-lg rounded-[2px] border border-[#C5C5B8] bg-[#FCFCF8] p-7 sm:p-9">
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#526B52]">
            Self-Registration
          </p>
          <h2 className="mt-1 font-serif text-[32px] leading-tight text-[#18231F]">
            Create Account
          </h2>
          <p className="mt-1 text-[13px] text-[#5B695F]">
            Select your operational role and configure your sign-in credentials.
          </p>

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
                htmlFor="reg-name"
                className="mb-1.5 block font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#3E4B43]"
              >
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Ananya Sharma"
                className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2.5 text-[13.5px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="mb-1.5 block font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#3E4B43]"
              >
                Email Address
              </label>
              <input
                id="reg-email"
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
              <span className="mb-1.5 block font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#3E4B43]">
                Account Role
              </span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {PUBLIC_ROLE_OPTIONS.map((opt) => {
                  const selected = role === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRole(opt.value)}
                      className={`rounded-[2px] border p-3 text-left transition-colors ${
                        selected
                          ? 'border-[#18231F] border-l-[3px] border-l-[#D97745] bg-[#18231F] text-[#F5F5EF]'
                          : 'border-[#C5C5B8] bg-[#F5F5EF] text-[#18231F] hover:border-[#18231F]'
                      }`}
                    >
                      <p className="text-[13px] font-semibold">{opt.label}</p>
                      <p
                        className={`mt-1 text-[11px] leading-snug ${
                          selected ? 'text-[#C6CFC5]' : 'text-[#5B695F]'
                        }`}
                      >
                        {opt.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-password"
                  className="mb-1.5 block font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#3E4B43]"
                >
                  Password
                </label>
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars, letter + digit"
                  className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2.5 text-[13px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-confirm"
                  className="mb-1.5 block font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#3E4B43]"
                >
                  Confirm Password
                </label>
                <input
                  id="reg-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-[2px] border border-[#C5C5B8] bg-[#F5F5EF] px-3 py-2.5 text-[13px] text-[#18231F] placeholder:text-[#879B86] focus:border-[#18231F] focus:bg-[#FCFCF8] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-[2px] bg-[#18231F] px-4 py-2.5 text-[13px] font-medium text-[#F5F5EF] transition-colors hover:bg-[#2E4039] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#D97745]" />
                  Creating Account...
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4 text-[#D97745]" />
                  Create Account
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-[#E3E3D9] pt-5 text-center text-[12.5px] text-[#5B695F]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#18231F] underline decoration-[#D97745] underline-offset-4 hover:text-[#A85326]"
            >
              Sign In
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
