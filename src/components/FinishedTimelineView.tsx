import { CheckCircle2, Clock } from 'lucide-react';
import {
  formatSurveyDateParts,
  type ProjectItem,
  type WorkflowStageState,
} from '../data/reservedData';

interface FinishedTimelineViewProps {
  project: ProjectItem;
  isDeal: boolean;
}

function ReadOnlyTimeBadge({
  time,
  isDeal,
  byAdmin,
}: {
  time?: string;
  isDeal: boolean;
  byAdmin?: boolean;
}) {
  if (!time) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-[1px] rounded border bg-transparent font-mono-tabular text-[10px] font-medium whitespace-nowrap leading-none ${
        isDeal
          ? 'border-emerald-400/70 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
          : 'border-slate-300/90 dark:border-slate-700 text-slate-600 dark:text-slate-300'
      }`}
    >
      <Clock
        className="w-2.5 h-2.5 shrink-0"
        style={isDeal ? undefined : { color: 'var(--theme-accent-text)' }}
      />
      <span>{time}</span>
      {byAdmin && (
        <span
          title="Dicek oleh Admin"
          aria-label="Dicek oleh Admin"
          className="text-[9px] leading-none"
          style={isDeal ? undefined : { color: 'var(--theme-accent)' }}
        >
          ◆
        </span>
      )}
    </span>
  );
}

function ReadOnlyStageBlock({
  label,
  stage,
  isDeal,
}: {
  label: string;
  stage: WorkflowStageState;
  isDeal: boolean;
}) {
  const hasRevisions = stage.revisions.length > 0;
  const hasAnyDetail =
    Boolean(stage.description) ||
    Boolean(stage.checkedAt) ||
    hasRevisions ||
    stage.synologyUploaded;

  return (
    <div className="relative rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute -left-px -top-px -bottom-px w-1.5 rounded-l-lg"
        style={{ backgroundColor: isDeal ? '#059669' : 'var(--theme-accent)' }}
      />
      <div className="pl-[14px] pr-2.5 py-1.5 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="font-display text-[11px] font-bold tracking-wider uppercase text-slate-800 dark:text-slate-100 leading-tight">
            {label}
          </span>
          <ReadOnlyTimeBadge
            time={stage.checkedAt}
            isDeal={isDeal}
            byAdmin={stage.checkedByAdmin}
          />
        </div>

        {stage.description && (
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug break-words">
            {stage.description}
          </p>
        )}

        {!hasAnyDetail && (
          <p className="text-[10.5px] text-slate-400 italic leading-tight">
            Tidak ada detail tambahan.
          </p>
        )}

        {/* Grandchildren: Revisions & Synology Upload (view-only, no buttons) */}
        {(hasRevisions || stage.synologyUploaded) && (
          <div className="ml-[10px] space-y-1 pt-0.5">
            {stage.revisions.map((rev, idx) => (
              <div
                key={rev.id}
                className="relative rounded-md border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50"
              >
                <div
                  aria-hidden="true"
                  className="absolute -left-px -top-px -bottom-px w-1.5 rounded-l-md"
                  style={{ backgroundColor: isDeal ? '#059669' : 'var(--theme-accent)' }}
                />
                <div className="pl-[12px] pr-2 py-1 space-y-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-display text-[10.5px] font-bold text-slate-700 dark:text-slate-200 leading-tight">
                      REVISI {label} #{idx + 1}
                    </span>
                    <ReadOnlyTimeBadge
                      time={rev.checked ? rev.checkedAt : undefined}
                      isDeal={isDeal}
                      byAdmin={rev.checked ? rev.checkedByAdmin : undefined}
                    />
                  </div>
                  {rev.description && (
                    <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-snug break-words">
                      {rev.description}
                    </p>
                  )}
                </div>
              </div>
            ))}

            {stage.synologyUploaded && (
              <div className="relative rounded-md border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                <div
                  aria-hidden="true"
                  className="absolute -left-px -top-px -bottom-px w-1.5 rounded-l-md"
                  style={{ backgroundColor: isDeal ? '#059669' : 'var(--theme-accent)' }}
                />
                <div className="pl-[12px] pr-2 py-1 flex flex-wrap items-center justify-between gap-1">
                  <span className="font-display text-[10.5px] font-bold tracking-wide text-slate-700 dark:text-slate-200 uppercase leading-tight">
                    UNGGAH {label} KE SYNOLOGY!
                  </span>
                  <ReadOnlyTimeBadge
                    time={stage.synologyCheckedAt}
                    isDeal={isDeal}
                    byAdmin={stage.synologyCheckedByAdmin}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function FinishedTimelineView({ project, isDeal }: FinishedTimelineViewProps) {
  const reportParts = formatSurveyDateParts(project.laporanSurveiDate);
  const completedTime = project.completedAt || project.selesaiCheckedAt;

  return (
    <div className="ml-[12px] space-y-1.5 pt-1">
      {/* 1. LAPORAN SURVEI */}
      <div className="relative rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -left-px -top-px -bottom-px w-1.5 rounded-l-lg"
          style={{ backgroundColor: isDeal ? '#059669' : 'var(--theme-accent)' }}
        />
        <div className="pl-[14px] pr-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5">
          <span className="font-display text-[11px] font-bold tracking-wider uppercase text-slate-800 dark:text-slate-100 leading-tight">
            LAPORAN SURVEI
          </span>
          {project.laporanSurveiDate ? (
            <ReadOnlyTimeBadge
              time={
                reportParts.dayLine
                  ? `${reportParts.dayLine} ${reportParts.dateLine}`
                  : reportParts.dateLine
              }
              isDeal={isDeal}
            />
          ) : (
            <span className="text-[10.5px] text-slate-400">-</span>
          )}
        </div>
      </div>

      {/* 2. GAMBAR KASAR */}
      <ReadOnlyStageBlock
        label="GAMBAR KASAR"
        stage={project.gambarKasar}
        isDeal={isDeal}
      />

      {/* 3. PROSES ESTIMASI */}
      <ReadOnlyStageBlock
        label="PROSES ESTIMASI"
        stage={project.prosesEstimasi}
        isDeal={isDeal}
      />

      {/* 4. SELESAI (left-aligned with timestamp) */}
      <div className="relative rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -left-px -top-px -bottom-px w-1.5 rounded-l-lg"
          style={{ backgroundColor: isDeal ? '#059669' : 'var(--theme-accent)' }}
        />
        <div className="pl-[14px] pr-2.5 py-1.5 flex flex-col items-start gap-1">
          <span className="font-display text-[11px] font-bold tracking-wider uppercase text-slate-800 dark:text-slate-100 leading-tight inline-flex items-center gap-1">
            <CheckCircle2
              className="w-3 h-3 shrink-0"
              style={isDeal ? { color: '#059669' } : { color: 'var(--theme-accent-text)' }}
            />
            SELESAI
          </span>
          {completedTime ? (
            <ReadOnlyTimeBadge
              time={completedTime}
              isDeal={isDeal}
              byAdmin={project.selesaiCheckedByAdmin}
            />
          ) : (
            <span className="text-[10.5px] text-slate-400">-</span>
          )}
        </div>
      </div>
    </div>
  );
}
