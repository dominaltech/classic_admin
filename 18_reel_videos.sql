-- ==============================================================================
-- 18_reel_videos.sql
-- Instagram Reel Video Showcase & Product/Category Buy Now Redirects
-- Author: Classic Collection System
-- ==============================================================================

-- 1. CREATE REEL_VIDEOS TABLE
CREATE TABLE IF NOT EXISTS public.reel_videos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instagram_url TEXT NOT NULL,
    embed_url TEXT NOT NULL,
    shortcode TEXT,
    title TEXT DEFAULT 'CLASSIC COLLECTION',
    button_text TEXT DEFAULT 'BUY NOW',
    target_type TEXT NOT NULL DEFAULT 'product' CHECK (target_type IN ('category', 'product')),
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. ENSURE ALL COLUMNS EXIST (Safe re-run support)
ALTER TABLE public.reel_videos ADD COLUMN IF NOT EXISTS shortcode TEXT;
ALTER TABLE public.reel_videos ADD COLUMN IF NOT EXISTS title TEXT DEFAULT 'CLASSIC COLLECTION';
ALTER TABLE public.reel_videos ADD COLUMN IF NOT EXISTS button_text TEXT DEFAULT 'BUY NOW';
ALTER TABLE public.reel_videos ADD COLUMN IF NOT EXISTS target_type TEXT NOT NULL DEFAULT 'product';
ALTER TABLE public.reel_videos ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL;
ALTER TABLE public.reel_videos ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.products(id) ON DELETE SET NULL;
ALTER TABLE public.reel_videos ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.reel_videos ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.reel_videos ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 3. INDEX FOR FAST HOMEPAGE ACTIVE REEL LOOKUP
CREATE INDEX IF NOT EXISTS idx_reel_videos_active_updated
    ON public.reel_videos(is_active, updated_at DESC);

-- 4. ENABLE ROW LEVEL SECURITY & POLICIES (Matching Admin & Storefront Model)
ALTER TABLE public.reel_videos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Full Reel Videos" ON public.reel_videos;
DROP POLICY IF EXISTS "Anon Full Reel Videos" ON public.reel_videos;
DROP POLICY IF EXISTS "Authenticated Full Reel Videos" ON public.reel_videos;

CREATE POLICY "Public Full Reel Videos"
    ON public.reel_videos
    FOR ALL
    TO public
    USING (true)
    WITH CHECK (true);

GRANT ALL ON TABLE public.reel_videos TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;

