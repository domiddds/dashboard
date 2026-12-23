import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  createEmptyWorkflowStage,
  formatProjectTitle,
  formatProjectTitleWithMember,
  formatSurveyDateParts,
  parseSalesList,
  type ProjectItem,
} from '../data/reservedData';
import {
  formatCurrentWibTimestamp,
  getWibTimeParts,
  type CustomHoliday,
} from '../utils/runningTextSchedule';
import {
  computeProjectWorkflowSummary,
  getToneTextClass,
  parseSurveyDateToUtcMs,
} from '../utils/workflowStatus';
import { DrumDatePicker } from './DrumDatePicker';
import { FinishedTimelineView } from './FinishedTimelineView';
import { WorkflowStageBlock } from './WorkflowStageBlock';

export interface ProjectOwnerMeta {
  ownerAccountId: string;
  ownerLabel: string;
  ownerThemeColor: string;
  isOwnerAdmin: boolean;
}

interface ProjectWorkspaceProps {
  incomingProjects: ProjectItem[];
  finishedProjects: ProjectItem[];
  customHolidays: CustomHoliday[];
  synologyUrl?: string;
  salesList?: string;
  profileFirstName: string;
  isAdmin?: boolean;
  isWholeView?: boolean;
  viewingMemberLabel?: string;
  viewingMemberColor?: string;
  onClearViewingMember?: () => void;
  getProjectMeta?: (project: ProjectItem) => ProjectOwnerMeta | undefined;
  onNotifyMember?: (params: { project: ProjectItem; sectionName: string }) => void;
  onAddIncomingProject: (project: Omit<ProjectItem, 'id'>) => void;
  onUpdateIncomingProject: (id: string, updates: Partial<ProjectItem>) => void;
  onCompleteProject: (id: string) => void;
  onRestoreProject: (id: string) => void;
  onToggleFinishedDeal: (id: string) => void;
  onDeleteProject: (id: string, list: 'incoming' | 'finished') => void;
}

