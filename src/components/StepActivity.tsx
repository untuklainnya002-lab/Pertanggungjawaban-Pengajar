import { AlertCircle } from 'lucide-react';
import type { ActivityData } from '../types/report';
import {
  formatTanggalIndonesia,
  formatWaktuWib,
  isTimeRangeInvalid,
} from '../utils/formatters';

interface StepActivityProps {
  activity: ActivityData;
  onChange: (patch: Partial<ActivityData>) => void;
  onPrev: () => void;
  onNext: () => void;
}

export function StepActivity({
  activity,
  onChange,
  onPrev,
  onNext,
}: StepActivityProps) {
  const formattedTanggal = formatTanggalIndonesia(activity.tanggal);
  const formattedWaktu = formatWaktuWib(activity.jamMulai, activity.jamSelesai);
  const invalidTime = isTimeRangeInvalid(activity.jamMulai, activity.jamSelesai);

  return (
    <div className="space-y-8">
      <div className="space-y-2 border-b border-line pb-5">
        <p className="text-xs font-medium text-ink-muted">Halaman 1 & 2 · Sekali isi</p>
        <h2 className="text-2xl font-semibold tracking-tight text-ink">
          Data Kegiatan Pelatihan
        </h2>
        <p className="max-w-2xl text-sm text-ink-secondary leading-relaxed">
          Data diisi satu kali dan otomatis dipakai pada halaman 2 (dokumentasi kegiatan) serta nama pengajar pada formulir CV di halaman 1.
        </p>
      </div>

      <div className="rounded-xl border border-line bg-surface p-6 space-y-5">
        <div>
          <label
            htmlFor="act-nama"
            className="block text-sm font-medium text-ink mb-1.5"
          >
            Nama Pengajar
          </label>
          <input
            id="act-nama"
            type="text"
            value={activity.namaPengajar}
            onChange={(e) => onChange({ namaPengajar: e.target.value })}
            placeholder="Contoh: Dr. Budi Santoso, M.Pd."
            className="min-h-[42px] w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
          />
          <p className="mt-1.5 text-xs text-ink-muted">
            Otomatis digunakan sebagai nama lengkap pada formulir CV dan bagian bawah data kegiatan.
          </p>
        </div>

        <div>
          <label
            htmlFor="act-judul"
            className="block text-sm font-medium text-ink mb-1.5"
          >
            Judul Pelatihan
          </label>
          <input
            id="act-judul"
            type="text"
            value={activity.judulPelatihan}
            onChange={(e) => onChange({ judulPelatihan: e.target.value })}
            placeholder="Contoh: Pelatihan Dasar Pengelolaan Keuangan Negara Angkatan III"
            className="min-h-[42px] w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-[1fr_180px]">
          <div>
            <label
              htmlFor="act-instansi"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Instansi Penyelenggara
            </label>
            <input
              id="act-instansi"
              type="text"
              value={activity.instansiPenyelenggara}
              onChange={(e) => onChange({ instansiPenyelenggara: e.target.value })}
              placeholder="Contoh: Balai Pendidikan dan Pelatihan Keuangan"
              className="min-h-[42px] w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
            />
          </div>

          <div>
            <label
              htmlFor="act-tahun"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Tahun Anggaran
            </label>
            <input
              id="act-tahun"
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={activity.tahunAnggaran}
              onChange={(e) =>
                onChange({ tahunAnggaran: e.target.value.replace(/[^0-9]/g, '') })
              }
              placeholder="2026"
              className="min-h-[42px] w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm text-ink font-mono tabular-nums placeholder:text-ink-muted/70 focus:border-accent"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div>
            <label
              htmlFor="act-tanggal"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Tanggal Kegiatan
            </label>
            <input
              id="act-tanggal"
              type="date"
              value={activity.tanggal}
              onChange={(e) => onChange({ tanggal: e.target.value })}
              className="min-h-[42px] w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm text-ink tabular-nums focus:border-accent"
            />
          </div>

          <div>
            <label
              htmlFor="act-mulai"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Jam Mulai (WIB)
            </label>
            <input
              id="act-mulai"
              type="time"
              value={activity.jamMulai}
              onChange={(e) => onChange({ jamMulai: e.target.value })}
              className="min-h-[42px] w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm text-ink tabular-nums focus:border-accent"
            />
          </div>

          <div>
            <label
              htmlFor="act-selesai"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Jam Selesai (WIB)
            </label>
            <input
              id="act-selesai"
              type="time"
              value={activity.jamSelesai}
              onChange={(e) => onChange({ jamSelesai: e.target.value })}
              className="min-h-[42px] w-full rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-sm text-ink tabular-nums focus:border-accent"
            />
          </div>
        </div>

        {invalidTime && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>Jam selesai harus lebih akhir dari jam mulai.</span>
          </div>
        )}

        {(formattedTanggal || formattedWaktu) && (
          <div className="rounded-lg border border-line bg-canvas px-4 py-3 text-sm text-ink-secondary">
            <span className="font-medium text-ink">Format di dokumen: </span>
            <span className="tabular-nums">
              {formattedTanggal || 'Hari/Tanggal belum diisi'}
              {formattedWaktu ? ` · ${formattedWaktu}` : ''}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <button
          type="button"
          onClick={onPrev}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
        >
          Kembali ke CV
        </button>
        <button
          type="button"
          onClick={onNext}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover whitespace-nowrap shrink-0 cursor-pointer"
        >
          Lanjut ke Foto Kegiatan
        </button>
      </div>
    </div>
  );
}
