import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Receipt as ReceiptIcon, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRupiah } from "@/lib/auth-context";
import { ReceiptDialog, type ReceiptData } from "@/components/Receipt";
import { useAuth } from "@/lib/auth-context";
import { useServerFn } from "@tanstack/react-start";
import { deleteTransaction } from "@/lib/api/transactions.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/transaksi")({
  head: () => ({ meta: [{ title: "Transaksi — Kedaify" }] }),
  component: TransaksiPage,
});

type Tx = {
  id: string; total: number; dibayar: number; kembalian: number;
  metode_bayar: string; created_at: string;
  member_id: string | null;
  member_nama?: string | null;
  transaction_items: { nama_produk: string; qty: number; harga_satuan: number; subtotal: number }[];
};

function TransaksiPage() {
  const { isManajer } = useAuth();
  const qc = useQueryClient();
  const callDelete = useServerFn(deleteTransaction);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { data = [] } = useQuery({
    queryKey: ["transactions-recent"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("id, total, dibayar, kembalian, metode_bayar, created_at, member_id, transaction_items(nama_produk, qty, harga_satuan, subtotal)")
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      const txs = data as Tx[];
      const ids = Array.from(new Set(txs.map((t) => t.member_id).filter((x): x is string => !!x)));
      if (ids.length > 0) {
        const { data: mems } = await supabase.from("members").select("id, nama").in("id", ids);
        const map = new Map((mems ?? []).map((m) => [m.id, m.nama]));
        txs.forEach((t) => { if (t.member_id) t.member_nama = map.get(t.member_id) ?? null; });
      }
      return txs;
    },
  });

  async function onDelete(id: string) {
    if (!confirm("Hapus transaksi ini? Stok produk akan dikembalikan dan poin member dikurangi.")) return;
    setDeletingId(id);
    try {
      await callDelete({ data: { id } });
      toast.success("Transaksi dihapus, stok & poin dikembalikan");
      qc.invalidateQueries({ queryKey: ["transactions-recent"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
      qc.invalidateQueries({ queryKey: ["members-list"] });
    } catch (e) {
      toast.error("Gagal menghapus", { description: (e as Error).message });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Riwayat Transaksi</h1>
        <p className="text-sm text-muted-foreground">100 transaksi terakhir.</p>
      </div>
      <Card className="border-border/60 bg-card/60 backdrop-blur">
        <CardHeader><CardTitle>{data.length} transaksi</CardTitle></CardHeader>
        <CardContent>
          {data.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada transaksi.</p>
          ) : (
            <ul className="space-y-3">
              {data.map((t) => (
                <li key={t.id} className="rounded-lg border border-border/40 bg-background/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs text-muted-foreground">#{t.id.slice(0, 8).toUpperCase()}</div>
                      <div className="text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString("id-ID")}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-primary">{formatRupiah(t.total)}</div>
                      <div className="text-xs capitalize text-muted-foreground">{t.metode_bayar}</div>
                    </div>
                  </div>
                  <ul className="mt-3 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
                    {t.transaction_items.map((i, idx) => (
                      <li key={idx} className="text-muted-foreground">• {i.nama_produk} × {i.qty}</li>
                    ))}
                  </ul>
                  <div className="mt-3 flex justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => setReceipt({
                      id: t.id, created_at: t.created_at, total: t.total, dibayar: t.dibayar,
                      kembalian: t.kembalian, metode_bayar: t.metode_bayar,
                      items: t.transaction_items, member_nama: t.member_nama ?? null,
                    })}>
                      <ReceiptIcon className="mr-2 h-3.5 w-3.5" /> Lihat Struk
                    </Button>
                    {isManajer && (
                      <Button size="sm" variant="destructive" disabled={deletingId === t.id} onClick={() => onDelete(t.id)}>
                        <Trash2 className="mr-2 h-3.5 w-3.5" /> Hapus
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <ReceiptDialog open={!!receipt} onOpenChange={(v) => !v && setReceipt(null)} data={receipt} />
    </div>
  );
}