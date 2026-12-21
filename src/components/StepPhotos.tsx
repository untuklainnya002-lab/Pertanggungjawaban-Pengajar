import { useRef, useState } from 'react';
import { AlertCircle, ImagePlus, RefreshCw, Trash2, Upload } from 'lucide-react';
import type { PhotoSlot } from '../types/report';
import { sortFilesByName } from '../utils/formatters';
import { loadAndCropPhoto4x3 } from '../utils/imageUtils';

interface StepPhotosProps {
  photos: PhotoSlot[];
  onUpdateSlot: (index: number, patch: Partial<PhotoSlot>) => void;
  onBulkUpdate: (updates: Array<{ index: number; patch: Partial<PhotoSlot> }>) => void;
  onPrev: () => void;
  onNext: () => void;
}

export function StepPhotos({
  photos,
  onUpdateSlot,
  onBulkUpdate,
  onPrev,
  onNext,
}: StepPhotosProps) {
  const bulkInputRef = useRef<HTMLInputElement>(null);
  const slotInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [loadingSlots, setLoadingSlots] = useState<Set<number>>(new Set());

  const filledCount = photos.filter((p) => Boolean(p.dataUrl)).length;

  const setSlotLoading = (index: number, loading: boolean) => {
    setLoadingSlots((prev) => {
      const next = new Set(prev);
      if (loading) next.add(index);
      else next.delete(index);
      return next;
    });
  };

  const handleSingleFile = async (index: number, file: File) => {
    setSlotLoading(index, true);
    onUpdateSlot(index, { error: null });
    try {
      const processed = await loadAndCropPhoto4x3(file);
      onUpdateSlot(index, {
        fileName: file.name,
        dataUrl: processed.dataUrl,
        rawWidth: processed.rawWidth,
        rawHeight: processed.rawHeight,
        error: null,
      });
    } catch (err) {
      onUpdateSlot(index, {
        error:
          err instanceof Error
            ? err.message
            : 'Foto gagal dibaca. Gunakan JPG atau PNG yang valid.',
      });
    } finally {
      setSlotLoading(index, false);
    }
  };

  const handleBulkFiles = async (fileList: FileList | File[]) => {
    const sorted = sortFilesByName(Array.from(fileList));
    if (sorted.length === 0) return;

    // Fill empty slots first, then overwrite from slot 0 if all are full
    const emptyIndices = photos.filter((p) => !p.dataUrl).map((p) => p.index);
    const targetIndices =
      emptyIndices.length > 0
        ? emptyIndices.slice(0, sorted.length)
        : photos.map((p) => p.index).slice(0, sorted.length);

    targetIndices.forEach((idx) => setSlotLoading(idx, true));

    const updates: Array<{ index: number; patch: Partial<PhotoSlot> }> = [];
    for (let i = 0; i < targetIndices.length; i++) {
      const idx = targetIndices[i];
      const file = sorted[i];
      try {
        const processed = await loadAndCropPhoto4x3(file);
        updates.push({
          index: idx,
          patch: {
            fileName: file.name,
            dataUrl: processed.dataUrl,
            rawWidth: processed.rawWidth,
            rawHeight: processed.rawHeight,
            error: null,
          },
        });
      } catch (err) {
        updates.push({
          index: idx,
          patch: {
            error:
              err instanceof Error
                ? err.message
                : `Foto "${file.name}" gagal dibaca.`,
          },
        });
      } finally {
        setSlotLoading(idx, false);
      }
    }

    if (updates.length > 0) {
      onBulkUpdate(updates);
    }
  };

  const clearSlot = (index: number) => {
    onUpdateSlot(index, {
      fileName: null,
      dataUrl: null,
      rawWidth: 0,
      rawHeight: 0,
      error: null,
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="space-y-2">
          <p className="text-xs font-medium text-ink-muted tabular-nums">
            Halaman 2 · 2 kolom × 3 baris · Rasio 4:3 · {filledCount}/6 terisi
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-ink">
            Dokumentasi 6 Foto Kegiatan
          </h2>
          <p className="max-w-2xl text-sm text-ink-secondary leading-relaxed">
            Setiap foto otomatis dirapikan ke rasio 4:3 agar simetris di halaman 2 tanpa distorsi. Anda dapat mengganti atau menghapus foto di tiap slot kapan saja.
          </p>
        </div>

        <div>
          <input
            ref={bulkInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void handleBulkFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => bulkInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Unggah Sekaligus
          </button>
        </div>
      </div>

      {/* Strict 2 columns x 3 rows grid matching Page 2 output */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {photos.map((slot) => {
          const isLoading = loadingSlots.has(slot.index);
          return (
            <div
              key={slot.index}
              className="flex flex-col rounded-xl border border-line bg-surface p-3.5"
            >
              <input
                ref={(el) => {
                  slotInputRefs.current[slot.index] = el;
                }}
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleSingleFile(slot.index, file);
                  e.target.value = '';
                }}
              />

              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink tabular-nums">
                  Foto {slot.index + 1}
                </span>
                {slot.fileName ? (
                  <span className="truncate text-xs text-ink-muted max-w-[65%]">
                    {slot.fileName}
                  </span>
                ) : (
                  <span className="text-xs text-ink-muted">Rasio 4:3</span>
                )}
              </div>

              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-dashed border-line-strong bg-canvas">
                {slot.dataUrl ? (
                  <img
                    src={slot.dataUrl}
                    alt={`Foto kegiatan ${slot.index + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => slotInputRefs.current[slot.index]?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files?.[0];
                      if (file) void handleSingleFile(slot.index, file);
                    }}
                    className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center text-ink-muted transition-colors hover:bg-accent-soft/60 hover:text-accent cursor-pointer"
                  >
                    <ImagePlus className="h-7 w-7 stroke-[1.5]" aria-hidden="true" />
                    <span className="text-sm font-medium">
                      {isLoading ? 'Memproses foto...' : 'Pilih foto JPG/PNG'}
                    </span>
                  </button>
                )}
              </div>

              {slot.error && (
                <div
                  role="alert"
                  className="mt-2.5 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-700" aria-hidden="true" />
                  <span>{slot.error}</span>
                </div>
              )}

              {slot.dataUrl && (
                <div className="mt-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => slotInputRefs.current[slot.index]?.click()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Ganti
                  </button>
                  <button
                    type="button"
                    onClick={() => clearSlot(slot.index)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Hapus
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <button
          type="button"
          onClick={onPrev}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
        >
          Kembali ke Data Kegiatan
        </button>
        <button
          type="button"
          onClick={onNext}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover whitespace-nowrap shrink-0 cursor-pointer"
        >
          Lanjut ke Materi
        </button>
      </div>
    </div>
  );
}
