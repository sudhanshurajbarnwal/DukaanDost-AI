import { runAgentTurn } from '../services/agentService.js';
import { GeminiServiceError, getGeminiConfigStatus } from '../services/geminiService.js';
import { getDeterministicSalesSummary, listInventory } from '../services/inventoryService.js';
import { fetchShopSalesReport, SalesSummaryQuerySchema } from '../services/salesReportService.js';
import { validateChatPayload } from '../services/validationService.js';

export async function postChat(req, res) {
  const parsed = validateChatPayload(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid chat request payload',
      code: 'VALIDATION_ERROR',
    });
  }

  try {
    const result = await runAgentTurn({
      ...parsed.data,
      context: {
        userId: req.user.id,
        shop: req.shop,
        supabase: req.supabase,
      },
    });
    return res.json(result);
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      return res.status(error.statusCode).json({
        error: error.message,
        code: error.code,
        details: error.details || undefined,
      });
    }

    console.error('Assistant chat error:', error?.name || 'Error', error?.message || '');
    return res.status(500).json({
      error: 'Unexpected server error while processing assistant request.',
      code: 'INTERNAL_ERROR',
    });
  }
}

export async function getSalesSummary(req, res) {
  const parsed = SalesSummaryQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid sales summary query parameters',
      code: 'VALIDATION_ERROR',
    });
  }

  try {
    const report = await fetchShopSalesReport(req.supabase, req.shop.id, parsed.data);
    return res.json(report);
  } catch (error) {
    return res.status(500).json({
      error: error?.message || 'Failed to load sales summary from database.',
      code: 'SALES_SUMMARY_ERROR',
    });
  }
}

export function getInventory(_req, res) {
  const products = listInventory();
  const lowStockCount = products.filter((p) => p.isLowStock).length;
  return res.json({
    isDemoData: true,
    note: 'In-memory Phase 2 demo inventory.',
    count: products.length,
    lowStockCount,
    products,
  });
}

export function getSummary(_req, res) {
  return res.json(getDeterministicSalesSummary());
}

export function getStatus(_req, res) {
  const gemini = getGeminiConfigStatus();
  return res.json({
    status: 'ok',
    aiConfigured: gemini.configured,
    geminiConfigured: gemini.configured,
    model: gemini.model,
    provider: gemini.provider,
    dataSource: 'supabase',
  });
}
