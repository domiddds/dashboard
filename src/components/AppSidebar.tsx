import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Moon,
  ShieldCheck,
  Sun,
  User,
  UserCog,
  X,
} from 'lucide-react';
import type { ProfileConfig } from '../data/reservedData';
import type { AccountRole } from '../utils/authStore';
import { formatCompanyNameLines, formatFullNameLines } from '../utils/profileFormat';

export type ActivePageView = 'dashboard' | 'report' | 'account' | 'reminders';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function parseHexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { r: 37, g: 99, b: 235 };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function clampByte(val: number): number {
  if (Number.isNaN(val)) return 0;
  return Math.max(0, Math.min(255, Math.round(val)));
}

function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

interface AppSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  profile: ProfileConfig;
  companyName: string;
  email: string;
  role: AccountRole;
  activeView: ActivePageView;
  onNavigate: (view: ActivePageView) => void;
  onOpenVerification?: () => void;
  unreadChatCount?: number;
  onOpenChat?: () => void;
  onLogout: () => void;
  accentColor: string;
  onChangeAccentColor: (hex: string) => void;
  isDark: boolean;
  onToggleDark: () => void;
}

export function AppSidebar({
  isOpen,
  onClose,
  profile,
  companyName,
  email,
  role,
  activeView,
  onNavigate,
  onOpenVerification,
  unreadChatCount = 0,
  onOpenChat,
  onLogout,
  accentColor,
  onChangeAccentColor,
  isDark,
  onToggleDark,
}: AppSidebarProps) {
  const [avatarError, setAvatarError] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(accentColor.toLowerCase());
  const rgb = parseHexToRgb(accentColor);
  const [drafts, setDrafts] = useState<{ r: string; g: string; b: string }>({
    r: String(rgb.r),
    g: String(rgb.g),
    b: String(rgb.b),
  });
  const [channelErrors, setChannelErrors] = useState<{ r: string; g: string; b: string }>({
    r: '',
    g: '',
    b: '',
  });
  const paletteRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAvatarError(false);
  }, [profile.avatarUrl]);

  useEffect(() => {
    setHexDraft(accentColor.toLowerCase());
    const next = parseHexToRgb(accentColor);
    setDrafts({ r: String(next.r), g: String(next.g), b: String(next.b) });
    setChannelErrors({ r: '', g: '', b: '' });
  }, [accentColor]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPaletteOpen) {
          setIsPaletteOpen(false);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, isPaletteOpen, onClose]);

  useEffect(() => {
    if (!isPaletteOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (paletteRef.current && !paletteRef.current.contains(event.target as Node)) {
        setIsPaletteOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isPaletteOpen]);

  if (!isOpen) return null;

  const companyLines = formatCompanyNameLines(companyName);
  const fullNameLines = formatFullNameLines(profile.name);
  const initials = profile.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const mainNavItems: Array<{
    view: ActivePageView;
    label: string;
    icon: typeof UserCog;
  }> = [
    { view: 'account', label: 'Akun Saya', icon: UserCog },
    { view: 'report', label: 'Laporan Lengkap', icon: FileBarChart2 },
    { view: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  ];

  const handleSliderChange = (channel: 'r' | 'g' | 'b', rawValue: string) => {
    const num = clampByte(Number(rawValue));
    const nextRgb: RgbColor = { ...rgb, [channel]: num };
    setDrafts((prev) => ({ ...prev, [channel]: String(num) }));
    setChannelErrors((prev) => ({ ...prev, [channel]: '' }));
    onChangeAccentColor(rgbToHex(nextRgb));
  };

  const handleNumberInputChange = (channel: 'r' | 'g' | 'b', rawValue: string) => {
    setDrafts((prev) => ({ ...prev, [channel]: rawValue }));
    if (rawValue.trim() === '') {
      setChannelErrors((prev) => ({ ...prev, [channel]: '' }));
      return;
    }
    const parsed = Number(rawValue);
    if (Number.isNaN(parsed)) {
      setChannelErrors((prev) => ({ ...prev, [channel]: 'Harus 0–255' }));
      return;
    }
    if (parsed > 255) {
      setChannelErrors((prev) => ({ ...prev, [channel]: 'Maksimal 255!' }));
      return;
    }
    if (parsed < 0) {
      setChannelErrors((prev) => ({ ...prev, [channel]: 'Minimal 0!' }));
      return;
    }
    setChannelErrors((prev) => ({ ...prev, [channel]: '' }));
    onChangeAccentColor(rgbToHex({ ...rgb, [channel]: Math.round(parsed) }));
  };

  const handleNumberBlur = (channel: 'r' | 'g' | 'b') => {
    const parsed = Number(drafts[channel]);
    if (drafts[channel].trim() === '' || Number.isNaN(parsed) || parsed < 0 || parsed > 255) {
      setDrafts((prev) => ({ ...prev, [channel]: String(rgb[channel]) }));
      setChannelErrors((prev) => ({ ...prev, [channel]: '' }));
    }
  };

  const handleHexInputChange = (rawValue: string) => {
    setHexDraft(rawValue);
    const cleaned = rawValue.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
      onChangeAccentColor(`#${cleaned.toLowerCase()}`);
    }
  };

  const channels: Array<{
    key: 'r' | 'g' | 'b';
    label: string;
    value: number;
    gradient: string;
  }> = [
    {
      key: 'r',
      label: 'R',
      value: rgb.r,
      gradient: `linear-gradient(to right, rgb(0, ${rgb.g}, ${rgb.b}), rgb(255, ${rgb.g}, ${rgb.b}))`,
    },
    {
      key: 'g',
      label: 'G',
      value: rgb.g,
      gradient: `linear-gradient(to right, rgb(${rgb.r}, 0, ${rgb.b}), rgb(${rgb.r}, 255, ${rgb.b}))`,
    },
    {
      key: 'b',
      label: 'B',
      value: rgb.b,
      gradient: `linear-gradient(to right, rgb(${rgb.r}, ${rgb.g}, 0), rgb(${rgb.r}, ${rgb.g}, 255))`,
    },
  ];

  const activeError = channelErrors.r || channelErrors.g || channelErrors.b;
  const isRemindersActive = activeView === 'reminders';

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="Menu Navigasi"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[1px] transition-opacity"
        onMouseDown={onClose}
      />

      {/* Responsive Right Side Bar Panel */}
      <aside
        className="app-sidebar-panel z-10 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-y-auto transition-colors duration-200"
        style={{ borderTop: '3px solid var(--theme-accent)' }}
      >
        {/* Top Row: Close X at top right */}
        <div className="px-2.5 pt-2.5 pb-1 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu"
            title="Tutup menu"
            className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: 1 column normally; 2 columns (Profile left | Nav + Theme right) in phone landscape */}
        <div className="sidebar-phone-landscape-grid">
          {/* Profile Summary */}
          <div className="sidebar-profile-pane px-2.5 pt-1 pb-3 flex flex-col items-center text-center border-b border-slate-200 dark:border-slate-800 gap-2">
            <div
              className="text-[11px] font-bold uppercase tracking-wider leading-[1.1] break-words max-w-full"
              style={{ color: 'var(--theme-accent-text)' }}
            >
              {companyLines.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>

            <div className="w-full max-w-[140px] lg:max-w-[180px] aspect-square rounded-full overflow-hidden border-2 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
              {profile.avatarUrl && !avatarError ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-600 dark:text-slate-300 font-display font-semibold text-2xl">
                  {initials || <User className="w-8 h-8" />}
                </div>
              )}
            </div>

            <div className="min-w-0 max-w-full space-y-0.5">
              <div className="font-display text-xs lg:text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-none break-words">
                {fullNameLines.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
              <p className="text-[10.5px] text-slate-600 dark:text-slate-400 leading-tight break-words">
                {profile.role}
              </p>
              <p className="text-[9.5px] font-mono-tabular text-slate-400 dark:text-slate-500 break-all pt-0.5">
                {email}
              </p>
              <span
                className="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider"
                style={
                  role === 'admin'
                    ? {
                        backgroundColor: 'var(--theme-accent-soft)',
                        color: 'var(--theme-accent-text)',
                      }
                    : undefined
                }
              >
                {role === 'admin' ? 'Admin' : 'Anggota'}
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-2.5 flex flex-col gap-1.5 flex-1 min-w-0">
            {mainNavItems.map(({ view, label, icon: Icon }) => {
              const isActive = activeView === view;
              return (
                <button
                  key={view}
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate(view);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full px-2.5 py-2 rounded-md border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer text-left ${
                    isActive
                      ? ''
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                  style={
                    isActive
                      ? {
                          backgroundColor: 'var(--theme-accent)',
                          color: 'var(--theme-accent-contrast)',
                          borderColor: 'var(--theme-accent)',
                        }
                      : undefined
                  }
                >
                  <Icon
                    className="w-3.5 h-3.5 shrink-0"
                    style={
                      isActive
                        ? { color: 'var(--theme-accent-contrast)' }
                        : { color: 'var(--theme-accent-text)' }
                    }
                  />
                  <span className="leading-tight break-words">{label}</span>
                </button>
              );
            })}

            {/* Admin-only: Verifikasi Anggota OTP box directly below Dashboard */}
            {role === 'admin' && onOpenVerification && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenVerification();
                }}
                className="w-full px-2.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer text-left"
              >
                <ShieldCheck
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: 'var(--theme-accent-text)' }}
                />
                <span className="leading-tight break-words">Verifikasi Anggota</span>
              </button>
            )}

            {/* Bottom Group: Pengingat -> Keluar -> Compact side-by-side Color Circle & Dark/Light Switch */}
            <div className="mt-auto pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('reminders');
                }}
                aria-current={isRemindersActive ? 'page' : undefined}
                className={`w-full px-2.5 py-2 rounded-md border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer text-left ${
                  isRemindersActive
                    ? ''
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                }`}
                style={
                  isRemindersActive
                    ? {
                        backgroundColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-contrast)',
                        borderColor: 'var(--theme-accent)',
                      }
                    : undefined
                }
              >
                <Bell
                  className="w-3.5 h-3.5 shrink-0"
                  style={
                    isRemindersActive
                      ? { color: 'var(--theme-accent-contrast)' }
                      : { color: 'var(--theme-accent-text)' }
                  }
                />
                <span className="leading-tight break-words">Pengingat</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="w-full px-2.5 py-2 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-700 dark:text-red-300 flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer text-left"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="leading-tight">Keluar</span>
              </button>

              {/* One-line bottom controls: Color Circle (left), Dark/Light Switch, & Message Icon (bottom-right corner) */}
              <div ref={paletteRef} className="relative pt-1.5 flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPaletteOpen((prev) => !prev)}
                  aria-expanded={isPaletteOpen}
                  aria-label="Pilih warna tema template"
                  title="Pilih warna tema"
                  className="p-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:scale-110 transition-transform flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <span
                    className="w-4 h-4 rounded-full border border-black/20 dark:border-white/25 block"
                    style={{ backgroundColor: accentColor }}
                  />
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isDark}
                    aria-label="Ubah tema gelap atau terang"
                    title={isDark ? 'Mode Gelap' : 'Mode Terang'}
                    onClick={onToggleDark}
                    className="h-7 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    {isDark ? (
                      <Moon className="w-3.5 h-3.5 text-slate-300" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                    )}
                    <span
                      aria-hidden="true"
                      className="w-7 h-4 rounded-full p-0.5 transition-colors flex items-center shrink-0"
                      style={{
                        backgroundColor: isDark ? 'var(--theme-accent)' : '#CBD5E1',
                      }}
                    >
                      <span
                        className={`w-3 h-3 rounded-full shadow-sm transition-transform duration-150 ${
                          isDark ? 'translate-x-3' : 'translate-x-0 bg-white'
                        }`}
                        style={
                          isDark ? { backgroundColor: 'var(--theme-accent-contrast)' } : undefined
                        }
                      />
                    </span>
                  </button>

                  {onOpenChat && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenChat();
                      }}
                      aria-label={
                        unreadChatCount > 0
                          ? `Buka pesan (${unreadChatCount} belum dibaca)`
                          : 'Buka pesan'
                      }
                      title="Pesan Tim"
                      className="relative h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <MessageCircle
                        className="w-3.5 h-3.5"
                        style={{ color: 'var(--theme-accent-text)' }}
                      />
                      {unreadChatCount > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-red-600 text-white text-[9px] font-bold font-mono-tabular flex items-center justify-center leading-none shadow-sm">
                          {unreadChatCount > 99 ? '99+' : unreadChatCount}
                        </span>
                      )}
                    </button>
                  )}
                </div>

                {/* Floating RGB Popup */}
                {isPaletteOpen && (
                  <div
                    role="dialog"
                    aria-label="Pemilih warna RGB tema"
                    className="fixed z-[60] bottom-14 right-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl"
                  >
                    <div className="flex items-center gap-3">
                      <div className="space-y-1.5">
                        {channels.map((ch) => {
                          const hasErr = Boolean(channelErrors[ch.key]);
                          return (
                            <div key={ch.key} className="flex items-center gap-1.5">
                              <label
                                htmlFor={`sidebar-rgb-${ch.key}`}
                                className="w-3 text-[11px] font-bold font-mono-tabular text-slate-700 dark:text-slate-300 shrink-0"
                              >
                                {ch.label}
                              </label>
                              <input
                                id={`sidebar-rgb-${ch.key}`}
                                type="range"
                                min={0}
                                max={255}
                                value={ch.value}
                                onChange={(e) => handleSliderChange(ch.key, e.target.value)}
                                className="w-[100px] shrink-0 h-1.5 rounded-full appearance-none cursor-pointer border border-black/10 dark:border-white/15"
                                style={{ background: ch.gradient }}
                              />
                              <input
                                type="number"
                                value={drafts[ch.key]}
                                onChange={(e) => handleNumberInputChange(ch.key, e.target.value)}
                                onBlur={() => handleNumberBlur(ch.key)}
                                aria-label={`Nilai ${ch.label} (0-255)`}
                                className={`w-11 h-6 px-1 text-center font-mono-tabular text-[11px] rounded border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 ${
                                  hasErr
                                    ? 'border-red-500 text-red-600'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              />
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex flex-col items-center justify-center gap-1.5 shrink-0 pl-2 border-l border-slate-200 dark:border-slate-800">
                        <span
                          aria-label="Pratinjau warna"
                          className="w-10 h-10 rounded-full border border-black/20 dark:border-white/25 block"
                          style={{ backgroundColor: accentColor }}
                        />
                        <input
                          type="text"
                          value={hexDraft}
                          onChange={(e) => handleHexInputChange(e.target.value)}
                          onBlur={() => setHexDraft(accentColor.toLowerCase())}
                          placeholder="#220022"
                          maxLength={7}
                          spellCheck={false}
                          aria-label="Kode warna hex"
                          className="w-[66px] h-6 px-1 text-center font-mono-tabular text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>

                    {activeError && (
                      <p className="mt-1.5 text-[10px] font-medium text-red-600 dark:text-red-400">
                        Nilai RGB tidak valid: {activeError} (rentang 0–255)
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </nav>
        </div>
      </aside>
    </div>
  );
}
