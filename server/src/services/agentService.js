import crypto from 'node:crypto';
import { executeWhitelistedTool, GEMINI_TOOL_DECLARATIONS } from './businessTools.js';
import { createInteraction, getConfiguredModel } from './geminiService.js';

const MAX_TOOL_ROUNDS = 5;
const MAX_TOOL_CALLS_PER_TURN = 8;
const MAX_SESSIONS = 200;
const SESSION_TTL_MS = 60 * 60 * 1000;

// In-memory session store keyed by `${userId}:${conversationId}` -> previous Gemini interaction ID
const sessions = new Map();

const SYSTEM_INSTRUCTION = `You are DukaanDost AI (दुकानदोस्त AI), a practical, friendly Hindi-first AI business assistant for small Indian shopkeepers (Kirana & retail stores).

CRITICAL DATA & TOOL RULES:
1. You are connected to the shopkeeper's LIVE authenticated Supabase database. NEVER invent products, stock numbers, sales figures, customer counts, or profit totals.
2. For ANY question about sales, revenue, profit, orders/customers, top-selling products, payment breakdown (Cash/UPI/Udhaar), comparisons with previous period, or specific-amount sales (e.g. "Aaj ki total sale kitni hui?", "Is month kitna business hua?", "Kal kitni sale hui?", "Last 7 days ki sales?", "Is saal ki total sale?", "Sabse jyada kaunsa product bika?", "Kitna profit hua?", "Cash aur online sales kitni hui?", "Sales history dikhao", "Pichle mahine se sales kitni badhi?", "500 rupaye ki sale hui thi kya?"):
   - ALWAYS call get_sales_report with the appropriate period ("today", "yesterday", "7days", "month", "year", "all", or custom startDate/endDate) and optional paymentMethod or exactAmount.
   - Keep includeDemo=false unless the user explicitly asks to include demo/sample transactions.
   - Wait for the tool output and report ONLY the exact numbers returned by JavaScript/Supabase.
   - If totalSalesCount is 0, clearly state that no sales records were found for that period (if excludedDemoCount > 0, mention that sample DEMO records are excluded unless requested).
   - When the user asks to view/show sales history ("Sales dikhao", "Sales history batao", "Is month ki sales dikhao"), provide a concise summary and tell them they can click "View Sales Details" to open the filtered Sales page.
3. For inventory or reorder questions: call get_inventory or suggest_reorder.
4. For drafting a new sale or expense:
   - Call get_inventory first if unsure about products, then draft_sale or draft_expense.
   - Never invent products or guess missing quantities.
   - If quantity exceeds stock, reject and explain available stock clearly.
5. Reply in short, clear, friendly Hindi/Hinglish (matching the user's language) with ₹ currency formatting. Do not output raw JSON.`;

function pruneSessions() {
  const now = Date.now();
  for (const [key, session] of sessions.entries()) {
    if (now - session.updatedAt > SESSION_TTL_MS) {
      sessions.delete(key);
    }
  }
  while (sessions.size > MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
}

function getOrCreateConversationId(requestedId) {
  return requestedId?.trim() || `shop-session-${crypto.randomUUID().slice(0, 8)}`;
}

function extractTextFromInteraction(interaction) {
  if (interaction?.output_text && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }

  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  const textChunks = [];

  for (const step of steps) {
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block?.type === 'text' && block.text) {
          textChunks.push(block.text);
        }
      }
    } else if (step?.type === 'text' && step.text) {
      textChunks.push(step.text);
    }
  }

  return textChunks.join('\n').trim();
}

function extractFunctionCalls(interaction) {
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  return steps.filter((step) => step?.type === 'function_call');
}

export async function runAgentTurn({ message, conversationId, context }) {
  pruneSessions();
  const sessionId = getOrCreateConversationId(conversationId);
  const scopedKey = `${context?.userId || 'anon'}:${sessionId}`;
  const existingSession = sessions.get(scopedKey);
  const model = getConfiguredModel();

  let previousInteractionId = existingSession?.previousInteractionId || undefined;
  let currentInput = message;
  let rounds = 0;
  let totalToolCalls = 0;

  let latestProposal = null;
  let latestSalesReport = null;
  let detectedIntent = 'general';
  let requiredClarification = null;
  const toolActivity = [];

  let interaction = null;

  while (rounds < MAX_TOOL_ROUNDS) {
    rounds += 1;

    interaction = await createInteraction({
      model,
      input: currentInput,
      previousInteractionId,
      systemInstruction: SYSTEM_INSTRUCTION,
      tools: GEMINI_TOOL_DECLARATIONS,
    });

    previousInteractionId = interaction.id;

    const functionCalls = extractFunctionCalls(interaction);
    if (functionCalls.length === 0) {
      break;
    }

    if (totalToolCalls + functionCalls.length > MAX_TOOL_CALLS_PER_TURN) {
      toolActivity.push({
        tool: 'agent_guard',
        status: 'rejected',
        summary: `Tool call limit (${MAX_TOOL_CALLS_PER_TURN}) reached for this turn.`,
      });
      break;
    }

    const functionResults = [];

    for (const call of functionCalls) {
      totalToolCalls += 1;
      const execution = await executeWhitelistedTool(call.name, call.arguments, context);

      if (execution.meta?.intent) {
        detectedIntent = execution.meta.intent;
      }
      if (execution.meta?.proposal) {
        latestProposal = execution.meta.proposal;
      }
      if (execution.meta?.salesReport) {
        latestSalesReport = execution.meta.salesReport;
      }
      if (execution.meta?.clarification) {
        requiredClarification = execution.meta.clarification;
      }

      toolActivity.push({
        tool: call.name,
        status: execution.isError ? 'rejected' : 'ok',
        summary: execution.meta?.summary || call.name,
      });

      functionResults.push({
        type: 'function_result',
        call_id: call.id,
        name: call.name,
        is_error: Boolean(execution.isError),
        result: JSON.stringify(execution.result),
      });
    }

    currentInput = functionResults;
  }

  sessions.set(scopedKey, {
    previousInteractionId,
    updatedAt: Date.now(),
  });

  const assistantMessage =
    extractTextFromInteraction(interaction) ||
    'Maaf kijiye, main abhi iska clear jawab nahi bana paya. Kripya thoda aur saaf likhein.';

  if (!latestProposal && !latestSalesReport && detectedIntent === 'general' && assistantMessage.includes('?')) {
    detectedIntent = 'clarification';
    requiredClarification = requiredClarification || assistantMessage;
  }

  return {
    conversationId: sessionId,
    assistantMessage,
    intent: detectedIntent,
    proposal: latestProposal,
    salesReport: latestSalesReport,
    requiredClarification,
    toolActivity,
    model,
    provider: 'Google Gemini Interactions API',
  };
}