export function ProjectWorkspace({
  incomingProjects,
  finishedProjects,
  customHolidays,
  synologyUrl,
  salesList,
  profileFirstName,
  isAdmin = false,
  isWholeView = false,
  viewingMemberLabel,
  viewingMemberColor,
  onClearViewingMember,
  getProjectMeta,
  onNotifyMember,
  onAddIncomingProject,
  onUpdateIncomingProject,
  onCompleteProject,
  onRestoreProject,
  onToggleFinishedDeal,
  onDeleteProject,
}: ProjectWorkspaceProps) {
  const [isFinishedOpen, setIsFinishedOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const [finishedSearchQuery, setFinishedSearchQuery] = useState('');
  const [isFinishedSearchOpen, setIsFinishedSearchOpen] = useState(false);
  const finishedSearchInputRef = useRef<HTMLInputElement | null>(null);
  const finishedSearchContainerRef = useRef<HTMLDivElement | null>(null);
  const [expandedFinishedId, setExpandedFinishedId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const useCompactIncoming = isFinishedOpen || isMobile;
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<{
    id: string;
    list: 'incoming' | 'finished';
  } | null>(null);
  const [restoreConfirmId, setRestoreConfirmId] = useState<string | null>(null);
  const [todayWibDateKey, setTodayWibDateKey] = useState(() => getWibTimeParts().dateKey);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextKey = getWibTimeParts().dateKey;
      setTodayWibDateKey((prev) => (prev === nextKey ? prev : nextKey));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Add Project modal state
  const [newClientName, setNewClientName] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newSurveyDate, setNewSurveyDate] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [surveyDateError, setSurveyDateError] = useState('');

  // Per-row expanded & edit state
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editClientName, setEditClientName] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editSurveyDate, setEditSurveyDate] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const salesOptions = useMemo(() => parseSalesList(salesList), [salesList]);
  const [newSales, setNewSales] = useState('');
  const [editSales, setEditSales] = useState('');

  useEffect(() => {
    if (isSearchOpen) {
      searchInputRef.current?.focus();
    }
  }, [isSearchOpen]);

  useEffect(() => {
    if (!isSearchOpen && !searchQuery) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchQuery('');
        setIsSearchOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchQuery('');
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isSearchOpen, searchQuery]);

  useEffect(() => {
    if (isFinishedSearchOpen) {
      finishedSearchInputRef.current?.focus();
    }
  }, [isFinishedSearchOpen]);

  useEffect(() => {
    if (!isFinishedSearchOpen && !finishedSearchQuery) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        finishedSearchContainerRef.current &&
        !finishedSearchContainerRef.current.contains(e.target as Node)
      ) {
        setFinishedSearchQuery('');
        setIsFinishedSearchOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFinishedSearchQuery('');
        setIsFinishedSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isFinishedSearchOpen, finishedSearchQuery]);

  const getIdTimestamp = (id: string): number => {
    const m = /^prj-(\d+)$/.exec(id.trim());
    return m ? Number(m[1]) : 0;
  };

  const sortIncomingBySurveyDate = (projects: ProjectItem[]): ProjectItem[] => {
    return projects
      .map((item, originalIndex) => ({ item, originalIndex }))
      .sort((a, b) => {
        const dateA = parseSurveyDateToUtcMs(a.item.surveyDate);
        const dateB = parseSurveyDateToUtcMs(b.item.surveyDate);
        if (dateA !== null && dateB !== null) {
          if (dateB !== dateA) return dateB - dateA;
        } else if (dateA !== null) {
          return -1;
        } else if (dateB !== null) {
          return 1;
        }
        const tsDiff = getIdTimestamp(b.item.id) - getIdTimestamp(a.item.id);
        if (tsDiff !== 0) return tsDiff;
        return a.originalIndex - b.originalIndex;
      })
      .map((entry) => entry.item);
  };

  const sortProjectsNewestFirst = (projects: ProjectItem[]): ProjectItem[] => {
    return projects
      .map((item, originalIndex) => ({ item, originalIndex }))
      .sort((a, b) => {
        const tsDiff = getIdTimestamp(b.item.id) - getIdTimestamp(a.item.id);
        if (tsDiff !== 0) return tsDiff;
        const dateA = parseSurveyDateToUtcMs(a.item.surveyDate) ?? 0;
        const dateB = parseSurveyDateToUtcMs(b.item.surveyDate) ?? 0;
        if (dateB !== dateA) return dateB - dateA;
        return a.originalIndex - b.originalIndex;
      })
      .map((entry) => entry.item);
  };

  const getDisplayTitle = (project: ProjectItem): string => {
    if (isWholeView && getProjectMeta) {
      const meta = getProjectMeta(project);
      return formatProjectTitleWithMember(project, meta?.ownerLabel);
    }
    return formatProjectTitle(project);
  };

  const getActiveSectionLabel = (
    summary: ReturnType<typeof computeProjectWorkflowSummary>
  ): string => {
    if (!summary.isLaporanValid) return 'Laporan Survei';
    if (!summary.isGambarKasarDone) {
      return summary.statusText.toLowerCase().includes('revisi')
        ? 'Revisi Gambar Kasar'
        : 'Gambar Kasar';
    }
    if (!summary.isProsesEstimasiDone) {
      return summary.statusText.toLowerCase().includes('revisi')
        ? 'Revisi Proses Estimasi'
        : 'Proses Estimasi';
    }
    return 'Selesai';
  };

  const filteredIncoming = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = !q
      ? incomingProjects
      : incomingProjects.filter((item) => {
          const meta = getProjectMeta?.(item);
          const title = (
            isWholeView && meta
              ? formatProjectTitleWithMember(item, meta.ownerLabel)
              : formatProjectTitle(item)
          ).toLowerCase();
          return (
            title.includes(q) ||
            item.clientName.toLowerCase().includes(q) ||
            item.location.toLowerCase().includes(q) ||
            item.surveyDate.toLowerCase().includes(q) ||
            (item.sales ?? '').toLowerCase().includes(q) ||
            (meta?.ownerLabel ?? '').toLowerCase().includes(q) ||
            item.notes.toLowerCase().includes(q)
          );
        });

    // Always sort Proyek Masuk by Tanggal Survei (newest first)
    return sortIncomingBySurveyDate(base);
  }, [incomingProjects, searchQuery, isWholeView, getProjectMeta]);

  const sortedFinished = useMemo(() => {
    const q = finishedSearchQuery.trim().toLowerCase();
    const base = !q
      ? finishedProjects
      : finishedProjects.filter((item) => {
          const meta = getProjectMeta?.(item);
          const title = (
            isWholeView && meta
              ? formatProjectTitleWithMember(item, meta.ownerLabel)
              : formatProjectTitle(item)
          ).toLowerCase();
          return (
            title.includes(q) ||
            item.clientName.toLowerCase().includes(q) ||
            item.location.toLowerCase().includes(q) ||
            item.surveyDate.toLowerCase().includes(q) ||
            (item.sales ?? '').toLowerCase().includes(q) ||
            (meta?.ownerLabel ?? '').toLowerCase().includes(q) ||
            item.notes.toLowerCase().includes(q)
          );
        });
    return sortProjectsNewestFirst(base);
  }, [finishedProjects, finishedSearchQuery, isWholeView, getProjectMeta]);

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName.trim() && !newLocation.trim()) return;
    if (!newSurveyDate.trim()) {
      setSurveyDateError('Pilih Tanggal Survei terlebih dahulu.');
      return;
    }

    onAddIncomingProject({
      clientName: newClientName.trim() || 'Klien',
      location: newLocation.trim() || '-',
      surveyDate: newSurveyDate.trim(),
      sales: newSales.trim(),
      notes: newNotes.trim(),
      laporanSurveiDate: '',
      gambarKasar: createEmptyWorkflowStage(),
      prosesEstimasi: createEmptyWorkflowStage(),
    });

    setNewClientName('');
    setNewLocation('');
    setNewSurveyDate('');
    setNewSales('');
    setNewNotes('');
    setSurveyDateError('');
    setIsAddModalOpen(false);
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => (prev[id] ? {} : { [id]: true }));
  };

  const startEdit = (project: ProjectItem) => {
    setEditingId(project.id);
    setEditClientName(project.clientName);
    setEditLocation(project.location);
    setEditSurveyDate(project.surveyDate);
    setEditSales(project.sales ?? '');
    setEditNotes(project.notes);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    if (!editClientName.trim() && !editLocation.trim()) return;
    onUpdateIncomingProject(editingId, {
      clientName: editClientName.trim() || 'Klien',
      location: editLocation.trim() || '-',
      surveyDate: editSurveyDate.trim() || '-',
      sales: editSales.trim(),
      notes: editNotes.trim(),
    });
    setEditingId(null);
  };

  return (
    <main className="flex-1 min-h-0 w-full flex overflow-hidden bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
      {/* LEFT COLLAPSED STRIP ON PHONE & TABLET: PROYEK MASUK (only when PROYEK SELESAI is open below lg) */}
      {isFinishedOpen && (
        <aside
          aria-label="Proyek Masuk (Tutup)"
          className="lg:hidden w-[36px] md:w-[40px] shrink-0 h-full bg-slate-100 dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 flex flex-col items-center justify-between py-3 transition-colors duration-200"
        >
          <button
            type="button"
            onClick={() => setIsFinishedOpen(false)}
            aria-expanded={false}
            aria-label="Buka panel Proyek Masuk"
            title="Buka PROYEK MASUK"
            className="group w-full h-full flex flex-col items-center justify-between py-1 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span className="w-6 h-6 rounded flex items-center justify-center bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] group-hover:bg-[var(--theme-accent)] group-hover:text-[var(--theme-accent-contrast)] transition-colors duration-150">
              <ChevronRight className="w-4 h-4" />
            </span>

            <span
              className="font-display text-[11px] font-bold tracking-[0.18em] uppercase select-none whitespace-nowrap"
              style={{
                writingMode: 'vertical-rl',
                transform: 'rotate(180deg)',
              }}
            >
              PROYEK MASUK
            </span>

            <span
              className="font-mono-tabular text-[11px] font-bold px-1 py-0.5 rounded"
              style={{
                color: 'var(--theme-accent-text)',
              }}
            >
              {incomingProjects.length}
            </span>
          </button>
        </aside>
      )}

      {/* LEFT SECTION: PROYEK MASUK (Full screen default, 50% width when PROYEK SELESAI is opened on PC, hidden on mobile when PROYEK SELESAI is open) */}
      <section
        aria-label="Proyek Masuk"
        className={`${
          isFinishedOpen ? 'hidden lg:flex lg:w-1/2' : 'flex-1 flex'
        } min-w-0 h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-colors duration-200`}
      >
        {/* Panel Header */}
        <div className="px-3 md:px-6 py-2.5 md:py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 md:gap-3 flex-nowrap shrink-0">
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            <h2 className="font-display text-sm md:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              PROYEK MASUK
            </h2>
            {isAdmin && viewingMemberLabel && onClearViewingMember && (
              <button
                type="button"
                onClick={onClearViewingMember}
                title="Kembali ke tampilan semua Anggota"
                className="h-6 px-2 rounded-md border text-[10.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity hover:opacity-85"
                style={{
                  borderColor: viewingMemberColor || 'var(--theme-accent)',
                  color: viewingMemberColor || 'var(--theme-accent-text)',
                  backgroundColor: 'var(--theme-accent-soft)',
                }}
              >
                <span className="truncate max-w-[140px]">{viewingMemberLabel}</span>
                <X className="w-3 h-3 shrink-0" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-end gap-1.5 md:gap-2 flex-1 min-w-0">
            {/* Collapsible Search (expands to the left on phone without cutting PROYEK MASUK) */}
            {isSearchOpen || searchQuery ? (
              <div ref={searchContainerRef} className="relative flex-1 min-w-0 max-w-[260px] lg:flex-none lg:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onBlur={() => {
                    if (!searchQuery.trim()) {
                      setIsSearchOpen(false);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSearchQuery('');
                      setIsSearchOpen(false);
                    }
                  }}
                  placeholder="Cari proyek..."
                  aria-label="Cari proyek masuk"
                  className="h-8 pl-8 pr-7 w-full text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1"
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSearchQuery('');
                    setIsSearchOpen(false);
                  }}
                  title="Tutup pencarian"
                  aria-label="Tutup pencarian"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                title="Cari proyek masuk"
                aria-label="Buka pencarian proyek masuk"
                className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Add Project CTA (icon-only on phone, full label on PC) */}
            <button
              type="button"
              onClick={() => {
                setSurveyDateError('');
                setIsAddModalOpen(true);
              }}
              title="Tambah Proyek"
              aria-label="Tambah Proyek"
              className="h-8 w-8 lg:w-auto lg:px-3 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-contrast)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Tambah Proyek</span>
            </button>
          </div>
        </div>

        {/* Incoming Projects List */}
        <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable]">
          {filteredIncoming.length === 0 ? (
            <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-6 py-12">
              <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Belum ada proyek masuk yang cocok
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                Tambahkan proyek baru atau ubah kata kunci pencarian untuk menampilkan data alur kerja.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSurveyDateError('');
                  setIsAddModalOpen(true);
                }}
                className="mt-4 h-8 px-4 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-contrast)',
                }}
              >
                Tambah Proyek Pertama
              </button>
            </div>
          ) : (
            <div>
              {/* Sticky Column Headers */}
              <div
                className={`sticky top-0 z-10 bg-slate-50 dark:bg-slate-950/90 border-b border-slate-200 dark:border-slate-800 pl-3 pr-3 lg:pl-[52px] lg:pr-6 py-2 grid items-center gap-2 lg:gap-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider ${
                  isFinishedOpen
                    ? isAdmin
                      ? 'grid-cols-[56px_minmax(0,1fr)_56px] lg:grid-cols-[88px_minmax(0,1fr)_122px]'
                      : 'grid-cols-[56px_minmax(0,1fr)_26px] lg:grid-cols-[88px_minmax(0,1fr)_92px]'
                    : isAdmin
                    ? 'grid-cols-[56px_minmax(0,1fr)_56px] lg:grid-cols-[96px_minmax(0,1fr)_208px_174px]'
                    : 'grid-cols-[56px_minmax(0,1fr)_26px] lg:grid-cols-[96px_minmax(0,1fr)_208px_144px]'
                }`}
              >
                <div>Survei</div>
                <div>Nama Proyek</div>
                {!useCompactIncoming && (
                  <div className="hidden lg:grid grid-cols-[116px_84px] gap-2">
                    <div>Status</div>
                    <div className="text-right">Deadline</div>
                  </div>
                )}
                <div aria-label="Tindakan" />
              </div>

              <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80 text-xs">
                {filteredIncoming.map((project) => {
                  const isExpanded = Boolean(expandedIds[project.id]);
                  const isEditing = editingId === project.id;
                  const projectMeta = getProjectMeta?.(project);
                  const projectTitle = getDisplayTitle(project);
                  const surveyParts = formatSurveyDateParts(project.surveyDate);
                  const summary = computeProjectWorkflowSummary(
                    project,
                    todayWibDateKey,
                    customHolidays
                  );

                  const statusDeadlineCell = (
                    <div className={`${useCompactIncoming ? 'mt-0.5' : 'pt-0.5'} min-w-0`}>
                      <div
                        className={`text-[11px] leading-tight ${
                          useCompactIncoming
                            ? 'flex items-baseline justify-between gap-2 lg:grid lg:grid-cols-[80px_84px] lg:gap-2'
                            : 'grid grid-cols-[116px_84px] items-baseline gap-2'
                        }`}
                      >
                        <div
                          className={`font-semibold leading-tight min-w-0 ${getToneTextClass(
                            summary.deadlineTone
                          )}`}
                        >
                          {summary.statusText}
                        </div>
                        <div
                          className={`font-mono-tabular font-semibold leading-tight whitespace-nowrap shrink-0 ${
                            useCompactIncoming ? 'text-right lg:text-left' : 'text-right'
                          } ${getToneTextClass(summary.deadlineTone)}`}
                        >
                          {summary.deadlineText}
                        </div>
                      </div>
                      {summary.warningText && (
                        <div
                          className={`mt-[1px] text-[10px] font-semibold leading-none ${
                            useCompactIncoming ? 'text-right lg:text-left lg:pl-[88px]' : 'text-right'
                          } ${getToneTextClass(summary.deadlineTone)}`}
                        >
                          {summary.warningText}
                        </div>
                      )}
                    </div>
                  );

                  return (
                    <div
                      key={project.id}
                      className={
                        isExpanded
                          ? 'px-2 md:px-3 py-1 bg-white dark:bg-slate-900'
                          : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors'
                      }
                    >
                      {isExpanded ? (
                        /* Connected Unified Expanded Project Block */
                        <div className="relative rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
                          {/* Continuous Left Theme Spine */}
                          <div
                            aria-hidden="true"
                            className="absolute -left-px -top-px -bottom-px w-1.5 rounded-l-lg"
                            style={{ backgroundColor: 'var(--theme-accent)' }}
                          />

                          <div className="py-1 space-y-1">
                            {/* Parent Project Header & Description (exact left/right alignment with collapsed rows on PC; stacked edit/trash below Survei on mobile) */}
                            <div
                              className={`pl-3 pr-2.5 lg:pl-[39px] lg:pr-[11px] py-[4px] grid items-start gap-2 lg:gap-3 ${
                                isFinishedOpen
                                  ? isAdmin
                                    ? 'grid-cols-[56px_minmax(0,1fr)_56px] lg:grid-cols-[88px_minmax(0,1fr)_122px]'
                                    : 'grid-cols-[56px_minmax(0,1fr)_26px] lg:grid-cols-[88px_minmax(0,1fr)_92px]'
                                  : isAdmin
                                  ? 'grid-cols-[56px_minmax(0,1fr)_56px] lg:grid-cols-[96px_minmax(0,1fr)_208px_174px]'
                                  : 'grid-cols-[56px_minmax(0,1fr)_26px] lg:grid-cols-[96px_minmax(0,1fr)_208px_144px]'
                              }`}
                            >
                              <div className="font-mono-tabular text-[10.5px] lg:text-[11px] font-medium text-slate-600 dark:text-slate-300 pt-0.5 leading-tight">
                                {surveyParts.dayLine && (
                                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                    {surveyParts.dayLine}
                                  </div>
                                )}
                                <div className="lg:hidden leading-[1.15]">
                                  <div>{surveyParts.dayMonthLine}</div>
                                  <div>{surveyParts.yearLine}</div>
                                </div>
                                <div className="hidden lg:block whitespace-nowrap">
                                  {surveyParts.dateLine}
                                </div>

                                {/* Mobile/Tablet Edit & Trash buttons below Survei date */}
                                <div className="lg:hidden mt-1.5 flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => startEdit(project)}
                                    title="Edit proyek"
                                    aria-label={`Edit ${projectTitle}`}
                                    className="h-5 w-5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteConfirmTarget({ id: project.id, list: 'incoming' })
                                    }
                                    title="Hapus proyek"
                                    aria-label={`Hapus ${projectTitle}`}
                                    className="h-5 w-5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 inline-flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              </div>

                              <div className="min-w-0">
                                <div
                                  title={projectTitle}
                                  style={{
                                    color:
                                      isWholeView && projectMeta
                                        ? projectMeta.ownerThemeColor
                                        : 'var(--theme-accent)',
                                  }}
                                  className={`text-xs md:text-[13px] font-semibold leading-tight transition-colors duration-150 ${
                                    useCompactIncoming ? 'break-words lg:truncate' : ''
                                  }`}
                                >
                                  {projectTitle}
                                </div>
                                {project.sales && (
                                  <p
                                    style={{ color: 'var(--theme-accent-bright)' }}
                                    className="text-[11px] font-bold leading-tight"
                                  >
                                    ({project.sales})
                                  </p>
                                )}
                                {project.notes && (
                                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-tight break-words">
                                    {project.notes}
                                  </p>
                                )}
                                {useCompactIncoming && statusDeadlineCell}
                              </div>

                              {!useCompactIncoming && statusDeadlineCell}

                              <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => startEdit(project)}
                                  title="Edit proyek"
                                  aria-label={`Edit ${projectTitle}`}
                                  className="hidden lg:inline-flex h-6 w-6 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteConfirmTarget({ id: project.id, list: 'incoming' })
                                  }
                                  title="Hapus proyek"
                                  aria-label={`Hapus ${projectTitle}`}
                                  className="hidden lg:inline-flex h-6 w-6 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => toggleExpand(project.id)}
                                  aria-expanded={true}
                                  title="Tutup detail proyek"
                                  aria-label={`Tutup detail ${projectTitle}`}
                                  className="h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer"
                                  style={{
                                    backgroundColor: 'var(--theme-accent)',
                                    color: 'var(--theme-accent-contrast)',
                                    borderColor: 'var(--theme-accent)',
                                  }}
                                >
                                  <ChevronDown className="w-3.5 h-3.5 rotate-180 transition-transform duration-150" />
                                </button>

                                {isAdmin && onNotifyMember && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onNotifyMember({
                                        project,
                                        sectionName: getActiveSectionLabel(summary),
                                      })
                                    }
                                    title={`Kirim peringatan deadline ${getActiveSectionLabel(summary)}`}
                                    aria-label={`Kirim peringatan deadline ${getActiveSectionLabel(summary)} untuk ${projectTitle}`}
                                    className="h-6 w-6 rounded border border-amber-300/90 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 inline-flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Bell className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Children Workflow Sections (6px gap matching left theme frame width) */}
                            <div className="ml-[12px] mr-[8px] md:mr-[11px] space-y-[3px]">
                              {/* First Child: LAPORAN SURVEI (No deadline) */}
                              <div className="relative rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
                                <div
                                  aria-hidden="true"
                                  className="absolute -left-px -top-px -bottom-px w-1.5 rounded-l-lg"
                                  style={{ backgroundColor: 'var(--theme-accent)' }}
                                />

                                <div className="pl-[14px] pr-2 py-[4px] flex flex-wrap items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <span className="font-display text-[11px] font-bold tracking-wide text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap">
                                      LAPORAN SURVEI
                                    </span>
                                    {summary.isLaporanSameAsSurvey && (
                                      <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5 leading-tight">
                                        Tanggal Laporan Survei tidak boleh sama dengan tanggal Survei ({project.surveyDate}).
                                      </p>
                                    )}
                                  </div>

                                  <div className="shrink-0 flex items-center gap-1.5">
                                    <DrumDatePicker
                                      value={project.laporanSurveiDate}
                                      onChange={(date) =>
                                        onUpdateIncomingProject(project.id, {
                                          laporanSurveiDate: date,
                                        })
                                      }
                                      align="right"
                                      compact={true}
                                      ariaLabel="Tanggal Laporan Survei"
                                    />
                                    {isAdmin && onNotifyMember && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onNotifyMember({
                                            project,
                                            sectionName: 'Laporan Survei',
                                          })
                                        }
                                        title="Kirim peringatan deadline Laporan Survei"
                                        aria-label={`Kirim peringatan deadline Laporan Survei untuk ${projectTitle}`}
                                        className="h-6 w-6 rounded border border-amber-300/90 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 inline-flex items-center justify-center transition-colors cursor-pointer"
                                      >
                                        <Bell className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Second Child: GAMBAR KASAR */}
                              {summary.isLaporanValid && (
                                <WorkflowStageBlock
                                  stageName="GAMBAR KASAR"
                                  stageLabelTitle="Gambar Kasar"
                                  uploadLabel="UNGGAH GAMBAR KASAR KE SYNOLOGY!"
                                  projectTitle={projectTitle}
                                  stage={project.gambarKasar}
                                  deadlineText={summary.gambarKasarDeadlineText}
                                  deadlineTone={summary.gambarKasarTone}
                                  compactLayout={useCompactIncoming}
                                  synologyUrl={synologyUrl}
                                  isAdmin={isAdmin}
                                  onNotifySection={
                                    onNotifyMember
                                      ? (sectionName) =>
                                          onNotifyMember({ project, sectionName })
                                      : undefined
                                  }
                                  onChangeStage={(nextGambarKasar) => {
                                    const hasPeProgress =
                                      project.prosesEstimasi.checked ||
                                      project.prosesEstimasi.revisions.length > 0 ||
                                      project.prosesEstimasi.synologyUploaded;
                                    const isNewGkRevision =
                                      nextGambarKasar.revisions.length >
                                      project.gambarKasar.revisions.length;
                                    const nextHasAnyRevs =
                                      nextGambarKasar.revisions.length > 0 ||
                                      project.prosesEstimasi.revisions.length > 0;
                                    const nextLastRevisedDateKey = isNewGkRevision
                                      ? getWibTimeParts().dateKey
                                      : nextHasAnyRevs
                                      ? project.lastRevisedDateKey
                                      : undefined;

                                    if (isNewGkRevision && hasPeProgress) {
                                      const updatedPeRevisions =
                                        project.prosesEstimasi.revisions.map(
                                          (rev, idx, arr) =>
                                            idx === arr.length - 1
                                              ? { ...rev, revisiClicked: true }
                                              : rev
                                        );
                                      updatedPeRevisions.push({
                                        id: `rev-${Date.now()}-pe-${updatedPeRevisions.length + 1}`,
                                        description: '',
                                        checked: false,
                                        revisiClicked: false,
                                      });
                                      onUpdateIncomingProject(project.id, {
                                        gambarKasar: nextGambarKasar,
                                        prosesEstimasi: {
                                          ...project.prosesEstimasi,
                                          revisiClicked: true,
                                          descriptionExpanded: true,
                                          revisions: updatedPeRevisions,
                                          synologyUploaded: false,
                                          synologyCheckedAt: undefined,
                                          synologyCheckedByAdmin: undefined,
                                        },
                                        lastRevisedDateKey: nextLastRevisedDateKey,
                                        selesaiClicked: false,
                                        selesaiCheckedAt: undefined,
                                        selesaiCheckedByAdmin: undefined,
                                      });
                                    } else {
                                      onUpdateIncomingProject(project.id, {
                                        gambarKasar: nextGambarKasar,
                                        lastRevisedDateKey: nextLastRevisedDateKey,
                                      });
                                    }
                                  }}
                                />
                              )}

                              {/* Third Child: PROSES ESTIMASI */}
                              {summary.showProsesEstimasi && (
                                <WorkflowStageBlock
                                  stageName="PROSES ESTIMASI"
                                  stageLabelTitle="Proses Estimasi"
                                  uploadLabel="UNGGAH FILE TERBARU KE SYNOLOGY!"
                                  projectTitle={projectTitle}
                                  stage={project.prosesEstimasi}
                                  deadlineText={summary.prosesEstimasiDeadlineText}
                                  deadlineTone={summary.prosesEstimasiTone}
                                  compactLayout={useCompactIncoming}
                                  synologyUrl={synologyUrl}
                                  isAdmin={isAdmin}
                                  onNotifySection={
                                    onNotifyMember
                                      ? (sectionName) =>
                                          onNotifyMember({ project, sectionName })
                                      : undefined
                                  }
                                  onChangeStage={(nextProsesEstimasi) => {
                                    const isNewPeRevision =
                                      nextProsesEstimasi.revisions.length >
                                      project.prosesEstimasi.revisions.length;
                                    const nextHasAnyRevs =
                                      project.gambarKasar.revisions.length > 0 ||
                                      nextProsesEstimasi.revisions.length > 0;
                                    const nextLastRevisedDateKey = isNewPeRevision
                                      ? getWibTimeParts().dateKey
                                      : nextHasAnyRevs
                                      ? project.lastRevisedDateKey
                                      : undefined;

                                    onUpdateIncomingProject(project.id, {
                                      prosesEstimasi: nextProsesEstimasi,
                                      lastRevisedDateKey: nextLastRevisedDateKey,
                                      selesaiClicked: nextProsesEstimasi.synologyUploaded
                                        ? project.selesaiClicked
                                        : false,
                                      selesaiCheckedAt: nextProsesEstimasi.synologyUploaded
                                        ? project.selesaiCheckedAt
                                        : undefined,
                                      selesaiCheckedByAdmin: nextProsesEstimasi.synologyUploaded
                                        ? project.selesaiCheckedByAdmin
                                        : undefined,
                                    });
                                  }}
                                />
                              )}

                              {/* Fourth Child: SELESAI (appears when UNGGAH FILE TERBARU KE SYNOLOGY! check button is checked) */}
                              {summary.isProsesEstimasiDone && (
                                <div className="relative rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
                                  <div
                                    aria-hidden="true"
                                    className="absolute -left-px -top-px -bottom-px w-1.5 rounded-l-lg"
                                    style={{ backgroundColor: 'var(--theme-accent)' }}
                                  />

                                  <div className="pl-[14px] pr-2 py-[4px] flex flex-wrap items-center justify-end gap-1.5">
                                    {project.selesaiClicked && project.selesaiCheckedAt && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded border border-slate-300/90 dark:border-slate-700 bg-transparent font-mono-tabular text-[10px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0 leading-none">
                                        <CheckCircle2
                                          className="w-2.5 h-2.5 shrink-0"
                                          style={{ color: 'var(--theme-accent)' }}
                                        />
                                        <span>{project.selesaiCheckedAt}</span>
                                        {project.selesaiCheckedByAdmin && (
                                          <span
                                            title="Dicek oleh Admin"
                                            aria-label="Dicek oleh Admin"
                                            className="text-[9px] leading-none"
                                            style={{ color: 'var(--theme-accent)' }}
                                          >
                                            ◆
                                          </span>
                                        )}
                                      </span>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextClicked = !project.selesaiClicked;
                                        onUpdateIncomingProject(project.id, {
                                          selesaiClicked: nextClicked,
                                          selesaiCheckedAt: nextClicked
                                            ? formatCurrentWibTimestamp()
                                            : undefined,
                                          selesaiCheckedByAdmin: nextClicked ? isAdmin : undefined,
                                        });
                                      }}
                                      aria-pressed={Boolean(project.selesaiClicked)}
                                      className={`h-6 px-2 rounded border text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap cursor-pointer ${
                                        project.selesaiClicked
                                          ? ''
                                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)]'
                                      }`}
                                      style={
                                        project.selesaiClicked
                                          ? {
                                              backgroundColor: 'var(--theme-accent)',
                                              color: 'var(--theme-accent-contrast)',
                                              borderColor: 'var(--theme-accent)',
                                            }
                                          : undefined
                                      }
                                    >
                                      SELESAI
                                    </button>

                                    {project.selesaiClicked && (
                                      <button
                                        type="button"
                                        onClick={() => onCompleteProject(project.id)}
                                        title="Pindahkan ke Proyek Selesai"
                                        aria-label={`Selesaikan dan pindahkan ${projectTitle} ke Proyek Selesai`}
                                        className="h-6 w-6 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)] hover:border-[var(--theme-accent)] inline-flex items-center justify-center transition-colors cursor-pointer"
                                      >
                                        <ArrowRight className="w-3 h-3" />
                                      </button>
                                    )}

                                    {isAdmin && onNotifyMember && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onNotifyMember({
                                            project,
                                            sectionName: 'Selesai',
                                          })
                                        }
                                        title="Kirim peringatan deadline Selesai"
                                        aria-label={`Kirim peringatan deadline Selesai untuk ${projectTitle}`}
                                        className="h-6 w-6 rounded border border-amber-300/90 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 inline-flex items-center justify-center transition-colors cursor-pointer"
                                      >
                                        <Bell className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Collapsed Project Row */
                        <div
                          className={`pl-3 pr-3 lg:pl-[52px] lg:pr-6 py-1.5 grid items-start gap-2 lg:gap-3 ${
                            isFinishedOpen
                              ? isAdmin
                                ? 'grid-cols-[56px_minmax(0,1fr)_56px] lg:grid-cols-[88px_minmax(0,1fr)_122px]'
                                : 'grid-cols-[56px_minmax(0,1fr)_26px] lg:grid-cols-[88px_minmax(0,1fr)_92px]'
                              : isAdmin
                              ? 'grid-cols-[56px_minmax(0,1fr)_56px] lg:grid-cols-[96px_minmax(0,1fr)_208px_174px]'
                              : 'grid-cols-[56px_minmax(0,1fr)_26px] lg:grid-cols-[96px_minmax(0,1fr)_208px_144px]'
                          }`}
                        >
                          <div className="font-mono-tabular text-[10.5px] lg:text-[11px] font-medium text-slate-600 dark:text-slate-300 pt-0.5 leading-tight">
                            {surveyParts.dayLine && (
                              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                {surveyParts.dayLine}
                              </div>
                            )}
                            <div className="lg:hidden leading-[1.15]">
                              <div>{surveyParts.dayMonthLine}</div>
                              <div>{surveyParts.yearLine}</div>
                            </div>
                            <div className="hidden lg:block whitespace-nowrap">
                              {surveyParts.dateLine}
                            </div>

                            {/* Mobile/Tablet Edit & Trash buttons below Survei date */}
                            <div className="lg:hidden mt-1.5 flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEdit(project)}
                                title="Edit proyek"
                                aria-label={`Edit ${projectTitle}`}
                                className={`h-5 w-5 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                                  isEditing
                                    ? 'border-slate-900 dark:border-slate-200 bg-slate-900 text-white dark:bg-slate-200 dark:text-slate-900'
                                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                <Pencil className="w-2.5 h-2.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteConfirmTarget({ id: project.id, list: 'incoming' })
                                }
                                title="Hapus proyek"
                                aria-label={`Hapus ${projectTitle}`}
                                className="h-5 w-5 rounded border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 inline-flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>

                          <div className="min-w-0">
                            <div
                              title={projectTitle}
                              style={{
                                color:
                                  isWholeView && projectMeta
                                    ? projectMeta.ownerThemeColor
                                    : 'var(--theme-accent)',
                              }}
                              className={`text-xs md:text-[13px] font-medium leading-tight transition-colors duration-150 ${
                                useCompactIncoming ? 'break-words lg:truncate' : ''
                              }`}
                            >
                              {projectTitle}
                            </div>
                            {project.sales && (
                              <p
                                style={{ color: 'var(--theme-accent-bright)' }}
                                className="text-[11px] font-bold leading-tight"
                              >
                                ({project.sales})
                              </p>
                            )}
                            {project.notes && (
                              <p
                                className={`text-[11px] text-slate-600 dark:text-slate-400 leading-tight ${
                                  useCompactIncoming ? 'line-clamp-2' : 'line-clamp-1'
                                }`}
                              >
                                {project.notes}
                              </p>
                            )}
                            {useCompactIncoming && statusDeadlineCell}
                          </div>

                          {!useCompactIncoming && statusDeadlineCell}

                          <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => startEdit(project)}
                              title="Edit proyek"
                              aria-label={`Edit ${projectTitle}`}
                              className={`hidden lg:inline-flex h-6 w-6 rounded border items-center justify-center transition-colors cursor-pointer ${
                                isEditing
                                  ? 'border-slate-900 dark:border-slate-200 bg-slate-900 text-white dark:bg-slate-200 dark:text-slate-900'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <Pencil className="w-3 h-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfirmTarget({ id: project.id, list: 'incoming' })
                              }
                              title="Hapus proyek"
                              aria-label={`Hapus ${projectTitle}`}
                              className="hidden lg:inline-flex h-6 w-6 rounded border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleExpand(project.id)}
                              aria-expanded={false}
                              title="Lihat detail proyek"
                              aria-label={`Buka detail ${projectTitle}`}
                              className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <ChevronDown className="w-3.5 h-3.5 transition-transform duration-150" />
                            </button>

                            {isAdmin && onNotifyMember && (
                              <button
                                type="button"
                                onClick={() =>
                                  onNotifyMember({
                                    project,
                                    sectionName: getActiveSectionLabel(summary),
                                  })
                                }
                                title={`Kirim peringatan deadline ${getActiveSectionLabel(summary)}`}
                                aria-label={`Kirim peringatan deadline ${getActiveSectionLabel(summary)} untuk ${projectTitle}`}
                                className="h-6 w-6 rounded border border-amber-300/90 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 inline-flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Bell className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* RIGHT SECTION: PROYEK SELESAI (Collapsed 36/40px by default, 50% width on PC / full remaining width on mobile when opened) */}
      {!isFinishedOpen ? (
        <aside
          aria-label="Proyek Selesai (Tutup)"
          className="w-[36px] md:w-[40px] shrink-0 h-full bg-slate-100 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 flex flex-col items-center justify-between py-3 transition-colors duration-200"
        >
          <button
            type="button"
            onClick={() => setIsFinishedOpen(true)}
            aria-expanded={false}
            aria-label="Buka panel Proyek Selesai"
            title="Buka PROYEK SELESAI"
            className="group w-full h-full flex flex-col items-center justify-between py-1 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span className="w-6 h-6 rounded flex items-center justify-center bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] group-hover:bg-[var(--theme-accent)] group-hover:text-[var(--theme-accent-contrast)] transition-colors duration-150">
              <ChevronLeft className="w-4 h-4" />
            </span>

            <span
              className="font-display text-[11px] font-bold tracking-[0.18em] uppercase select-none whitespace-nowrap"
              style={{
                writingMode: 'vertical-rl',
                transform: 'rotate(180deg)',
              }}
            >
              PROYEK SELESAI
            </span>

            <span
              className="font-mono-tabular text-[11px] font-bold px-1 py-0.5 rounded"
              style={{
                color: 'var(--theme-accent-text)',
              }}
            >
              {finishedProjects.length}
            </span>
          </button>
        </aside>
      ) : (
        <section
          aria-label="Proyek Selesai"
          className="flex-1 lg:flex-none lg:w-1/2 min-w-0 h-full flex flex-col bg-slate-50/70 dark:bg-slate-950 transition-colors duration-200"
        >
          {/* Expanded Header */}
          <div className="px-3 md:px-6 py-2.5 md:py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2 md:gap-3 flex-nowrap shrink-0">
            <div className="flex items-center shrink-0">
              <h2 className="font-display text-sm md:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
                PROYEK SELESAI
              </h2>
            </div>

            <div className="flex items-center justify-end gap-1.5 md:gap-2 flex-1 min-w-0">
              {/* Collapsible Search (same system as Proyek Masuk across all views) */}
              {isFinishedSearchOpen || finishedSearchQuery ? (
                <div
                  ref={finishedSearchContainerRef}
                  className="relative flex-1 min-w-0 max-w-[260px] lg:flex-none lg:w-56"
                >
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={finishedSearchInputRef}
                    type="text"
                    value={finishedSearchQuery}
                    onChange={(e) => setFinishedSearchQuery(e.target.value)}
                    onBlur={() => {
                      if (!finishedSearchQuery.trim()) {
                        setIsFinishedSearchOpen(false);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setFinishedSearchQuery('');
                        setIsFinishedSearchOpen(false);
                      }
                    }}
                    placeholder="Cari proyek selesai..."
                    aria-label="Cari proyek selesai"
                    className="h-8 pl-8 pr-7 w-full text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1"
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setFinishedSearchQuery('');
                      setIsFinishedSearchOpen(false);
                    }}
                    title="Tutup pencarian"
                    aria-label="Tutup pencarian"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsFinishedSearchOpen(true)}
                  title="Cari proyek selesai"
                  aria-label="Buka pencarian proyek selesai"
                  className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsFinishedOpen(false)}
                aria-expanded={true}
                aria-label="Kecilkan panel Proyek Selesai"
                title="Kecilkan PROYEK SELESAI"
                className="w-7 h-7 rounded flex items-center justify-center bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)] hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)] transition-colors duration-150 shrink-0 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Finished Projects List */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
            {sortedFinished.length === 0 ? (
              <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-6 py-12">
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {finishedSearchQuery.trim()
                    ? 'Proyek selesai tidak ditemukan'
                    : 'Belum ada proyek selesai'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                  {finishedSearchQuery.trim()
                    ? 'Ubah kata kunci pencarian untuk menampilkan proyek selesai lainnya.'
                    : 'Selesaikan seluruh tahap proyek masuk lalu klik tombol panah pada bagian SELESAI.'}
                </p>
              </div>
            ) : (
              <>
                {/* Phone & Tablet (portrait + landscape) Stacked List with read-only expandable timeline */}
                <div className="xl:hidden divide-y divide-slate-200/80 dark:divide-slate-800/80 text-xs">
                  {sortedFinished.map((project) => {
                    const projectTitle = getDisplayTitle(project);
                    const surveyParts = formatSurveyDateParts(project.surveyDate);
                    const isDeal = Boolean(project.isDeal);
                    const isFinishedExpanded = expandedFinishedId === project.id;
                    return (
                      <div
                        key={project.id}
                        className={`p-3 space-y-2 transition-colors ${
                          isDeal
                            ? 'bg-emerald-50 dark:bg-emerald-950/45'
                            : 'bg-white/60 dark:bg-slate-900/40'
                        }`}
                      >
                        <div className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-start gap-2">
                          {/* Column 1: Survei date + Restore & Trash buttons below */}
                          <div
                            className={`font-mono-tabular text-[10.5px] leading-tight ${
                              isDeal
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {surveyParts.dayLine && (
                              <div
                                className={`text-[10px] font-semibold ${
                                  isDeal
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-400 dark:text-slate-500'
                                }`}
                              >
                                {surveyParts.dayLine}
                              </div>
                            )}
                            <div className="leading-[1.15]">
                              <div>{surveyParts.dayMonthLine}</div>
                              <div>{surveyParts.yearLine}</div>
                            </div>

                            <div className="mt-1.5 flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setRestoreConfirmId(project.id)}
                                title="Kembalikan ke Proyek Masuk untuk menyunting"
                                aria-label="Kembalikan ke Proyek Masuk untuk menyunting"
                                className={`h-5 w-5 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                                  isDeal
                                    ? 'border-emerald-300 dark:border-emerald-700 bg-white/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <RotateCcw className="w-2.5 h-2.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteConfirmTarget({ id: project.id, list: 'finished' })
                                }
                                title="Hapus proyek"
                                aria-label={`Hapus ${projectTitle}`}
                                className={`h-5 w-5 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                                  isDeal
                                    ? 'border-emerald-300 dark:border-emerald-700 bg-white/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>

                          {/* Column 2: Title, Sales, Notes, Deal Timestamp (only when DEAL is clicked) */}
                          <div className="min-w-0">
                            <div
                              style={isDeal ? undefined : { color: 'var(--theme-accent)' }}
                              className={`text-xs font-medium leading-tight break-words ${
                                isDeal ? 'text-emerald-800 dark:text-emerald-200' : ''
                              }`}
                            >
                              {projectTitle}
                            </div>
                            {project.sales && (
                              <p
                                style={
                                  isDeal ? undefined : { color: 'var(--theme-accent-bright)' }
                                }
                                className={`text-[11px] font-bold leading-tight ${
                                  isDeal ? 'text-emerald-800 dark:text-emerald-200' : ''
                                }`}
                              >
                                ({project.sales})
                              </p>
                            )}
                            {project.notes && (
                              <p
                                className={`text-[11px] leading-tight break-words ${
                                  isDeal
                                    ? 'text-emerald-700/90 dark:text-emerald-300/90'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {project.notes}
                              </p>
                            )}
                            {isDeal && project.dealAt && (
                              <div className="mt-1">
                                <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded border border-emerald-400/70 dark:border-emerald-700 bg-transparent font-mono-tabular text-[10px] font-medium whitespace-nowrap leading-none text-emerald-700 dark:text-emerald-300">
                                  <CheckCircle2 className="w-2.5 h-2.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                  <span>{project.dealAt}</span>
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Column 3: DEAL button left of Chevron, top-aligned with project title */}
                          <div className="inline-flex items-start gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleFinishedDeal(project.id)}
                              aria-pressed={isDeal}
                              title={isDeal ? 'Batalkan status DEAL' : 'Tandai proyek DEAL'}
                              className={`h-6 px-2 rounded border text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap cursor-pointer ${
                                isDeal
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              DEAL
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedFinishedId((prev) =>
                                  prev === project.id ? null : project.id
                                )
                              }
                              aria-expanded={isFinishedExpanded}
                              aria-label={
                                isFinishedExpanded
                                  ? `Tutup timeline ${projectTitle}`
                                  : `Lihat timeline ${projectTitle}`
                              }
                              title={
                                isFinishedExpanded ? 'Tutup timeline' : 'Lihat timeline'
                              }
                              className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                                isFinishedExpanded
                                  ? ''
                                  : isDeal
                                  ? 'border-emerald-300 dark:border-emerald-700 bg-white/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                              }`}
                              style={
                                isFinishedExpanded
                                  ? {
                                      backgroundColor: isDeal
                                        ? '#059669'
                                        : 'var(--theme-accent)',
                                      color: isDeal
                                        ? '#FFFFFF'
                                        : 'var(--theme-accent-contrast)',
                                      borderColor: isDeal
                                        ? '#059669'
                                        : 'var(--theme-accent)',
                                    }
                                  : undefined
                              }
                            >
                              <ChevronDown
                                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                                  isFinishedExpanded ? 'rotate-180' : 'rotate-0'
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        {isFinishedExpanded && (
                          <FinishedTimelineView project={project} isDeal={isDeal} />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (xl+) */}
                <table className="hidden xl:table w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="py-2 pl-4 md:pl-6 pr-2.5 whitespace-nowrap">Survei</th>
                    <th className="py-2 px-2.5">Nama Proyek</th>
                    <th className="py-2 px-2.5 text-right whitespace-nowrap">
                      Selesai
                    </th>
                    <th className="py-2 pl-2.5 pr-4 md:pr-6 text-right" aria-label="Tindakan" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80 text-xs">
                  {sortedFinished.map((project) => {
                    const projectTitle = getDisplayTitle(project);
                    const surveyParts = formatSurveyDateParts(project.surveyDate);
                    const isDeal = Boolean(project.isDeal);
                    return (
                      <tr
                        key={project.id}
                        className={`transition-colors ${
                          isDeal
                            ? 'bg-emerald-50 dark:bg-emerald-950/45 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/65'
                            : 'hover:bg-white dark:hover:bg-slate-900/70'
                        }`}
                      >
                        <td
                          className={`py-1.5 pl-4 md:pl-6 pr-2.5 font-mono-tabular text-[11px] whitespace-nowrap align-top leading-tight ${
                            isDeal
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {surveyParts.dayLine && (
                            <div
                              className={`text-[10px] font-semibold ${
                                isDeal
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {surveyParts.dayLine}
                            </div>
                          )}
                          <div>{surveyParts.dateLine}</div>
                        </td>
                        <td className="py-1.5 px-2.5 align-top">
                          <div
                            style={isDeal ? undefined : { color: 'var(--theme-accent)' }}
                            className={`text-xs md:text-[13px] font-medium leading-tight transition-colors duration-150 ${
                              isDeal ? 'text-emerald-800 dark:text-emerald-200' : ''
                            }`}
                          >
                            {projectTitle}
                          </div>
                          {project.sales && (
                            <p
                              style={
                                isDeal ? undefined : { color: 'var(--theme-accent-bright)' }
                              }
                              className={`text-[11px] font-bold leading-tight ${
                                isDeal ? 'text-emerald-800 dark:text-emerald-200' : ''
                              }`}
                            >
                              ({project.sales})
                            </p>
                          )}
                          {project.notes && (
                            <p
                              className={`text-[11px] leading-tight ${
                                isDeal
                                  ? 'text-emerald-700/90 dark:text-emerald-300/90'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {project.notes}
                            </p>
                          )}
                          {isDeal && project.dealAt && (
                            <div className="mt-1">
                              <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded border border-emerald-400/70 dark:border-emerald-700 bg-transparent font-mono-tabular text-[10px] font-medium whitespace-nowrap leading-none text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="w-2.5 h-2.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                <span>{project.dealAt}</span>
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-1.5 px-2.5 text-right whitespace-nowrap align-top">
                          {project.completedAt ? (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-[1px] rounded border bg-transparent font-mono-tabular text-[10px] font-medium whitespace-nowrap leading-none ${
                                isDeal
                                  ? 'border-emerald-400/70 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                                  : 'border-slate-300/90 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <CheckCircle2
                                className={`w-2.5 h-2.5 shrink-0 ${
                                  isDeal ? 'text-emerald-600 dark:text-emerald-400' : ''
                                }`}
                                style={isDeal ? undefined : { color: 'var(--theme-accent)' }}
                              />
                              <span>{project.completedAt}</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-1.5 pl-2.5 pr-4 md:pr-6 text-right whitespace-nowrap align-top">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setRestoreConfirmId(project.id)}
                              title="Kembalikan ke Proyek Masuk untuk menyunting"
                              aria-label="Kembalikan ke Proyek Masuk untuk menyunting"
                              className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                                isDeal
                                  ? 'border-emerald-300 dark:border-emerald-700 bg-white/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-white dark:hover:bg-emerald-900'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                              }`}
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfirmTarget({ id: project.id, list: 'finished' })
                              }
                              title="Hapus proyek"
                              aria-label={`Hapus ${projectTitle}`}
                              className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                                isDeal
                                  ? 'border-emerald-300 dark:border-emerald-700 bg-white/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800'
                              }`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleFinishedDeal(project.id)}
                              aria-pressed={isDeal}
                              title={isDeal ? 'Batalkan status DEAL' : 'Tandai proyek DEAL'}
                              className={`h-6 px-2 rounded border text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap cursor-pointer ${
                                isDeal
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-600 hover:text-emerald-600 dark:hover:text-emerald-400'
                              }`}
                            >
                              DEAL
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </>
            )}
          </div>
        </section>
      )}

      {/* Popup Modal for Tambah Proyek */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tambah Proyek"
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto"
        >
          <div className="w-full max-w-lg my-auto max-h-[85dvh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Tambah Proyek
              </h2>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Tutup"
                className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="p-3.5 sm:p-4 space-y-2.5 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Klien
                  <input
                    type="text"
                    required
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Contoh: PT Nusantara Jaya"
                    className="mt-1 w-full h-8 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Lokasi
                  <input
                    type="text"
                    required
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="Contoh: Jakarta Selatan"
                    className="mt-1 w-full h-8 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <div className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  <span className="block mb-1">Tanggal Survei</span>
                  <DrumDatePicker
                    value={newSurveyDate}
                    onChange={(val) => {
                      setNewSurveyDate(val);
                      setSurveyDateError('');
                    }}
                    ariaLabel="Pilih Tanggal Survei"
                  />
                  {surveyDateError && (
                    <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                      {surveyDateError}
                    </p>
                  )}
                </div>

                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Sales
                  <select
                    value={newSales}
                    onChange={(e) => setNewSales(e.target.value)}
                    className="mt-1 w-full h-8 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">-- Pilih Sales --</option>
                    {salesOptions.map((salesName) => (
                      <option key={salesName} value={salesName}>
                        {salesName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                  Catatan
                  <textarea
                    rows={2}
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Deskripsi singkat proyek..."
                    className="mt-1 w-full p-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-8 px-4 rounded-md text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-contrast)',
                  }}
                >
                  Simpan Proyek
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Popup Modal for Edit Proyek: keeps expanded projects open & untouched in background */}
      {editingId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Proyek"
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto"
        >
          <div className="w-full max-w-lg my-auto max-h-[85dvh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Edit Proyek
              </h2>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                aria-label="Tutup"
                className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-3.5 sm:p-4 space-y-2.5 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Klien
                  <input
                    type="text"
                    required
                    value={editClientName}
                    onChange={(e) => setEditClientName(e.target.value)}
                    placeholder="Contoh: PT Nusantara Jaya"
                    className="mt-1 w-full h-8 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Lokasi
                  <input
                    type="text"
                    required
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    placeholder="Contoh: Jakarta Selatan"
                    className="mt-1 w-full h-8 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <div className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  <span className="block mb-1">Tanggal Survei</span>
                  <DrumDatePicker
                    value={editSurveyDate}
                    onChange={setEditSurveyDate}
                    ariaLabel="Edit Tanggal Survei"
                  />
                </div>

                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Sales
                  <select
                    value={editSales}
                    onChange={(e) => setEditSales(e.target.value)}
                    className="mt-1 w-full h-8 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="">-- Pilih Sales --</option>
                    {salesOptions.map((salesName) => (
                      <option key={salesName} value={salesName}>
                        {salesName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                  Catatan
                  <textarea
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Deskripsi singkat proyek..."
                    className="mt-1 w-full p-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-8 px-4 rounded-md text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-contrast)',
                  }}
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Warning Modal */}
      {deleteConfirmTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="PERINGATAN!"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="relative px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-center">
              <h2
                className="font-display text-sm md:text-base font-bold text-center"
                style={{ color: 'var(--theme-accent)' }}
              >
                PERINGATAN!
              </h2>
              <button
                type="button"
                onClick={() => setDeleteConfirmTarget(null)}
                aria-label="Tutup"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs md:text-sm text-slate-700 dark:text-slate-200 text-center">
                Yakin mau menghapus ini, {profileFirstName}?
              </p>

              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmTarget(null)}
                  className="h-8 px-4 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Tidak
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteProject(deleteConfirmTarget.id, deleteConfirmTarget.list);
                    setDeleteConfirmTarget(null);
                  }}
                  className="h-8 px-4 rounded-md text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-contrast)',
                  }}
                >
                  Ya
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Restore Confirmation Warning Modal */}
      {restoreConfirmId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="PERINGATAN!"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="relative px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-center">
              <h2
                className="font-display text-sm md:text-base font-bold text-center"
                style={{ color: 'var(--theme-accent)' }}
              >
                PERINGATAN!
              </h2>
              <button
                type="button"
                onClick={() => setRestoreConfirmId(null)}
                aria-label="Tutup"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs md:text-sm text-slate-700 dark:text-slate-200 text-center">
                Anda yakin memindahkan proyek ini?
              </p>

              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setRestoreConfirmId(null)}
                  className="h-8 px-4 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Tidak
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreProject(restoreConfirmId);
                    setRestoreConfirmId(null);
                  }}
                  className="h-8 px-4 rounded-md text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-contrast)',
                  }}
                >
                  Ya
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
