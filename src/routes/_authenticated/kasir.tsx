import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Minus, Trash2, Search, UserPlus, X, Banknote, QrCode } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatRupiah, useAuth } from "@/lib/auth-context";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { ReceiptDialog, type ReceiptData } from "@/components/Receipt";
import { useServerFn } from "@tanstack/react-start";
import { decrementStock } from "@/lib/api/transactions.functions";

export const Route = createFileRoute("/_authenticated/kasir")({
  head: () => ({ meta: [{ title: "Kasir — Kedaify" }] }),
  component: KasirPage,
});

type Product = { id: string; nama: string; harga: number; stok: number; kategori: string | null };
type CartItem = { product: Product; qty: number };
type Member = { id: string; nama: string; nomor_hp: string; poin: number };

function KasirPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const callDecrement = useServerFn(decrementStock);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [member, setMember] = useState<Member | null>(null);
  const [memberOpen, setMemberOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [method, setMethod] = useState<"tunai" | "qris">("tunai");
  const [paid, setPaid] = useState<string>("");
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const { data: products = [] } = useQuery({
    queryKey: ["products-active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, nama, harga, stok, kategori")
        .eq("aktif", true)
        .order("nama");
      if (error) throw error;
      return data as Product[];
    },
  });

  const filtered = useMemo(
    () => products.filter((p) =>
      p.nama.toLowerCase().includes(search.toLowerCase()) ||
      (p.kategori ?? "").toLowerCase().includes(search.toLowerCase()),
    ),
    [products, search],
  );

  const total = cart.reduce((s, c) => s + c.product.harga * c.qty, 0);
  const paidN = Number(paid) || 0;
  const kembalian = method === "tunai" ? Math.max(0, paidN - total) : 0;

  function add(p: Product) {
    setCart((c) => {
      const i = c.findIndex((x) => x.product.id === p.id);
      if (i >= 0) { const next = [...c]; next[i] = { ...next[i], qty: next[i].qty + 1 }; return next; }
      return [...c, { product: p, qty: 1 }];
    });
  }
  function dec(id: string) {
    setCart((c) => c.map((x) => x.product.id === id ? { ...x, qty: x.qty - 1 } : x).filter((x) => x.qty > 0));
  }
  function remove(id: string) { setCart((c) => c.filter((x) => x.product.id !== id)); }

  function openPay() {
    if (cart.length === 0) return;
    setMethod("tunai");
    setPaid("");
    setPayOpen(true);
  }

  async function checkout() {
    if (!user || cart.length === 0) return;
    const dibayar = method === "tunai" ? paidN : total;
    if (method === "tunai" && paidN < total) { toast.error("Pembayaran kurang dari total"); return; }
    setSubmitting(true);
    const { data: tx, error } = await supabase
      .from("transactions")
      .insert({ kasir_id: user.id, total, dibayar, kembalian, metode_bayar: method, member_id: member?.id ?? null })
      .select("id").single();
    if (error || !tx) { setSubmitting(false); toast.error("Gagal menyimpan transaksi", { description: error?.message }); return; }
    const items = cart.map((c) => ({
      transaction_id: tx.id, product_id: c.product.id, nama_produk: c.product.nama,
      qty: c.qty, harga_satuan: c.product.harga, subtotal: c.product.harga * c.qty,
    }));
    const { error: itErr } = await supabase.from("transaction_items").insert(items);
    // Decrement stock via admin (kasir cannot UPDATE products directly)
    try {
      await callDecrement({ data: { items: items.map((i) => ({ product_id: i.product_id, qty: i.qty })) } });
    } catch (e) {
      console.error("Stock decrement failed", e);
    }
    // Award points: 1 point per Rp10.000
    if (member) {
      const earned = Math.floor(total / 10000);
      if (earned > 0) {
        await supabase.from("members").update({ poin: member.poin + earned }).eq("id", member.id);
      }
    }
    setSubmitting(false);
    if (itErr) { toast.error("Gagal menyimpan item", { description: itErr.message }); return; }
    const receiptData: ReceiptData = {
      id: tx.id,
      created_at: new Date().toISOString(),
      total, dibayar, kembalian, metode_bayar: method,
      items: items.map((i) => ({ nama_produk: i.nama_produk, qty: i.qty, harga_satuan: i.harga_satuan, subtotal: i.subtotal })),
      member_nama: member?.nama ?? null,
    };
    setCart([]); setPaid(""); setMember(null); setPayOpen(false);
    setReceipt(receiptData);
    qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
    qc.invalidateQueries({ queryKey: ["members"] });
    toast.success("Transaksi berhasil", {
      description: method === "tunai"
        ? `Total ${formatRupiah(total)} • Kembalian ${formatRupiah(kembalian)}`
        : `Total ${formatRupiah(total)} • QRIS`,
    });
  }

  const quickNominals = [total, 20000, 50000, 100000];

  return (
    <div className="grid h-[calc(100vh-8rem)] gap-4 lg:grid-cols-[1fr_400px]">
      <Card className="flex min-h-0 flex-col border-border/60 bg-card/60 backdrop-blur">
        <CardHeader>
          <CardTitle>Pilih Produk</CardTitle>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari produk atau kategori..." className="pl-9" />
          </div>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {filtered.map((p) => (
              <button key={p.id} onClick={() => add(p)} className="group flex flex-col items-start rounded-xl border border-border/60 bg-background/40 p-3 text-left transition hover:border-primary/60 hover:shadow-[var(--shadow-neon)]">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">{p.kategori ?? "-"}</div>
                <div className="mt-1 line-clamp-2 font-medium">{p.nama}</div>
                <div className="mt-2 text-sm font-bold text-primary">{formatRupiah(p.harga)}</div>
              </button>
            ))}
            {filtered.length === 0 && (<p className="col-span-full text-sm text-muted-foreground">Tidak ada produk.</p>)}
          </div>
        </CardContent>
      </Card>

      <Card className="flex min-h-0 flex-col border-border/60 bg-card/60 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle>Keranjang</CardTitle>
          {member ? (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-primary/40 bg-primary/10 p-2 text-sm">
              <div>
                <div className="font-medium">{member.nama}</div>
                <div className="text-xs text-muted-foreground">{member.nomor_hp} • {member.poin} poin</div>
              </div>
              <button onClick={() => setMember(null)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
            </div>
          ) : (
            <Button variant="outline" size="sm" className="mt-2 w-full" onClick={() => setMemberOpen(true)}>
              <UserPlus className="mr-2 h-4 w-4" /> Pilih / Daftar Member
            </Button>
          )}
        </CardHeader>
        <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            {cart.length === 0 && (<p className="text-sm text-muted-foreground">Belum ada item.</p>)}
            <ul className="space-y-2">
              {cart.map((c) => (
                <li key={c.product.id} className="rounded-lg border border-border/40 bg-background/40 p-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-medium">{c.product.nama}</div>
                      <div className="text-xs text-muted-foreground">{formatRupiah(c.product.harga)} × {c.qty}</div>
                    </div>
                    <button onClick={() => remove(c.product.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="secondary" className="h-7 w-7" onClick={() => dec(c.product.id)}><Minus className="h-3 w-3" /></Button>
                      <span className="w-8 text-center text-sm">{c.qty}</span>
                      <Button size="icon" variant="secondary" className="h-7 w-7" onClick={() => add(c.product)}><Plus className="h-3 w-3" /></Button>
                    </div>
                    <span className="font-semibold">{formatRupiah(c.product.harga * c.qty)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2 border-t border-border/60 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total</span>
              <span className="text-2xl font-bold text-primary">{formatRupiah(total)}</span>
            </div>
            <Button className="w-full" size="lg" disabled={cart.length === 0 || submitting} onClick={openPay}>Bayar</Button>
          </div>
        </CardContent>
      </Card>

      <MemberPickerDialog
        open={memberOpen}
        onOpenChange={setMemberOpen}
        onSelect={(m) => { setMember(m); setMemberOpen(false); }}
      />

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Pembayaran</DialogTitle>
            <DialogDescription>Total tagihan {formatRupiah(total)}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setMethod("tunai")}
              className={`flex flex-col items-center gap-1 rounded-lg border p-4 transition ${method === "tunai" ? "border-primary bg-primary/10 text-primary" : "border-border/60 hover:border-primary/40"}`}
            >
              <Banknote className="h-6 w-6" /><span className="text-sm font-medium">Tunai</span>
            </button>
            <button
              onClick={() => setMethod("qris")}
              className={`flex flex-col items-center gap-1 rounded-lg border p-4 transition ${method === "qris" ? "border-primary bg-primary/10 text-primary" : "border-border/60 hover:border-primary/40"}`}
            >
              <QrCode className="h-6 w-6" /><span className="text-sm font-medium">QRIS</span>
            </button>
          </div>

          {method === "tunai" && (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2">
                {quickNominals.map((n, i) => (
                  <Button
                    key={i}
                    variant="secondary"
                    size="sm"
                    onClick={() => setPaid(String(n))}
                    className="text-xs"
                  >
                    {i === 0 ? "Uang Pas" : formatRupiah(n).replace("Rp", "")}
                  </Button>
                ))}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="paid">Nominal Diterima</Label>
                <Input id="paid" type="number" inputMode="numeric" value={paid} onChange={(e) => setPaid(e.target.value)} placeholder="0" />
              </div>
              <div className="flex justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm">
                <span className="text-muted-foreground">Kembalian</span>
                <span className="font-semibold">{formatRupiah(kembalian)}</span>
              </div>
            </div>
          )}

          {method === "qris" && (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-border/60 bg-background/40 py-6">
              <div className="flex h-40 w-40 items-center justify-center rounded-lg bg-foreground p-4">
                <QrCode className="h-full w-full text-background" />
              </div>
              <p className="text-xs text-muted-foreground">Scan QRIS untuk membayar {formatRupiah(total)}</p>
            </div>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setPayOpen(false)}>Batal</Button>
            <Button onClick={checkout} disabled={submitting || (method === "tunai" && paidN < total)}>
              {method === "tunai" ? "Konfirmasi Tunai" : "Konfirmasi QRIS"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReceiptDialog open={!!receipt} onOpenChange={(v) => !v && setReceipt(null)} data={receipt} />
    </div>
  );
}

function MemberPickerDialog({
  open, onOpenChange, onSelect,
}: { open: boolean; onOpenChange: (v: boolean) => void; onSelect: (m: Member) => void }) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [nama, setNama] = useState("");
  const [hp, setHp] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (!open) { setQ(""); setNama(""); setHp(""); } }, [open]);

  const { data: members = [] } = useQuery({
    queryKey: ["members", q],
    queryFn: async () => {
      let qb = supabase.from("members").select("id, nama, nomor_hp, poin").order("created_at", { ascending: false }).limit(20);
      if (q.trim()) qb = qb.or(`nama.ilike.%${q}%,nomor_hp.ilike.%${q}%`);
      const { data, error } = await qb;
      if (error) throw error;
      return data as Member[];
    },
    enabled: open,
  });

  async function createMember() {
    if (!nama.trim() || !hp.trim()) { toast.error("Nama dan nomor HP wajib diisi"); return; }
    setSaving(true);
    const { data, error } = await supabase.from("members").insert({ nama: nama.trim(), nomor_hp: hp.trim() }).select("id, nama, nomor_hp, poin").single();
    setSaving(false);
    if (error || !data) { toast.error("Gagal menambah member", { description: error?.message }); return; }
    qc.invalidateQueries({ queryKey: ["members"] });
    toast.success("Member ditambahkan");
    onSelect(data as Member);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pilih atau Daftar Member</DialogTitle>
          <DialogDescription>Cari member yang sudah ada, atau daftarkan baru.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama / nomor HP..." />
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {members.map((m) => (
              <button key={m.id} onClick={() => onSelect(m)} className="flex w-full items-center justify-between rounded-md border border-border/40 bg-background/40 px-3 py-2 text-left hover:border-primary/40">
                <div>
                  <div className="text-sm font-medium">{m.nama}</div>
                  <div className="text-xs text-muted-foreground">{m.nomor_hp}</div>
                </div>
                <span className="text-xs font-semibold text-primary">{m.poin} poin</span>
              </button>
            ))}
            {members.length === 0 && <p className="px-1 text-xs text-muted-foreground">Tidak ada member.</p>}
          </div>
          <div className="space-y-2 border-t border-border/60 pt-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Daftar Member Baru</p>
            <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama" />
            <Input value={hp} onChange={(e) => setHp(e.target.value)} placeholder="Nomor HP" inputMode="tel" />
            <Button className="w-full" onClick={createMember} disabled={saving}>Tambah & Pilih</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}