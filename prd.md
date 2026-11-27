# Product Requirements Document (PRD) — GalonSync

## 1. Ringkasan Produk
**GalonSync** adalah aplikasi web pemesanan, pemantauan stok *real-time*, dan verifikasi penukaran galon mandiri (*1-on-1 swap*) untuk penghuni Asrama Telkom University dan pengelola TJ Mart.

Aplikasi ini dirancang ringan, siap *deploy* langsung di **Vercel**, menggunakan **Supabase** untuk database & *realtime sync*, serta **DOKU Sandbox** untuk simulasi pembayaran QRIS.

---

## 2. Aturan Bisnis Utama (Wajib Dipatuhi)
1. **Harga Tetap:** Harga galon isi adalah **Rp18.500** per galon di seluruh halaman.
2. **Tanpa NIM:** Identitas pemesan hanya menggunakan **Nama Mahasiswa** dan **Nomor Kamar & Lantai**. **Dilarang** menampilkan atau meminta input NIM di mana pun.
3. **Cek Stok Real-Time (`Stok > 0`):**
   - Jika `full_stock == 0`, status gedung otomatis **"HABIS"**, tombol pesan/bayar dinonaktifkan, dan sistem menampilkan info stok gedung terdekat.
   - Jika `full_stock < 5` (dan `> 0`), status gedung berubah menjadi **"MENIPIS"** dan memicu *alert banner* restock di Dashboard Admin.
4. **Tiket QR Sekali Pakai:**
   - Format kode token: `GS-[NomorGedung]-[3DigitAcak]` (contoh: `GS-03-849`).
   - Setelah diverifikasi di lobi, status tiket berubah menjadi `COMPLETED` dan tidak bisa dipakai ulang. Jika dipindai/diinput ulang, sistem wajib menolak dengan pesan **"Tiket Sudah Digunakan / Tidak Valid"**.
5. **Alur Penukaran 1-on-1 Swap (3 Langkah):**
   - **Langkah 1 (Bawa Galon Kosong):** Bawa 1 galon kosong ke rak penukaran lobi gedung.
   - **Langkah 2 (Konfirmasi QR Verifikasi):** Letakkan galon kosong di rak dan HD memindai QR pada web admin.
   - **Langkah 3 (Ambil Galon Baru):** Ambil 1 galon isi setelah status transaksi berubah menjadi Selesai.
   - Saat verifikasi berhasil: `ticket_status` $\rightarrow$ `COMPLETED`, dan `empty_stock` gedung bertambah `+1`.
6. **Tanpa Hardware Tambahan:** **Dilarang** membuat kartu/widget "Scanner Tablet Lobi". Pemindaian QR dilakukan langsung dari Web Admin.

---

## 3. Tech Stack & Batasan (Anti Over-Engineer)
- **Framework:** Next.js (App Router) + TypeScript
- **Styling:** Tailwind CSS
- **Database & Realtime:** Supabase (`@supabase/supabase-js`) — **JANGAN** pakai Prisma/Drizzle.
- **Payment Gateway (Demo):** DOKU Sandbox (Jokul Checkout / QRIS) + 1 tombol *fallback* khusus demo **"Simulasi Bayar Lunas"** (jika sandbox/jaringan lambat saat presentasi).
- **Auth Admin:** Sederhana menggunakan `ADMIN_EMAIL` & `ADMIN_PASSWORD` di `.env.local` + HTTP-only Cookie session. **JANGAN** pakai NextAuth.
- **Library Wajib (Hanya 5 ini):**
  - `@supabase/supabase-js` (Database & Realtime)
  - `lucide-react` (Ikon *outline* minimalis)
  - `qrcode.react` (Render QR Code tiket mahasiswa)
  - `@yudiel/react-qr-scanner` (Kamera Scan QR di halaman Admin)
  - `sonner` (Notifikasi *toast*)
- **State Management:** Cukup React `useState` / `useEffect` (skip Redux/Zustand).
- **Hosting:** Vercel.

---

## 4. Design System & UI/UX
- **Aesthetic:** Clean, calm modern SaaS (Figma-grade), *whitespace* lega, tanpa elemen dekoratif berlebihan.
- **Palet Warna:**
  - Primary Ocean Blue Gradient: `#1565A8` ke `#3B9AE1`
  - Canvas Background: `#F4F9FD`
  - Card Surface: `#FFFFFF` dengan border `1px solid #DCEAF7`, `rounded-2xl` (16px–20px)
  - Primary CTA & Active Highlight: Lime Green `#C4F435` dengan teks Dark Navy `#0F172A`
  - Status Badges: Emerald (`Tersedia`/`Selesai`), Amber (`Menipis`/`Menunggu`), Rose (`Habis`/`Ditolak`)
