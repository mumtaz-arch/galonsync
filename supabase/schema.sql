-- 1. Tabel Gedung (buildings)
CREATE TABLE IF NOT EXISTS buildings (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  full_stock INT NOT NULL DEFAULT 0,
  empty_stock INT NOT NULL DEFAULT 0,
  max_capacity INT NOT NULL DEFAULT 20,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Pesanan & Tiket QR (orders)
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_code TEXT UNIQUE NOT NULL,
  building_id INT NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  room_number TEXT NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  total_price INT NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED')),
  ticket_status TEXT NOT NULL DEFAULT 'WAITING' CHECK (ticket_status IN ('WAITING', 'COMPLETED')),
  doku_invoice_number TEXT,
  proof_photo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ
);

-- 3. Tabel Jadwal Restock (restock_schedules)
CREATE TABLE IF NOT EXISTS restock_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id INT NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  full_in INT NOT NULL DEFAULT 0,
  empty_out INT NOT NULL DEFAULT 0,
  courier_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'IN_TRANSIT', 'COMPLETED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Aktifkan Supabase Realtime untuk sinkronisasi stok & tiket otomatis
ALTER PUBLICATION supabase_realtime ADD TABLE buildings;
ALTER PUBLICATION supabase_realtime ADD TABLE orders;

-- Matikan RLS sementara agar mudah untuk demo MVP (API Routes tetap pakai Service Role Key)
ALTER TABLE buildings DISABLE ROW LEVEL SECURITY;
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE restock_schedules DISABLE ROW LEVEL SECURITY;

-- Seed Data Awal (Sesuai Mockup & Skenario Uji)
INSERT INTO buildings (code, name, full_stock, empty_stock, max_capacity) VALUES
  ('03', 'Gedung 3 — Lobi Utama', 14, 6, 20),
  ('09', 'Gedung 9 — Lobi Barat', 4, 16, 20),
  ('10', 'Gedung 10 — Lobi Timur', 0, 20, 20),
  ('11', 'Gedung 11 — Lobi Baru', 18, 2, 20)
ON CONFLICT (code) DO NOTHING;

-- Seed Contoh Transaksi (Termasuk GS-03-849 untuk demo)
INSERT INTO orders (token_code, building_id, student_name, room_number, qty, total_price, payment_status, ticket_status, verified_at)
SELECT 'GS-03-849', id, 'Fakhri Mumtaz', 'Kamar 304 (Lantai 3)', 1, 18500, 'PAID', 'WAITING', NULL FROM buildings WHERE code = '03'
ON CONFLICT (token_code) DO NOTHING;

INSERT INTO orders (token_code, building_id, student_name, room_number, qty, total_price, payment_status, ticket_status, verified_at)
SELECT 'GS-09-850', id, 'Nadia Saraswati', 'Kamar 212 (Lantai 2)', 1, 18500, 'PAID', 'WAITING', NULL FROM buildings WHERE code = '09'
ON CONFLICT (token_code) DO NOTHING;

INSERT INTO orders (token_code, building_id, student_name, room_number, qty, total_price, payment_status, ticket_status, verified_at)
SELECT 'GS-03-851', id, 'Rizky Pratama', 'Kamar 108 (Lantai 1)', 1, 18500, 'PAID', 'COMPLETED', NOW() FROM buildings WHERE code = '03'
ON CONFLICT (token_code) DO NOTHING;

-- ============================================================================
-- MIGRASI SELF-SERVICE SWAP (Bukti Foto Live Galon Kosong & Audit CCTV Lobi)
-- Jalankan query di bawah ini jika tabel `orders` sudah dibuat sebelumnya:
-- ============================================================================
ALTER TABLE orders ADD COLUMN IF NOT EXISTS proof_photo_url TEXT;

-- Setup Supabase Storage Bucket `swap-proofs` (Public Read untuk thumbnail Admin)
INSERT INTO storage.buckets (id, name, public)
VALUES ('swap-proofs', 'swap-proofs', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Kebijakan akses baca publik untuk bucket `swap-proofs`
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public read swap-proofs'
  ) THEN
    CREATE POLICY "Public read swap-proofs"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'swap-proofs');
  END IF;
END $$;
