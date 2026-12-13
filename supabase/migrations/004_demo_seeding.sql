-- ==========================================================
-- DukaanDost AI - Phase 3: Per-Shop Demo Seeding & Clearing
-- ==========================================================

-- Seed isolated demo data for the authenticated owner's shop.
-- Guarantees:
--  1. Never duplicates demo rows on repeated onboarding/retries.
--  2. Never automatically re-seeds after the user clears demo data (unless p_force_reset = TRUE).
CREATE OR REPLACE FUNCTION public.seed_demo_data_for_shop(
  p_shop_id UUID,
  p_force_reset BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_shop RECORD;
  v_surf_id UUID;
  v_soap_id UUID;
  v_notebook_id UUID;
  v_maggi_id UUID;
  v_shampoo_id UUID;
  v_sale_1_id UUID;
  v_sale_2_id UUID;
  v_sale_3_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required';
  END IF;

  SELECT id, owner_user_id, demo_seeded_at, demo_cleared_at
  INTO v_shop
  FROM public.shops
  WHERE id = p_shop_id AND owner_user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FORBIDDEN: Shop not found or access denied';
  END IF;

  IF NOT p_force_reset THEN
    IF v_shop.demo_cleared_at IS NOT NULL THEN
      RETURN jsonb_build_object('seeded', FALSE, 'reason', 'demo_previously_cleared');
    END IF;
    IF v_shop.demo_seeded_at IS NOT NULL THEN
      RETURN jsonb_build_object('seeded', FALSE, 'reason', 'already_seeded');
    END IF;
  ELSE
    -- Cleanly remove previous demo rows before resetting
    DELETE FROM public.sales WHERE shop_id = p_shop_id AND is_demo = TRUE;
    DELETE FROM public.stock_movements WHERE shop_id = p_shop_id AND is_demo = TRUE;
    DELETE FROM public.expenses WHERE shop_id = p_shop_id AND is_demo = TRUE;

    DELETE FROM public.products p
    WHERE p.shop_id = p_shop_id
      AND p.is_demo = TRUE
      AND NOT EXISTS (
        SELECT 1 FROM public.sale_items si WHERE si.product_id = p.id
      );

    UPDATE public.products
    SET is_demo = FALSE
    WHERE shop_id = p_shop_id AND is_demo = TRUE;
  END IF;

  -- Insert the 5 isolated demo products for this shop
  INSERT INTO public.products (shop_id, name, category, sku, quantity, cost_price, selling_price, reorder_level, unit, is_demo)
  VALUES (p_shop_id, 'Surf', 'Household', 'DEMO-SURF', 20, 45.00, 60.00, 5, 'packet', TRUE)
  RETURNING id INTO v_surf_id;

  INSERT INTO public.products (shop_id, name, category, sku, quantity, cost_price, selling_price, reorder_level, unit, is_demo)
  VALUES (p_shop_id, 'Soap', 'Personal Care', 'DEMO-SOAP', 30, 18.00, 25.00, 8, 'piece', TRUE)
  RETURNING id INTO v_soap_id;

  INSERT INTO public.products (shop_id, name, category, sku, quantity, cost_price, selling_price, reorder_level, unit, is_demo)
  VALUES (p_shop_id, 'Notebook', 'Stationery', 'DEMO-NOTEBOOK', 25, 25.00, 35.00, 5, 'piece', TRUE)
  RETURNING id INTO v_notebook_id;

  INSERT INTO public.products (shop_id, name, category, sku, quantity, cost_price, selling_price, reorder_level, unit, is_demo)
  VALUES (p_shop_id, 'Maggi', 'Instant Food', 'DEMO-MAGGI', 40, 10.00, 15.00, 10, 'packet', TRUE)
  RETURNING id INTO v_maggi_id;

  INSERT INTO public.products (shop_id, name, category, sku, quantity, cost_price, selling_price, reorder_level, unit, is_demo)
  VALUES (p_shop_id, 'Shampoo', 'Personal Care', 'DEMO-SHAMPOO', 15, 70.00, 90.00, 5, 'bottle', TRUE)
  RETURNING id INTO v_shampoo_id;

  -- Record demo_seed stock movements
  INSERT INTO public.stock_movements (shop_id, product_id, movement_type, quantity, is_demo)
  VALUES
    (p_shop_id, v_surf_id, 'demo_seed', 20, TRUE),
    (p_shop_id, v_soap_id, 'demo_seed', 30, TRUE),
    (p_shop_id, v_notebook_id, 'demo_seed', 25, TRUE),
    (p_shop_id, v_maggi_id, 'demo_seed', 40, TRUE),
    (p_shop_id, v_shampoo_id, 'demo_seed', 15, TRUE);

  -- Insert clearly labelled DEMO sales
  INSERT INTO public.sales (shop_id, total_amount, total_cost, gross_profit, payment_method, customer_name, is_demo, created_at)
  VALUES (p_shop_id, 330.00, 240.00, 90.00, 'UPI', '[DEMO] Sunita Verma', TRUE, NOW() - INTERVAL '3 hours')
  RETURNING id INTO v_sale_1_id;

  INSERT INTO public.sale_items (sale_id, product_id, product_name, quantity, unit_price, unit_cost, line_total)
  VALUES
    (v_sale_1_id, v_surf_id, 'Surf', 4, 60.00, 45.00, 240.00),
    (v_sale_1_id, v_maggi_id, 'Maggi', 6, 15.00, 10.00, 90.00);

  INSERT INTO public.sales (shop_id, total_amount, total_cost, gross_profit, payment_method, customer_name, is_demo, created_at)
  VALUES (p_shop_id, 305.00, 219.00, 86.00, 'Cash', '[DEMO] Ramesh Gupta', TRUE, NOW() - INTERVAL '2 hours')
  RETURNING id INTO v_sale_2_id;

  INSERT INTO public.sale_items (sale_id, product_id, product_name, quantity, unit_price, unit_cost, line_total)
  VALUES
    (v_sale_2_id, v_soap_id, 'Soap', 8, 25.00, 18.00, 200.00),
    (v_sale_2_id, v_notebook_id, 'Notebook', 3, 35.00, 25.00, 105.00);

  INSERT INTO public.sales (shop_id, total_amount, total_cost, gross_profit, payment_method, customer_name, is_demo, created_at)
  VALUES (p_shop_id, 240.00, 180.00, 60.00, 'Udhaar', '[DEMO] Mukesh Patel', TRUE, NOW() - INTERVAL '1 day')
  RETURNING id INTO v_sale_3_id;

  INSERT INTO public.sale_items (sale_id, product_id, product_name, quantity, unit_price, unit_cost, line_total)
  VALUES
    (v_sale_3_id, v_shampoo_id, 'Shampoo', 2, 90.00, 70.00, 180.00),
    (v_sale_3_id, v_maggi_id, 'Maggi', 4, 15.00, 10.00, 60.00);

  -- Insert clearly labelled DEMO expenses
  INSERT INTO public.expenses (shop_id, title, category, amount, payment_method, notes, is_demo, created_at)
  VALUES
    (p_shop_id, '[DEMO] Auto delivery & transport', 'Transport', 120.00, 'Cash', 'Sample demo cartage expense', TRUE, NOW() - INTERVAL '4 hours'),
    (p_shop_id, '[DEMO] Paper carry bags', 'Packaging', 80.00, 'Cash', 'Sample demo packaging expense', TRUE, NOW() - INTERVAL '1 day');

  UPDATE public.shops
  SET
    demo_seeded_at = NOW(),
    demo_cleared_at = NULL
  WHERE id = p_shop_id;

  RETURN jsonb_build_object(
    'seeded', TRUE,
    'products_inserted', 5,
    'sales_inserted', 3,
    'expenses_inserted', 2
  );
END;
$$;

-- Safely remove all demo records for the authenticated user's shop.
CREATE OR REPLACE FUNCTION public.clear_demo_data_for_shop(p_shop_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_deleted_sales INTEGER := 0;
  v_deleted_expenses INTEGER := 0;
  v_deleted_products INTEGER := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required';
  END IF;

  PERFORM 1
  FROM public.shops
  WHERE id = p_shop_id AND owner_user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FORBIDDEN: Shop not found or access denied';
  END IF;

  DELETE FROM public.sales WHERE shop_id = p_shop_id AND is_demo = TRUE;
  GET DIAGNOSTICS v_deleted_sales = ROW_COUNT;

  DELETE FROM public.stock_movements WHERE shop_id = p_shop_id AND is_demo = TRUE;

  DELETE FROM public.expenses WHERE shop_id = p_shop_id AND is_demo = TRUE;
  GET DIAGNOSTICS v_deleted_expenses = ROW_COUNT;

  DELETE FROM public.products p
  WHERE p.shop_id = p_shop_id
    AND p.is_demo = TRUE
    AND NOT EXISTS (
      SELECT 1 FROM public.sale_items si WHERE si.product_id = p.id
    );
  GET DIAGNOSTICS v_deleted_products = ROW_COUNT;

  -- Preserve referential integrity if a demo product was already used in a real sale
  UPDATE public.products
  SET is_demo = FALSE
  WHERE shop_id = p_shop_id AND is_demo = TRUE;

  UPDATE public.shops
  SET demo_cleared_at = NOW()
  WHERE id = p_shop_id;

  RETURN jsonb_build_object(
    'cleared', TRUE,
    'deleted_sales', v_deleted_sales,
    'deleted_expenses', v_deleted_expenses,
    'deleted_products', v_deleted_products
  );
END;
$$;
