import { createServerFn } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const DEMO = [
  { email: "manajer@kedaify.id", password: "kedaify123", name: "Manajer Demo", role: "manajer" as const },
  { email: "kasir@kedaify.id", password: "kedaify123", name: "Kasir Demo", role: "kasir" as const },
];

const SEED_PRODUCTS = [
  { nama: "Espresso", harga: 18000, stok: 100, kategori: "Kopi" },
  { nama: "Cappuccino", harga: 25000, stok: 80, kategori: "Kopi" },
  { nama: "Caffe Latte", harga: 27000, stok: 80, kategori: "Kopi" },
  { nama: "Americano", harga: 20000, stok: 90, kategori: "Kopi" },
  { nama: "Matcha Latte", harga: 28000, stok: 60, kategori: "Non-Kopi" },
  { nama: "Cokelat Panas", harga: 26000, stok: 60, kategori: "Non-Kopi" },
  { nama: "Teh Tarik", harga: 18000, stok: 70, kategori: "Non-Kopi" },
  { nama: "Croissant", harga: 22000, stok: 25, kategori: "Pastry" },
  { nama: "Donat Cokelat", harga: 15000, stok: 40, kategori: "Pastry" },
  { nama: "Roti Bakar", harga: 17000, stok: 30, kategori: "Pastry" },
];

export const ensureDemoData = createServerFn({ method: "POST" }).handler(async () => {
  for (const u of DEMO) {
    let userId: string | null = null;
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
    const existing = list.users.find((x) => x.email?.toLowerCase() === u.email);
    if (existing) {
      userId = existing.id;
    } else {
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email: u.email,
        password: u.password,
        email_confirm: true,
        user_metadata: { full_name: u.name },
      });
      if (error) throw new Error(error.message);
      userId = data.user?.id ?? null;
    }
    if (!userId) continue;
    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: userId, role: u.role }, { onConflict: "user_id,role" });
  }

  const { count } = await supabaseAdmin
    .from("products")
    .select("id", { count: "exact", head: true });
  if (!count || count === 0) {
    await supabaseAdmin.from("products").insert(SEED_PRODUCTS);
  }

  return { ok: true };
});