- **Tipografi:** Plus Jakarta Sans atau Inter.
- **Aturan Ikon:** **STRICTLY NO EMOJIS** di seluruh antarmuka. Gunakan `lucide-react`.
- **Bahasa:** 100% Bahasa Indonesia yang natural.

---

## 5. Daftar Halaman & Routing (9 Halaman)

### A. Student Mobile Web App (Mobile-First, Max-Width 430px Centered)
Memiliki *Bottom Navigation Bar* (3 tab: **Pesan**, **Riwayat**, **Bantuan**).

1. **`/` — Pesan (Cek Stok & Pemesanan Cepat)**
   - Hero header gradien biru + badge "Asrama Telkom".
   - Pemilih gedung horizontal (*Gedung 3, 9, 10, 11*) dengan status stok *real-time* (Supabase Realtime) & info stok gedung sekitar.
   - Form pemesanan: **Nama Mahasiswa**, **Nomor Kamar & Lantai**, **Jumlah Galon** (stepper, Rp18.500/galon).
   - Tombol CTA: **"Bayar Rp18.500 via QRIS"** (mengarahkan ke DOKU Sandbox Checkout, plus opsi tombol kecil *"Simulasi Bayar Lunas (Demo)"*).
2. **`/ticket/[token]` — Tiket Penukaran Digital**
   - Status badge `LUNAS • SIAP DITUKAR` (atau `SELESAI` jika sudah ditukar).
   - Kartu tiket putih dengan QR Code, kode token besar (`GS-03-849`), dan detail pesanan (Nama, Gedung/Kamar, Jumlah, Total Rp18.500).
   - Kartu panduan 3 langkah *1-on-1 Swap* (termasuk Langkah 2: *"Letakkan galon kosong di rak dan HD memindai QR pada web admin"*).
   - Tombol **"Unduh Bukti Tiket"**.
3. **`/riwayat` — Riwayat Pesanan**
   - Filter: *Semua*, *Siap Ditukar*, *Selesai* (disimpan di `localStorage` browser mahasiswa + sinkron status dari Supabase berdasarkan token).
   - Menampilkan tiket aktif di bagian atas dengan tombol **"Buka Tiket QR"** dan daftar pesanan selesai di bawahnya.
4. **`/bantuan` — Pusat Bantuan**
   - Panduan alur 3 langkah *1-on-1 Swap*.
   - Accordion FAQ (stok habis, tiket dipakai ulang, pembayaran QRIS gagal).
   - Tombol kontak Admin TJ Mart via WhatsApp.

### B. Admin Desktop Dashboard (Responsive Desktop)
Memiliki *Left Sidebar* (**Ringkasan Stok**, **Antrean Tiket QR**, **Jadwal Restock**, **Rekonsiliasi Harian**) + profil **Admin TJ Mart**.

5. **`/admin/login` — Login Admin**
   - Form sederhana Email & Password untuk masuk ke dashboard.
6. **`/admin` — Ringkasan Stok (Main Dashboard)**
   - *Alert Banner* otomatis jika ada gedung dengan `full_stock < 5` atau `0`.
   - 4 KPI Cards: Total Galon Isi, Galon Kosong di Rak Lobi, Transaksi QRIS Hari Ini (jumlah & Rp), Gedung Perlu Restock.
   - Kolom Kiri (60%): Quick-input bar verifikasi token + tombol **Verifikasi** & **Scan QR**, serta tabel antrean tiket terbaru (Kolom: Token, Gedung/Kamar, Nama Mahasiswa, Galon Kosong, Status, Aksi).
   - Kolom Kanan (40%): Progress bar status stok per gedung (Kapasitas maks 20 galon/gedung).
7. **`/admin/tiket` — Antrean Tiket QR (Verifikasi & Scan)**
   - Area verifikasi utama: Input kode token manual + fitur **Buka Kamera Scan QR** (`@yudiel/react-qr-scanner`).
   - Tabel lengkap seluruh tiket dengan pencarian (Nama/Token) dan filter (Gedung, Status).
