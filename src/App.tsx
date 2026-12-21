import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StepActivity } from './components/StepActivity';
import { StepCv } from './components/StepCv';
import { StepMaterials } from './components/StepMaterials';
import { StepPhotos } from './components/StepPhotos';
import { StepPreviewExport } from './components/StepPreviewExport';
import type {
  ActivityData,
  AppStep,
  CvState,
  MaterialSlide,
  MaterialState,
  PhotoSlot,
} from './types/report';
import { formatPageRange, parsePageRange } from './utils/formatters';
import { mergeSlidesToLandscapeJpg } from './utils/imageUtils';
import { renderSelectedPdfPages } from './utils/pdfUtils';
import { validateReport } from './utils/validation';

const STEP_LIST: Array<{ id: AppStep; label: string; shortLabel: string; num: string }> = [
  { id: 'cv', label: 'CV Pengajar', shortLabel: 'CV', num: '1' },
  { id: 'kegiatan', label: 'Data Kegiatan', shortLabel: 'Kegiatan', num: '2' },
  { id: 'foto', label: 'Foto Kegiatan', shortLabel: 'Foto', num: '3' },
  { id: 'materi', label: 'Materi Tayang', shortLabel: 'Materi', num: '4' },
  { id: 'pratinjau', label: 'Pratinjau & Unduh', shortLabel: 'Pratinjau', num: '5' },
];

function createEmptyPhotos(): PhotoSlot[] {
  return Array.from({ length: 6 }, (_, index) => ({
    index,
    fileName: null,
    dataUrl: null,
    rawWidth: 0,
    rawHeight: 0,
    error: null,
  }));
}

function createInitialMaterials(): MaterialState {
  return {
    sourceType: null,
    sourceName: null,
    slides: [],
    pageRangeInput: '',
    selectedPages: [],
    outOfRangeNumbers: [],
    invalidTokens: [],
    mergedJpgDataUrl: null,
    mergedWidth: 0,
    mergedHeight: 0,
    gridCols: 0,
    gridRows: 0,
    fileErrors: [],
    pdfBytes: null,
  };
}

