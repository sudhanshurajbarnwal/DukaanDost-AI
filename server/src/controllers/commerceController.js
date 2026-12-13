import { resolvePeriodBounds, SalesSummaryQuerySchema } from '../services/salesReportService.js';
import {
  computeDashboardSummary,
  ExpenseCreateSchema,
  ProductCreateSchema,
  ProductUpdateSchema,
  SaleCreateSchema,
} from '../services/shopDataService.js';

export async function listProducts(req, res) {
  const { data, error } = await req.supabase
    .from('products')
    .select('*')
    .eq('shop_id', req.shop.id)
    .order('created_at', { ascending: false });

  if (error) {
    return res.status(500).json({
      error: error.message || 'Failed to load products.',
      code: 'PRODUCTS_FETCH_ERROR',
    });
  }

  return res.json({ products: data || [] });
}

export async function createProduct(req, res) {
  const parsed = ProductCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid product data',
      code: 'VALIDATION_ERROR',
    });
  }

  const p = parsed.data;
  const { data: product, error } = await req.supabase
    .from('products')
    .insert({
      shop_id: req.shop.id,
      name: p.name,
      category: p.category,
      sku: p.sku?.trim() || null,
      quantity: p.quantity,
      cost_price: p.costPrice,
      selling_price: p.sellingPrice,
      reorder_level: p.reorderLevel,
      unit: p.unit,
      is_demo: false,
    })
    .select('*')
    .single();

  if (error) {
    return res.status(400).json({
      error: error.message || 'Failed to create product.',
      code: 'PRODUCT_CREATE_ERROR',
    });
  }

  if (product.quantity > 0) {
    await req.supabase.from('stock_movements').insert({
      shop_id: req.shop.id,
      product_id: product.id,
      movement_type: 'initial',
      quantity: product.quantity,
      is_demo: false,
    });
  }

  return res.status(201).json({ product });
}

export async function updateProduct(req, res) {
  const productId = req.params.id;
  const parsed = ProductUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid product update payload',
      code: 'VALIDATION_ERROR',
    });
  }

  const { data: existing, error: fetchError } = await req.supabase
    .from('products')
    .select('*')
    .eq('id', productId)
    .eq('shop_id', req.shop.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return res.status(404).json({
      error: 'Product not found for this shop.',
      code: 'PRODUCT_NOT_FOUND',
    });
  }

  const updates = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.category !== undefined) updates.category = parsed.data.category;
  if (parsed.data.sku !== undefined) updates.sku = parsed.data.sku?.trim() || null;
  if (parsed.data.quantity !== undefined) updates.quantity = parsed.data.quantity;
  if (parsed.data.costPrice !== undefined) updates.cost_price = parsed.data.costPrice;
  if (parsed.data.sellingPrice !== undefined) updates.selling_price = parsed.data.sellingPrice;
  if (parsed.data.reorderLevel !== undefined) updates.reorder_level = parsed.data.reorderLevel;
  if (parsed.data.unit !== undefined) updates.unit = parsed.data.unit;

  const { data: updated, error: updateError } = await req.supabase
    .from('products')
    .update(updates)
    .eq('id', productId)
    .eq('shop_id', req.shop.id)
    .select('*')
    .single();

  if (updateError) {
    return res.status(400).json({
      error: updateError.message || 'Failed to update product.',
      code: 'PRODUCT_UPDATE_ERROR',
    });
  }

  if (updates.quantity !== undefined && updates.quantity !== existing.quantity) {
    const delta = updates.quantity - existing.quantity;
    await req.supabase.from('stock_movements').insert({
      shop_id: req.shop.id,
      product_id: updated.id,
      movement_type: delta > 0 ? 'restock' : 'adjustment',
      quantity: delta,
      is_demo: false,
    });
  }

  return res.json({ product: updated });
}

export async function deleteProduct(req, res) {
  const productId = req.params.id;
  const { data, error } = await req.supabase
    .from('products')
    .delete()
    .eq('id', productId)
    .eq('shop_id', req.shop.id)
    .select('id')
    .maybeSingle();

  if (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        error: 'Cannot delete a product that already appears in recorded sales.',
        code: 'PRODUCT_IN_USE',
      });
    }
    return res.status(400).json({
      error: error.message || 'Failed to delete product.',
      code: 'PRODUCT_DELETE_ERROR',
    });
  }

  if (!data) {
    return res.status(404).json({
      error: 'Product not found for this shop.',
      code: 'PRODUCT_NOT_FOUND',
    });
  }

  return res.json({ deleted: true, id: data.id });
}

