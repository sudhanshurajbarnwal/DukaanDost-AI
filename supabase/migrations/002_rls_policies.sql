-- ==========================================================
-- DukaanDost AI - Phase 3: Row Level Security (RLS) Policies
-- ==========================================================

-- Enable RLS on all user data tables (deny by default)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

-- Auto-create profile row when a new auth.users account is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(NEW.email, '@', 1)),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'phone'), '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- PROFILES: user can access only their own profile
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- SHOPS: user can access only shops they own
DROP POLICY IF EXISTS shops_select_own ON public.shops;
CREATE POLICY shops_select_own ON public.shops
  FOR SELECT USING (owner_user_id = auth.uid());

DROP POLICY IF EXISTS shops_insert_own ON public.shops;
CREATE POLICY shops_insert_own ON public.shops
  FOR INSERT WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS shops_update_own ON public.shops;
CREATE POLICY shops_update_own ON public.shops
  FOR UPDATE USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS shops_delete_own ON public.shops;
CREATE POLICY shops_delete_own ON public.shops
  FOR DELETE USING (owner_user_id = auth.uid());

-- PRODUCTS: user can access only products in shops they own
DROP POLICY IF EXISTS products_owner_all ON public.products;
CREATE POLICY products_owner_all ON public.products
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = products.shop_id AND s.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = products.shop_id AND s.owner_user_id = auth.uid()
    )
  );

-- SALES: user can access only sales in shops they own
DROP POLICY IF EXISTS sales_owner_all ON public.sales;
CREATE POLICY sales_owner_all ON public.sales
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = sales.shop_id AND s.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = sales.shop_id AND s.owner_user_id = auth.uid()
    )
  );

-- SALE_ITEMS: user can access only items for sales belonging to shops they own
DROP POLICY IF EXISTS sale_items_owner_all ON public.sale_items;
CREATE POLICY sale_items_owner_all ON public.sale_items
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.sales sa
      JOIN public.shops s ON s.id = sa.shop_id
      WHERE sa.id = sale_items.sale_id AND s.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.sales sa
      JOIN public.shops s ON s.id = sa.shop_id
      WHERE sa.id = sale_items.sale_id AND s.owner_user_id = auth.uid()
    )
  );

-- EXPENSES: user can access only expenses in shops they own
DROP POLICY IF EXISTS expenses_owner_all ON public.expenses;
CREATE POLICY expenses_owner_all ON public.expenses
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = expenses.shop_id AND s.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = expenses.shop_id AND s.owner_user_id = auth.uid()
    )
  );

-- STOCK_MOVEMENTS: user can access only stock movements in shops they own
DROP POLICY IF EXISTS stock_movements_owner_all ON public.stock_movements;
CREATE POLICY stock_movements_owner_all ON public.stock_movements
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = stock_movements.shop_id AND s.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.shops s
      WHERE s.id = stock_movements.shop_id AND s.owner_user_id = auth.uid()
    )
  );
