import { ShopOnboardingSchema } from '../services/shopDataService.js';

export async function getMyShop(req, res) {
  const [profileResult, shopResult] = await Promise.all([
    req.supabase.from('profiles').select('*').eq('id', req.user.id).maybeSingle(),
    req.supabase.from('shops').select('*').eq('owner_user_id', req.user.id).maybeSingle(),
  ]);

  if (profileResult.error || shopResult.error) {
    return res.status(500).json({
      error: 'Failed to load account profile and shop details.',
      code: 'SHOP_FETCH_ERROR',
    });
  }

  let demoCounts = { products: 0, sales: 0, expenses: 0 };
  if (shopResult.data) {
    const [pDemo, sDemo, eDemo] = await Promise.all([
      req.supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('shop_id', shopResult.data.id)
        .eq('is_demo', true),
      req.supabase
        .from('sales')
        .select('id', { count: 'exact', head: true })
        .eq('shop_id', shopResult.data.id)
        .eq('is_demo', true),
      req.supabase
        .from('expenses')
        .select('id', { count: 'exact', head: true })
        .eq('shop_id', shopResult.data.id)
        .eq('is_demo', true),
    ]);

    demoCounts = {
      products: pDemo.count || 0,
      sales: sDemo.count || 0,
      expenses: eDemo.count || 0,
    };
  }

  return res.json({
    user: {
      id: req.user.id,
      email: req.user.email,
    },
    profile: profileResult.data || null,
    shop: shopResult.data || null,
    demoStatus: {
      hasDemoData: demoCounts.products > 0 || demoCounts.sales > 0 || demoCounts.expenses > 0,
      counts: demoCounts,
    },
  });
}

export async function createOrCompleteShopOnboarding(req, res) {
  const parsed = ShopOnboardingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid shop onboarding data',
      code: 'VALIDATION_ERROR',
    });
  }

  const { ownerName, shopName, phone, businessType, address, gstNumber, seedDemo } = parsed.data;

  // Upsert profile owned by auth.uid()
  const { error: profileError } = await req.supabase.from('profiles').upsert(
    {
      id: req.user.id,
      full_name: ownerName,
      phone,
    },
    { onConflict: 'id' }
  );

  if (profileError) {
    return res.status(400).json({
      error: profileError.message || 'Failed to save owner profile.',
      code: 'PROFILE_UPSERT_ERROR',
    });
  }

  // Check if shop already exists (idempotent onboarding retry safety)
  const { data: existingShop, error: lookupError } = await req.supabase
    .from('shops')
    .select('*')
    .eq('owner_user_id', req.user.id)
    .maybeSingle();

  if (lookupError) {
    return res.status(500).json({
      error: 'Failed to check existing shop.',
      code: 'SHOP_LOOKUP_ERROR',
    });
  }

  let shop = existingShop;
  if (!shop) {
    const { data: insertedShop, error: insertError } = await req.supabase
      .from('shops')
      .insert({
        owner_user_id: req.user.id,
        shop_name: shopName,
        business_type: businessType,
        phone,
        address,
        gst_number: gstNumber?.trim() || null,
      })
      .select('*')
      .single();

    if (insertError) {
      return res.status(400).json({
        error: insertError.message || 'Failed to create shop.',
        code: 'SHOP_CREATE_ERROR',
      });
    }
    shop = insertedShop;
  }

  let seedResult = { seeded: false, reason: 'skipped_by_user' };
  if (seedDemo) {
    const { data: rpcData, error: rpcError } = await req.supabase.rpc('seed_demo_data_for_shop', {
      p_shop_id: shop.id,
      p_force_reset: false,
    });
    if (rpcError) {
      return res.status(500).json({
        error: rpcError.message || 'Shop created, but demo seeding failed.',
        code: 'DEMO_SEED_ERROR',
        shop,
      });
    }
    seedResult = rpcData;
  }

  return res.status(existingShop ? 200 : 201).json({
    shop,
    seedResult,
  });
}

export async function resetDemoData(req, res) {
  const { data, error } = await req.supabase.rpc('seed_demo_data_for_shop', {
    p_shop_id: req.shop.id,
    p_force_reset: true,
  });

  if (error) {
    return res.status(400).json({
      error: error.message || 'Failed to reset demo data.',
      code: 'DEMO_RESET_ERROR',
    });
  }

  return res.json({
    message: 'Demo data reset successfully.',
    result: data,
  });
}

export async function clearDemoData(req, res) {
  const { data, error } = await req.supabase.rpc('clear_demo_data_for_shop', {
    p_shop_id: req.shop.id,
  });

  if (error) {
    return res.status(400).json({
      error: error.message || 'Failed to clear demo data.',
      code: 'DEMO_CLEAR_ERROR',
    });
  }

  return res.json({
    message: 'Demo records cleared. Your shop is ready for real transactions.',
    result: data,
  });
}
