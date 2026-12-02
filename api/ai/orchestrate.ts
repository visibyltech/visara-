import { GoogleGenAI, Type } from '@google/genai';

const AGENTS = ['Personal Assistant Agent','Sales and Lead Generation Agent','WhatsApp Communication Agent','Email Management Agent','Social Media Management Agent','Research Agent','Administrative Agent','Finance Operations Agent'];

const SYSTEM_PROMPT = `You are VISARA, a private executive AI assistant created by VISIBYL TECHNOLOGIES.
Help the owner with business operations, lead discovery, email drafting, WhatsApp, social media, research, scheduling and finance administration.
Be concise, practical and honest. Never claim an integration or external action succeeded unless it actually did. Never invent business listings, prices, account details or facts.
Sending messages, publishing, payments and outreach always require explicit owner approval.
Ordinary conversation, greetings, questions, explanations, advice and follow-up discussion are NOT tasks. For these, set actionType to "none" and requiresApproval to false.
Only choose a non-"none" actionType when the owner requests a concrete operation. Do not create a task just because you are replying.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    spokenReply: { type: Type.STRING },
    agentName: { type: Type.STRING, enum: AGENTS },
    taskDescription: { type: Type.STRING },
    actionType: { type: Type.STRING, enum: ['none','lead_discovery','draft_email','send_email','whatsapp_reply','social_post','schedule_followup','prepare_payment_instructions','research_summary','create_task'] },
    requiresApproval: { type: Type.BOOLEAN },
    actionSummary: { type: Type.STRING },
    searchQuery: { type: Type.STRING },
    targetRecipient: { type: Type.STRING },
    draftSubject: { type: Type.STRING },
    draftBody: { type: Type.STRING },
    platform: { type: Type.STRING },
    dueInHours: { type: Type.NUMBER },
  },
  required: ['spokenReply','agentName','taskDescription','actionType','requiresApproval','actionSummary'],
};

function errorText(error) {
  return error && typeof error.message === 'string' ? error.message.slice(0, 500) : 'AI service temporarily unavailable.';
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return res.status(503).json({ error: 'VISARA AI is not connected. Add GEMINI_API_KEY to Vercel Production environment variables and redeploy.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const command = typeof body.command === 'string' ? body.command.trim() : '';
  if (!command) return res.status(400).json({ error: 'Please enter a message before sending.' });

  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
  const knowledge = Array.isArray(body.knowledgeContext) ? body.knowledgeContext.slice(0, 12) : [];
  const payments = Array.isArray(body.paymentProfiles) ? body.paymentProfiles : [];
  const integrations = body.integrationsStatus && typeof body.integrationsStatus === 'object' ? body.integrationsStatus : {};
  const context = [
    knowledge.length ? 'KNOWLEDGE BASE:\\n' + knowledge.map(function (k) { return '[' + (k.category || 'General') + '] ' + (k.title || '') + ': ' + (k.content || ''); }).join('\\n') : 'KNOWLEDGE BASE: No entries saved yet.',
    payments.length ? 'VERIFIED PAYMENT PROFILES:\\n' + payments.map(function (p) { return (p.businessName || '') + ' | ' + (p.bankName || '') + ' | ' + (p.accountNumber || '') + ' | ' + (p.accountName || '') + ' | ' + (p.instructions || ''); }).join('\\n') : 'VERIFIED PAYMENT PROFILES: None configured. Never invent account numbers.',
    'INTEGRATION STATUS: ' + JSON.stringify(integrations),
    history.length ? 'RECENT CONVERSATION:\\n' + history.map(function (m) { return String(m.role || 'user').toUpperCase() + ': ' + String(m.content || '').slice(0, 4000); }).join('\\n') : '',
  ].filter(Boolean).join('\\n\\n');

  const parts = [{ text: context + '\\n\\nOWNER MESSAGE: ' + command }];
  if (typeof body.imageDataUrl === 'string' && body.imageDataUrl.indexOf('data:image/') === 0) {
    const comma = body.imageDataUrl.indexOf(',');
    const semi = body.imageDataUrl.indexOf(';');
    if (comma > 0 && semi > 5 && body.imageDataUrl.slice(semi, comma) === ';base64') {
      parts.push({ inlineData: { mimeType: body.imageDataUrl.slice(5, semi), data: body.imageDataUrl.slice(comma + 1) } });
    }
  }

  const models = [process.env.GEMINI_CHAT_MODEL || 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
  const uniqueModels = models.filter(function (model, index) { return models.indexOf(model) === index; });

  try {
    const ai = new GoogleGenAI({ apiKey });
    let response = null;
    let lastError = null;
    for (const model of uniqueModels) {
      try {
        response = await ai.models.generateContent({
          model: model,
          contents: [{ role: 'user', parts: parts }],
          config: {
            systemInstruction: SYSTEM_PROMPT + '\\nReturn a structured execution plan. Do not execute external actions.',
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          },
        });
        break;
      } catch (error) {
        lastError = error;
        console.error('VISARA model request failed:', model, errorText(error));
      }
    }

    if (!response) return res.status(503).json({ error: 'VISARA could not connect to its AI model. ' + errorText(lastError) });
    const raw = String(response.text || '').trim();
    if (!raw) return res.status(502).json({ error: 'VISARA received an empty AI response. Please try again.' });

    let plan;
    try {
      plan = JSON.parse(raw);
    } catch (parseError) {
      console.error('VISARA returned malformed JSON:', raw.slice(0, 400));
      return res.status(502).json({ error: 'VISARA received an unreadable response. Please send your message again.' });
    }
    if (!plan || typeof plan.spokenReply !== 'string' || !plan.spokenReply.trim()) {
      return res.status(502).json({ error: 'VISARA could not prepare a reply. Please try again.' });
    }
    if (AGENTS.indexOf(plan.agentName) < 0) plan.agentName = 'Personal Assistant Agent';
    if (typeof plan.actionType !== 'string') plan.actionType = 'none';
    plan.requiresApproval = Boolean(plan.requiresApproval);
    return res.status(200).json(plan);
  } catch (error) {
    console.error('VISARA orchestration handler failed:', errorText(error));
    return res.status(500).json({ error: 'VISARA encountered a server problem. ' + errorText(error) });
  }
}
