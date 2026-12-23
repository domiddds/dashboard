import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Mail, Moon, Sun, User } from 'lucide-react';
import {
  authenticateUser,
  registerUser,
  type UserAccount,
} from '../utils/authStore';
import { isSupabaseConfigured } from '../utils/supabaseClient';
import { supabaseSignIn, supabaseSignUp } from '../utils/supabaseService';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreenProps {
  companyName: string;
  loginLogoUrl?: string;
  onAuthenticated: (account?: UserAccount) => void;
  isDark: boolean;
  onToggleDark: () => void;
}

export function AuthScreen({
  companyName,
  loginLogoUrl,
  onAuthenticated,
  isDark,
  onToggleDark,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [loginLogoUrl]);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError('');
    setInfo('');
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (mode === 'login') {
      if (isSupabaseConfigured) {
        setIsSubmitting(true);
        const result = await supabaseSignIn(email, password);
        setIsSubmitting(false);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        onAuthenticated();
        return;
      }

      const result = authenticateUser(email, password);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onAuthenticated(result.account);
      return;
    }

    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    if (isSupabaseConfigured) {
      setIsSubmitting(true);
      const result = await supabaseSignUp({
        email,
        password,
        fullName,
      });
      setIsSubmitting(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.needsEmailConfirmation) {
        setInfo(
          'Akun berhasil dibuat! Silakan cek kotak masuk email Anda untuk konfirmasi sebelum login.'
        );
        setPassword('');
        setConfirmPassword('');
        setMode('login');
        return;
      }
      onAuthenticated();
      return;
    }

    const result = registerUser({
      email,
      password,
      name: fullName,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onAuthenticated(result.account);
  };

  return (
    <div
      className="min-h-[100dvh] w-full flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 overflow-y-auto"
      style={{ borderTop: '3px solid var(--theme-accent)' }}
    >
      {/* Top Bar */}
      <div className="px-4 py-2.5 flex items-center justify-end gap-2 shrink-0">
        <PWAInstallButton compact />
        <button
          type="button"
          onClick={onToggleDark}
          aria-label="Ubah tema gelap atau terang"
          className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
        >
          {isDark ? (
            <>
              <Moon className="w-3.5 h-3.5 text-slate-300" />
              <span>Dark</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span>Light</span>
            </>
          )}
        </button>
      </div>

      {/* Centered Auth Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-4">
        <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden text-center">
          <div className="px-5 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            {loginLogoUrl && !logoError && (
              <div className="mb-2.5 flex items-center justify-center">
                <img
                  src={loginLogoUrl}
                  alt={companyName || 'Logo Perusahaan'}
                  onError={() => setLogoError(true)}
                  className="max-h-16 max-w-[180px] w-auto h-auto object-contain"
                />
              </div>
            )}
            <div
              className="text-[10.5px] font-semibold uppercase tracking-widest leading-none"
              style={{ color: 'var(--theme-accent-text)' }}
            >
              {companyName || 'Workflow Studio Indonesia'}
            </div>
            <h1 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-1 leading-tight">
              {mode === 'login' ? 'Masuk ke Dashboard' : 'Buat akun'}
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              {mode === 'login'
                ? 'Masukkan email dan kata sandi untuk membuka dashboard Anda.'
                : 'Daftar akun baru untuk mulai mengelola proyek Anda.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-4 space-y-2.5">
            {mode === 'register' && (
              <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 text-center">
                Nama Lengkap
                <div className="relative mt-1">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    autoComplete="name"
                    className="w-full h-8.5 pl-8 pr-8 text-xs text-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1"
                  />
                </div>
              </label>
            )}

            <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 text-center">
              Email
              <div className="relative mt-1">
                <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="nama@perusahaan.com"
                  autoComplete="email"
                  className="w-full h-8.5 pl-8 pr-8 text-xs text-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1"
                />
              </div>
            </label>

            <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 text-center">
              Kata Sandi
              <div className="relative mt-1">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={mode === 'register' ? 'Minimal 6 karakter' : 'Masukkan kata sandi'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full h-8.5 pl-8 pr-8 text-xs text-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 inline-flex items-center justify-center cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </label>

            {mode === 'register' && (
              <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 text-center">
                Konfirmasi Kata Sandi
                <div className="relative mt-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Ulangi kata sandi"
                    autoComplete="new-password"
                    className="w-full h-8.5 pl-8 pr-8 text-xs text-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1"
                  />
                </div>
              </label>
            )}

            {error && (
              <div
                role="alert"
                className="px-2.5 py-2 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 text-[11px] font-medium text-red-700 dark:text-red-300 leading-snug text-center"
              >
                {error}
              </div>
            )}

            {info && (
              <div
                role="status"
                className="px-2.5 py-2 rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/50 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 leading-snug text-center"
              >
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-9 rounded-md text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer mt-1"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-contrast)',
              }}
            >
              {isSubmitting
                ? 'Memproses...'
                : mode === 'login'
                ? 'Login'
                : 'Buat akun'}
            </button>

            <div className="pt-1 text-center">
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="text-xs font-medium underline underline-offset-2 hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--theme-accent-text)' }}
                >
                  Buat akun
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-xs font-medium underline underline-offset-2 hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--theme-accent-text)' }}
                >
                  Sudah punya akun? Login
                </button>
              )}
            </div>
          </form>
        </div>
      </main>

      <footer className="py-2.5 text-center text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
        Dominikus © 2026
      </footer>
    </div>
  );
}