8. **`/admin/restock` — Jadwal Restock**
   - Daftar jadwal pengiriman restock hari ini (Gedung, Jumlah Masuk, Estimasi Galon Kosong Diangkut, Petugas, Status).
   - Form **"Input Restock Cepat"**: Menambah `full_stock` gedung dan mengurangi `empty_stock` yang diangkut petugas.
9. **`/admin/rekonsiliasi` — Rekonsiliasi Harian**
   - 3 Summary Cards: Total Transaksi Selesai, Total Galon Kosong Fisik, Status Selisih.
   - Tabel rekonsiliasi per gedung + tombol **"Ekspor Laporan (CSV)"**.

---

## 6. Skema Database (Supabase PostgreSQL)

### Tabel 1: `buildings`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `serial` (PK) | ID Gedung |
| `code` | `text` (Unique) | Contoh: `'03'`, `'09'`, `'10'`, `'11'` |
| `name` | `text` | Contoh: `'Gedung 3 — Lobi Utama'` |
| `full_stock` | `int` | Sisa galon isi saat ini |
| `empty_stock` | `int` | Jumlah galon kosong di rak lobi |
| `max_capacity` | `int` | Default `20` |
| `updated_at` | `timestamptz` | Waktu update terakhir |

### Tabel 2: `orders`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Default `gen_random_uuid()` |
| `token_code` | `text` (Unique) | Contoh: `'GS-03-849'` |
| `building_id` | `int` (FK) | Relasi ke `buildings.id` |
| `student_name` | `text` | Nama Mahasiswa (tanpa NIM) |
| `room_number` | `text` | Contoh: `'Kamar 304 (Lantai 3)'` |
| `qty` | `int` | Jumlah galon dipesan |
| `total_price` | `int` | `qty * 18500` |
| `payment_status` | `text` | `'PENDING'` \| `'PAID'` \| `'FAILED'` |
| `ticket_status` | `text` | `'WAITING'` \| `'COMPLETED'` |
| `doku_invoice_number` | `text` | Nomor invoice untuk DOKU Sandbox |
| `created_at` | `timestamptz` | Default `now()` |
| `verified_at` | `timestamptz` | Waktu tiket diverifikasi (nullable) |

### Tabel 3: `restock_schedules`
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| `id` | `uuid` (PK) | Default `gen_random_uuid()` |
| `building_id` | `int` (FK) | Relasi ke `buildings.id` |
| `full_in` | `int` | Jumlah galon isi diantar |
| `empty_out` | `int` | Jumlah galon kosong diangkut |
| `courier_name` | `text` | Nama petugas distribusi |
| `status` | `text` | `'SCHEDULED'` \| `'IN_TRANSIT'` \| `'COMPLETED'` |
| `created_at` | `timestamptz` | Default `now()` |

---

## 7. API Endpoints (Next.js Route Handlers)
- `POST /api/checkout` — Validasi stok `> 0`, simpan order `PENDING`, panggil DOKU Sandbox Checkout API, kembalikan `payment_url` & `token_code`.
- `POST /api/webhook/doku` — Terima *callback* lunas dari DOKU Sandbox, ubah `payment_status` $\rightarrow$ `PAID`, kurangi `buildings.full_stock` sebesar `qty`.
- `POST /api/demo/pay` — Endpoint simulasi bayar lunas instan untuk kebutuhan demo (menjalankan logika yang sama dengan webhook DOKU).
- `POST /api/admin/verify` — Cek `token_code`. Tolak jika tidak ditemukan, belum `PAID`, atau sudah `COMPLETED`. Jika valid: ubah `ticket_status` $\rightarrow$ `COMPLETED`, isi `verified_at`, tambah `buildings.empty_stock` sebesar `qty`.
- `POST /api/admin/restock` — Simpan jadwal/input restock dan update `full_stock` (+`full_in`) serta `empty_stock` (-`empty_out`).
- `POST /api/admin/login` & `POST /api/admin/logout` — Autentikasi sesi Admin TJ Mart.

---

## 8. Environment Variables (`.env.local`)
```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

DOKU_CLIENT_ID=
DOKU_SECRET_KEY=
DOKU_BASE_URL=[https://api-sandbox.doku.com](https://api-sandbox.doku.com)

ADMIN_EMAIL=admin@tjmart.telkomuniversity.ac.id
ADMIN_PASSWORD=galonsync-admin
NEXT_PUBLIC_APP_URL=http://localhost:3000
