import { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Download,
  FileUp,
  Loader2,
  Trash2,
} from 'lucide-react';
import type { MaterialSlide, MaterialState } from '../types/report';
import {
  formatPageRange,
  sanitizeFileName,
  sortFilesByName,
  triggerDataUrlDownload,
} from '../utils/formatters';
import {
  createThumbnailDataUrl,
  isPdfFile,
  isSupportedImageFile,
  loadImageFile,
} from '../utils/imageUtils';
import { extractMaterialPdfThumbnails } from '../utils/pdfUtils';

interface StepMaterialsProps {
  materials: MaterialState;
  namaPengajar: string;
  isMerging: boolean;
  onLoadSource: (payload: {
    sourceType: 'pdf' | 'images';
    sourceName: string;
    slides: MaterialSlide[];
    pdfBytes: Uint8Array | null;
    fileErrors: string[];
  }) => void;
  onSetErrors: (errors: string[]) => void;
  onChangePageInput: (value: string) => void;
  onTogglePage: (pageNumber: number) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onClearSource: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function StepMaterials({
  materials,
  namaPengajar,
  isMerging,
  onLoadSource,
  onSetErrors,
  onChangePageInput,
  onTogglePage,
  onSelectAll,
  onClearSelection,
  onClearSource,
  onPrev,
  onNext,
}: StepMaterialsProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loadProgress, setLoadProgress] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const pdfFiles = files.filter(isPdfFile);
    const imageFiles = sortFilesByName(files.filter(isSupportedImageFile));
    const unsupported = files.filter((f) => !isPdfFile(f) && !isSupportedImageFile(f));

    const errors: string[] = unsupported.map(
      (f) => `Format berkas "${f.name}" tidak didukung (gunakan PDF, JPG, atau PNG).`,
    );

