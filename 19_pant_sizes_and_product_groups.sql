-- ==============================================================================
-- 19_pant_sizes_and_product_groups.sql
-- 1. Dedicated Pant Cut Length Presets (1.2M, 1.3M, 1.4M, 1.5M, 2.0M)
-- 2. Linked Product Color Groups (products.group_id, group_name, color_label)
--    Allows bulk-uploaded & individually linked products to appear as 1 card
--    on Home/Shop and as clickable exact-image thumbnails on the product page.
-- Author: Classic Collection System
-- ==============================================================================

-- 1. ADD LINKED COLOR GROUP COLUMNS TO PUBLIC.PRODUCTS
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS group_id TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS group_name TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS color_label TEXT;

CREATE INDEX IF NOT EXISTS idx_products_group_id
    ON public.products(group_id)
    WHERE group_id IS NOT NULL;

-- 2. UPDATE SIZE_PRESETS CHECK CONSTRAINT TO ALLOW 'pant' TYPE
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'size_presets'
    ) THEN
        ALTER TABLE public.size_presets DROP CONSTRAINT IF EXISTS size_presets_type_check;
        ALTER TABLE public.size_presets
            ADD CONSTRAINT size_presets_type_check
            CHECK (type IN ('standard', 'pant', 'suit', 'custom', 'alpha', 'numeric'));
    END IF;
END $$;

-- 3. SEED DEDICATED PANT CUT LENGTH PRESETS (1.2M, 1.3M, 1.4M, 1.5M, 2.0M)
INSERT INTO public.size_presets (type, size_label, display_order, is_active)
VALUES
    ('pant', '1.2M', 101, TRUE),
    ('pant', '1.3M', 102, TRUE),
    ('pant', '1.4M', 103, TRUE),
    ('pant', '1.5M', 104, TRUE),
    ('pant', '2.0M', 105, TRUE)
ON CONFLICT (type, size_label) DO UPDATE SET
    is_active = TRUE;

-- 4. ENSURE PRIVILEGES
GRANT ALL ON TABLE public.products TO postgres, anon, authenticated, service_role;
GRANT ALL ON TABLE public.size_presets TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;

