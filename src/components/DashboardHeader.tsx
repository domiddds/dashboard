import { useEffect, useState } from 'react';
import { Pencil, Clock, User } from 'lucide-react';
import type { OngoingWorkflowItem, ProfileConfig } from '../data/reservedData';

interface DashboardHeaderProps {
  profile: ProfileConfig;
  ongoing: OngoingWorkflowItem;
  onEditReservedData: (tab: 'profile' | 'ongoing') => void;
}

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatGmtPlus7(now: Date): { dateLine: string; timeLine: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const lookup: Record<string, string> = {};
  for (const part of parts) {
    lookup[part.type] = part.value;
  }

  const day = Number(lookup.day ?? '1');
  const monthIndex = Math.max(0, Math.min(11, Number(lookup.month ?? '1') - 1));
  const year = lookup.year ?? '2026';
  const hour = lookup.hour === '24' ? '00' : (lookup.hour ?? '00');
  const minute = lookup.minute ?? '00';

  return {
    dateLine: `${day} ${INDONESIAN_MONTHS[monthIndex]} ${year}`,
    timeLine: `${hour}:${minute} WIB`,
  };
}

export function DashboardHeader({
  profile,
  ongoing,
  onEditReservedData,
}: DashboardHeaderProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setAvatarError(false);
  }, [profile.avatarUrl]);

  const { dateLine, timeLine } = formatGmtPlus7(now);

  const initials = profile.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <header
      className="h-[150px] shrink-0 w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors duration-200"
      style={{
        borderTop: '3px solid var(--theme-accent)',
      }}
    >
      <div className="h-full max-w-full mx-auto px-4 md:px-6 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-4">
        {/* Left Subsection: PROFILE */}
        <section
          aria-label="Profile"
          className="flex items-center justify-start gap-4 min-w-0"
        >
          <div className="w-24 h-24 md:w-[108px] md:h-[108px] rounded-xl overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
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

          <div className="min-w-0 flex flex-col items-start">
            <div
              className="text-[11px] font-semibold tracking-wider uppercase truncate max-w-full"
              style={{ color: 'var(--theme-accent)' }}
            >
              {profile.companyName}
            </div>

            <h1 className="font-display text-base md:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate max-w-full mt-0.5">
              {profile.name}
            </h1>

            <p className="text-xs md:text-sm text-slate-600 dark:text-slate-400 truncate max-w-full">
              {profile.role}
            </p>

            <button
              type="button"
              onClick={() => onEditReservedData('profile')}
              title="Edit Profil"
              aria-label="Edit Profil"
              className="mt-1.5 h-6 px-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <Pencil className="w-3 h-3" />
            </button>
          </div>
        </section>

        {/* Center Subsection: Real-time GMT+7 Clock */}
        <section
          aria-label="Waktu Real-Time GMT+7"
          className="hidden md:flex flex-col items-center justify-center text-center px-6 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 shrink-0"
        >
          <div className="font-display text-sm font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {dateLine}
          </div>
          <div
            className="font-mono-tabular text-2xl font-bold tracking-tight mt-0.5 whitespace-nowrap"
            style={{ color: 'var(--theme-accent)' }}
          >
            {timeLine}
          </div>
        </section>

        {/* Right Subsection: SEDANG BERLANGSUNG */}
        <section
          aria-label="Sedang Berlangsung"
          className="hidden md:flex flex-col items-end justify-center text-right min-w-0"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEditReservedData('ongoing')}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 underline underline-offset-2 transition-colors whitespace-nowrap"
            >
              Ubah
            </button>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span
              className="text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--theme-accent)' }}
            >
              SEDANG BERLANGSUNG
            </span>
          </div>

          <p className="font-display text-sm md:text-base font-semibold text-slate-900 dark:text-slate-100 truncate max-w-full mt-1">
            {ongoing.title}
          </p>

          <div className="flex items-center justify-end gap-2 text-xs text-slate-600 dark:text-slate-400 mt-0.5 max-w-full">
            <span className="font-mono-tabular truncate">{ongoing.projectCode}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{ongoing.assignee}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-mono-tabular whitespace-nowrap shrink-0">
              <Clock className="w-3 h-3" />
              {ongoing.scheduleWindow}
            </span>
          </div>
        </section>
      </div>
    </header>
  );
}