    if (pdfFiles.length > 0) {
      // Load the first PDF file
      const pdfFile = pdfFiles[0];
      if (pdfFiles.length > 1) {
        errors.push(
          `Hanya 1 berkas PDF yang dibaca sekaligus ("${pdfFile.name}" digunakan).`,
        );
      }
      if (imageFiles.length > 0) {
        errors.push(
          'Unggahan mencampur PDF dan gambar. Hanya berkas PDF yang digunakan.',
        );
      }
      setLoadProgress(`Membaca PDF "${pdfFile.name}"...`);
      try {
        const result = await extractMaterialPdfThumbnails(pdfFile, (cur, total) => {
          setLoadProgress(`Merender thumbnail halaman ${cur} dari ${total}...`);
        });
        onLoadSource({
          sourceType: 'pdf',
          sourceName: pdfFile.name,
          slides: result.slides,
          pdfBytes: result.pdfBytes,
          fileErrors: errors,
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : `PDF materi "${pdfFile.name}" gagal dibaca.`;
        onSetErrors([...errors, msg]);
      } finally {
        setLoadProgress(null);
      }
      return;
    }

    if (imageFiles.length > 0) {
      setLoadProgress(`Memuat ${imageFiles.length} gambar materi...`);
      const slides: MaterialSlide[] = [];
      try {
        for (let i = 0; i < imageFiles.length; i++) {
          const file = imageFiles[i];
          setLoadProgress(`Memuat gambar ${i + 1} dari ${imageFiles.length}: ${file.name}`);
          try {
            const loaded = await loadImageFile(file, 1600);
            const thumb = await createThumbnailDataUrl(loaded.dataUrl, 380);
            slides.push({
              pageNumber: slides.length + 1,
              label: file.name,
              sourceType: 'images',
              thumbnailUrl: thumb.thumbnailUrl,
              width: loaded.width,
              height: loaded.height,
              fullDataUrl: loaded.dataUrl,
            });
          } catch (err) {
            errors.push(
              err instanceof Error ? err.message : `Gambar "${file.name}" gagal dibaca.`,
            );
          }
        }

        if (slides.length > 0) {
          onLoadSource({
            sourceType: 'images',
            sourceName:
              imageFiles.length === 1
                ? imageFiles[0].name
                : `${slides.length} berkas gambar (urut nama)`,
            slides,
            pdfBytes: null,
            fileErrors: errors,
          });
        } else {
          onSetErrors(errors);
        }
      } finally {
        setLoadProgress(null);
      }
      return;
    }

    onSetErrors(errors);
  };

  const handleDownloadMergedJpg = () => {
    if (!materials.mergedJpgDataUrl) return;
    const base = sanitizeFileName(`Materi_${namaPengajar || 'Pengajar'}`);
    triggerDataUrlDownload(materials.mergedJpgDataUrl, `${base}.jpg`);
  };

  const totalPages = materials.slides.length;
  const selectedSet = new Set(materials.selectedPages);
  const compactSummary = formatPageRange(materials.selectedPages);

  return (
    <div className="space-y-8">
      <div className="space-y-2 border-b border-line pb-5">
        <p className="text-xs font-medium text-ink-muted">
          Halaman 3 · A4 Landscape · Tanpa judul · Grid otomatis
        </p>
        <h2 className="text-2xl font-semibold tracking-tight text-ink">
          Materi Tayang & Pemilihan Halaman
        </h2>
        <p className="max-w-2xl text-sm text-ink-secondary leading-relaxed">
          Unggah satu berkas PDF materi atau beberapa gambar JPG/PNG (otomatis diurutkan berdasarkan nama berkas). Pilih halaman melalui kolom teks atau klik thumbnail, lalu gabungkan otomatis menjadi 1 JPG untuk halaman 3 landscape.
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {materials.fileErrors.length > 0 && (
        <div
          role="alert"
          className="space-y-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>Peringatan berkas materi</span>
          </div>
          <ul className="list-disc pl-6 space-y-0.5">
            {materials.fileErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {totalPages === 0 ? (
        <button
          type="button"
          disabled={Boolean(loadProgress)}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files) void handleFiles(e.dataTransfer.files);
          }}
          className={`flex w-full flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center transition-colors cursor-pointer ${
            isDragging
              ? 'border-accent bg-accent-soft'
              : 'border-line-strong bg-surface hover:border-accent hover:bg-surface-muted/50'
          }`}
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-accent-soft text-accent">
            {loadProgress ? (
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            ) : (
              <FileUp className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <p className="text-base font-semibold text-ink">
            {loadProgress || 'Pilih atau seret PDF atau banyak gambar JPG/PNG'}
          </p>
          <p className="mt-1.5 text-sm text-ink-muted">
            Gambar JPG/PNG otomatis diurutkan sesuai nama berkas secara natural
          </p>
        </button>
      ) : (
        <div className="space-y-6">
          {/* Source bar & page selector */}
          <div className="rounded-xl border border-line bg-surface p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {materials.sourceName}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                  {materials.sourceType === 'pdf' ? 'Sumber PDF' : 'Sumber gambar'} · {totalPages} halaman tersedia · {materials.selectedPages.length} dipilih
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={Boolean(loadProgress)}
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3.5 py-1.5 text-sm font-medium text-ink hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  Ganti Berkas
                </button>
                <button
                  type="button"
                  onClick={onClearSource}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3.5 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Hapus
                </button>
              </div>
            </div>

            {loadProgress && (
              <div className="flex items-center gap-2 text-sm text-accent">
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                <span>{loadProgress}</span>
              </div>
            )}

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[240px]">
                  <label
                    htmlFor="material-pages"
                    className="block text-sm font-medium text-ink mb-1.5"
                  >
                    Pilih Halaman Materi
                  </label>
                  <input
                    id="material-pages"
                    type="text"
                    value={materials.pageRangeInput}
                    onChange={(e) => onChangePageInput(e.target.value)}
                    placeholder={`Contoh: 1-${Math.min(9, totalPages)} atau 2,4,7-${totalPages}`}
                    className="min-h-[42px] w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm font-mono tabular-nums text-ink placeholder:text-ink-muted/70 focus:border-accent"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onSelectAll}
                    className="min-h-[42px] rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={onClearSelection}
                    className="min-h-[42px] rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink-secondary hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              <p className="text-xs text-ink-muted tabular-nums">
                Ketik rentang seperti <span className="font-mono text-ink">1-9</span> atau <span className="font-mono text-ink">2,4,7-13</span>, atau klik thumbnail di bawah. Total tersedia: 1–{totalPages}.
              </p>

              {(materials.outOfRangeNumbers.length > 0 ||
                materials.invalidTokens.length > 0) && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    {materials.outOfRangeNumbers.length > 0 && (
                      <p>
                        Nomor halaman di luar jumlah ({totalPages} hal.) diabaikan:{' '}
                        <span className="font-mono font-semibold tabular-nums">
                          {materials.outOfRangeNumbers.join(', ')}
                        </span>
                      </p>
                    )}
                    {materials.invalidTokens.length > 0 && (
                      <p>
                        Format tidak dikenali:{' '}
                        <span className="font-mono font-semibold">
                          {materials.invalidTokens.join(', ')}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Thumbnail grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {materials.slides.map((slide) => {
                const isSelected = selectedSet.has(slide.pageNumber);
                return (
                  <button
                    key={slide.pageNumber}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onTogglePage(slide.pageNumber)}
                    className={`group flex flex-col overflow-hidden rounded-lg border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-accent bg-accent-soft ring-1 ring-accent'
                        : 'border-line bg-surface hover:border-line-strong'
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full bg-canvas p-1.5">
                      <img
                        src={slide.thumbnailUrl}
                        alt={`Thumbnail materi halaman ${slide.pageNumber}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full rounded-sm object-contain bg-white"
                      />
                      <span
                        aria-hidden="true"
                        className={`absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded border text-white transition-colors ${
                          isSelected
                            ? 'border-accent bg-accent'
                            : 'border-line-strong bg-white/90 text-transparent group-hover:border-accent/60'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                      <span className="text-xs font-semibold text-ink tabular-nums shrink-0">
                        Hal. {slide.pageNumber}
                      </span>
                      {slide.sourceType === 'images' && (
                        <span className="truncate text-[11px] text-ink-muted">
                          {slide.label}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Merged JPG Preview */}
          <div className="rounded-xl border border-line bg-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-ink">
                  Pratinjau Gabungan 1 JPG (Halaman 3 A4 Landscape)
                </h3>
                <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                  {materials.selectedPages.length > 0
                    ? `${materials.selectedPages.length} halaman (${compactSummary}) · Grid otomatis ${materials.gridCols} kolom × ${materials.gridRows} baris`
                    : 'Pilih minimal satu halaman untuk membuat gambar gabungan.'}
                </p>
              </div>
              <button
                type="button"
                disabled={!materials.mergedJpgDataUrl || isMerging}
                onClick={handleDownloadMergedJpg}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Unduh JPG Materi
              </button>
            </div>

            <div className="rounded-lg bg-canvas p-4 flex items-center justify-center">
              {isMerging ? (
                <div className="flex aspect-[297/210] w-full max-w-[760px] flex-col items-center justify-center gap-2 rounded border border-line bg-white text-sm text-ink-secondary">
                  <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
                  <span>Menyusun grid materi resolusi tinggi...</span>
                </div>
              ) : materials.mergedJpgDataUrl ? (
                <div className="aspect-[297/210] w-full max-w-[760px] bg-white a4-sheet-shadow p-[3.36%] flex items-center justify-center">
                  <img
                    src={materials.mergedJpgDataUrl}
                    alt="Pratinjau halaman 3 landscape gabungan materi"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <div className="flex aspect-[297/210] w-full max-w-[760px] items-center justify-center rounded border border-dashed border-line-strong bg-white px-6 text-center text-sm text-ink-muted">
                  Belum ada halaman materi yang dipilih.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <button
          type="button"
          onClick={onPrev}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
        >
          Kembali ke Foto Kegiatan
        </button>
        <button
          type="button"
          onClick={onNext}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover whitespace-nowrap shrink-0 cursor-pointer"
        >
          Lanjut ke Pratinjau & Unduh
        </button>
      </div>
    </div>
  );
}
