import { useEffect, useState } from 'react';
import { Info, Megaphone } from 'lucide-react';
import type { BroadcastMessage } from '../data/reservedData';
import { isBroadcastActive } from '../utils/broadcastStore';
import {
  getScheduledRunningTextSegments,
  parseAngleBracketHighlights,
  type CustomHoliday,
  type RunningTextSegment,
} from '../utils/runningTextSchedule';

interface RunningTextBarProps {
  useAutoSchedule: boolean;
  customMessages: string[];
  dailyMessages?: Record<string, string>;
  customHolidays: CustomHoliday[];
  isAdmin?: boolean;
  broadcastMessage?: BroadcastMessage | null;
  onOpenBroadcast?: () => void;
  onEditRunningText: () => void;
}

export function RunningTextBar({
  useAutoSchedule,
  customMessages,
  dailyMessages,
  customHolidays,
  isAdmin = false,
  broadcastMessage = null,
  onOpenBroadcast,
  onEditRunningText,
}: RunningTextBarProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  const broadcastActive = isBroadcastActive(broadcastMessage, now.getTime());

  useEffect(() => {
    const intervalMs = broadcastActive ? 1000 : 5000;
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [broadcastActive]);

  const remainingSeconds =
    broadcastActive && broadcastMessage
      ? Math.max(1, Math.ceil((Date.parse(broadcastMessage.expiresAt) - now.getTime()) / 1000))
      : 0;

  const scheduledSegments = getScheduledRunningTextSegments(
    now,
    customHolidays,
    dailyMessages
  );
  const displaySegments: RunningTextSegment[] = [];

  if (broadcastActive && broadcastMessage) {
    const parsedBroadcast = /<[^<>]+>/.test(broadcastMessage.text)
      ? parseAngleBracketHighlights(broadcastMessage.text)
      : [{ text: broadcastMessage.text, highlight: true }];
    displaySegments.push(...parsedBroadcast);
  } else {
    if (useAutoSchedule || customMessages.length === 0) {
      displaySegments.push(...scheduledSegments);
    }

    if (customMessages.length > 0) {
      if (displaySegments.length > 0) {
        displaySegments.push({ text: '   •   ' });
      }
      displaySegments.push(
        ...parseAngleBracketHighlights(customMessages.join('   •   '))
      );
    }
  }

  const canBroadcast = Boolean(isAdmin && onOpenBroadcast);

  return (
    <section
      aria-label="Informasi Berjalan"
      className="h-9 shrink-0 w-full flex items-center border-b border-slate-200 dark:border-slate-800 overflow-hidden transition-colors duration-200"
      style={{
        backgroundColor: broadcastActive
          ? 'rgba(245, 158, 11, 0.16)'
          : 'var(--theme-accent-soft)',
      }}
    >
      {canBroadcast ? (
        <button
          type="button"
          onClick={onOpenBroadcast}
          title="Siarkan pesan running text 1 menit ke semua pengguna"
          aria-label="Siarkan pesan running text 1 menit"
          className="h-full px-3 md:px-4 flex items-center gap-2 shrink-0 border-r border-slate-200/80 dark:border-slate-800 text-xs font-semibold whitespace-nowrap z-10 cursor-pointer transition-opacity hover:opacity-90"
          style={{
            backgroundColor: broadcastActive ? '#D97706' : 'var(--theme-accent)',
            color: broadcastActive ? '#FFFFFF' : 'var(--theme-accent-contrast)',
          }}
        >
          <Megaphone className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">
            {broadcastActive ? `LIVE ${remainingSeconds}d` : 'INFO'}
          </span>
        </button>
      ) : (
        <div
          className="h-full px-3 md:px-4 flex items-center gap-2 shrink-0 border-r border-slate-200/80 dark:border-slate-800 text-xs font-semibold whitespace-nowrap z-10"
          style={{
            backgroundColor: broadcastActive ? '#D97706' : 'var(--theme-accent)',
            color: broadcastActive ? '#FFFFFF' : 'var(--theme-accent-contrast)',
          }}
        >
          <Megaphone className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">
            {broadcastActive ? `LIVE ${remainingSeconds}d` : 'INFO'}
          </span>
        </div>
      )}

      <div className="marquee-wrapper flex-1 min-w-0 h-full flex items-center overflow-hidden relative">
        <div className="animate-marquee-rtl text-xs md:text-sm font-medium text-slate-800 dark:text-slate-100 tracking-wide text-center">
          <span>
            {displaySegments.map((segment, index) =>
              segment.highlight ? (
                <span
                  key={index}
                  className={broadcastActive ? 'font-bold text-amber-800 dark:text-amber-200' : 'font-semibold'}
                  style={broadcastActive ? undefined : { color: 'var(--theme-accent-text)' }}
                >
                  {segment.text}
                </span>
              ) : (
                <span key={index}>{segment.text}</span>
              )
            )}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onEditRunningText}
        title="Pengaturan Running Text"
        aria-label="Pengaturan Running Text"
        className="h-full w-9 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[var(--theme-accent-text)] hover:bg-black/5 dark:hover:bg-white/10 border-l border-slate-200/80 dark:border-slate-800 shrink-0 transition-colors cursor-pointer"
      >
        <Info className="w-4 h-4" />
      </button>
    </section>
  );
}
