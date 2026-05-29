import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { formatRupiah, useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/_authenticated/laporan")({
  head: () => ({ meta: [{ title: "Laporan — Kedaify" }] }),
  component: LaporanPage,
});

function LaporanPage() {
  const { isManajer, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !isManajer) navigate({ to: "/dashboard", replace: true }); }, [loading, isManajer, navigate]);

  const { data: tx = [] } = useQuery({
    queryKey: ["report-30d"],
    queryFn: async () => {
      const from = new Date(); from.setDate(from.getDate() - 30);
      const { data, error } = await supabase.from("transactions")
        .select("total, created_at").gte("created_at", from.toISOString()).order("created_at");
      if (error) throw error;
      return data as { total: number; created_at: string }[];
    },
  });

  const byDay = useMemo(() => {
    const m = new Map<string, { tanggal: string; omzet: number; jumlah: number }>();
    for (const t of tx) {
      const d = new Date(t.created_at).toISOString().slice(0, 10);
      const cur = m.get(d) ?? { tanggal: d, omzet: 0, jumlah: 0 };
      cur.omzet += Number(t.total); cur.jumlah += 1;
      m.set(d, cur);
    }
    return [...m.values()].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [tx]);

  const total = byDay.reduce((s, d) => s + d.omzet, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Laporan Penjualan</h1>
        <p className="text-sm text-muted-foreground">30 hari terakhir.</p>
      </div>
      <Card className="border-border/60 bg-card/60 backdrop-blur">
        <CardHeader><CardTitle>Total Omzet: {formatRupiah(total)}</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground">
                <tr className="border-b border-border/60">
                  <th className="py-2">Tanggal</th>
                  <th className="py-2 text-right">Jumlah Transaksi</th>
                  <th className="py-2 text-right">Omzet</th>
                </tr>
              </thead>
              <tbody>
                {byDay.map((d) => (
                  <tr key={d.tanggal} className="border-b border-border/30">
                    <td className="py-3">{new Date(d.tanggal).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</td>
                    <td className="py-3 text-right">{d.jumlah}</td>
                    <td className="py-3 text-right font-semibold">{formatRupiah(d.omzet)}</td>
                  </tr>
                ))}
                {byDay.length === 0 && (<tr><td colSpan={3} className="py-6 text-center text-muted-foreground">Belum ada data.</td></tr>)}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}