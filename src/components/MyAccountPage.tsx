import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Mail,
  Menu,
  Music,
  Play,
  Save,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import type { ProfileConfig } from '../data/reservedData';
import {
  verifyAccountPassword,
  type SafeUserAccount,
} from '../utils/authStore';
import { requestMemberOtp, verifyMemberOtp } from '../utils/otpStore';
import {
  COMPANY_NAME_TOO_LONG_WARNING,
  isCompanyNameTooLong,
} from '../utils/profileFormat';
import { isSupabaseConfigured } from '../utils/supabaseClient';
import { supabaseVerifyPassword } from '../utils/supabaseService';

type AccountUpdateResult =
  | { ok: true; message?: string }
  | { ok: false; error: string };

interface MyAccountPageProps {
  currentAccount: SafeUserAccount;
  onBack: () => void;
  onOpenMenu: () => void;
  onUpdateAccount: (params: {
    profile?: Partial<ProfileConfig>;
    newEmail?: string;
    newPassword?: string;
  }) => AccountUpdateResult | Promise<AccountUpdateResult>;
}

export function MyAccountPage({
  currentAccount,
  onBack,
  onOpenMenu,
  onUpdateAccount,
}: MyAccountPageProps) {
  const isAdmin = currentAccount.role === 'admin';
  const [profile, setProfile] = useState<ProfileConfig>(currentAccount.data.profile);
  const [avatarError, setAvatarError] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [ringtoneError, setRingtoneError] = useState('');
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const [profileStatus, setProfileStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Email & Kata Sandi state
  const [newEmail, setNewEmail] = useState(currentAccount.email);
  const [oldPassword, setOldPassword] = useState('');
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [isPasswordUnlocked, setIsPasswordUnlocked] = useState(isAdmin);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Admin-issued 6-digit OTP popup (1-minute expiry, bypasses Supabase email limits)
  const [showVerifyPopup, setShowVerifyPopup] = useState(false);
  const [otpExpiresAt, setOtpExpiresAt] = useState<number | null>(null);
  const [otpNowMs, setOtpNowMs] = useState<number>(() => Date.now());
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [popupError, setPopupError] = useState('');
  const [popupInfo, setPopupInfo] = useState('');

  const [securityStatus, setSecurityStatus] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  const stopPreviewAudio = () => {
    const audio = previewAudioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      previewAudioRef.current = null;
    }
    setIsPlayingPreview(false);
  };

  useEffect(() => {
    setProfile(currentAccount.data.profile);
    setAvatarError(false);
    setLogoError(false);
    stopPreviewAudio();
  }, [currentAccount.data.profile]);

  useEffect(() => {
    return () => {
      stopPreviewAudio();
    };
  }, []);

  useEffect(() => {
    setNewEmail(currentAccount.email);
  }, [currentAccount.email]);

  useEffect(() => {
    setIsPasswordUnlocked(isAdmin);
  }, [isAdmin]);

  useEffect(() => {
    if (!showVerifyPopup) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setShowVerifyPopup(false);
      }
    };
    document.addEventListener('keydown', handleEsc, true);
    return () => document.removeEventListener('keydown', handleEsc, true);
  }, [showVerifyPopup]);

  useEffect(() => {
    if (!showVerifyPopup || !otpExpiresAt) return;
    setOtpNowMs(Date.now());
    const id = window.setInterval(() => {
      setOtpNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [showVerifyPopup, otpExpiresAt]);

  const companyTooLong = isAdmin && isCompanyNameTooLong(profile.companyName);

  const initials = profile.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;

      const img = new Image();
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setProfile((prev) => ({
            ...prev,
            avatarUrl: canvas.toDataURL('image/jpeg', 0.85),
          }));
        } else {
          setProfile((prev) => ({ ...prev, avatarUrl: result }));
        }
        setAvatarError(false);
      };
      img.onerror = () => {
        setProfile((prev) => ({ ...prev, avatarUrl: result }));
        setAvatarError(false);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;

      const img = new Image();
      img.onload = () => {
        const maxDim = 320;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setProfile((prev) => ({
            ...prev,
            loginLogoUrl: canvas.toDataURL('image/png'),
          }));
        } else {
          setProfile((prev) => ({ ...prev, loginLogoUrl: result }));
        }
        setLogoError(false);
      };
      img.onerror = () => {
        setProfile((prev) => ({ ...prev, loginLogoUrl: result }));
        setLogoError(false);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const handleRingtoneUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setRingtoneError('');
    if (!file) return;

    const isMp3 =
      file.type === 'audio/mpeg' ||
      file.type === 'audio/mp3' ||
      /\.mp3$/i.test(file.name);
    if (!isMp3) {
      setRingtoneError('Format file harus berupa MP3 (.mp3).');
      return;
    }

    const maxBytes = 1.5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setRingtoneError('Ukuran file MP3 maksimal 1,5 MB agar sinkronisasi server tetap cepat.');
      return;
    }

    stopPreviewAudio();
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setRingtoneError('Gagal membaca file MP3.');
        return;
      }
      setProfile((prev) => ({
        ...prev,
        ringtoneUrl: result,
        ringtoneName: file.name,
      }));
    };
    reader.onerror = () => {
      setRingtoneError('Gagal membaca file MP3.');
    };
    reader.readAsDataURL(file);
  };

  const handleTogglePreviewRingtone = () => {
    if (isPlayingPreview) {
      stopPreviewAudio();
      return;
    }
    const src = profile.ringtoneUrl?.trim();
    if (!src) return;
    setRingtoneError('');
    const audio = new Audio(src);
    audio.onended = () => {
      setIsPlayingPreview(false);
      previewAudioRef.current = null;
    };
    previewAudioRef.current = audio;
    audio
      .play()
      .then(() => setIsPlayingPreview(true))
      .catch(() => {
        setRingtoneError('Gagal memutar audio. Pastikan file MP3 valid.');
        previewAudioRef.current = null;
        setIsPlayingPreview(false);
      });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);

    if (isAdmin && isCompanyNameTooLong(profile.companyName)) {
      setProfileStatus({ type: 'error', message: COMPANY_NAME_TOO_LONG_WARNING });
      return;
    }

    const res = await onUpdateAccount({
      profile: {
        name: profile.name.trim(),
        role: profile.role.trim(),
        avatarUrl: profile.avatarUrl,
        ringtoneUrl: profile.ringtoneUrl ?? '',
        ringtoneName: profile.ringtoneName ?? '',
        ...(isAdmin
          ? {
              companyName: profile.companyName.trim(),
              synologyUrl: profile.synologyUrl?.trim() ?? '',
              salesList: profile.salesList ?? '',
              loginLogoUrl: profile.loginLogoUrl ?? '',
            }
          : {}),
      },
    });

    if (!res.ok) {
      setProfileStatus({ type: 'error', message: res.error });
      return;
    }

    setProfileStatus({
      type: 'success',
      message: res.message ?? 'Data profil berhasil disimpan.',
    });
  };

  const requestAdminOtpPopup = async (reasonMessage: string) => {
    setIsRequestingOtp(true);
    setPopupError('');
    const res = await requestMemberOtp({
      userId: currentAccount.id,
      memberName: currentAccount.data.profile.name || currentAccount.email,
    });
    setIsRequestingOtp(false);

    if (!res.ok) {
      setSecurityStatus({ type: 'error', message: res.error });
      if (showVerifyPopup) {
        setPopupError(res.error);
      }
      return;
    }

    setOtpExpiresAt(res.expiresAt);
    setOtpNowMs(Date.now());
    setCodeInput('');
    setPopupError('');
    setPopupInfo(
      `${reasonMessage} Permintaan OTP 6 digit telah dikirim ke Admin. Hubungi Admin untuk mendapatkan kode dari menu "Verifikasi Anggota" (berlaku 1 menit).`
    );
    setShowVerifyPopup(true);
  };

  const handleForgotPasswordAction = async () => {
    setSecurityStatus(null);
    await requestAdminOtpPopup('Verifikasi ganti kata sandi.');
  };

  const handleVerifyOldPassword = async () => {
    setSecurityStatus(null);
    if (!oldPassword) {
      setSecurityStatus({
        type: 'error',
        message: 'Masukkan kata sandi lama terlebih dahulu.',
      });
      return;
    }

    const isValid = isSupabaseConfigured
      ? await supabaseVerifyPassword(currentAccount.email, oldPassword)
      : verifyAccountPassword(currentAccount.id, oldPassword);

    if (isValid) {
      setIsPasswordUnlocked(true);
      setSecurityStatus({
        type: 'success',
        message: 'Kata sandi lama cocok. Silakan masukkan kata sandi baru.',
      });
    } else {
      await requestAdminOtpPopup('Kata sandi lama tidak cocok.');
    }
  };

  const handleConfirmCodePopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setPopupError('');
    if (!otpExpiresAt || Date.now() > otpExpiresAt) {
      setPopupError('Kode OTP sudah kedaluwarsa (1 menit). Silakan minta kode baru.');
      return;
    }

    setIsVerifyingOtp(true);
    const res = await verifyMemberOtp({
      userId: currentAccount.id,
      code: codeInput,
    });
    setIsVerifyingOtp(false);

    if (!res.ok) {
      setPopupError(res.error);
      return;
    }

    setIsPasswordUnlocked(true);
    setShowVerifyPopup(false);
    setOtpExpiresAt(null);
    setCodeInput('');
    setSecurityStatus({
      type: 'success',
      message: 'Kode OTP benar! Silakan masukkan kata sandi baru Anda.',
    });
  };

  const handleSaveSecurity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityStatus(null);

    const cleanedEmail = newEmail.trim().toLowerCase();
    const emailChanged = cleanedEmail !== currentAccount.email;
    const passwordChanged = newPassword.length > 0;

    if (!emailChanged && !passwordChanged) {
      setSecurityStatus({
        type: 'error',
        message: 'Tidak ada perubahan email atau kata sandi untuk disimpan.',
      });
      return;
    }

    if (!cleanedEmail || !cleanedEmail.includes('@')) {
      setSecurityStatus({
        type: 'error',
        message: 'Masukkan alamat email yang valid.',
      });
      return;
    }

    if (passwordChanged) {
      if (!isAdmin && !isPasswordUnlocked) {
        setSecurityStatus({
          type: 'error',
          message:
            'Verifikasi kata sandi lama terlebih dahulu sebelum mengganti kata sandi.',
        });
        return;
      }
      if (newPassword.length < 6) {
        setSecurityStatus({
          type: 'error',
          message: 'Kata sandi baru minimal 6 karakter.',
        });
        return;
      }
      if (newPassword !== confirmPassword) {
        setSecurityStatus({
          type: 'error',
          message: 'Konfirmasi kata sandi baru tidak cocok.',
        });
        return;
      }
    }

    const res = await onUpdateAccount({
      newEmail: emailChanged ? cleanedEmail : undefined,
      newPassword: passwordChanged ? newPassword : undefined,
    });

    if (!res.ok) {
      setSecurityStatus({ type: 'error', message: res.error });
      return;
    }

    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    if (!isAdmin) {
      setIsPasswordUnlocked(false);
    }
    setSecurityStatus({
      type: 'success',
      message: res.message ?? 'Email dan/atau kata sandi berhasil diperbarui.',
    });
  };

  return (
    <div
      className="flex-1 min-h-0 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden"
      style={{ borderTop: '3px solid var(--theme-accent)' }}
    >
      {/* Top Header */}
      <header className="px-3 md:px-6 py-2.5 md:py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke Dashboard"
            title="Kembali (Esc)"
            className="h-8 w-8 px-0 lg:w-auto lg:px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Kembali</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-sm md:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              AKUN SAYA
            </h1>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
              {isAdmin
                ? 'Mode Admin'
                : `${currentAccount.data.profile.name} | ${currentAccount.data.profile.role}`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Buka menu"
          title="Menu"
          className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>
      </header>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 md:p-6">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Profile Card */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 md:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row items-center gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="relative w-24 h-24 md:w-28 md:h-28 rounded-full overflow-hidden border-2 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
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

              <div className="flex-1 text-center sm:text-left space-y-2">
                <div
                  className="font-display text-sm font-bold text-slate-900 dark:text-slate-100"
                  style={isAdmin ? { color: 'var(--theme-accent-text)' } : undefined}
                >
                  {isAdmin ? 'Admin' : 'Anggota'}
                </div>

                <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                  <label className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <Camera className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent-text)' }} />
                    <span>Ganti Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>

                  {profile.avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setProfile((prev) => ({ ...prev, avatarUrl: '' }))}
                      className="h-8 px-2.5 rounded-md border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Admin-only: Nama Perusahaan */}
              {isAdmin && (
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                    Nama Perusahaan (Maks. 4 kata)
                  </label>
                  <input
                    type="text"
                    value={profile.companyName}
                    onChange={(e) =>
                      setProfile((prev) => ({ ...prev, companyName: e.target.value }))
                    }
                    className={`h-9 w-full px-3 rounded-md border text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                      companyTooLong
                        ? 'border-red-500 focus:border-red-500'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  />
                  {companyTooLong && (
                    <p className="text-[11px] font-medium text-red-600 dark:text-red-400 mt-1">
                      {COMPANY_NAME_TOO_LONG_WARNING}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={profile.name}
                  onChange={(e) => setProfile((prev) => ({ ...prev, name: e.target.value }))}
                  className="h-9 w-full px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  Jabatan
                </label>
                <input
                  type="text"
                  value={profile.role}
                  onChange={(e) => setProfile((prev) => ({ ...prev, role: e.target.value }))}
                  className="h-9 w-full px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Admin-only: Link Folder Synology & Daftar Sales */}
              {isAdmin && (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                      Link Folder Synology
                    </label>
                    <input
                      type="url"
                      value={profile.synologyUrl ?? ''}
                      onChange={(e) =>
                        setProfile((prev) => ({ ...prev, synologyUrl: e.target.value }))
                      }
                      placeholder="https://..."
                      className="h-9 w-full px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                      Daftar Sales (pisahkan dengan ;)
                    </label>
                    <input
                      type="text"
                      value={profile.salesList ?? ''}
                      onChange={(e) =>
                        setProfile((prev) => ({ ...prev, salesList: e.target.value }))
                      }
                      placeholder="Mba Umi; Mas Budi; ..."
                      className="h-9 w-full px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {/* Admin-only: Logo Halaman Login */}
                  <div className="md:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="w-24 h-16 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center p-1.5 shrink-0 mx-auto sm:mx-0">
                      {profile.loginLogoUrl && !logoError ? (
                        <img
                          src={profile.loginLogoUrl}
                          alt="Logo halaman login"
                          onError={() => setLogoError(true)}
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <ImagePlus className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          Logo Halaman Login
                        </div>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                          Tampil di halaman masuk untuk semua pengguna (PNG transparan disarankan).
                        </p>
                      </div>
                      <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                        <label className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent-text)' }} />
                          <span>{profile.loginLogoUrl ? 'Ganti Logo' : 'Unggah Logo'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            onChange={handleLogoUpload}
                            className="hidden"
                          />
                        </label>
                        {profile.loginLogoUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setProfile((prev) => ({ ...prev, loginLogoUrl: '' }));
                              setLogoError(false);
                            }}
                            className="h-8 px-2.5 rounded-md border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* All Users (Admin & Anggota): Nada Dering Pengingat (MP3) */}
              <div className="md:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--theme-accent-soft)',
                        color: 'var(--theme-accent-text)',
                      }}
                    >
                      <Music className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        Nada Dering Pengingat (MP3)
                      </div>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                        {profile.ringtoneUrl
                          ? profile.ringtoneName || 'Nada dering kustom (MP3)'
                          : 'Belum ada nada dering. Unggah file .mp3 (maks. 1,5 MB).'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <label className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent-text)' }} />
                      <span>{profile.ringtoneUrl ? 'Ganti MP3' : 'Pilih MP3'}</span>
                      <input
                        type="file"
                        accept="audio/mpeg,.mp3"
                        onChange={handleRingtoneUpload}
                        className="hidden"
                      />
                    </label>

                    {profile.ringtoneUrl && (
                      <>
                        <button
                          type="button"
                          onClick={handleTogglePreviewRingtone}
                          className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          {isPlayingPreview ? (
                            <>
                              <Square className="w-3 h-3 fill-current" style={{ color: 'var(--theme-accent-text)' }} />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 fill-current" style={{ color: 'var(--theme-accent-text)' }} />
                              <span>Putar</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            stopPreviewAudio();
                            setRingtoneError('');
                            setProfile((prev) => ({
                              ...prev,
                              ringtoneUrl: '',
                              ringtoneName: '',
                            }));
                          }}
                          className="h-8 px-2.5 rounded-md border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {ringtoneError && (
                  <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                    {ringtoneError}
                  </p>
                )}
              </div>
            </div>

            {profileStatus && (
              <div
                className={`rounded-md px-3 py-2 text-xs font-medium flex items-center gap-2 ${
                  profileStatus.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60'
                    : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60'
                }`}
              >
                {profileStatus.type === 'success' && (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{profileStatus.message}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={companyTooLong}
                className="h-9 px-4 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-contrast)',
                }}
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Profil</span>
              </button>
            </div>
          </form>

          {/* Email & Kata Sandi Card */}
          <form
            onSubmit={handleSaveSecurity}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 md:p-6 space-y-4"
          >
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <KeyRound className="w-4 h-4" style={{ color: 'var(--theme-accent-text)' }} />
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Email &amp; Kata Sandi
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isAdmin
                    ? 'Sebagai Admin, Anda dapat mengubah email dan kata sandi secara langsung.'
                    : 'Untuk mengganti kata sandi, masukkan kata sandi lama Anda terlebih dahulu.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  Alamat Email
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="h-9 w-full pl-9 pr-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Anggota: Old Password Verification Gate */}
              {!isAdmin && !isPasswordUnlocked && (
                <div className="md:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Kata Sandi Lama
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showOldPassword ? 'text' : 'password'}
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        placeholder="Masukkan kata sandi lama"
                        className="h-9 w-full px-3 pr-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOldPassword((v) => !v)}
                        aria-label="Tampilkan kata sandi lama"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showOldPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleVerifyOldPassword}
                      className="h-9 px-3.5 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
                    >
                      Verifikasi
                    </button>
                  </div>
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      disabled={isRequestingOtp}
                      onClick={() => void handleForgotPasswordAction()}
                      className="text-[11px] font-medium underline underline-offset-2 cursor-pointer hover:opacity-80 disabled:opacity-50"
                      style={{ color: 'var(--theme-accent-text)' }}
                    >
                      {isRequestingOtp
                        ? 'Meminta OTP...'
                        : 'Lupa kata sandi? Minta kode OTP ke Admin'}
                    </button>
                  </div>
                </div>
              )}

              {/* New Password fields (visible for Admin or after Anggota verifies old password / 6-digit code) */}
              {(isAdmin || isPasswordUnlocked) && (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                      Kata Sandi Baru (Opsional)
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min. 6 karakter"
                        className="h-9 w-full px-3 pr-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        aria-label="Tampilkan kata sandi baru"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                      Konfirmasi Kata Sandi Baru
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi kata sandi baru"
                        className="h-9 w-full px-3 pr-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label="Tampilkan konfirmasi kata sandi"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {securityStatus && (
              <div
                className={`rounded-md px-3 py-2 text-xs font-medium break-words ${
                  securityStatus.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60'
                    : securityStatus.type === 'info'
                    ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60'
                    : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60'
                }`}
              >
                {securityStatus.message}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="h-9 px-4 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-contrast)',
                }}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Perbarui Email / Kata Sandi</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Admin-Issued 6-Digit OTP Verification Popup (1-minute expiry) */}
      {showVerifyPopup && (() => {
        const remainingMs = otpExpiresAt ? Math.max(0, otpExpiresAt - otpNowMs) : 0;
        const remainingSecs = Math.ceil(remainingMs / 1000);
        const isExpired = remainingMs <= 0;
        const countdownLabel = `00:${String(remainingSecs).padStart(2, '0')}`;
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Verifikasi OTP 6 Digit"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          >
            <form
              onSubmit={(e) => void handleConfirmCodePopup(e)}
              className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-4 space-y-3"
              style={{ borderTop: '3px solid var(--theme-accent)' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" style={{ color: 'var(--theme-accent-text)' }} />
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    Verifikasi OTP (6 Digit)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowVerifyPopup(false)}
                  aria-label="Tutup"
                  className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="rounded-md border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/40 p-2.5 text-[11px] text-blue-700 dark:text-blue-300 leading-snug break-words">
                {popupInfo}
              </div>

              <div className="flex items-center justify-center gap-2 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">
                  Sisa waktu OTP:
                </span>
                <span
                  className={`font-orbitron font-bold ${
                    isExpired || remainingSecs <= 15
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {isExpired ? 'Kedaluwarsa' : countdownLabel}
                </span>
              </div>

              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                disabled={isExpired}
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (popupError) setPopupError('');
                }}
                placeholder="000000"
                className="h-10 w-full px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-center font-orbitron text-base tracking-[0.35em] text-slate-900 dark:text-slate-100 disabled:opacity-50"
                autoFocus
              />

              {popupError && (
                <p className="text-[11px] font-medium text-red-600 dark:text-red-400 text-center">
                  {popupError}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={isRequestingOtp}
                  onClick={() => void requestAdminOtpPopup('Kode OTP baru telah dibuat.')}
                  className="text-[11px] font-medium underline cursor-pointer disabled:opacity-50"
                  style={{ color: 'var(--theme-accent-text)' }}
                >
                  {isRequestingOtp ? 'Meminta...' : 'Minta ulang OTP'}
                </button>
                <button
                  type="submit"
                  disabled={isExpired || isVerifyingOtp || codeInput.length !== 6}
                  className="h-8 px-4 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-contrast)',
                  }}
                >
                  {isVerifyingOtp ? 'Memeriksa...' : 'Verifikasi'}
                </button>
              </div>
            </form>
          </div>
        );
      })()}
    </div>
  );
}
