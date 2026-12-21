import { useRef, useState } from 'react';
import { AlertCircle, FileUp, Trash2, Upload, User } from 'lucide-react';
import type { CvMode, CvState } from '../types/report';
import { isPdfFile, isSupportedImageFile, loadImageFile } from '../utils/imageUtils';
import { readFileAsUint8Array, renderCvPdfPage } from '../utils/pdfUtils';

interface StepCvProps {
  cv: CvState;
  namaPengajar: string;
  onChangeCv: (updater: (prev: CvState) => CvState) => void;
  onJumpToActivity: () => void;
  onNext: () => void;
}

export function StepCv({
  cv,
  namaPengajar,
  onChangeCv,
  onJumpToActivity,
  onNext,
}: StepCvProps) {
  const cvInputRef = useRef<HTMLInputElement>(null);
  const pasFotoInputRef = useRef<HTMLInputElement>(null);
  const cvPdfBytesRef = useRef<{ fileName: string; bytes: Uint8Array } | null>(null);

  const [isLoadingCv, setIsLoadingCv] = useState(false);
  const [isLoadingFoto, setIsLoadingFoto] = useState(false);
  const [fotoError, setFotoError] = useState<string | null>(null);
  const [isDraggingCv, setIsDraggingCv] = useState(false);

  const setMode = (mode: CvMode) => {
    onChangeCv((prev) => ({ ...prev, mode, error: null }));
  };

  const handleCvFile = async (file: File) => {
    setIsLoadingCv(true);
    onChangeCv((prev) => ({ ...prev, error: null }));

    try {
      if (isPdfFile(file)) {
        const bytes = await readFileAsUint8Array(file);
        const rendered = await renderCvPdfPage(bytes, file.name, 1);
        cvPdfBytesRef.current = { fileName: file.name, bytes };
        onChangeCv((prev) => ({
          ...prev,
          mode: 'upload',
          error: null,
          upload: {
            fileName: file.name,
            fileType: 'pdf',
            dataUrl: rendered.dataUrl,
            width: rendered.width,
            height: rendered.height,
            totalPdfPages: rendered.totalPdfPages,
            selectedPdfPage: rendered.selectedPdfPage,
          },
        }));
      } else if (isSupportedImageFile(file)) {
        cvPdfBytesRef.current = null;
        const img = await loadImageFile(file, 2200);
        onChangeCv((prev) => ({
          ...prev,
          mode: 'upload',
          error: null,
          upload: {
            fileName: file.name,
            fileType: 'image',
            dataUrl: img.dataUrl,
            width: img.width,
            height: img.height,
          },
        }));
      } else {
        throw new Error(
          `Format berkas "${file.name}" tidak didukung. Unggah berkas JPG, PNG, atau PDF.`,
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Berkas CV gagal dibaca. Periksa format dan keutuhan berkas.';
      onChangeCv((prev) => ({ ...prev, error: msg }));
    } finally {
      setIsLoadingCv(false);
    }
  };

  const handleSelectCvPdfPage = async (pageNum: number) => {
    const cached = cvPdfBytesRef.current;
    if (!cached) return;
    setIsLoadingCv(true);
    try {
      const rendered = await renderCvPdfPage(cached.bytes, cached.fileName, pageNum);
      onChangeCv((prev) => ({
        ...prev,
        error: null,
        upload: prev.upload
          ? {
              ...prev.upload,
              dataUrl: rendered.dataUrl,
              width: rendered.width,
              height: rendered.height,
              selectedPdfPage: rendered.selectedPdfPage,
            }
          : null,
      }));
    } catch (err) {
      onChangeCv((prev) => ({
        ...prev,
        error:
          err instanceof Error
            ? err.message
            : 'Gagal memuat halaman PDF CV yang dipilih.',
      }));
    } finally {
      setIsLoadingCv(false);
    }
  };

  const handlePasFoto = async (file: File) => {
    setIsLoadingFoto(true);
    setFotoError(null);
    try {
      const img = await loadImageFile(file, 1000);
      onChangeCv((prev) => ({
        ...prev,
        form: {
          ...prev.form,
          pasFotoDataUrl: img.dataUrl,
          pasFotoName: file.name,
          pasFotoWidth: img.width,
          pasFotoHeight: img.height,
        },
      }));
    } catch (err) {
      setFotoError(
        err instanceof Error
          ? err.message
          : 'Pas foto gagal dibaca. Gunakan berkas JPG atau PNG.',
      );
    } finally {
      setIsLoadingFoto(false);
    }
  };

  const clearUpload = () => {
    cvPdfBytesRef.current = null;
    onChangeCv((prev) => ({ ...prev, upload: null, error: null }));
    if (cvInputRef.current) cvInputRef.current.value = '';
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2 border-b border-line pb-5">
        <p className="text-xs font-medium text-ink-muted">Halaman 1 · A4 Portrait</p>
        <h2 className="text-2xl font-semibold tracking-tight text-ink">
          Curriculum Vitae (CV) Pengajar
        </h2>
        <p className="max-w-2xl text-sm text-ink-secondary leading-relaxed">
          Unggah berkas CV yang sudah ada (JPG, PNG, atau PDF) atau isi formulir ringkas di bawah ini. Seluruh berkas diproses langsung di browser.
        </p>
      </div>

      {/* Mode segmented control */}
      <div
        role="tablist"
        aria-label="Metode pengisian CV"
        className="inline-flex rounded-lg border border-line bg-surface-muted p-1"
      >
        <button
          role="tab"
          type="button"
          aria-selected={cv.mode === 'upload'}
          onClick={() => setMode('upload')}
          className={`min-h-[40px] rounded-md px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            cv.mode === 'upload'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-ink-secondary hover:text-ink'
          }`}
        >
          Unggah Berkas CV
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={cv.mode === 'form'}
          onClick={() => setMode('form')}
          className={`min-h-[40px] rounded-md px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            cv.mode === 'form'
              ? 'bg-surface text-ink shadow-xs'
              : 'text-ink-secondary hover:text-ink'
          }`}
        >
          Isi Formulir CV
        </button>
      </div>

      {cv.error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-semibold">Berkas CV gagal dibaca</p>
            <p>{cv.error}</p>
          </div>
        </div>
      )}

      {cv.mode === 'upload' ? (
        <div className="space-y-5">
          <input
            ref={cvInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleCvFile(file);
              e.target.value = '';
            }}
          />

          {!cv.upload ? (
            <button
              type="button"
              disabled={isLoadingCv}
              onClick={() => cvInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingCv(true);
              }}
              onDragLeave={() => setIsDraggingCv(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingCv(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleCvFile(file);
              }}
              className={`flex w-full flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center transition-colors cursor-pointer ${
                isDraggingCv
                  ? 'border-accent bg-accent-soft'
                  : 'border-line-strong bg-surface hover:border-accent hover:bg-surface-muted/50'
              }`}
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <FileUp className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="text-base font-semibold text-ink">
                {isLoadingCv
                  ? 'Sedang membaca berkas CV...'
                  : 'Pilih atau seret berkas CV ke sini'}
              </p>
              <p className="mt-1.5 text-sm text-ink-muted">
                Mendukung JPG, PNG, atau PDF (dibaca otomatis dengan pdf.js)
              </p>
            </button>
          ) : (
            <div className="rounded-xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {cv.upload.fileName}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                    {cv.upload.fileType === 'pdf' ? 'PDF' : 'Gambar'} · {cv.upload.width} × {cv.upload.height} px
                    {cv.upload.totalPdfPages && cv.upload.totalPdfPages > 1
                      ? ` · ${cv.upload.totalPdfPages} halaman`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {cv.upload.fileType === 'pdf' &&
                    cv.upload.totalPdfPages &&
                    cv.upload.totalPdfPages > 1 && (
                      <label className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
                        <span>Halaman dipakai:</span>
                        <select
                          value={cv.upload.selectedPdfPage ?? 1}
                          disabled={isLoadingCv}
                          onChange={(e) => void handleSelectCvPdfPage(Number(e.target.value))}
                          className="min-h-[38px] rounded-md border border-line-strong bg-surface px-2.5 text-sm text-ink tabular-nums"
                        >
                          {Array.from({ length: cv.upload.totalPdfPages }, (_, i) => i + 1).map(
                            (p) => (
                              <option key={p} value={p}>
                                Hal. {p}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                    )}

                  <button
                    type="button"
                    disabled={isLoadingCv}
                    onClick={() => cvInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Ganti
                  </button>
                  <button
                    type="button"
                    onClick={clearUpload}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Hapus
                  </button>
                </div>
              </div>

              <div className="mt-5 flex justify-center rounded-lg bg-canvas p-4">
                <img
                  src={cv.upload.dataUrl}
                  alt={`Pratinjau CV ${cv.upload.fileName}`}
                  referrerPolicy="no-referrer"
                  className="max-h-[460px] w-auto rounded border border-line bg-white object-contain"
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-surface p-6 space-y-6">
          {/* Name linked automatically from Data Kegiatan */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-canvas px-4 py-3.5 border border-line">
            <div>
              <p className="text-xs font-medium text-ink-muted">
                Nama lengkap (otomatis dari Nama Pengajar)
              </p>
              <p className="mt-0.5 text-base font-semibold text-ink">
                {namaPengajar.trim() || 'Belum diisi di Data Kegiatan'}
              </p>
            </div>
            <button
              type="button"
              onClick={onJumpToActivity}
              className="min-h-[38px] rounded-md border border-line-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
            >
              {namaPengajar.trim() ? 'Ubah Nama' : 'Isi di Data Kegiatan'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_200px]">
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="cv-ttl"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Tempat, Tanggal Lahir
                </label>
                <input
                  id="cv-ttl"
                  type="text"
                  value={cv.form.tempatTanggalLahir}
                  onChange={(e) =>
                    onChangeCv((prev) => ({
                      ...prev,
                      form: { ...prev.form, tempatTanggalLahir: e.target.value },
                    }))
                  }
                  placeholder="Contoh: Bandung, 14 Mei 1985"
                  className="min-h-[42px] w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
                />
              </div>

              <div>
                <label
                  htmlFor="cv-jabatan"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Jabatan / Instansi
                </label>
                <input
                  id="cv-jabatan"
                  type="text"
                  value={cv.form.jabatanInstansi}
                  onChange={(e) =>
                    onChangeCv((prev) => ({
                      ...prev,
                      form: { ...prev.form, jabatanInstansi: e.target.value },
                    }))
                  }
                  placeholder="Contoh: Widyaiswara Ahli Madya · BPSDM Provinsi"
                  className="min-h-[42px] w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
                />
              </div>

              <div>
                <label
                  htmlFor="cv-pendidikan"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Pendidikan
                </label>
                <textarea
                  id="cv-pendidikan"
                  rows={4}
                  value={cv.form.pendidikan}
                  onChange={(e) =>
                    onChangeCv((prev) => ({
                      ...prev,
                      form: { ...prev.form, pendidikan: e.target.value },
                    }))
                  }
                  placeholder={'Tuliskan riwayat pendidikan (satu baris per jenjang), contoh:\nS2 Manajemen Pendidikan, Universitas Pendidikan Indonesia (2015)\nS1 Teknik Informatika, Institut Teknologi Bandung (2008)'}
                  className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink leading-relaxed placeholder:text-ink-muted/70 focus:border-accent"
                />
              </div>

              <div>
                <label
                  htmlFor="cv-pengalaman"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  Pengalaman
                </label>
                <textarea
                  id="cv-pengalaman"
                  rows={5}
                  value={cv.form.pengalaman}
                  onChange={(e) =>
                    onChangeCv((prev) => ({
                      ...prev,
                      form: { ...prev.form, pengalaman: e.target.value },
                    }))
                  }
                  placeholder={'Tuliskan pengalaman mengajar atau jabatan relevan, contoh:\n2020–Sekarang: Pengajar Diklat Kepemimpinan & Transformasi Digital\n2015–2020: Analis Kebijakan SDM Aparatur'}
                  className="w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink leading-relaxed placeholder:text-ink-muted/70 focus:border-accent"
                />
              </div>
            </div>

            {/* Pas Foto 3:4 */}
            <div className="space-y-3">
              <p className="text-sm font-medium text-ink">Pas Foto (3:4)</p>
              <input
                ref={pasFotoInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handlePasFoto(file);
                  e.target.value = '';
                }}
              />

              <div className="flex flex-col items-center gap-3">
                <div className="relative flex aspect-[3/4] w-full max-w-[180px] items-center justify-center overflow-hidden rounded-lg border border-line-strong bg-canvas">
                  {cv.form.pasFotoDataUrl ? (
                    <img
                      src={cv.form.pasFotoDataUrl}
                      alt="Pas foto pengajar"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 px-3 text-center text-ink-muted">
                      <User className="h-8 w-8 stroke-[1.5]" aria-hidden="true" />
                      <span className="text-xs">Belum ada pas foto</span>
                    </div>
                  )}
                </div>

                <div className="flex w-full max-w-[180px] flex-col gap-2">
                  <button
                    type="button"
                    disabled={isLoadingFoto}
                    onClick={() => pasFotoInputRef.current?.click()}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-muted whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {isLoadingFoto
                      ? 'Memuat...'
                      : cv.form.pasFotoDataUrl
                        ? 'Ganti Pas Foto'
                        : 'Unggah Pas Foto'}
                  </button>
                  {cv.form.pasFotoDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeCv((prev) => ({
                          ...prev,
                          form: {
                            ...prev.form,
                            pasFotoDataUrl: null,
                            pasFotoName: null,
                            pasFotoWidth: 0,
                            pasFotoHeight: 0,
                          },
                        }))
                      }
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Hapus
                    </button>
                  )}
                </div>

                {fotoError && (
                  <p className="text-xs text-red-700 leading-snug">{fotoError}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-end border-t border-line pt-5">
        <button
          type="button"
          onClick={onNext}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover whitespace-nowrap shrink-0 cursor-pointer"
        >
          Lanjut ke Data Kegiatan
        </button>
      </div>
    </div>
  );
}
