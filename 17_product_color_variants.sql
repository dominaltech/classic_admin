-- ==============================================================================
-- 17_product_color_variants.sql
-- Multi-Color Product Variants & Color-Linked Gallery Support for Classic Collection
-- ==============================================================================

-- 1. PRODUCT COLORS TABLE (Multiple color options + photos per product)
CREATE TABLE IF NOT EXISTS public.product_colors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    color_name TEXT NOT NULL,
    color_hex TEXT NOT NULL DEFAULT '#111111',
    image_url TEXT NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    is_in_stock BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for fast product & card lookups
CREATE INDEX IF NOT EXISTS idx_product_colors_product_id
    ON public.product_colors(product_id, display_order);

-- 2. OPTIONAL COLOR LINK ON PRODUCT_IMAGES (for extra per-color angle shots)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'product_images'
          AND column_name = 'color_id'
    ) THEN
        ALTER TABLE public.product_images
            ADD COLUMN color_id UUID REFERENCES public.product_colors(id) ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_product_images_color_id
    ON public.product_images(color_id, display_order);

-- 3. ENSURE ORDER_ITEMS HAS VARIANT_COLOR COLUMN
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'order_items'
          AND column_name = 'variant_color'
    ) THEN
        ALTER TABLE public.order_items ADD COLUMN variant_color TEXT;
    END IF;
END $$;

-- 4. ENABLE RLS & GRANTS (Matching existing admin/storefront Data API model)
ALTER TABLE public.product_colors ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public Full Product Colors" ON public.product_colors;
CREATE POLICY "Public Full Product Colors"
    ON public.product_colors
    FOR ALL
    TO public
    USING (true)
    WITH CHECK (true);

GRANT ALL ON TABLE public.product_colors TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;
