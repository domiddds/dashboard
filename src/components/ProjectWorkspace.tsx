import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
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
} from '../utils/workflowStatus';
import { DrumDatePicker } from './DrumDatePicker';
import { WorkflowStageBlock } from './WorkflowStageBlock';

interface ProjectWorkspaceProps {
  incomingProjects: ProjectItem[];
  finishedProjects: ProjectItem[];
  customHolidays: CustomHoliday[];
  synologyUrl?: string;
  salesList?: string;
  profileFirstName: string;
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
  onAddIncomingProject,
  onUpdateIncomingProject,
  onCompleteProject,
  onRestoreProject,
  onToggleFinishedDeal,
  onDeleteProject,
}: ProjectWorkspaceProps) {
  const [isFinishedOpen, setIsFinishedOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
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

  const filteredIncoming = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return incomingProjects;
    return incomingProjects.filter((item) => {
      const title = formatProjectTitle(item).toLowerCase();
      return (
        title.includes(q) ||
        item.clientName.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.surveyDate.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q)
      );
    });
  }, [incomingProjects, searchQuery]);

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
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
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
      {/* LEFT SECTION: PROYEK MASUK (Full screen default, 50% width when PROYEK SELESAI is opened) */}
      <section
        aria-label="Proyek Masuk"
        className={`${
          isFinishedOpen ? 'w-1/2' : 'flex-1'
        } min-w-0 h-full flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-colors duration-200`}
      >
        {/* Panel Header */}
        <div className="px-4 md:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="font-display text-base md:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              PROYEK MASUK
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari klien, lokasi, atau catatan..."
                aria-label="Cari proyek masuk"
                className="h-8 pl-8 pr-3 w-48 md:w-64 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1"
              />
            </div>

            {/* Add Project CTA */}
            <button
              type="button"
              onClick={() => {
                setSurveyDateError('');
                setIsAddModalOpen(true);
              }}
              className="h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-contrast)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Proyek</span>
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
                className={`sticky top-0 z-10 bg-slate-50 dark:bg-slate-950/90 border-b border-slate-200 dark:border-slate-800 pl-[48px] pr-5 md:pl-[52px] md:pr-6 py-2 grid items-center gap-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider ${
                  isFinishedOpen
                    ? 'grid-cols-[80px_minmax(0,1fr)_88px] md:grid-cols-[88px_minmax(0,1fr)_92px]'
                    : 'grid-cols-[84px_minmax(0,1fr)_172px_112px] md:grid-cols-[92px_minmax(0,1fr)_204px_144px] lg:grid-cols-[96px_minmax(0,1fr)_208px_144px]'
                }`}
              >
                <div>Survei</div>
                <div>Nama Proyek</div>
                {!isFinishedOpen && (
                  <div className="grid grid-cols-[90px_76px] md:grid-cols-[112px_84px] lg:grid-cols-[116px_84px] gap-1.5 md:gap-2">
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
                  const projectTitle = formatProjectTitle(project);
                  const surveyParts = formatSurveyDateParts(project.surveyDate);
                  const summary = computeProjectWorkflowSummary(
                    project,
                    todayWibDateKey,
                    customHolidays
                  );

                  const statusDeadlineCell = (
                    <div className={`${isFinishedOpen ? 'mt-0.5' : 'pt-0.5'} min-w-0`}>
                      <div
                        className={`grid items-baseline text-[11px] leading-tight ${
                          isFinishedOpen
                            ? 'grid-cols-[88px_84px] md:grid-cols-[92px_88px] gap-2'
                            : 'grid-cols-[90px_76px] md:grid-cols-[112px_84px] lg:grid-cols-[116px_84px] gap-1.5 md:gap-2'
                        }`}
                      >
                        <div
                          className={`font-semibold leading-tight ${
                            summary.deadlineTone === 'red' ||
                            summary.deadlineTone === 'yellow' ||
                            summary.deadlineTone === 'done'
                              ? getToneTextClass(summary.deadlineTone)
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {summary.statusText}
                        </div>
                        <div
                          className={`font-mono-tabular font-semibold leading-tight whitespace-nowrap ${
                            isFinishedOpen ? 'text-left' : 'text-right'
                          } ${getToneTextClass(summary.deadlineTone)}`}
                        >
                          {summary.deadlineText}
                        </div>
                      </div>
                      {summary.warningText && (
                        <div
                          className={`mt-[1px] text-[10px] font-semibold leading-none ${
                            isFinishedOpen ? 'pl-[96px] md:pl-[100px] text-left' : 'text-right'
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
                            {/* Parent Project Header & Description (exact left/right alignment with collapsed rows) */}
                            <div
                              className={`pl-[39px] pr-[11px] py-[4px] grid items-start gap-3 ${
                                isFinishedOpen
                                  ? 'grid-cols-[80px_minmax(0,1fr)_88px] md:grid-cols-[88px_minmax(0,1fr)_92px]'
                                  : 'grid-cols-[84px_minmax(0,1fr)_172px_112px] md:grid-cols-[92px_minmax(0,1fr)_204px_144px] lg:grid-cols-[96px_minmax(0,1fr)_208px_144px]'
                              }`}
                            >
                              <div className="font-mono-tabular text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap pt-0.5 leading-tight">
                                {surveyParts.dayLine && (
                                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                    {surveyParts.dayLine}
                                  </div>
                                )}
                                <div>{surveyParts.dateLine}</div>
                              </div>

                              <div className="min-w-0">
                                <div
                                  title={projectTitle}
                                  className={`text-xs md:text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-tight hover:text-[var(--theme-accent)] transition-colors duration-150 ${
                                    isFinishedOpen ? 'truncate' : ''
                                  }`}
                                >
                                  {projectTitle}
                                </div>
                                {project.sales && (
                                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300 leading-tight">
                                    {project.sales}
                                  </p>
                                )}
                                {project.notes && (
                                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-tight">
                                    {project.notes}
                                  </p>
                                )}
                                {isFinishedOpen && statusDeadlineCell}
                              </div>

                              {!isFinishedOpen && statusDeadlineCell}

                              <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => startEdit(project)}
                                  title="Edit proyek"
                                  aria-label={`Edit ${projectTitle}`}
                                  className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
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
                                  className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 inline-flex items-center justify-center transition-colors cursor-pointer"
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
                              </div>
                            </div>

                            {/* Children Workflow Sections (10px offset from parent content) */}
                            <div className="ml-[29px] mr-[11px] space-y-[3px]">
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

                                  <div className="shrink-0">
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
                                  compactLayout={isFinishedOpen}
                                  synologyUrl={synologyUrl}
                                  onChangeStage={(nextGambarKasar) =>
                                    onUpdateIncomingProject(project.id, {
                                      gambarKasar: nextGambarKasar,
                                    })
                                  }
                                />
                              )}

                              {/* Third Child: PROSES ESTIMASI */}
                              {summary.isGambarKasarDone && (
                                <WorkflowStageBlock
                                  stageName="PROSES ESTIMASI"
                                  stageLabelTitle="Proses Estimasi"
                                  uploadLabel="UNGGAH FILE TERBARU KE SYNOLOGY!"
                                  projectTitle={projectTitle}
                                  stage={project.prosesEstimasi}
                                  deadlineText={summary.prosesEstimasiDeadlineText}
                                  deadlineTone={summary.prosesEstimasiTone}
                                  compactLayout={isFinishedOpen}
                                  synologyUrl={synologyUrl}
                                  onChangeStage={(nextProsesEstimasi) =>
                                    onUpdateIncomingProject(project.id, {
                                      prosesEstimasi: nextProsesEstimasi,
                                      selesaiClicked: nextProsesEstimasi.synologyUploaded
                                        ? project.selesaiClicked
                                        : false,
                                      selesaiCheckedAt: nextProsesEstimasi.synologyUploaded
                                        ? project.selesaiCheckedAt
                                        : undefined,
                                    })
                                  }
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
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Collapsed Project Row */
                        <div
                          className={`pl-[48px] pr-5 md:pl-[52px] md:pr-6 py-1.5 grid items-start gap-3 ${
                            isFinishedOpen
                              ? 'grid-cols-[80px_minmax(0,1fr)_88px] md:grid-cols-[88px_minmax(0,1fr)_92px]'
                              : 'grid-cols-[84px_minmax(0,1fr)_172px_112px] md:grid-cols-[92px_minmax(0,1fr)_204px_144px] lg:grid-cols-[96px_minmax(0,1fr)_208px_144px]'
                          }`}
                        >
                          <div className="font-mono-tabular text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap pt-0.5 leading-tight">
                            {surveyParts.dayLine && (
                              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                {surveyParts.dayLine}
                              </div>
                            )}
                            <div>{surveyParts.dateLine}</div>
                          </div>

                          <div className="min-w-0">
                            <div
                              title={projectTitle}
                              className={`text-xs md:text-[13px] font-medium text-slate-900 dark:text-slate-100 leading-tight hover:text-[var(--theme-accent)] transition-colors duration-150 ${
                                isFinishedOpen ? 'truncate' : ''
                              }`}
                            >
                              {projectTitle}
                            </div>
                            {project.sales && (
                              <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300 leading-tight">
                                {project.sales}
                              </p>
                            )}
                            {project.notes && (
                              <p
                                className={`text-[11px] text-slate-600 dark:text-slate-400 leading-tight ${
                                  isFinishedOpen ? 'line-clamp-2' : 'line-clamp-1'
                                }`}
                              >
                                {project.notes}
                              </p>
                            )}
                            {isFinishedOpen && statusDeadlineCell}
                          </div>

                          {!isFinishedOpen && statusDeadlineCell}

                          <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => startEdit(project)}
                              title="Edit proyek"
                              aria-label={`Edit ${projectTitle}`}
                              className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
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
                              className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 inline-flex items-center justify-center transition-colors cursor-pointer"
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

      {/* RIGHT SECTION: PROYEK SELESAI (Collapsed 40px by default, 50% width when opened) */}
      {!isFinishedOpen ? (
        <aside
          aria-label="Proyek Selesai (Tutup)"
          className="w-[40px] shrink-0 h-full bg-slate-100 dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 flex flex-col items-center justify-between py-3 transition-colors duration-200"
        >
          <button
            type="button"
            onClick={() => setIsFinishedOpen(true)}
            aria-expanded={false}
            aria-label="Buka panel Proyek Selesai"
            title="Buka PROYEK SELESAI"
            className="group w-full h-full flex flex-col items-center justify-between py-1 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <span className="w-6 h-6 rounded flex items-center justify-center bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] group-hover:bg-[var(--theme-accent)] group-hover:text-[var(--theme-accent-contrast)] transition-colors duration-150">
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
                color: 'var(--theme-accent)',
              }}
            >
              {finishedProjects.length}
            </span>
          </button>
        </aside>
      ) : (
        <section
          aria-label="Proyek Selesai"
          className="w-1/2 min-w-0 h-full flex flex-col bg-slate-50/70 dark:bg-slate-950 transition-colors duration-200"
        >
          {/* Expanded Header */}
          <div className="px-4 md:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="font-display text-base md:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
                PROYEK SELESAI
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setIsFinishedOpen(false)}
              aria-expanded={true}
              aria-label="Kecilkan panel Proyek Selesai"
              title="Kecilkan PROYEK SELESAI"
              className="w-7 h-7 rounded flex items-center justify-center bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)] transition-colors duration-150 shrink-0 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Finished Projects List */}
          <div className="flex-1 min-h-0 overflow-y-auto">
            {finishedProjects.length === 0 ? (
              <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-6 py-12">
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Belum ada proyek selesai
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                  Selesaikan seluruh tahap proyek masuk lalu klik tombol panah pada bagian SELESAI.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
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
                  {finishedProjects.map((project) => {
                    const projectTitle = formatProjectTitle(project);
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
                            className={`text-xs md:text-[13px] font-medium leading-tight transition-colors duration-150 ${
                              isDeal
                                ? 'text-emerald-800 dark:text-emerald-200'
                                : 'text-slate-800 dark:text-slate-200 hover:text-[var(--theme-accent)]'
                            }`}
                          >
                            {projectTitle}
                          </div>
                          {project.sales && (
                            <p
                              className={`text-[11px] font-bold leading-tight ${
                                isDeal
                                  ? 'text-emerald-800 dark:text-emerald-200'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {project.sales}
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 rounded-t-xl">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Tambah Proyek
              </h2>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Klien
                  <input
                    type="text"
                    required
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Contoh: PT Nusantara Jaya"
                    className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                    className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                    className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                    rows={3}
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Deskripsi singkat proyek..."
                    className="mt-1 w-full p-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 rounded-t-xl">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Edit Proyek
              </h2>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nama Klien
                  <input
                    type="text"
                    required
                    value={editClientName}
                    onChange={(e) => setEditClientName(e.target.value)}
                    placeholder="Contoh: PT Nusantara Jaya"
                    className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                    className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                    className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Deskripsi singkat proyek..."
                    className="mt-1 w-full p-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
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
                Yakin, mau menghapus ini, {profileFirstName}?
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
