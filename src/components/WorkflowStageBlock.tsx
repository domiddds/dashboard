import { useState } from 'react';
import { Bell, Check, CheckCircle2, ChevronDown, Folder, Pencil, X } from 'lucide-react';
import { SYNOLOGY_DRIVE_URL, type WorkflowStageState } from '../data/reservedData';
import { formatCurrentWibTimestamp } from '../utils/runningTextSchedule';
import { getToneTextClass, type DeadlineTone } from '../utils/workflowStatus';

function CheckedTimeBadge({ time, byAdmin }: { time?: string; byAdmin?: boolean }) {
  if (!time) return null;
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded border border-slate-300/90 dark:border-slate-700 bg-transparent font-mono-tabular text-[10px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0 leading-none">
      <CheckCircle2
        className="w-2.5 h-2.5 shrink-0"
        style={{ color: 'var(--theme-accent)' }}
      />
      <span>{time}</span>
      {byAdmin && (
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
  );
}

interface WorkflowStageBlockProps {
  stageName: string; // e.g. 'GAMBAR KASAR' or 'PROSES ESTIMASI'
  stageLabelTitle: string; // e.g. 'Gambar Kasar' or 'Proses Estimasi'
  uploadLabel: string; // e.g. 'UNGGAH GAMBAR KASAR KE SYNOLOGY!' or 'UNGGAH FILE TERBARU KE SYNOLOGY!'
  projectTitle: string;
  stage: WorkflowStageState;
  deadlineText?: string;
  deadlineTone?: DeadlineTone;
  compactLayout?: boolean;
  synologyUrl?: string;
  isAdmin?: boolean;
  onNotifySection?: (sectionName: string) => void;
  onChangeStage: (nextStage: WorkflowStageState) => void;
}

interface DescriptionModalState {
  title: string;
  value: string;
  target: { type: 'stage' } | { type: 'revision'; revisionId: string };
}

export function WorkflowStageBlock({
  stageName,
  stageLabelTitle,
  uploadLabel,
  projectTitle,
  stage,
  deadlineText,
  deadlineTone = 'neutral',
  compactLayout = false,
  synologyUrl,
  isAdmin = false,
  onNotifySection,
  onChangeStage,
}: WorkflowStageBlockProps) {
  const [descModal, setDescModal] = useState<DescriptionModalState | null>(null);
  const [showSynologyReminder, setShowSynologyReminder] = useState(false);

  const rawSynologyLink = (synologyUrl ?? '').trim() || SYNOLOGY_DRIVE_URL;
  const resolvedSynologyUrl = /^https?:\/\//i.test(rawSynologyLink)
    ? rawSynologyLink
    : `https://${rawSynologyLink}`;

  const hasRevisions = stage.revisions.length > 0;
  const latestRevision = hasRevisions
    ? stage.revisions[stage.revisions.length - 1]
    : null;
  const showStageCheckButton = !hasRevisions || Boolean(latestRevision?.checked);
  const showSynologySection = hasRevisions
    ? Boolean(latestRevision?.checked)
    : stage.checked;

  let lastProgressText = '';
  if (stage.synologyUploaded) {
    lastProgressText = '';
  } else if (showSynologySection) {
    lastProgressText = `Tinggal ${uploadLabel.toLowerCase()}`;
  } else if (hasRevisions) {
    lastProgressText = `Revisi ${stageLabelTitle} #${stage.revisions.length}`;
  }

  const handleStageRevisiClick = () => {
    if (stage.revisiClicked) return; // Cannot be undone once clicked
    onChangeStage({
      ...stage,
      descriptionExpanded: true,
      revisiClicked: true,
      synologyUploaded: false,
      synologyCheckedAt: undefined,
      synologyCheckedByAdmin: undefined,
      revisions: [
        ...stage.revisions,
        {
          id: `rev-${Date.now()}-${stage.revisions.length + 1}`,
          description: '',
          checked: false,
          revisiClicked: false,
        },
      ],
    });
  };

  const handleStageCheckClick = () => {
    const nextChecked = !stage.checked;
    onChangeStage({
      ...stage,
      descriptionExpanded: nextChecked ? true : stage.descriptionExpanded,
      checked: nextChecked,
      checkedAt: nextChecked ? formatCurrentWibTimestamp() : undefined,
      checkedByAdmin: nextChecked ? isAdmin : undefined,
      synologyUploaded: nextChecked ? stage.synologyUploaded : false,
      synologyCheckedAt: nextChecked ? stage.synologyCheckedAt : undefined,
      synologyCheckedByAdmin: nextChecked ? stage.synologyCheckedByAdmin : undefined,
    });
  };

  const handleToggleStageDesc = () => {
    onChangeStage({
      ...stage,
      descriptionExpanded: !stage.descriptionExpanded,
    });
  };

  const handleRevisionCheck = (revId: string) => {
    const nextRevisions = stage.revisions.map((rev) => {
      if (rev.id !== revId) return rev;
      const nextChecked = !rev.checked;
      return {
        ...rev,
        checked: nextChecked,
        checkedAt: nextChecked ? formatCurrentWibTimestamp() : undefined,
        checkedByAdmin: nextChecked ? isAdmin : undefined,
      };
    });
    const nextLatest = nextRevisions[nextRevisions.length - 1];
    const keepSynology = Boolean(nextLatest?.checked && stage.synologyUploaded);
    onChangeStage({
      ...stage,
      revisions: nextRevisions,
      synologyUploaded: keepSynology,
      synologyCheckedAt: keepSynology ? stage.synologyCheckedAt : undefined,
      synologyCheckedByAdmin: keepSynology ? stage.synologyCheckedByAdmin : undefined,
    });
  };

  const handleRevisionRevisi = (revId: string) => {
    const targetRev = stage.revisions.find((r) => r.id === revId);
    if (!targetRev || targetRev.revisiClicked) return; // Cannot be undone once clicked

    const updated = stage.revisions.map((rev) =>
      rev.id === revId ? { ...rev, revisiClicked: true } : rev
    );
    updated.push({
      id: `rev-${Date.now()}-${updated.length + 1}`,
      description: '',
      checked: false,
      revisiClicked: false,
    });

    onChangeStage({
      ...stage,
      revisions: updated,
      synologyUploaded: false,
      synologyCheckedAt: undefined,
      synologyCheckedByAdmin: undefined,
    });
  };

  const handleRemoveRevision = (revId: string) => {
    const remaining = stage.revisions.filter((r) => r.id !== revId);
    const nextLatest = remaining[remaining.length - 1];
    const keepSynology =
      remaining.length === 0
        ? stage.checked && stage.synologyUploaded
        : Boolean(nextLatest?.checked && stage.synologyUploaded);
    onChangeStage({
      ...stage,
      revisions: remaining,
      revisiClicked: remaining.length > 0 ? stage.revisiClicked : false,
      synologyUploaded: keepSynology,
      synologyCheckedAt: keepSynology ? stage.synologyCheckedAt : undefined,
      synologyCheckedByAdmin: keepSynology ? stage.synologyCheckedByAdmin : undefined,
    });
  };

  const handleSaveDescription = (e: React.FormEvent) => {
    e.preventDefault();
    if (!descModal) return;

    if (descModal.target.type === 'stage') {
      onChangeStage({
        ...stage,
        description: descModal.value.trim(),
        descriptionExpanded: true,
      });
    } else {
      const targetId = descModal.target.revisionId;
      onChangeStage({
        ...stage,
        revisions: stage.revisions.map((rev) =>
          rev.id === targetId
            ? { ...rev, description: descModal.value.trim() }
            : rev
        ),
      });
    }
    setDescModal(null);
  };

  return (
    <div className="relative rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
      {/* Connected Left Theme Spine */}
      <div
        aria-hidden="true"
        className="absolute -left-px -top-px -bottom-px w-1.5 rounded-l-lg"
        style={{ backgroundColor: 'var(--theme-accent)' }}
      />

      <div className="pr-2 py-[4px]">
        <div className="pl-[14px]">
        {/* Stage Header Row: Title (+ Timestamp in full mode) on Left, Optional Deadline + Buttons on Right */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-display text-[11px] font-bold tracking-wide text-slate-900 dark:text-slate-100 leading-none truncate">
              {stageName}
            </span>
            {!compactLayout && (
              <CheckedTimeBadge time={stage.checkedAt} byAdmin={stage.checkedByAdmin} />
            )}
          </div>

          <div className="inline-flex items-center gap-2 shrink-0">
            {!compactLayout && deadlineText && (
              <span
                className={`font-mono-tabular text-[11px] font-semibold leading-none whitespace-nowrap ${getToneTextClass(
                  deadlineTone
                )}`}
              >
                {deadlineText}
              </span>
            )}
            <div
              className={`hidden lg:inline-flex items-center justify-end gap-1 shrink-0 ${
                !compactLayout ? 'min-w-[139px]' : ''
              }`}
            >
              {/* 1) Pen icon to add/edit description */}
              <button
                type="button"
                onClick={() =>
                  setDescModal({
                    title: `${stageLabelTitle} proyek ${projectTitle}`,
                    value: stage.description,
                    target: { type: 'stage' },
                  })
                }
                title={`Deskripsi ${stageLabelTitle}`}
                aria-label={`Deskripsi ${stageLabelTitle}`}
                className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
              </button>

              {/* 2) REVISI button (turns theme color, cannot be undone on reclick) */}
              <button
                type="button"
                onClick={handleStageRevisiClick}
                aria-pressed={stage.revisiClicked}
                title="Tambah Revisi"
                className={`h-6 px-2 rounded border text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap ${
                  stage.revisiClicked
                    ? 'cursor-default'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)] cursor-pointer'
                }`}
                style={
                  stage.revisiClicked
                    ? {
                        backgroundColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-contrast)',
                        borderColor: 'var(--theme-accent)',
                      }
                    : undefined
                }
              >
                REVISI
              </button>

              {/* 3) Check button (hides when REVISI clicked, reappears when latest REVISI check is clicked) */}
              {showStageCheckButton && (
                <button
                  type="button"
                  onClick={handleStageCheckClick}
                  aria-pressed={stage.checked}
                  title={`Tandai ${stageLabelTitle} selesai`}
                  aria-label={`Tandai ${stageLabelTitle} selesai`}
                  className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                    stage.checked
                      ? ''
                      : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)]'
                  }`}
                  style={
                    stage.checked
                      ? {
                          backgroundColor: 'var(--theme-accent)',
                          color: 'var(--theme-accent-contrast)',
                          borderColor: 'var(--theme-accent)',
                        }
                      : undefined
                  }
                >
                  <Check className="w-3 h-3" />
                </button>
              )}

              {/* 4) Chevron button to expand/collapse description & grandchildren */}
              <button
                type="button"
                onClick={handleToggleStageDesc}
                aria-expanded={stage.descriptionExpanded}
                title={stage.descriptionExpanded ? 'Tutup detail' : 'Lihat detail'}
                aria-label={`Toggle detail ${stageLabelTitle}`}
                className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                  stage.descriptionExpanded
                    ? ''
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                style={
                  stage.descriptionExpanded
                    ? {
                        backgroundColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-contrast)',
                        borderColor: 'var(--theme-accent)',
                      }
                    : undefined
                }
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    stage.descriptionExpanded ? 'rotate-180' : 'rotate-0'
                  }`}
                />
              </button>

              {isAdmin && onNotifySection && (
                <button
                  type="button"
                  onClick={() => onNotifySection(stageLabelTitle)}
                  title={`Kirim peringatan deadline ${stageLabelTitle}`}
                  aria-label={`Kirim peringatan deadline ${stageLabelTitle}`}
                  className="h-6 w-6 rounded border border-amber-300/90 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Bell className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Compact Responsive Sub-row: Timestamp + Deadline on same horizontal row, Deadline aligned with Parent Project Deadline on PC */}
        {compactLayout && (stage.checkedAt || deadlineText) && (
          <div className="mt-[2px] lg:mt-[1px] flex items-center justify-between gap-2 lg:grid lg:grid-cols-[200px_1fr] lg:gap-0 leading-none">
            <div className="min-w-0 leading-none">
              <CheckedTimeBadge time={stage.checkedAt} byAdmin={stage.checkedByAdmin} />
            </div>
            <div className="text-right lg:text-left leading-none shrink-0">
              {deadlineText && (
                <span
                  className={`font-mono-tabular text-[11px] font-semibold leading-none whitespace-nowrap ${getToneTextClass(
                    deadlineTone
                  )}`}
                >
                  {deadlineText}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Phone & Tablet Stage Action Buttons (below header row) */}
        <div className="lg:hidden mt-1.5 flex items-center justify-end gap-1 flex-wrap">
          <button
            type="button"
            onClick={() =>
              setDescModal({
                title: `${stageLabelTitle} proyek ${projectTitle}`,
                value: stage.description,
                target: { type: 'stage' },
              })
            }
            title={`Deskripsi ${stageLabelTitle}`}
            aria-label={`Deskripsi ${stageLabelTitle}`}
            className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={handleStageRevisiClick}
            aria-pressed={stage.revisiClicked}
            title="Tambah Revisi"
            className={`h-6 px-2 rounded border text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap ${
              stage.revisiClicked
                ? 'cursor-default'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)] cursor-pointer'
            }`}
            style={
              stage.revisiClicked
                ? {
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-contrast)',
                    borderColor: 'var(--theme-accent)',
                  }
                : undefined
            }
          >
            REVISI
          </button>

          {showStageCheckButton && (
            <button
              type="button"
              onClick={handleStageCheckClick}
              aria-pressed={stage.checked}
              title={`Tandai ${stageLabelTitle} selesai`}
              aria-label={`Tandai ${stageLabelTitle} selesai`}
              className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                stage.checked
                  ? ''
                  : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)]'
              }`}
              style={
                stage.checked
                  ? {
                      backgroundColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent-contrast)',
                      borderColor: 'var(--theme-accent)',
                    }
                  : undefined
              }
            >
              <Check className="w-3 h-3" />
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleStageDesc}
            aria-expanded={stage.descriptionExpanded}
            title={stage.descriptionExpanded ? 'Tutup detail' : 'Lihat detail'}
            aria-label={`Toggle detail ${stageLabelTitle}`}
            className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
              stage.descriptionExpanded
                ? ''
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            style={
              stage.descriptionExpanded
                ? {
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-contrast)',
                    borderColor: 'var(--theme-accent)',
                  }
                : undefined
            }
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                stage.descriptionExpanded ? 'rotate-180' : 'rotate-0'
              }`}
            />
          </button>

          {isAdmin && onNotifySection && (
            <button
              type="button"
              onClick={() => onNotifySection(stageLabelTitle)}
              title={`Kirim peringatan deadline ${stageLabelTitle}`}
              aria-label={`Kirim peringatan deadline ${stageLabelTitle}`}
              className="h-6 w-6 rounded border border-amber-300/90 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Collapsed Last Progress Summary (below title/timestamp, italic, same color as description) */}
        {!stage.descriptionExpanded && lastProgressText && (
          <div
            className={`${
              compactLayout && (stage.checkedAt || deadlineText)
                ? 'mt-[2px]'
                : '-mt-[2px]'
            } text-[11px] italic text-slate-600 dark:text-slate-300 leading-tight`}
          >
            {lastProgressText}
          </div>
        )}

        {/* Expanded Stage Description (only when non-empty, tight against title/timestamp) */}
        {stage.descriptionExpanded && stage.description && (
          <div className="mt-[2px] text-[11px] text-slate-600 dark:text-slate-300 leading-tight">
            {stage.description}
          </div>
        )}

        </div>

        {/* Grandchildren: REVISI #1, #2, ... */}
        {stage.descriptionExpanded && stage.revisions.length > 0 && (
          <div className="mt-0.5 ml-[12px] space-y-0.5">
            {stage.revisions.map((rev, idx) => {
              const revNumber = idx + 1;
              const revTitle = `REVISI ${stageName} #${revNumber}`;
              return (
                <div
                  key={rev.id}
                  className="relative rounded-md border border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70"
                >
                  <div
                    aria-hidden="true"
                    className="absolute -left-px -top-px -bottom-px w-1.5 rounded-l-md"
                    style={{ backgroundColor: 'var(--theme-accent)' }}
                  />

                  <div className="pl-[14px] pr-2 py-[4px]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleRemoveRevision(rev.id)}
                          title={`Hapus ${revTitle}`}
                          aria-label={`Hapus ${revTitle}`}
                          className="w-5 h-5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-2xs"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <span className="font-display text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate leading-none">
                          {revTitle}
                        </span>
                        {!compactLayout && (
                          <CheckedTimeBadge
                            time={rev.checked ? rev.checkedAt : undefined}
                            byAdmin={rev.checked ? rev.checkedByAdmin : undefined}
                          />
                        )}
                      </div>

                      <div className="hidden lg:inline-flex items-center gap-1 shrink-0">
                        {/* 1) Pen icon */}
                        <button
                          type="button"
                          onClick={() =>
                            setDescModal({
                              title: `Revisi ${stageLabelTitle} #${revNumber} proyek ${projectTitle}`,
                              value: rev.description,
                              target: { type: 'revision', revisionId: rev.id },
                            })
                          }
                          title={`Edit deskripsi ${revTitle}`}
                          aria-label={`Edit deskripsi ${revTitle}`}
                          className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>

                        {/* 2) Check button */}
                        <button
                          type="button"
                          onClick={() => handleRevisionCheck(rev.id)}
                          aria-pressed={rev.checked}
                          title={`Tandai ${revTitle} selesai`}
                          aria-label={`Tandai ${revTitle} selesai`}
                          className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                            rev.checked
                              ? ''
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)]'
                          }`}
                          style={
                            rev.checked
                              ? {
                                  backgroundColor: 'var(--theme-accent)',
                                  color: 'var(--theme-accent-contrast)',
                                  borderColor: 'var(--theme-accent)',
                                }
                              : undefined
                          }
                        >
                          <Check className="w-3 h-3" />
                        </button>

                        {/* 3) REVISI button (cannot be undone) */}
                        <button
                          type="button"
                          onClick={() => handleRevisionRevisi(rev.id)}
                          aria-pressed={rev.revisiClicked}
                          title="Tambah revisi berikutnya"
                          className={`h-6 px-2 rounded border text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap ${
                            rev.revisiClicked
                              ? 'cursor-default'
                              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)] cursor-pointer'
                          }`}
                          style={
                            rev.revisiClicked
                              ? {
                                  backgroundColor: 'var(--theme-accent)',
                                  color: 'var(--theme-accent-contrast)',
                                  borderColor: 'var(--theme-accent)',
                                }
                              : undefined
                          }
                        >
                          REVISI
                        </button>

                        {isAdmin && onNotifySection && (
                          <button
                            type="button"
                            onClick={() => onNotifySection(`Revisi ${stageLabelTitle} #${revNumber}`)}
                            title={`Kirim peringatan deadline Revisi ${stageLabelTitle} #${revNumber}`}
                            aria-label={`Kirim peringatan deadline Revisi ${stageLabelTitle} #${revNumber}`}
                            className="h-6 w-6 rounded border border-amber-300/90 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 inline-flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Bell className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {compactLayout && rev.checked && rev.checkedAt && (
                      <div className="-mt-[3px] pl-[26px] leading-none">
                        <CheckedTimeBadge
                          time={rev.checkedAt}
                          byAdmin={rev.checkedByAdmin}
                        />
                      </div>
                    )}

                    {rev.description && (
                      <p className="mt-[2px] pl-[26px] text-[11px] text-slate-600 dark:text-slate-300 leading-tight">
                        {rev.description}
                      </p>
                    )}

                    {/* Phone & Tablet Revision Action Buttons (below row) */}
                    <div className="lg:hidden mt-1.5 flex items-center justify-end gap-1 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          setDescModal({
                            title: `Revisi ${stageLabelTitle} #${revNumber} proyek ${projectTitle}`,
                            value: rev.description,
                            target: { type: 'revision', revisionId: rev.id },
                          })
                        }
                        title={`Edit deskripsi ${revTitle}`}
                        aria-label={`Edit deskripsi ${revTitle}`}
                        className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRevisionCheck(rev.id)}
                        aria-pressed={rev.checked}
                        title={`Tandai ${revTitle} selesai`}
                        aria-label={`Tandai ${revTitle} selesai`}
                        className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                          rev.checked
                            ? ''
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)]'
                        }`}
                        style={
                          rev.checked
                            ? {
                                backgroundColor: 'var(--theme-accent)',
                                color: 'var(--theme-accent-contrast)',
                                borderColor: 'var(--theme-accent)',
                              }
                            : undefined
                        }
                      >
                        <Check className="w-3 h-3" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRevisionRevisi(rev.id)}
                        aria-pressed={rev.revisiClicked}
                        title="Tambah revisi berikutnya"
                        className={`h-6 px-2 rounded border text-[10px] font-bold tracking-wider uppercase transition-colors whitespace-nowrap ${
                          rev.revisiClicked
                            ? 'cursor-default'
                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)] cursor-pointer'
                        }`}
                        style={
                          rev.revisiClicked
                            ? {
                                backgroundColor: 'var(--theme-accent)',
                                color: 'var(--theme-accent-contrast)',
                                borderColor: 'var(--theme-accent)',
                              }
                            : undefined
                        }
                      >
                        REVISI
                      </button>

                      {isAdmin && onNotifySection && (
                        <button
                          type="button"
                          onClick={() => onNotifySection(`Revisi ${stageLabelTitle} #${revNumber}`)}
                          title={`Kirim peringatan deadline Revisi ${stageLabelTitle} #${revNumber}`}
                          aria-label={`Kirim peringatan deadline Revisi ${stageLabelTitle} #${revNumber}`}
                          className="h-6 w-6 rounded border border-amber-300/90 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Bell className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Grandchild: UNGGAH ... KE SYNOLOGY! */}
        {stage.descriptionExpanded && showSynologySection && (
          <div className="mt-0.5 ml-[12px]">
            <div className="relative rounded-md border border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70">
              <div
                aria-hidden="true"
                className="absolute -left-px -top-px -bottom-px w-1.5 rounded-l-md"
                style={{ backgroundColor: 'var(--theme-accent)' }}
              />

              <div className="pl-[14px] pr-2 py-[4px]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-display text-[11px] font-bold tracking-wide text-slate-900 dark:text-slate-100 leading-none truncate">
                      {uploadLabel}
                    </span>
                    {!compactLayout && (
                      <CheckedTimeBadge
                        time={stage.synologyUploaded ? stage.synologyCheckedAt : undefined}
                        byAdmin={stage.synologyUploaded ? stage.synologyCheckedByAdmin : undefined}
                      />
                    )}
                  </div>

                  <div className="hidden lg:inline-flex items-center gap-1 shrink-0">
                    <a
                      href={resolvedSynologyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Buka Synology Drive"
                      aria-label="Buka Synology Drive"
                      className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)] hover:border-[var(--theme-accent)] inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Folder className="w-3 h-3" />
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        if (stage.synologyUploaded) {
                          onChangeStage({
                            ...stage,
                            synologyUploaded: false,
                            synologyCheckedAt: undefined,
                            synologyCheckedByAdmin: undefined,
                          });
                        } else {
                          setShowSynologyReminder(true);
                        }
                      }}
                      aria-pressed={stage.synologyUploaded}
                      title="Konfirmasi sudah diunggah ke Synology"
                      aria-label="Konfirmasi sudah diunggah ke Synology"
                      className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                        stage.synologyUploaded
                          ? ''
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)] hover:border-[var(--theme-accent)]'
                      }`}
                      style={
                        stage.synologyUploaded
                          ? {
                              backgroundColor: 'var(--theme-accent)',
                              color: 'var(--theme-accent-contrast)',
                              borderColor: 'var(--theme-accent)',
                            }
                          : undefined
                      }
                    >
                      <Check className="w-3 h-3" />
                    </button>

                    {isAdmin && onNotifySection && (
                      <button
                        type="button"
                        onClick={() => onNotifySection(`Unggah ${stageLabelTitle}`)}
                        title={`Kirim peringatan deadline Unggah ${stageLabelTitle}`}
                        aria-label={`Kirim peringatan deadline Unggah ${stageLabelTitle}`}
                        className="h-6 w-6 rounded border border-amber-300/90 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Bell className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {compactLayout && stage.synologyUploaded && stage.synologyCheckedAt && (
                  <div className="mt-[2px] lg:-mt-[3px] leading-none">
                    <CheckedTimeBadge
                      time={stage.synologyCheckedAt}
                      byAdmin={stage.synologyCheckedByAdmin}
                    />
                  </div>
                )}

                {/* Phone & Tablet Synology Action Buttons (below row) */}
                <div className="lg:hidden mt-1.5 flex items-center justify-end gap-1">
                  <a
                    href={resolvedSynologyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Buka Synology Drive"
                    aria-label="Buka Synology Drive"
                    className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)] hover:border-[var(--theme-accent)] inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Folder className="w-3 h-3" />
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      if (stage.synologyUploaded) {
                        onChangeStage({
                          ...stage,
                          synologyUploaded: false,
                          synologyCheckedAt: undefined,
                          synologyCheckedByAdmin: undefined,
                        });
                      } else {
                        setShowSynologyReminder(true);
                      }
                    }}
                    aria-pressed={stage.synologyUploaded}
                    title="Konfirmasi sudah diunggah ke Synology"
                    aria-label="Konfirmasi sudah diunggah ke Synology"
                    className={`h-6 w-6 rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                      stage.synologyUploaded
                        ? ''
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-contrast)] hover:border-[var(--theme-accent)]'
                    }`}
                    style={
                      stage.synologyUploaded
                        ? {
                            backgroundColor: 'var(--theme-accent)',
                            color: 'var(--theme-accent-contrast)',
                            borderColor: 'var(--theme-accent)',
                          }
                        : undefined
                    }
                  >
                    <Check className="w-3 h-3" />
                  </button>

                  {isAdmin && onNotifySection && (
                    <button
                      type="button"
                      onClick={() => onNotifySection(`Unggah ${stageLabelTitle}`)}
                      title={`Kirim peringatan deadline Unggah ${stageLabelTitle}`}
                      aria-label={`Kirim peringatan deadline Unggah ${stageLabelTitle}`}
                      className="h-6 w-6 rounded border border-amber-300/90 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Bell className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Description Edit Modal */}
      {descModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={descModal.title}
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto"
        >
          <div className="w-full max-w-md my-auto max-h-[85dvh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {descModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setDescModal(null)}
                aria-label="Tutup"
                className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleSaveDescription} className="p-3.5 space-y-2.5 overflow-y-auto">
              <textarea
                rows={3}
                value={descModal.value}
                onChange={(e) =>
                  setDescModal({ ...descModal, value: e.target.value })
                }
                placeholder="Masukkan deskripsi..."
                className="w-full p-2.5 text-xs md:text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />

              <div className="flex items-center justify-end">
                <button
                  type="submit"
                  className="h-8 px-4 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Synology Upload Reminder Modal */}
      {showSynologyReminder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="PENGINGAT!"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="relative px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-center">
              <h3
                className="font-display text-sm md:text-base font-bold text-center"
                style={{ color: 'var(--theme-accent)' }}
              >
                PENGINGAT!
              </h3>
              <button
                type="button"
                onClick={() => setShowSynologyReminder(false)}
                aria-label="Tutup"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs md:text-sm text-slate-700 dark:text-slate-200 text-center">
                Apakah sudah unggah file ke synology?
              </p>

              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSynologyReminder(false)}
                  className="h-8 px-4 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Tidak
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeStage({
                      ...stage,
                      synologyUploaded: true,
                      synologyCheckedAt: formatCurrentWibTimestamp(),
                      synologyCheckedByAdmin: isAdmin,
                    });
                    setShowSynologyReminder(false);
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
    </div>
  );
}