export async function listSales(req, res) {
  let query = req.supabase
    .from('sales')
    .select('*, sale_items(*)')
    .eq('shop_id', req.shop.id)
    .order('created_at', { ascending: false });

  const hasFilterParams =
    req.query.period ||
    req.query.startDate ||
    req.query.endDate ||
    req.query.paymentMethod ||
    req.query.includeDemo !== undefined;

  if (hasFilterParams) {
    const parsed = SalesSummaryQuerySchema.safeParse({
      period: req.query.period || 'all',
      startDate: req.query.startDate || undefined,
      endDate: req.query.endDate || undefined,
      paymentMethod: req.query.paymentMethod || undefined,
      includeDemo: req.query.includeDemo === undefined ? true : req.query.includeDemo,
    });

    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid sales filter query',
        code: 'VALIDATION_ERROR',
      });
    }

    const { period, startDate, endDate, paymentMethod, includeDemo } = parsed.data;
    if (!includeDemo) {
      query = query.eq('is_demo', false);
    }
    if (paymentMethod) {
      query = query.eq('payment_method', paymentMethod);
    }
    if (period !== 'all' || startDate || endDate) {
      const bounds = resolvePeriodBounds({ period, startDate, endDate });
      if (bounds.startIso && bounds.endIso) {
        query = query.gte('created_at', bounds.startIso).lte('created_at', bounds.endIso);
      }
    }
  }

  const { data, error } = await query;

  if (error) {
    return res.status(500).json({
      error: error.message || 'Failed to load sales history.',
      code: 'SALES_FETCH_ERROR',
    });
  }

  return res.json({ sales: data || [] });
}

export async function createSale(req, res) {
  const parsed = SaleCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid sale payload',
      code: 'VALIDATION_ERROR',
    });
  }

  const { paymentMethod, customerName, idempotencyKey, items } = parsed.data;
  const rpcItems = items.map((item) => ({
    product_id: item.productId,
    quantity: item.quantity,
    ...(item.unitPrice !== undefined ? { unit_price: item.unitPrice } : {}),
  }));

  const { data, error } = await req.supabase.rpc('record_sale_atomic', {
    p_shop_id: req.shop.id,
    p_payment_method: paymentMethod,
    p_customer_name: customerName || null,
    p_idempotency_key: idempotencyKey || null,
    p_items: rpcItems,
  });

  if (error) {
    const msg = error.message || 'Failed to record sale';
    const statusCode =
      msg.includes('INSUFFICIENT_STOCK') ||
      msg.includes('INVALID_') ||
      msg.includes('PRODUCT_NOT_FOUND')
        ? 400
        : msg.includes('FORBIDDEN')
          ? 403
          : 500;

    return res.status(statusCode).json({
      error: msg,
      code: msg.split(':')[0] || 'SALE_CREATE_ERROR',
    });
  }

  return res.status(data?.duplicate ? 200 : 201).json({
    sale: data,
    duplicate: Boolean(data?.duplicate),
  });
}

export async function listExpenses(req, res) {
  const { data, error } = await req.supabase
    .from('expenses')
    .select('*')
    .eq('shop_id', req.shop.id)
    .order('created_at', { ascending: false });

  if (error) {
    return res.status(500).json({
      error: error.message || 'Failed to load expenses.',
      code: 'EXPENSES_FETCH_ERROR',
    });
  }

  return res.json({ expenses: data || [] });
}

export async function createExpense(req, res) {
  const parsed = ExpenseCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid expense payload',
      code: 'VALIDATION_ERROR',
    });
  }

  const e = parsed.data;
  const { data: expense, error } = await req.supabase
    .from('expenses')
    .insert({
      shop_id: req.shop.id,
      title: e.title,
      category: e.category,
      amount: e.amount,
      payment_method: e.paymentMethod,
      notes: e.notes?.trim() || null,
      is_demo: false,
    })
    .select('*')
    .single();

  if (error) {
    return res.status(400).json({
      error: error.message || 'Failed to record expense.',
      code: 'EXPENSE_CREATE_ERROR',
    });
  }

  return res.status(201).json({ expense });
}

export async function getDashboardSummary(req, res) {
  const [productsRes, salesRes, expensesRes] = await Promise.all([
    req.supabase.from('products').select('*').eq('shop_id', req.shop.id).order('name'),
    req.supabase
      .from('sales')
      .select('*, sale_items(*)')
      .eq('shop_id', req.shop.id)
      .order('created_at', { ascending: false }),
    req.supabase
      .from('expenses')
      .select('*')
      .eq('shop_id', req.shop.id)
      .order('created_at', { ascending: false }),
  ]);

  if (productsRes.error || salesRes.error || expensesRes.error) {
    return res.status(500).json({
      error: 'Failed to load dashboard summary.',
      code: 'DASHBOARD_SUMMARY_ERROR',
    });
  }

  const summary = computeDashboardSummary({
    products: productsRes.data || [],
    sales: salesRes.data || [],
    expenses: expensesRes.data || [],
  });

  return res.json({
    shop: req.shop,
    ...summary,
  });
}
