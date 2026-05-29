import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const decrementStock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      items: z.array(z.object({
        product_id: z.string().uuid(),
        qty: z.number().int().min(1).max(10000),
      })).min(1).max(200),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    for (const it of data.items) {
      const { data: p } = await supabaseAdmin.from("products").select("stok").eq("id", it.product_id).single();
      if (!p) continue;
      const next = Math.max(0, (p.stok ?? 0) - it.qty);
      await supabaseAdmin.from("products").update({ stok: next }).eq("id", it.product_id);
    }
    return { ok: true };
  });

export const deleteTransaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    // Check manajer role
    const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
    if (!roles?.some((r) => r.role === "manajer")) {
      throw new Error("Hanya manajer yang dapat menghapus transaksi");
    }
    // Load transaction + items
    const { data: tx, error: txErr } = await supabaseAdmin
      .from("transactions").select("id, total, member_id").eq("id", data.id).single();
    if (txErr || !tx) throw new Error("Transaksi tidak ditemukan");
    const { data: items } = await supabaseAdmin
      .from("transaction_items").select("product_id, qty").eq("transaction_id", data.id);
    // Restore stock
    for (const it of items ?? []) {
      const { data: p } = await supabaseAdmin.from("products").select("stok").eq("id", it.product_id).single();
      if (!p) continue;
      await supabaseAdmin.from("products").update({ stok: (p.stok ?? 0) + it.qty }).eq("id", it.product_id);
    }
    // Refund member points
    if (tx.member_id) {
      const earned = Math.floor(Number(tx.total) / 10000);
      if (earned > 0) {
        const { data: m } = await supabaseAdmin.from("members").select("poin").eq("id", tx.member_id).single();
        if (m) {
          const next = Math.max(0, (m.poin ?? 0) - earned);
          await supabaseAdmin.from("members").update({ poin: next }).eq("id", tx.member_id);
        }
      }
    }
    // Delete items then transaction
    await supabaseAdmin.from("transaction_items").delete().eq("transaction_id", data.id);
    await supabaseAdmin.from("transactions").delete().eq("id", data.id);
    return { ok: true };
  });