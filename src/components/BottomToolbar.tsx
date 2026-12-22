import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getContrastTextForHex, getSoftTintForHex } from '../utils/theme';

export interface FooterMemberItem {
  id: string;
  label: string; // e.g. "Dominikus, Drafter"
  themeColor: string;
}

interface BottomToolbarProps {
  isAdmin?: boolean;
  members?: FooterMemberItem[];
  selectedMemberId?: string | null;
  onSelectMember?: (memberId: string | null) => void;
}

const MAX_VISIBLE = 5;

export function BottomToolbar({
  isAdmin = false,
  members = [],
  selectedMemberId = null,
  onSelectMember,
}: BottomToolbarProps) {
  const [startIndex, setStartIndex] = useState(0);

  const showMemberBar = isAdmin && members.length > 0 && Boolean(onSelectMember);
  const maxStart = Math.max(0, members.length - MAX_VISIBLE);

  useEffect(() => {
    setStartIndex((prev) => Math.min(prev, maxStart));
  }, [maxStart]);

  const visibleMembers = members.slice(startIndex, startIndex + MAX_VISIBLE);
  const canScrollLeft = startIndex > 0;
  const canScrollRight = startIndex < maxStart;
  const needsScroll = members.length > MAX_VISIBLE;

  return (
    <footer className="h-[40px] shrink-0 w-full border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 md:px-3 flex items-center justify-between gap-2 relative z-30 transition-colors duration-200 overflow-hidden">
      {showMemberBar ? (
        <>
          {/* Left Corner: Admin-only Anggota boxes (max 5 visible, 200px width, no scrollbar, left/right arrow controls) */}
          <div className="flex items-center gap-1 min-w-0 flex-1 overflow-hidden">
            {needsScroll && (
              <button
                type="button"
                onClick={() => setStartIndex((prev) => Math.max(0, prev - 1))}
                disabled={!canScrollLeft}
                aria-label="Geser daftar anggota ke kiri"
                title="Anggota sebelumnya"
                className="h-[26px] w-[24px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
              {visibleMembers.map((member) => {
                const isSelected = selectedMemberId === member.id;
                const color = /^#[0-9a-fA-F]{6}$/.test(member.themeColor.trim())
                  ? member.themeColor.trim()
                  : '#2563EB';
                const contrast = getContrastTextForHex(color);
                const softTint = getSoftTintForHex(color, 0.14);

                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() =>
                      onSelectMember?.(isSelected ? null : member.id)
                    }
                    aria-pressed={isSelected}
                    title={
                      isSelected
                        ? `${member.label} (Klik untuk kembali ke tampilan semua)`
                        : `Lihat dashboard ${member.label}`
                    }
                    className="w-[200px] h-[26px] px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center justify-start gap-2 truncate shrink-0 transition-all duration-150 cursor-pointer hover:opacity-95"
                    style={
                      isSelected
                        ? {
                            backgroundColor: color,
                            borderColor: color,
                            color: contrast,
                          }
                        : {
                            backgroundColor: softTint,
                            borderColor: color,
                            color: color,
                          }
                    }
                  >
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: isSelected ? contrast : color,
                      }}
                    />
                    <span className="truncate leading-none">{member.label}</span>
                  </button>
                );
              })}
            </div>

            {needsScroll && (
              <button
                type="button"
                onClick={() => setStartIndex((prev) => Math.min(maxStart, prev + 1))}
                disabled={!canScrollRight}
                aria-label="Geser daftar anggota ke kanan"
                title="Anggota berikutnya"
                className="h-[26px] w-[24px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="text-[11px] md:text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0 pl-2">
            Dominikus © 2026
          </div>
        </>
      ) : (
        <div className="w-full text-[11px] md:text-xs text-slate-600 dark:text-slate-400 truncate text-center">
          Dominikus © 2026
        </div>
      )}
    </footer>
  );
}
