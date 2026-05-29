# Rencana: Membangun Kedaify POS

## Catatan penting

Proyek sumber `kedaify-neon-pos` tidak dapat diakses dari workspace ini (bukan milik akun aktif atau tidak terdaftar), jadi saya **tidak menyalin kode**-nya. Saya akan membangun ulang aplikasi POS serupa berdasarkan halaman login yang publik. Hasilnya akan mirip secara visual & fungsi, tetapi merupakan implementasi baru milik Anda.

## Yang akan dibangun

### 1. Desain & tema

- Tema gelap "neon" (background `oklch` very dark navy, aksen mint/cyan)
- Token warna di `src/styles.css` (background, primary, accent, border, dll.)
- Komponen shadcn (Card, Button, Input, Table, Dialog, Tabs)
- Logo kopi (ikon Lucide `Coffee`)

### 2. Autentikasi (Lovable Cloud)

- Email + password via Supabase Auth
- Tabel `profiles` (id, full_name, role: 'manajer' | 'kasir')
- Tabel `user_roles` + enum `app_role` (manajer/kasir) — pola yang disarankan
- Trigger auto-create profile saat signup
- Akun demo otomatis dibuat (manajer & kasir, password `kedaify123`)
- Tombol "Manajer" / "Kasir" di halaman login mengisi kredensial demo

### 3. Halaman

- `/` (login) — replika tampilan Kedaify
- `/_authenticated/dashboard` — ringkasan penjualan hari ini, jumlah transaksi, produk terlaris
- `/_authenticated/kasir` — pencarian produk, keranjang, hitung total, simpan transaksi
- `/_authenticated/produk` — CRUD produk (manajer saja)
- `/_authenticated/transaksi` — riwayat transaksi + detail
- `/_authenticated/laporan` — laporan penjualan harian (manajer saja)

### 4. Database (Lovable Cloud)

- `products` (id, nama, harga, stok, kategori, gambar_url, aktif)
- `transactions` (id, kasir_id, total, metode_bayar, dibayar, kembalian, created_at)
- `transaction_items` (id, transaction_id, product_id, qty, harga_satuan, subtotal)
- RLS:
  - `products`: kasir & manajer SELECT; manajer INSERT/UPDATE/DELETE
  - `transactions` & items: kasir & manajer dapat insert/select; hanya manajer dapat hapus
- Function security definer `has_role(user_id, role)`

### 5. Routing & guards

- `_authenticated` layout dengan `beforeLoad` redirect ke `/` jika belum login
- Halaman manajer-only memakai gate `has_role('manajer')` di RLS + cek client untuk UI

### 6. Detail teknis

- TanStack Start + TanStack Router file-based routes
- TanStack Query untuk fetching (loader `ensureQueryData` + `useSuspenseQuery`)
- Server functions (`createServerFn` + `requireSupabaseAuth`) untuk operasi DB sensitif
- `onAuthStateChange` di root untuk invalidate cache
- Toast (sonner) untuk notifikasi

## Yang termasuk 

- Cetak struk thermal printer
- Integrasi pembayaran (QRIS, e-wallet)
- Manajemen shift kasir

Setuju saya lanjut implementasi?