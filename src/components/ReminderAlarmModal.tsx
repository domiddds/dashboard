import { useEffect, useRef, useState } from 'react';
import { BellRing, Clock, Square, Volume2 } from 'lucide-react';
import type { ReminderItem } from '../data/reservedData';

interface ReminderAlarmModalProps {
  reminder: ReminderItem;
  ringtoneUrl?: string;
  onStop: (id: string) => void;
  onSnooze: (id: string) => void;
}

export function ReminderAlarmModal({
  reminder,
  ringtoneUrl,
  onStop,
  onSnooze,
}: ReminderAlarmModalProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [needsInteraction, setNeedsInteraction] = useState(false);

  const stopAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  };

  useEffect(() => {
    const src = ringtoneUrl?.trim();
    if (!src) {
      setNeedsInteraction(false);
      return;
    }

    const audio = new Audio(src);
    audio.loop = true;
    audioRef.current = audio;
    setNeedsInteraction(false);

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setNeedsInteraction(true);
      });
    }

    return () => {
      audio.pause();
      audio.currentTime = 0;
      audioRef.current = null;
    };
  }, [ringtoneUrl, reminder.id]);

  const handleManualPlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio
      .play()
      .then(() => setNeedsInteraction(false))
      .catch(() => {
        // Keep button visible if browser still blocks playback
      });
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Alarm Pengingat"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
    >
      <div
        className="w-full max-w-sm rounded-2xl border-2 bg-white dark:bg-slate-900 overflow-hidden animate-alarm-blink"
        style={{ borderColor: 'var(--theme-accent)' }}
      >
        <div
          className="px-4 py-3 flex items-center justify-center gap-2"
          style={{
            backgroundColor: 'var(--theme-accent)',
            color: 'var(--theme-accent-contrast)',
          }}
        >
          <BellRing className="w-5 h-5 animate-bounce shrink-0" />
          <h2 className="font-display text-base font-extrabold tracking-widest uppercase">
            PENGINGAT!
          </h2>
        </div>

        <div className="p-5 text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-orbitron text-xs font-bold text-slate-800 dark:text-slate-100">
            <Clock className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent-text)' }} />
            <span>
              {reminder.date} · {reminder.time} WIB
            </span>
          </div>

          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
            {reminder.event}
          </p>

          {needsInteraction && (
            <button
              type="button"
              onClick={handleManualPlay}
              className="mx-auto h-7 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent-text)' }} />
              <span>Putar Nada Dering</span>
            </button>
          )}

          <div className="flex items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                stopAudio();
                onSnooze(reminder.id);
              }}
              className="flex-1 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              Snooze (+5 mnt)
            </button>
            <button
              type="button"
              onClick={() => {
                stopAudio();
                onStop(reminder.id);
              }}
              className="flex-1 h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-contrast)',
              }}
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
