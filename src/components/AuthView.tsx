import React, { useState } from "react";
import { ArrowLeft, Lock, Mail, ShieldCheck, User as UserIcon } from "lucide-react";
import { ACADEMIC_DEPARTMENTS, HERO_IMAGE } from "../constants";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { CampusFixLogo } from "./ui/CampusFixLogo";

interface AuthViewProps {
  initialMode: "login" | "register" | "admin";
  onBack: () => void;
}

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? "";
  if (code === "auth/popup-closed-by-user") return "Sign-in window was closed before completing.";
  if (code === "auth/popup-blocked") return "Popup was blocked by the browser. Please allow popups and try again.";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "Invalid email address or password.";
  }
  if (code === "auth/email-already-in-use") return "An account with this email already exists. Try signing in instead.";
  if (code === "auth/weak-password") return "Password must be at least 6 characters.";
  if (code === "auth/operation-not-allowed") {
    return "Email/Password sign-in is not yet enabled in Firebase Console. Please use Google Sign-In above, or enable Email/Password under Authentication > Sign-in method.";
  }
  if (code === "auth/too-many-requests") return "Too many attempts. Please wait a moment and try again.";
  return err instanceof Error ? err.message : "Authentication failed. Please try again.";
}

export function AuthView({ initialMode, onBack }: AuthViewProps) {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, requestPasswordReset } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<"login" | "register" | "admin">(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetSent, setResetSent] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [studentIdNumber, setStudentIdNumber] = useState("");
  const [department, setDepartment] = useState(ACADEMIC_DEPARTMENTS[0]);
  const [phone, setPhone] = useState("");

  const handleGoogleSignIn = async () => {
    setError("");
    setLoading(true);
    try {
      await loginWithGoogle();
      showToast("success", "Signed in", "Welcome to Campus Fix.");
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResetSent(false);

    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (mode === "register" && displayName.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }

    setLoading(true);
    try {
      if (mode === "register") {
        await registerWithEmail({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
          studentIdNumber: studentIdNumber.trim(),
          department,
          phone: phone.trim(),
        });
        showToast(
          "success",
          "Account created",
          "A verification link has been sent to your email address."
        );
      } else {
        await loginWithEmail(email.trim(), password);
        showToast("success", "Signed in", "Welcome back to Campus Fix.");
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim() || !email.includes("@")) {
      setError("Enter your email address above first to receive a password reset link.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await requestPasswordReset(email.trim());
      setResetSent(true);
      showToast("info", "Reset link sent", "Check your inbox for password reset instructions.");
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Institutional Panel */}
      <div className="hidden lg:flex lg:col-span-5 relative bg-[#071426] flex-col justify-between p-10 overflow-hidden">
        <img
          src={HERO_IMAGE}
          alt="Campus Fix university buildings"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071426] via-[#0B1F3A]/85 to-[#0B1F3A]/70" />
        <div className="relative z-10">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </button>
          <div className="mt-10">
            <CampusFixLogo variant="light" />
          </div>
        </div>

        <div className="relative z-10 max-w-sm">
          <h2 className="text-2xl font-bold text-white leading-snug">
            Transparent campus maintenance from report to resolution.
          </h2>
          <p className="mt-3 text-sm text-slate-300 leading-relaxed">
            Every student account is isolated to its own complaints. Administrator privileges are
            strictly verified server-side against the campus authority allowlist.
          </p>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Secured with Firebase Authentication &amp; Firestore Rules
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 bg-[#F6F8FB]">
        <div className="w-full max-w-md mx-auto">
          <div className="lg:hidden mb-8 flex items-center justify-between">
            <CampusFixLogo variant="dark" />
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0B1F3A]"
            >
              <ArrowLeft className="h-4 w-4" />
              Home
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-7 sm:p-8 shadow-sm">
            {/* Segmented Mode Switch */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === "login"
                    ? "bg-white text-[#0B1F3A] shadow-sm"
                    : "text-slate-600 hover:text-[#0B1F3A]"
                }`}
              >
                Student Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === "register"
                    ? "bg-white text-[#0B1F3A] shadow-sm"
                    : "text-slate-600 hover:text-[#0B1F3A]"
                }`}
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("admin");
                  setError("");
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mode === "admin"
                    ? "bg-white text-[#0B1F3A] shadow-sm"
                    : "text-slate-600 hover:text-[#0B1F3A]"
                }`}
              >
                Admin Login
              </button>
            </div>

            <div className="mb-6">
              <h1 className="text-xl font-bold text-[#0B1F3A]">
                {mode === "register"
                  ? "Create student account"
                  : mode === "admin"
                    ? "Administrator sign in"
                    : "Sign in to Campus Fix"}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {mode === "register"
                  ? "Register to submit and track campus maintenance complaints."
                  : mode === "admin"
                    ? "Sign in with an authorized campus administrator account. Admin access cannot be self-registered."
                    : "Access your dashboard to report issues or track updates."}
              </p>
            </div>

            {mode === "admin" && (
              <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-900">
                <ShieldCheck className="h-4 w-4 text-[#0D9488] mt-0.5 shrink-0" />
                <span>
                  Role verification happens automatically against the campus administrator allowlist
                  after authentication.
                </span>
              </div>
            )}

            {/* Primary Recommended Google Sign-In */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1F3A] hover:bg-slate-50 transition-colors disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs font-medium text-slate-400">or with email</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 leading-relaxed"
              >
                {error}
              </div>
            )}

            {resetSent && (
              <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                Password reset email sent. Check your inbox and spam folder.
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <>
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="e.g., Priya Nair"
                        maxLength={120}
                        className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="auth-sid" className="block text-xs font-medium text-slate-700 mb-1">
                        Student ID (optional)
                      </label>
                      <input
                        id="auth-sid"
                        type="text"
                        value={studentIdNumber}
                        onChange={(e) => setStudentIdNumber(e.target.value)}
                        placeholder="e.g., CS2026-042"
                        maxLength={40}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-phone" className="block text-xs font-medium text-slate-700 mb-1">
                        Phone (optional)
                      </label>
                      <input
                        id="auth-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765..."
                        maxLength={30}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="auth-dept" className="block text-xs font-medium text-slate-700 mb-1">
                      Academic Department
                    </label>
                    <select
                      id="auth-dept"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0D9488] focus:outline-none"
                    >
                      {ACADEMIC_DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@university.edu"
                    maxLength={180}
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700">
                    Password
                  </label>
                  {mode !== "register" && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "register" ? "At least 6 characters" : "Enter password"}
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#112D52] transition-colors disabled:opacity-60"
              >
                {loading
                  ? "Please wait..."
                  : mode === "register"
                    ? "Create Student Account"
                    : mode === "admin"
                      ? "Sign In as Administrator"
                      : "Sign In"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
