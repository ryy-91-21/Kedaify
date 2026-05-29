import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Coffee, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { ensureDemoData } from "@/lib/api/demo.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Masuk — Kedaify" },
      { name: "description", content: "Masuk ke dashboard kasir/manajer Kedaify." },
      { property: "og:title", content: "Masuk — Kedaify" },
      { property: "og:description", content: "Masuk ke dashboard kasir/manajer Kedaify." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    ensureDemoData().catch(() => {});
  }, []);

  useEffect(() => {
    if (session) navigate({ to: "/dashboard", replace: true });
  }, [session, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setSubmitting(false);
    if (error) {
      toast.error("Gagal masuk", { description: error.message });
      return;
    }
    toast.success("Berhasil masuk");
  }

  function fillDemo(role: "manajer" | "kasir") {
    setEmail(`${role}@kedaify.id`);
    setPassword("kedaify123");
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card/70 p-8 shadow-[var(--shadow-neon)] backdrop-blur">
        <div className="flex flex-col items-center text-center">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-xl"
            style={{ background: "var(--gradient-neon)" }}
          >
            <Coffee className="h-7 w-7 text-primary-foreground" />
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight">Kedaify</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Masuk ke dashboard kasir/manajer
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" placeholder="anda@kedaify.id" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Masuk
          </Button>
        </form>

        <div className="mt-6">
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs uppercase tracking-wider text-muted-foreground">Akun Demo</span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" onClick={() => fillDemo("manajer")}>Manajer</Button>
            <Button type="button" variant="secondary" onClick={() => fillDemo("kasir")}>Kasir</Button>
          </div>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Password: <code className="rounded bg-muted px-1.5 py-0.5">kedaify123</code>
          </p>
        </div>
      </div>
    </div>
  );
}
