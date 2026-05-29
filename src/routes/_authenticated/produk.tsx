import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatRupiah, useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/_authenticated/produk")({
  head: () => ({ meta: [{ title: "Produk — Kedaify" }] }),
  component: ProdukPage,
});

type Product = { id: string; nama: string; harga: number; stok: number; kategori: string | null; aktif: boolean };

function ProdukPage() {
  const { isManajer } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const { data: products = [] } = useQuery({
    queryKey: ["products-all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("nama");
      if (error) throw error;
      return data as Product[];
    },
  });

  function refresh() {
    qc.invalidateQueries({ queryKey: ["products-all"] });
    qc.invalidateQueries({ queryKey: ["products-active"] });
  }

  async function remove(id: string) {
    if (!confirm("Hapus produk ini?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) toast.error("Gagal", { description: error.message });
    else { toast.success("Produk dihapus"); refresh(); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Produk</h1>
          <p className="text-sm text-muted-foreground">Kelola menu kedai Anda.</p>
        </div>
        {isManajer && (
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setEditing(null); }}>
            <DialogTrigger asChild>
              <Button onClick={() => setEditing(null)}><Plus className="mr-2 h-4 w-4" /> Tambah Produk</Button>
            </DialogTrigger>
            <ProductDialog editing={editing} onSaved={() => { refresh(); setOpen(false); setEditing(null); }} />
          </Dialog>
        )}
      </div>
      <Card className="border-border/60 bg-card/60 backdrop-blur">
        <CardHeader><CardTitle>Daftar Produk ({products.length})</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground">
                <tr className="border-b border-border/60">
                  <th className="py-2">Nama</th><th className="py-2">Kategori</th>
                  <th className="py-2 text-right">Harga</th><th className="py-2 text-right">Stok</th>
                  <th className="py-2">Status</th>{isManajer && <th className="py-2"></th>}
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-b border-border/30">
                    <td className="py-3 font-medium">{p.nama}</td>
                    <td className="py-3 text-muted-foreground">{p.kategori ?? "-"}</td>
                    <td className="py-3 text-right">{formatRupiah(p.harga)}</td>
                    <td className="py-3 text-right">{p.stok}</td>
                    <td className="py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${p.aktif ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}>{p.aktif ? "Aktif" : "Nonaktif"}</span></td>
                    {isManajer && (
                      <td className="py-3 text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" onClick={() => { setEditing(p); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ProductDialog({ editing, onSaved }: { editing: Product | null; onSaved: () => void }) {
  const [nama, setNama] = useState(editing?.nama ?? "");
  const [harga, setHarga] = useState(String(editing?.harga ?? ""));
  const [stok, setStok] = useState(String(editing?.stok ?? "0"));
  const [kategori, setKategori] = useState(editing?.kategori ?? "");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const payload = { nama: nama.trim(), harga: Number(harga) || 0, stok: Number(stok) || 0, kategori: kategori.trim() || null };
    const { error } = editing
      ? await supabase.from("products").update(payload).eq("id", editing.id)
      : await supabase.from("products").insert(payload);
    setBusy(false);
    if (error) { toast.error("Gagal", { description: error.message }); return; }
    toast.success(editing ? "Produk diperbarui" : "Produk ditambahkan");
    onSaved();
  }

  return (
    <DialogContent>
      <DialogHeader><DialogTitle>{editing ? "Edit Produk" : "Tambah Produk"}</DialogTitle></DialogHeader>
      <form onSubmit={save} className="space-y-3">
        <div className="space-y-1.5"><Label>Nama</Label><Input value={nama} onChange={(e) => setNama(e.target.value)} required /></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5"><Label>Harga</Label><Input type="number" value={harga} onChange={(e) => setHarga(e.target.value)} required /></div>
          <div className="space-y-1.5"><Label>Stok</Label><Input type="number" value={stok} onChange={(e) => setStok(e.target.value)} /></div>
        </div>
        <div className="space-y-1.5"><Label>Kategori</Label><Input value={kategori} onChange={(e) => setKategori(e.target.value)} placeholder="Kopi, Pastry, dll." /></div>
        <DialogFooter><Button type="submit" disabled={busy}>Simpan</Button></DialogFooter>
      </form>
    </DialogContent>
  );
}