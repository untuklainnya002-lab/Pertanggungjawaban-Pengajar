import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  ImageDown,
  Loader2,
} from 'lucide-react';
import type {
  ActivityData,
  AppStep,
  CvState,
  MaterialState,
  PhotoSlot,
  ValidationIssue,
} from '../types/report';
import {
  formatTanggalIndonesia,
  formatWaktuWib,
  sanitizeFileName,
  triggerDataUrlDownload,
} from '../utils/formatters';
import { exportReportToDocx } from '../utils/exportDocx';
import { exportReportToPdf } from '../utils/exportPdf';

interface StepPreviewExportProps {
  cv: CvState;
  activity: ActivityData;
  photos: PhotoSlot[];
  materials: MaterialState;
  issues: ValidationIssue[];
  isMerging: boolean;
  onJumpToStep: (step: AppStep) => void;
  onPrev: () => void;
}

export function StepPreviewExport({
  cv,
  activity,
  photos,
  materials,
  issues,
  isMerging,
  onJumpToStep,
  onPrev,
}: StepPreviewExportProps) {
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastExported, setLastExported] = useState<string | null>(null);

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  const tanggalFormatted = formatTanggalIndonesia(activity.tanggal);
  const waktuFormatted = formatWaktuWib(activity.jamMulai, activity.jamSelesai);

  const handleDownloadDocx = async () => {
    setExportError(null);
    setLastExported(null);
    setIsExportingDocx(true);
    try {
      await exportReportToDocx(cv, activity, photos, materials);
      setLastExported('Berkas Word (.docx) berhasil dibuat dan diunduh.');
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'Gagal membuat berkas Word (.docx). Periksa kembali gambar atau berkas Anda.',
      );
    } finally {
      setIsExportingDocx(false);
    }
  };

  const handleDownloadPdf = async () => {
    setExportError(null);
    setLastExported(null);
    setIsExportingPdf(true);
    try {
      await exportReportToPdf(cv, activity, photos, materials);
      setLastExported('Berkas PDF (.pdf) berhasil dibuat dan diunduh.');
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'Gagal membuat berkas PDF (.pdf). Periksa kembali gambar atau berkas Anda.',
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadJpg = () => {
    if (!materials.mergedJpgDataUrl) return;
    const base = sanitizeFileName(`Materi_${activity.namaPengajar || 'Pengajar'}`);
    triggerDataUrlDownload(materials.mergedJpgDataUrl, `${base}.jpg`);
  };

  const isBusy = isExportingDocx || isExportingPdf || isMerging;

  return (
    <div className="space-y-8">
      <div className="space-y-2 border-b border-line pb-5">
        <p className="text-xs font-medium text-ink-muted">
          Langkah akhir · 3 halaman A4 (Portrait, Portrait, Landscape)
        </p>
        <h2 className="text-2xl font-semibold tracking-tight text-ink">
          Pratinjau, Periksa & Unduh Dokumen
        </h2>
        <p className="max-w-2xl text-sm text-ink-secondary leading-relaxed">
          Periksa kembali kelengkapan isian dan tampilan ketiga halaman di bawah sebelum mengunduh ke format Word (.docx) atau PDF untuk dikirim.
        </p>
      </div>

      {/* Download controls */}
      <div className="rounded-xl border border-line bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h3 className="text-base font-semibold text-ink">Unduh Dokumen</h3>
            <p className="text-xs text-ink-muted">
              Halaman 1 CV · Halaman 2 Kegiatan & 6 foto 4:3 · Halaman 3 Materi (Landscape)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleDownloadDocx()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExportingDocx ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileText className="h-4 w-4" aria-hidden="true" />
              )}
              {isExportingDocx ? 'Menyusun Word...' : 'Unduh Word (.docx)'}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-accent bg-surface px-5 py-2.5 text-sm font-medium text-accent hover:bg-accent-soft disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExportingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              {isExportingPdf ? 'Menyusun PDF...' : 'Unduh PDF (.pdf)'}
            </button>

            <button
              type="button"
              disabled={!materials.mergedJpgDataUrl || isMerging}
              onClick={handleDownloadJpg}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-muted disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImageDown className="h-4 w-4" aria-hidden="true" />
              Unduh JPG Materi
            </button>
          </div>
        </div>

        {isMerging && (
          <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink-secondary">
            <Loader2 className="h-4 w-4 animate-spin text-accent shrink-0" aria-hidden="true" />
            <span>Menyiapkan gambar gabungan materi untuk halaman 3...</span>
          </div>
        )}

        {exportError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>{exportError}</span>
          </div>
        )}

        {lastExported && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{lastExported}</span>
          </div>
        )}
      </div>

      {/* Checklist pemeriksaan (L8 / F6) */}
      <div className="rounded-xl border border-line bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <h3 className="text-base font-semibold text-ink">
            Pemeriksaan Kelengkapan Isian
          </h3>
          <span className="text-xs font-medium text-ink-muted tabular-nums">
            {issues.length === 0
              ? 'Semua item lengkap'
              : `${errorCount} masalah berkas/format · ${warningCount} catatan belum lengkap`}
          </span>
        </div>

        {issues.length === 0 ? (
          <div className="flex items-center gap-3 rounded-lg bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>
              Semua data penting, CV, 6 foto kegiatan, dan halaman materi sudah terisi tanpa kendala berkas. Anda dapat mengunduh dokumen dan mengirimkannya.
            </span>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {issues.map((issue) => (
              <li
                key={issue.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  {issue.severity === 'error' ? (
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                  )}
                  <div className="text-sm">
                    <span className="font-semibold text-ink">{issue.section}: </span>
                    <span
                      className={
                        issue.severity === 'error' ? 'text-red-800' : 'text-ink-secondary'
                      }
                    >
                      {issue.message}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onJumpToStep(issue.step)}
                  className="min-h-[36px] rounded-md border border-line-strong bg-surface px-3 py-1 text-xs font-medium text-ink hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {issue.severity === 'error' ? 'Perbaiki' : 'Lengkapi'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Live 3-page A4 preview */}
      <div className="space-y-8">
        {/* Page 1 & Page 2 side-by-side on large screens */}
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
          {/* Page 1: A4 Portrait — CV */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Halaman 1 · CV Pengajar</h3>
              <span className="text-xs text-ink-muted">A4 Portrait</span>
            </div>
            <div className="mx-auto aspect-[210/297] w-full max-w-[520px] overflow-hidden rounded-sm bg-white a4-sheet-shadow">
              {cv.mode === 'upload' && cv.upload ? (
                <div className="flex h-full w-full items-center justify-center p-[5.7%]">
                  <img
                    src={cv.upload.dataUrl}
                    alt="Pratinjau halaman 1 CV"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : cv.mode === 'upload' ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-8 text-center text-ink-muted">
                  <p className="text-sm font-medium text-ink-secondary">
                    Berkas CV belum diunggah
                  </p>
                  <button
                    type="button"
                    onClick={() => onJumpToStep('cv')}
                    className="text-xs font-medium text-accent underline underline-offset-2 cursor-pointer"
                  >
                    Buka langkah CV
                  </button>
                </div>
              ) : (
                <div className="flex h-full w-full flex-col px-[8.5%] py-[7%] text-[10px] sm:text-[11px] leading-relaxed text-[#1E2632]">
                  <div className="border-b-2 border-[#1E3A5F] pb-2 mb-4">
                    <p className="font-display text-[13px] sm:text-[15px] font-bold tracking-tight text-[#1E3A5F]">
                      DAFTAR RIWAYAT HIDUP
                    </p>
                  </div>

                  <div className="flex gap-4 items-start mb-5">
                    <dl className="flex-1 space-y-2 min-w-0">
                      <div className="grid grid-cols-[95px_10px_1fr] gap-y-0.5">
                        <dt className="font-semibold text-[#4B5565]">Nama Lengkap</dt>
                        <dd className="font-semibold text-[#4B5565]">:</dd>
                        <dd className="break-words text-[#121826]">
                          {activity.namaPengajar.trim() || '-'}
                        </dd>
                      </div>
                      <div className="grid grid-cols-[95px_10px_1fr] gap-y-0.5">
                        <dt className="font-semibold text-[#4B5565]">Tempat, Tgl Lahir</dt>
                        <dd className="font-semibold text-[#4B5565]">:</dd>
                        <dd className="break-words text-[#121826]">
                          {cv.form.tempatTanggalLahir.trim() || '-'}
                        </dd>
                      </div>
                      <div className="grid grid-cols-[95px_10px_1fr] gap-y-0.5">
                        <dt className="font-semibold text-[#4B5565]">Jabatan / Instansi</dt>
                        <dd className="font-semibold text-[#4B5565]">:</dd>
                        <dd className="break-words text-[#121826]">
                          {cv.form.jabatanInstansi.trim() || '-'}
                        </dd>
                      </div>
                    </dl>
                    <div className="w-[18%] aspect-[3/4] shrink-0 overflow-hidden border border-[#CBD2DC] bg-[#F6F7F9] flex items-center justify-center">
                      {cv.form.pasFotoDataUrl ? (
                        <img
                          src={cv.form.pasFotoDataUrl}
                          alt="Pas foto CV"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-[9px] text-[#667085]">Pas Foto</span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4 flex-1 overflow-hidden">
                    <div>
                      <p className="border-b border-[#CBD2DC] pb-1 mb-1.5 font-display text-[11px] font-bold text-[#1E3A5F]">
                        Pendidikan
                      </p>
                      <p className="whitespace-pre-line break-words">
                        {cv.form.pendidikan.trim() || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="border-b border-[#CBD2DC] pb-1 mb-1.5 font-display text-[11px] font-bold text-[#1E3A5F]">
                        Pengalaman
                      </p>
                      <p className="whitespace-pre-line break-words">
                        {cv.form.pengalaman.trim() || '-'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Page 2: A4 Portrait — Data Kegiatan & 6 Foto 4:3 */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">
                Halaman 2 · Dokumentasi Kegiatan
              </h3>
              <span className="text-xs text-ink-muted">A4 Portrait · 6 foto 4:3</span>
            </div>
            <div className="mx-auto aspect-[210/297] w-full max-w-[520px] overflow-hidden rounded-sm bg-white a4-sheet-shadow">
              <div className="flex h-full w-full flex-col px-[7.1%] py-[5.2%] text-[9.5px] sm:text-[10.5px] text-[#121826]">
                <div className="border-b-2 border-[#1E3A5F] pb-1.5 mb-2.5 text-center">
                  <p className="font-display text-[12px] sm:text-[13px] font-bold tracking-tight text-[#1E3A5F]">
                    DOKUMENTASI KEGIATAN
                  </p>
                </div>

                <dl className="space-y-1 mb-3.5 text-[9.5px] sm:text-[10px] leading-snug">
                  <div className="grid grid-cols-[112px_8px_1fr]">
                    <dt className="font-semibold text-[#4B5565]">Judul Pelatihan</dt>
                    <dd className="font-semibold text-[#4B5565]">:</dd>
                    <dd className="break-words">{activity.judulPelatihan.trim() || '-'}</dd>
                  </div>
                  <div className="grid grid-cols-[112px_8px_1fr]">
                    <dt className="font-semibold text-[#4B5565]">Instansi Penyelenggara</dt>
                    <dd className="font-semibold text-[#4B5565]">:</dd>
                    <dd className="break-words">
                      {activity.instansiPenyelenggara.trim() || '-'}
                    </dd>
                  </div>
                  <div className="grid grid-cols-[112px_8px_1fr]">
                    <dt className="font-semibold text-[#4B5565]">Tahun Anggaran</dt>
                    <dd className="font-semibold text-[#4B5565]">:</dd>
                    <dd className="tabular-nums">{activity.tahunAnggaran.trim() || '-'}</dd>
                  </div>
                  <div className="grid grid-cols-[112px_8px_1fr]">
                    <dt className="font-semibold text-[#4B5565]">Hari / Tanggal</dt>
                    <dd className="font-semibold text-[#4B5565]">:</dd>
                    <dd className="tabular-nums">{tanggalFormatted || '-'}</dd>
                  </div>
                  <div className="grid grid-cols-[112px_8px_1fr]">
                    <dt className="font-semibold text-[#4B5565]">Waktu</dt>
                    <dd className="font-semibold text-[#4B5565]">:</dd>
                    <dd className="tabular-nums">{waktuFormatted || '-'}</dd>
                  </div>
                  <div className="grid grid-cols-[112px_8px_1fr]">
                    <dt className="font-semibold text-[#4B5565]">Nama Pengajar</dt>
                    <dd className="font-semibold text-[#4B5565]">:</dd>
                    <dd className="break-words">{activity.namaPengajar.trim() || '-'}</dd>
                  </div>
                </dl>

                {/* 2 columns x 3 rows strict 4:3 */}
                <div className="mx-auto grid w-[92%] grid-cols-2 gap-2.5 flex-1 content-start">
                  {photos.map((slot) => (
                    <div
                      key={slot.index}
                      className="aspect-[4/3] w-full overflow-hidden border border-[#CBD2DC] bg-[#F6F7F9] flex items-center justify-center"
                    >
                      {slot.dataUrl ? (
                        <img
                          src={slot.dataUrl}
                          alt={`Pratinjau foto ${slot.index + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-[9px] text-[#667085] tabular-nums">
                          Foto {slot.index + 1}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Page 3: A4 Landscape — Materi penuh di dalam margin, tanpa judul */}
        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">
              Halaman 3 · Materi Tayang (Tanpa Judul)
            </h3>
            <span className="text-xs text-ink-muted tabular-nums">
              A4 Landscape
              {materials.selectedPages.length > 0
                ? ` · ${materials.selectedPages.length} halaman · Grid ${materials.gridCols}×${materials.gridRows}`
                : ''}
            </span>
          </div>
          <div className="mx-auto aspect-[297/210] w-full max-w-[820px] overflow-hidden rounded-sm bg-white a4-sheet-shadow p-[3.36%] flex items-center justify-center">
            {materials.mergedJpgDataUrl ? (
              <img
                src={materials.mergedJpgDataUrl}
                alt="Pratinjau halaman 3 A4 landscape materi"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 border border-dashed border-[#CBD2DC] px-6 text-center text-ink-muted">
                <p className="text-sm font-medium text-ink-secondary">
                  Belum ada halaman materi yang dipilih
                </p>
                <button
                  type="button"
                  onClick={() => onJumpToStep('materi')}
                  className="text-xs font-medium text-accent underline underline-offset-2 cursor-pointer"
                >
                  Buka langkah Materi
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <button
          type="button"
          onClick={onPrev}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
        >
          Kembali ke Materi
        </button>
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span>
            Semua berkas diproses secara lokal di browser dan tidak diunggah ke server mana pun.
          </span>
        </div>
      </div>
    </div>
  );
}
