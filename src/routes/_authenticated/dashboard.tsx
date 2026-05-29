import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { formatRupiah, useAuth } from "@/lib/auth-context";
import { CircleDollarSign, Receipt, Package, TrendingUp } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Kedaify" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  const { user } = useAuth();

  const { data: stats } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const iso = today.toISOString();

      const [txToday, productsCount, topItems] = await Promise.all([
        supabase.from("transactions").select("total").gte("created_at", iso),
        supabase.from("products").select("id", { count: "exact", head: true }),
        supabase
          .from("transaction_items")
          .select("nama_produk, qty")
          .limit(500)
          .order("id", { ascending: false }),
      ]);

      const total = (txToday.data ?? []).reduce((sum, t) => sum + Number(t.total), 0);
      const count = txToday.data?.length ?? 0;

      const tally = new Map<string, number>();
      for (const it of topItems.data ?? []) {
        tally.set(it.nama_produk, (tally.get(it.nama_produk) ?? 0) + it.qty);
      }
      const top = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

      return {
        omzet: total,
        jumlahTx: count,
        produkAktif: productsCount.count ?? 0,
        rataRata: count ? total / count : 0,
        top,
      };
    },
  });

  const cards = [
    { label: "Omzet Hari Ini", value: formatRupiah(stats?.omzet ?? 0), icon: CircleDollarSign },
    { label: "Transaksi Hari Ini", value: String(stats?.jumlahTx ?? 0), icon: Receipt },
    { label: "Produk Terdaftar", value: String(stats?.produkAktif ?? 0), icon: Package },
    { label: "Rata-rata / Transaksi", value: formatRupiah(stats?.rataRata ?? 0), icon: TrendingUp },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Selamat datang 👋</h1>
        <p className="text-sm text-muted-foreground">{user?.email}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="border-border/60 bg-card/60 backdrop-blur">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">{c.label}</CardTitle>
                <Icon className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{c.value}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <Card className="border-border/60 bg-card/60 backdrop-blur">
        <CardHeader><CardTitle>Produk Terlaris</CardTitle></CardHeader>
        <CardContent>
          {stats?.top.length ? (
            <ul className="space-y-2">
              {stats.top.map(([name, qty], i) => (
                <li key={name} className="flex items-center justify-between rounded-lg border border-border/40 bg-background/40 px-4 py-2">
                  <span className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary">{i + 1}</span>
                    {name}
                  </span>
                  <span className="text-sm text-muted-foreground">{qty} terjual</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Belum ada transaksi.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}