export default function App() {
  const [activeStep, setActiveStep] = useState<AppStep>('cv');

  const [cv, setCv] = useState<CvState>({
    mode: 'upload',
    upload: null,
    form: {
      tempatTanggalLahir: '',
      jabatanInstansi: '',
      pendidikan: '',
      pengalaman: '',
      pasFotoDataUrl: null,
      pasFotoName: null,
      pasFotoWidth: 0,
      pasFotoHeight: 0,
    },
    error: null,
  });

  const [activity, setActivity] = useState<ActivityData>({
    judulPelatihan: '',
    instansiPenyelenggara: '',
    tahunAnggaran: String(new Date().getFullYear()),
    tanggal: '',
    jamMulai: '08:00',
    jamSelesai: '12:00',
    namaPengajar: '',
  });

  const [photos, setPhotos] = useState<PhotoSlot[]>(createEmptyPhotos);
  const [materials, setMaterials] = useState<MaterialState>(createInitialMaterials);
  const [isMerging, setIsMerging] = useState(false);

  const mergeRequestIdRef = useRef(0);

  // Automatic high-res merge of selected material pages into 1 JPG (A4 Landscape ratio)
  const rebuildMergedJpg = useCallback(async (current: MaterialState) => {
    const requestId = ++mergeRequestIdRef.current;

    if (current.slides.length === 0 || current.selectedPages.length === 0) {
      setIsMerging(false);
      setMaterials((prev) => ({
        ...prev,
        mergedJpgDataUrl: null,
        mergedWidth: 0,
        mergedHeight: 0,
        gridCols: 0,
        gridRows: 0,
      }));
      return;
    }

    setIsMerging(true);
    try {
      let inputs: Array<{ dataUrl: string; width: number; height: number }>;
      if (current.sourceType === 'pdf' && current.pdfBytes) {
        inputs = await renderSelectedPdfPages(
          current.pdfBytes,
          current.sourceName || 'materi.pdf',
          current.selectedPages,
        );
      } else {
        const byPage = new Map(current.slides.map((s) => [s.pageNumber, s]));
        inputs = current.selectedPages
          .map((num) => byPage.get(num))
          .filter((s): s is MaterialSlide => Boolean(s))
          .map((s) => ({
            dataUrl: s.fullDataUrl || s.thumbnailUrl,
            width: s.width,
            height: s.height,
          }));
      }

      if (requestId !== mergeRequestIdRef.current) return;

      const merged = await mergeSlidesToLandscapeJpg(inputs);
      if (requestId !== mergeRequestIdRef.current) return;

      setMaterials((prev) => ({
        ...prev,
        mergedJpgDataUrl: merged.dataUrl,
        mergedWidth: merged.width,
        mergedHeight: merged.height,
        gridCols: merged.cols,
        gridRows: merged.rows,
      }));
    } catch (err) {
      if (requestId !== mergeRequestIdRef.current) return;
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menggabungkan halaman materi menjadi JPG.';
      setMaterials((prev) => ({
        ...prev,
        fileErrors: prev.fileErrors.includes(msg)
          ? prev.fileErrors
          : [...prev.fileErrors, msg],
        mergedJpgDataUrl: null,
        gridCols: 0,
        gridRows: 0,
      }));
    } finally {
      if (requestId === mergeRequestIdRef.current) {
        setIsMerging(false);
      }
    }
  }, []);

  // Trigger debounced merge whenever selectedPages or source changes
  const selectionKey = useMemo(
    () => `${materials.sourceType ?? ''}|${materials.sourceName ?? ''}|${materials.selectedPages.join(',')}`,
    [materials.sourceType, materials.sourceName, materials.selectedPages],
  );

  const materialsRef = useRef(materials);
  materialsRef.current = materials;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void rebuildMergedJpg(materialsRef.current);
    }, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionKey, rebuildMergedJpg]);

  const handleUpdateActivity = (patch: Partial<ActivityData>) => {
    setActivity((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdatePhotoSlot = (index: number, patch: Partial<PhotoSlot>) => {
    setPhotos((prev) =>
      prev.map((slot) => (slot.index === index ? { ...slot, ...patch } : slot)),
    );
  };

  const handleBulkUpdatePhotos = (
    updates: Array<{ index: number; patch: Partial<PhotoSlot> }>,
  ) => {
    setPhotos((prev) => {
      const map = new Map(updates.map((u) => [u.index, u.patch]));
      return prev.map((slot) => {
        const patch = map.get(slot.index);
        return patch ? { ...slot, ...patch } : slot;
      });
    });
  };

  const handleLoadMaterialSource = (payload: {
    sourceType: 'pdf' | 'images';
    sourceName: string;
    slides: MaterialSlide[];
    pdfBytes: Uint8Array | null;
    fileErrors: string[];
  }) => {
    const defaultCount = Math.min(payload.slides.length, 9);
    const defaultPages = Array.from({ length: defaultCount }, (_, i) => i + 1);
    setMaterials({
      sourceType: payload.sourceType,
      sourceName: payload.sourceName,
      slides: payload.slides,
      pageRangeInput: formatPageRange(defaultPages),
      selectedPages: defaultPages,
      outOfRangeNumbers: [],
      invalidTokens: [],
      mergedJpgDataUrl: null,
      mergedWidth: 0,
      mergedHeight: 0,
      gridCols: 0,
      gridRows: 0,
      fileErrors: payload.fileErrors,
      pdfBytes: payload.pdfBytes,
    });
  };

  const handleChangePageInput = (value: string) => {
    setMaterials((prev) => {
      const parsed = parsePageRange(value, prev.slides.length);
      return {
        ...prev,
        pageRangeInput: value,
        selectedPages: parsed.selectedPages,
        outOfRangeNumbers: parsed.outOfRangeNumbers,
        invalidTokens: parsed.invalidTokens,
      };
    });
  };

  const handleTogglePage = (pageNumber: number) => {
    setMaterials((prev) => {
      const set = new Set(prev.selectedPages);
      if (set.has(pageNumber)) set.delete(pageNumber);
      else set.add(pageNumber);
      const nextPages = Array.from(set).sort((a, b) => a - b);
      return {
        ...prev,
        selectedPages: nextPages,
        pageRangeInput: formatPageRange(nextPages),
        outOfRangeNumbers: [],
        invalidTokens: [],
      };
    });
  };

  const handleSelectAllPages = () => {
    setMaterials((prev) => {
      const all = prev.slides.map((s) => s.pageNumber);
      return {
        ...prev,
        selectedPages: all,
        pageRangeInput: formatPageRange(all),
        outOfRangeNumbers: [],
        invalidTokens: [],
      };
    });
  };

  const handleClearPageSelection = () => {
    setMaterials((prev) => ({
      ...prev,
      selectedPages: [],
      pageRangeInput: '',
      outOfRangeNumbers: [],
      invalidTokens: [],
    }));
  };

  const issues = useMemo(
    () => validateReport(cv, activity, photos, materials),
    [cv, activity, photos, materials],
  );

  const issueCountByStep = useMemo(() => {
    const counts: Record<AppStep, { errors: number; warnings: number }> = {
      cv: { errors: 0, warnings: 0 },
      kegiatan: { errors: 0, warnings: 0 },
      foto: { errors: 0, warnings: 0 },
      materi: { errors: 0, warnings: 0 },
      pratinjau: { errors: 0, warnings: 0 },
    };
    for (const issue of issues) {
      if (issue.severity === 'error') counts[issue.step].errors += 1;
      else counts[issue.step].warnings += 1;
    }
    return counts;
  }, [issues]);

  const goToStep = (step: AppStep) => {
    setActiveStep(step);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const stepSummary = (step: AppStep): string => {
    switch (step) {
      case 'cv':
        if (cv.mode === 'upload') return cv.upload ? 'Berkas terunggah' : 'Belum diunggah';
        return cv.form.jabatanInstansi || cv.form.pendidikan ? 'Formulir terisi' : 'Belum lengkap';
      case 'kegiatan': {
        const filled = [
          activity.namaPengajar,
          activity.judulPelatihan,
          activity.instansiPenyelenggara,
          activity.tahunAnggaran,
          activity.tanggal,
          activity.jamMulai,
          activity.jamSelesai,
        ].filter((v) => v.trim()).length;
        return `${filled}/7 terisi`;
      }
      case 'foto':
        return `${photos.filter((p) => p.dataUrl).length}/6 foto`;
      case 'materi':
        return materials.slides.length > 0
          ? `${materials.selectedPages.length}/${materials.slides.length} hal.`
          : 'Belum ada berkas';
      case 'pratinjau':
        return issues.length === 0 ? 'Siap diunduh' : `${issues.length} catatan`;
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Top Bar Contract: 3 zones — Wordmark | Step links | 1 Primary CTA */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => goToStep('cv')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pertanggungjawaban Pengajar
          </button>

          <nav
            aria-label="Langkah utama"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-ink-secondary"
          >
            {STEP_LIST.map((step) => {
              const isActive = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => goToStep(step.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-accent text-ink'
                      : 'border-transparent hover:text-ink hover:border-line-strong'
                  }`}
                >
                  {step.shortLabel}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => goToStep('pratinjau')}
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-accent px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-accent-hover whitespace-nowrap shrink-0 cursor-pointer"
            >
              Periksa & Unduh
            </button>
          </div>
        </div>

        {/* Compact mobile/tablet horizontal step bar */}
        <div className="flex lg:hidden items-center gap-1 overflow-x-auto border-t border-line px-3 py-1.5">
          {STEP_LIST.map((step) => {
            const isActive = activeStep === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => goToStep(step.id)}
                className={`min-h-[38px] rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-secondary hover:bg-surface-muted'
                }`}
              >
                {step.num}. {step.shortLabel}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Workspace */}
      <div className="mx-auto grid max-w-[1320px] grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[248px_1fr] lg:px-8">
        {/* Desktop Sidebar Step Rail */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-6">
            <div>
              <p className="mb-3 px-3 text-xs font-medium text-ink-muted">
                Alur penyusunan
              </p>
              <ol className="space-y-1">
                {STEP_LIST.map((step) => {
                  const isActive = activeStep === step.id;
                  const counts = issueCountByStep[step.id];
                  const hasError = counts.errors > 0;
                  const hasWarning = counts.warnings > 0;
                  return (
                    <li key={step.id}>
                      <button
                        type="button"
                        onClick={() => goToStep(step.id)}
                        className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-surface text-ink shadow-xs border border-line'
                            : 'text-ink-secondary hover:bg-surface-muted/80 hover:text-ink border border-transparent'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold font-mono tabular-nums ${
                            isActive
                              ? 'bg-accent text-white'
                              : hasError
                                ? 'bg-red-100 text-red-800'
                                : 'bg-surface-muted text-ink-secondary'
                          }`}
                        >
                          {step.num}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium leading-tight">
                            {step.label}
                          </span>
                          <span
                            className={`mt-0.5 block truncate text-xs tabular-nums ${
                              hasError
                                ? 'text-red-700'
                                : hasWarning && step.id === 'pratinjau'
                                  ? 'text-amber-700'
                                  : 'text-ink-muted'
                            }`}
                          >
                            {hasError ? 'Perlu perbaikan' : stepSummary(step.id)}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="border-t border-line px-3 pt-4 space-y-1.5 text-xs text-ink-muted leading-relaxed">
              <p className="font-medium text-ink-secondary">Struktur keluaran A4</p>
              <p>Hal. 1 · CV (Portrait)</p>
              <p>Hal. 2 · Data & 6 foto 4:3 (Portrait)</p>
              <p>Hal. 3 · Materi (Landscape)</p>
            </div>
          </div>
        </aside>

        {/* Active Step Content */}
        <main className="min-w-0">
          {activeStep === 'cv' && (
            <StepCv
              cv={cv}
              namaPengajar={activity.namaPengajar}
              onChangeCv={setCv}
              onJumpToActivity={() => goToStep('kegiatan')}
              onNext={() => goToStep('kegiatan')}
            />
          )}

          {activeStep === 'kegiatan' && (
            <StepActivity
              activity={activity}
              onChange={handleUpdateActivity}
              onPrev={() => goToStep('cv')}
              onNext={() => goToStep('foto')}
            />
          )}

          {activeStep === 'foto' && (
            <StepPhotos
              photos={photos}
              onUpdateSlot={handleUpdatePhotoSlot}
              onBulkUpdate={handleBulkUpdatePhotos}
              onPrev={() => goToStep('kegiatan')}
              onNext={() => goToStep('materi')}
            />
          )}

          {activeStep === 'materi' && (
            <StepMaterials
              materials={materials}
              namaPengajar={activity.namaPengajar}
              isMerging={isMerging}
              onLoadSource={handleLoadMaterialSource}
              onSetErrors={(fileErrors) =>
                setMaterials((prev) => ({ ...prev, fileErrors }))
              }
              onChangePageInput={handleChangePageInput}
              onTogglePage={handleTogglePage}
              onSelectAll={handleSelectAllPages}
              onClearSelection={handleClearPageSelection}
              onClearSource={() => setMaterials(createInitialMaterials())}
              onPrev={() => goToStep('foto')}
              onNext={() => goToStep('pratinjau')}
            />
          )}

          {activeStep === 'pratinjau' && (
            <StepPreviewExport
              cv={cv}
              activity={activity}
              photos={photos}
              materials={materials}
              issues={issues}
              isMerging={isMerging}
              onJumpToStep={goToStep}
              onPrev={() => goToStep('materi')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
