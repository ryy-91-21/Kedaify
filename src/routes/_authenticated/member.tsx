import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Gift, UserPlus, Search, Coffee, Percent, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { formatRupiah, useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/_authenticated/member")({
  head: () => ({ meta: [{ title: "Member — Kedaify" }] }),
  component: MemberPage,
});

type Member = { id: string; nama: string; nomor_hp: string; poin: number; created_at: string };
type Reward = { id: string; nama: string; jenis: string; poin_required: number; deskripsi: string | null; aktif: boolean };
type Redemption = { id: string; member_id: string; reward_nama: string; poin_used: number; created_at: string };

function MemberPage() {
  const { user, isManajer } = useAuth();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [nama, setNama] = useState("");
  const [hp, setHp] = useState("");
  const [redeem, setRedeem] = useState<Member | null>(null);

  const { data: members = [] } = useQuery({
    queryKey: ["members-list", q],
    queryFn: async () => {
      let qb = supabase.from("members").select("*").order("poin", { ascending: false });
      if (q.trim()) qb = qb.or(`nama.ilike.%${q}%,nomor_hp.ilike.%${q}%`);
      const { data, error } = await qb;
      if (error) throw error;
      return data as Member[];
    },
  });

  const { data: rewards = [] } = useQuery({
    queryKey: ["rewards"],
    queryFn: async () => {
      const { data, error } = await supabase.from("rewards").select("*").eq("aktif", true).order("poin_required");
      if (error) throw error;
      return data as Reward[];
    },
  });

  const { data: history = [] } = useQuery({
    queryKey: ["redemptions", redeem?.id],
    queryFn: async () => {
      if (!redeem) return [];
      const { data, error } = await supabase.from("member_redemptions").select("*").eq("member_id", redeem.id).order("created_at", { ascending: false }).limit(10);
      if (error) throw error;
      return data as Redemption[];
    },
    enabled: !!redeem,
  });

  async function addMember() {
    if (!nama.trim() || !hp.trim()) { toast.error("Nama dan nomor HP wajib diisi"); return; }
    const { error } = await supabase.from("members").insert({ nama: nama.trim(), nomor_hp: hp.trim() });
    if (error) { toast.error("Gagal menambah member", { description: error.message }); return; }
    toast.success("Member ditambahkan");
    setNama(""); setHp(""); setAddOpen(false);
    qc.invalidateQueries({ queryKey: ["members-list"] });
  }

  async function delMember(id: string) {
    if (!confirm("Hapus member ini?")) return;
    const { error } = await supabase.from("members").delete().eq("id", id);
    if (error) { toast.error("Gagal menghapus", { description: error.message }); return; }
    toast.success("Member dihapus");
    qc.invalidateQueries({ queryKey: ["members-list"] });
  }

  async function doRedeem(r: Reward) {
    if (!redeem || !user) return;
    if (redeem.poin < r.poin_required) { toast.error("Poin tidak cukup"); return; }
    const { error: e1 } = await supabase.from("member_redemptions").insert({
      member_id: redeem.id, reward_id: r.id, reward_nama: r.nama, poin_used: r.poin_required, redeemed_by: user.id,
    });
    if (e1) { toast.error("Gagal redeem", { description: e1.message }); return; }
    const newPoin = redeem.poin - r.poin_required;
    await supabase.from("members").update({ poin: newPoin }).eq("id", redeem.id);
    toast.success(`Reward "${r.nama}" berhasil ditukar`);
    setRedeem({ ...redeem, poin: newPoin });
    qc.invalidateQueries({ queryKey: ["members-list"] });
    qc.invalidateQueries({ queryKey: ["redemptions", redeem.id] });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Member</h1>
          <p className="text-sm text-muted-foreground">Kelola member dan tukar reward.</p>
        </div>
        <Button onClick={() => setAddOpen(true)}><UserPlus className="mr-2 h-4 w-4" /> Tambah Member</Button>
      </div>

      <Card className="border-border/60 bg-card/60 backdrop-blur">
        <CardHeader>
          <CardTitle>Daftar Member</CardTitle>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama / nomor HP..." className="pl-9" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {members.map((m) => (
              <div key={m.id} className="flex flex-col gap-3 rounded-xl border border-border/60 bg-background/40 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-semibold">{m.nama}</div>
                    <div className="text-xs text-muted-foreground">{m.nomor_hp}</div>
                  </div>
                  <Badge variant="secondary" className="bg-primary/15 text-primary">{m.poin} poin</Badge>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" className="flex-1" onClick={() => setRedeem(m)}>
                    <Gift className="mr-2 h-3.5 w-3.5" /> Redeem
                  </Button>
                  {isManajer && (
                    <Button size="icon" variant="ghost" onClick={() => delMember(m.id)}>
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {members.length === 0 && <p className="col-span-full text-sm text-muted-foreground">Belum ada member.</p>}
          </div>
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Member</DialogTitle>
            <DialogDescription>Member baru otomatis mulai dengan 0 poin.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label>Nama</Label><Input value={nama} onChange={(e) => setNama(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Nomor HP</Label><Input value={hp} onChange={(e) => setHp(e.target.value)} inputMode="tel" /></div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Batal</Button>
            <Button onClick={addMember}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!redeem} onOpenChange={(v) => !v && setRedeem(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Redeem Reward</DialogTitle>
            <DialogDescription>
              {redeem?.nama} • {redeem?.nomor_hp} •{" "}
              <span className="font-semibold text-primary">{redeem?.poin} poin</span>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {rewards.map((r) => {
              const Icon = r.jenis === "discount" ? Percent : Coffee;
              const enough = (redeem?.poin ?? 0) >= r.poin_required;
              return (
                <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-background/40 p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-primary"><Icon className="h-5 w-5" /></div>
                    <div>
                      <div className="text-sm font-medium">{r.nama}</div>
                      <div className="text-xs text-muted-foreground">{r.deskripsi}</div>
                    </div>
                  </div>
                  <Button size="sm" disabled={!enough} onClick={() => doRedeem(r)}>
                    {r.poin_required} poin
                  </Button>
                </div>
              );
            })}
            {rewards.length === 0 && <p className="text-sm text-muted-foreground">Belum ada reward.</p>}
          </div>
          {history.length > 0 && (
            <div className="border-t border-border/60 pt-3">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Riwayat Redeem</p>
              <ul className="space-y-1 text-sm">
                {history.map((h) => (
                  <li key={h.id} className="flex justify-between text-xs">
                    <span>{h.reward_nama}</span>
                    <span className="text-muted-foreground">−{h.poin_used} poin • {new Date(h.created_at).toLocaleDateString("id-ID")}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {/* unused helper to satisfy formatRupiah import tree-shake */}
          <span className="hidden">{formatRupiah(0)}</span>
        </DialogContent>
      </Dialog>
    </div>
  );
}