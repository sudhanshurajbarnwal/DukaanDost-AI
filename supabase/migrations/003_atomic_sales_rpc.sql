-- ==========================================================
-- DukaanDost AI - Phase 3: Atomic Sales Transaction RPC
-- ==========================================================

CREATE OR REPLACE FUNCTION public.record_sale_atomic(
  p_shop_id UUID,
  p_payment_method TEXT DEFAULT 'Cash',
  p_customer_name TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_items JSONB DEFAULT '[]'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_existing_sale RECORD;
  v_sale_id UUID;
  v_item JSONB;
  v_product RECORD;
  v_product_id UUID;
  v_qty INTEGER;
  v_unit_price NUMERIC(12, 2);
  v_line_total NUMERIC(12, 2);
  v_line_cost NUMERIC(12, 2);
  v_total_amount NUMERIC(12, 2) := 0;
  v_total_cost NUMERIC(12, 2) := 0;
  v_gross_profit NUMERIC(12, 2) := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required';
  END IF;

  -- Verify shop ownership explicitly
  PERFORM 1
  FROM public.shops s
  WHERE s.id = p_shop_id AND s.owner_user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FORBIDDEN: Shop not found or access denied';
  END IF;

  IF p_payment_method NOT IN ('Cash', 'UPI', 'Udhaar') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_METHOD: Supported methods are Cash, UPI, Udhaar';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'INVALID_ITEMS: At least one sale item is required';
  END IF;

  -- Idempotency check to prevent duplicate submissions
  IF p_idempotency_key IS NOT NULL AND length(trim(p_idempotency_key)) > 0 THEN
    SELECT id, total_amount, total_cost, gross_profit, payment_method, created_at
    INTO v_existing_sale
    FROM public.sales
    WHERE shop_id = p_shop_id AND idempotency_key = trim(p_idempotency_key)
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'sale_id', v_existing_sale.id,
        'total_amount', v_existing_sale.total_amount,
        'total_cost', v_existing_sale.total_cost,
        'gross_profit', v_existing_sale.gross_profit,
        'payment_method', v_existing_sale.payment_method,
        'created_at', v_existing_sale.created_at,
        'duplicate', TRUE
      );
    END IF;
  END IF;

  -- Create initial sales header (updated with exact totals after processing line items)
  INSERT INTO public.sales (
    shop_id,
    total_amount,
    total_cost,
    gross_profit,
    payment_method,
    customer_name,
    idempotency_key,
    is_demo
  )
  VALUES (
    p_shop_id,
    0,
    0,
    0,
    p_payment_method,
    NULLIF(trim(COALESCE(p_customer_name, '')), ''),
    NULLIF(trim(COALESCE(p_idempotency_key, '')), ''),
    FALSE
  )
  RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_product_id := (v_item ->> 'product_id')::UUID;
    v_qty := (v_item ->> 'quantity')::INTEGER;

    IF v_product_id IS NULL OR v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'INVALID_QUANTITY: Product ID and positive integer quantity are required';
    END IF;

    -- Lock product row within shop to avoid race conditions
    SELECT id, name, quantity, cost_price, selling_price, unit
    INTO v_product
    FROM public.products
    WHERE id = v_product_id AND shop_id = p_shop_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'PRODUCT_NOT_FOUND: Product % does not belong to this shop', v_product_id;
    END IF;

    IF v_product.quantity < v_qty THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK: % has only % % available (requested %)',
        v_product.name, v_product.quantity, v_product.unit, v_qty;
    END IF;

    IF (v_item ? 'unit_price') AND (v_item ->> 'unit_price') IS NOT NULL THEN
      v_unit_price := ROUND(((v_item ->> 'unit_price')::NUMERIC), 2);
      IF v_unit_price < 0 THEN
        RAISE EXCEPTION 'INVALID_PRICE: Unit price cannot be negative';
      END IF;
    ELSE
      v_unit_price := v_product.selling_price;
    END IF;

    v_line_total := ROUND(v_qty * v_unit_price, 2);
    v_line_cost := ROUND(v_qty * v_product.cost_price, 2);

    INSERT INTO public.sale_items (
      sale_id,
      product_id,
      product_name,
      quantity,
      unit_price,
      unit_cost,
      line_total
    )
    VALUES (
      v_sale_id,
      v_product.id,
      v_product.name,
      v_qty,
      v_unit_price,
      v_product.cost_price,
      v_line_total
    );

    UPDATE public.products
    SET quantity = quantity - v_qty
    WHERE id = v_product.id AND shop_id = p_shop_id;

    INSERT INTO public.stock_movements (
      shop_id,
      product_id,
      movement_type,
      quantity,
      reference_id,
      is_demo
    )
    VALUES (
      p_shop_id,
      v_product.id,
      'sale',
      -v_qty,
      v_sale_id,
      FALSE
    );

    v_total_amount := v_total_amount + v_line_total;
    v_total_cost := v_total_cost + v_line_cost;
  END LOOP;

  v_gross_profit := v_total_amount - v_total_cost;

  UPDATE public.sales
  SET
    total_amount = v_total_amount,
    total_cost = v_total_cost,
    gross_profit = v_gross_profit
  WHERE id = v_sale_id;

  RETURN jsonb_build_object(
    'sale_id', v_sale_id,
    'total_amount', v_total_amount,
    'total_cost', v_total_cost,
    'gross_profit', v_gross_profit,
    'payment_method', p_payment_method,
    'duplicate', FALSE
  );
END;
$$;
