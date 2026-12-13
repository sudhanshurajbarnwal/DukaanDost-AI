import { createSupabaseClientForToken, verifySupabaseUser } from '../config/supabase.js';

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Authentication required. Please log in.',
      code: 'UNAUTHORIZED',
    });
  }

  const accessToken = authHeader.slice('Bearer '.length).trim();
  if (!accessToken) {
    return res.status(401).json({
      error: 'Authentication token is missing.',
      code: 'UNAUTHORIZED',
    });
  }

  const { user, error } = await verifySupabaseUser(accessToken);
  if (error || !user) {
    return res.status(error?.status || 401).json({
      error: error?.message || 'Invalid or expired session token.',
      code: error?.code || 'INVALID_TOKEN',
    });
  }

  req.user = user;
  req.accessToken = accessToken;
  req.supabase = createSupabaseClientForToken(accessToken);
  return next();
}

export async function resolveOwnedShop(req, res, next) {
  const { data: shop, error } = await req.supabase
    .from('shops')
    .select('*')
    .eq('owner_user_id', req.user.id)
    .maybeSingle();

  if (error) {
    return res.status(500).json({
      error: 'Failed to load shop profile.',
      code: 'SHOP_LOOKUP_ERROR',
    });
  }

  if (!shop) {
    return res.status(404).json({
      error: 'Shop onboarding is not completed yet.',
      code: 'SHOP_NOT_FOUND',
    });
  }

  req.shop = shop;
  return next();
}
