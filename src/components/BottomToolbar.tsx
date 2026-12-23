import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, MessageCircle, User, X } from 'lucide-react';
import { getContrastTextForHex, getSoftTintForHex } from '../utils/theme';

export interface FooterMemberItem {
  id: string;
  label: string; // e.g. "Dominikus, Drafter"
  themeColor: string;
  isOnline?: boolean;
}

interface BottomToolbarProps {
  isAdmin?: boolean;
  members?: FooterMemberItem[];
  selectedMemberId?: string | null;
  onSelectMember?: (memberId: string | null) => void;
  unreadChatCount?: number;
  isChatOpen?: boolean;
  onToggleChat?: () => void;
}

const MAX_VISIBLE = 5;

export function BottomToolbar({
  isAdmin = false,
  members = [],
  selectedMemberId = null,
  onSelectMember,
  unreadChatCount = 0,
  isChatOpen = false,
  onToggleChat,
}: BottomToolbarProps) {
  const [startIndex, setStartIndex] = useState(0);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  const showMemberBar = isAdmin && members.length > 0 && Boolean(onSelectMember);
  const maxStart = Math.max(0, members.length - MAX_VISIBLE);

  useEffect(() => {
    setStartIndex((prev) => Math.min(prev, maxStart));
  }, [maxStart]);

  useEffect(() => {
    if (!showMemberBar) {
      setIsMobileDrawerOpen(false);
    }
  }, [showMemberBar]);

  useEffect(() => {
    if (!isMobileDrawerOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileDrawerOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isMobileDrawerOpen]);

  const visibleMembers = members.slice(startIndex, startIndex + MAX_VISIBLE);
  const canScrollLeft = startIndex > 0;
  const canScrollRight = startIndex < maxStart;
  const needsScroll = members.length > MAX_VISIBLE;
  const activeMember = members.find((m) => m.id === selectedMemberId) ?? null;
  const activeColor =
    activeMember && /^#[0-9a-fA-F]{6}$/.test(activeMember.themeColor.trim())
      ? activeMember.themeColor.trim()
      : null;

  return (
    <>
      {/* Phone & Tablet (portrait & landscape) Backdrop & Slide-Up Bar BEHIND Footer (z-30 < z-40 footer) */}
      {showMemberBar && (
        <>
          {isMobileDrawerOpen && (
            <div
              className="lg:hidden fixed inset-0 bottom-[40px] z-20 bg-black/25 backdrop-blur-[1px]"
              onMouseDown={() => setIsMobileDrawerOpen(false)}
              aria-hidden="true"
            />
          )}

          <div
            role="dialog"
            aria-label="Daftar Anggota"
            aria-hidden={!isMobileDrawerOpen}
            className={`lg:hidden fixed left-2 bottom-[40px] z-30 w-[min(90vw,300px)] max-h-[55dvh] flex flex-col rounded-t-xl border border-b-0 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden transition-transform duration-250 ease-out ${
              isMobileDrawerOpen
                ? 'translate-y-0 pointer-events-auto'
                : 'translate-y-full pointer-events-none'
            }`}
          >
            <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 flex items-center justify-between gap-2 shrink-0">
              <span className="font-display text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Daftar Anggota
              </span>
              <button
                type="button"
                onClick={() => setIsMobileDrawerOpen(false)}
                aria-label="Tutup daftar anggota"
                className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-2 overflow-y-auto space-y-1">
              {selectedMemberId && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectMember?.(null);
                    setIsMobileDrawerOpen(false);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Semua Proyek (Tampilan Admin)
                </button>
              )}

              {members.map((member) => {
                const isSelected = selectedMemberId === member.id;
                const color = /^#[0-9a-fA-F]{6}$/.test(member.themeColor.trim())
                  ? member.themeColor.trim()
                  : '#2563EB';
                const softTint = getSoftTintForHex(color, 0.14);
                const contrast = getContrastTextForHex(color);

                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      onSelectMember?.(isSelected ? null : member.id);
                    }}
                    aria-pressed={isSelected}
                    className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-semibold flex items-center gap-2.5 transition-all duration-150 cursor-pointer border"
                    style={
                      isSelected
                        ? {
                            borderColor: color,
                            backgroundColor: softTint,
                            color: color,
                            boxShadow: `inset 0 0 0 1px ${color}`,
                          }
                        : {
                            borderColor: 'transparent',
                            backgroundColor: 'transparent',
                          }
                    }
                  >
                    <span
                      aria-label={member.isOnline ? 'Online' : 'Offline'}
                      title={member.isOnline ? 'Online' : 'Offline'}
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        member.isOnline
                          ? 'bg-emerald-500 ring-2 ring-emerald-500/25'
                          : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <span
                      className={`truncate flex-1 ${
                        isSelected ? 'font-bold' : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {member.label}
                    </span>
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: contrast === '#FFFFFF' ? color : color }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Footer stays STRICTLY ON TOP (z-40) of the mobile slide-up drawer & PC bottom-left chat */}
      <footer className="h-[40px] shrink-0 w-full border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 md:px-3 flex items-center justify-between gap-2 relative z-40 transition-colors duration-200">
        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-visible">
          {/* Bottom-left Chat Icon Button (all users: Admin & Anggota) */}
          {onToggleChat && (
            <button
              type="button"
              onClick={() => {
                setIsMobileDrawerOpen(false);
                onToggleChat();
              }}
              aria-expanded={isChatOpen}
              aria-label={
                unreadChatCount > 0
                  ? `Buka pesan (${unreadChatCount} belum dibaca)`
                  : 'Buka pesan'
              }
              title="Pesan Tim"
              className={`relative h-[28px] w-[28px] rounded-md border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isChatOpen
                  ? ''
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
              style={
                isChatOpen
                  ? {
                      backgroundColor: 'var(--theme-accent)',
                      borderColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent-contrast)',
                    }
                  : undefined
              }
            >
              <MessageCircle
                className="w-3.5 h-3.5"
                style={
                  isChatOpen
                    ? { color: 'var(--theme-accent-contrast)' }
                    : { color: 'var(--theme-accent-text)' }
                }
              />
              {unreadChatCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-red-600 text-white text-[9px] font-bold font-mono-tabular flex items-center justify-center leading-none shadow-sm pointer-events-none">
                  {unreadChatCount > 99 ? '99+' : unreadChatCount}
                </span>
              )}
            </button>
          )}

          {showMemberBar && (
            <>
              {/* Phone & Tablet (portrait & landscape): User icon button next to Chat */}
              <div className="lg:hidden flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMobileDrawerOpen((prev) => !prev)}
                  aria-expanded={isMobileDrawerOpen}
                  aria-label="Buka daftar Anggota"
                  title={activeMember ? `Aktif: ${activeMember.label}` : 'Daftar Anggota'}
                  className={`h-[28px] px-2 rounded-md border inline-flex items-center gap-1.5 text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                    isMobileDrawerOpen || activeColor
                      ? ''
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                  style={
                    activeColor
                      ? {
                          backgroundColor: getSoftTintForHex(activeColor, 0.14),
                          borderColor: activeColor,
                          color: activeColor,
                        }
                      : isMobileDrawerOpen
                      ? {
                          backgroundColor: 'var(--theme-accent)',
                          borderColor: 'var(--theme-accent)',
                          color: 'var(--theme-accent-contrast)',
                        }
                      : undefined
                  }
                >
                  <User className="w-3.5 h-3.5 shrink-0" />
                  {activeMember && (
                    <span className="max-w-[110px] truncate leading-none">
                      {activeMember.label}
                    </span>
                  )}
                </button>
              </div>

              {/* PC (lg+): Admin-only Anggota boxes (max 5 visible, 200px width, no scrollbar, left/right arrows) */}
              <div className="hidden lg:flex items-center gap-1 min-w-0 flex-1 overflow-hidden">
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
                            : `Lihat dashboard ${member.label}${member.isOnline ? ' • Online' : ''}`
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
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            member.isOnline ? 'bg-emerald-500 ring-1 ring-white/80' : ''
                          }`}
                          style={
                            member.isOnline
                              ? undefined
                              : {
                                  backgroundColor: isSelected ? contrast : color,
                                  opacity: 0.65,
                                }
                          }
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
            </>
          )}
        </div>

        <div className="text-[11px] md:text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0 pl-2">
          Dominikus © 2026
        </div>
      </footer>
    </>
  );
}
