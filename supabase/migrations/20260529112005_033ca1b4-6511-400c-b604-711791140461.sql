
-- Members
CREATE TABLE public.members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nama TEXT NOT NULL,
  nomor_hp TEXT NOT NULL UNIQUE,
  poin INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.members TO authenticated;
GRANT ALL ON public.members TO service_role;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
CREATE POLICY members_select_auth ON public.members FOR SELECT TO authenticated USING (true);
CREATE POLICY members_insert_auth ON public.members FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY members_update_auth ON public.members FOR UPDATE TO authenticated USING (true);
CREATE POLICY members_delete_manajer ON public.members FOR DELETE TO authenticated USING (has_role(auth.uid(), 'manajer'::app_role));

-- Rewards
CREATE TABLE public.rewards (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nama TEXT NOT NULL,
  jenis TEXT NOT NULL DEFAULT 'free_item', -- free_item | discount
  poin_required INTEGER NOT NULL DEFAULT 0,
  deskripsi TEXT,
  aktif BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rewards TO authenticated;
GRANT ALL ON public.rewards TO service_role;
ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;
CREATE POLICY rewards_select_auth ON public.rewards FOR SELECT TO authenticated USING (true);
CREATE POLICY rewards_insert_manajer ON public.rewards FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'manajer'::app_role));
CREATE POLICY rewards_update_manajer ON public.rewards FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'manajer'::app_role));
CREATE POLICY rewards_delete_manajer ON public.rewards FOR DELETE TO authenticated USING (has_role(auth.uid(), 'manajer'::app_role));

-- Redemptions
CREATE TABLE public.member_redemptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  member_id UUID NOT NULL,
  reward_id UUID NOT NULL,
  reward_nama TEXT NOT NULL,
  poin_used INTEGER NOT NULL,
  redeemed_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.member_redemptions TO authenticated;
GRANT ALL ON public.member_redemptions TO service_role;
ALTER TABLE public.member_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY redemptions_select_auth ON public.member_redemptions FOR SELECT TO authenticated USING (true);
CREATE POLICY redemptions_insert_auth ON public.member_redemptions FOR INSERT TO authenticated WITH CHECK (auth.uid() = redeemed_by);

-- Add member to transactions
ALTER TABLE public.transactions ADD COLUMN member_id UUID;

-- Seed rewards
INSERT INTO public.rewards (nama, jenis, poin_required, deskripsi) VALUES
  ('Kopi Gratis', 'free_item', 100, 'Tukar 100 poin untuk 1 kopi gratis'),
  ('Snack Gratis', 'free_item', 80, 'Tukar 80 poin untuk 1 snack gratis'),
  ('Diskon 10rb', 'discount', 50, 'Tukar 50 poin untuk potongan Rp10.000'),
  ('Diskon 25rb', 'discount', 120, 'Tukar 120 poin untuk potongan Rp25.000');
