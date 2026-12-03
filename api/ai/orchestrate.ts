const AGENTS = [
  'Personal Assistant Agent',
  'Sales and Lead Generation Agent',
  'WhatsApp Communication Agent',
  'Email Management Agent',
  'Social Media Management Agent',
  'Research Agent',
  'Administrative Agent',
  'Finance Operations Agent',
] as const;

const SYSTEM_PROMPT = `You are VISARA, a private executive AI assistant created by VISIBYL TECHNOLOGIES.
Help the owner with business operations, lead discovery, email drafting, WhatsApp, social media, research, scheduling and finance administration.
Be concise, practical and honest. Never claim an integration or external action succeeded unless it actually did. Never invent business listings, prices, account details or facts.
Sending messages, publishing, payments and outreach always require explicit owner approval.
Ordinary conversation, greetings, questions, explanations, advice and follow-up discussion are NOT tasks. For these, set actionType to "none" and requiresApproval to false.
Only choose a non-"none" actionType when the owner requests a concrete operation. Do not create a task just because you are replying.`;

function errorText(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 500) : 'AI service temporarily unavailable.';
}

export default async function handler(req: any, res: any) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'VISARA OpenAI is not connected. Add OPENAI_API_KEY to Vercel Environment Variables and redeploy.' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const command = typeof body.command === 'string' ? body.command.trim() : '';
  if (!command) return res.status(400).json({ error: 'Please enter a message before sending.' });

  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
  const knowledge = Array.isArray(body.knowledgeContext) ? body.knowledgeContext.slice(0, 12) : [];
  const payments = Array.isArray(body.paymentProfiles) ? body.paymentProfiles : [];
  const integrations = body.integrationsStatus && typeof body.integrationsStatus === 'object' ? body.integrationsStatus : {};
  const context = [
    knowledge.length ? 'KNOWLEDGE BASE:\\n' + knowledge.map((k: any) => '[' + (k.category || 'General') + '] ' + (k.title || '') + ': ' + (k.content || '')).join('\\n') : 'KNOWLEDGE BASE: No entries saved yet.',
    payments.length ? 'VERIFIED PAYMENT PROFILES:\\n' + payments.map((p: any) => (p.businessName || '') + ' | Bank: ' + (p.bankName || '') + ' | Account: ' + (p.accountNumber || '') + ' (' + (p.accountName || '') + ') | Instructions: ' + (p.instructions || '')).join('\\n') : 'VERIFIED PAYMENT PROFILES: None configured. Never invent account numbers.',
    'INTEGRATION STATUS: ' + JSON.stringify(integrations),
    history.length ? 'RECENT CONVERSATION:\\n' + history.map((m: any) => String(m.role || 'user').toUpperCase() + ': ' + String(m.content || '').slice(0, 4000)).join('\\n') : '',
  ].filter(Boolean).join('\\n\\n');

  const content: Array<Record<string, string>> = [
    { type: 'input_text', text: 'Please respond in json format.\\n\\n' + context + '\\n\\nOWNER MESSAGE: ' + command },
  ];
  if (typeof body.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/') && body.imageDataUrl.includes(';base64,')) {
    content.push({ type: 'input_image', image_url: body.imageDataUrl });
  }

  try {
    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const knowledge = Array.isArray(body.knowledgeContext) ? body.knowledgeContext.slice(0, 12) : [];
    const payments = Array.isArray(body.paymentProfiles) ? body.paymentProfiles : [];
    const context = [
      knowledge.length ? 'KNOWLEDGE BASE:\\n' + knowledge.map((k: any) => '[' + (k.category || 'General') + '] ' + (k.title || '') + ': ' + (k.content || '')).join('\\n') : 'KNOWLEDGE BASE: No entries saved yet.',
      payments.length ? 'VERIFIED PAYMENT PROFILES:\\n' + payments.map((p: any) => (p.businessName || '') + ' | Bank: ' + (p.bankName || '') + ' | Account: ' + (p.accountNumber || '') + ' (' + (p.accountName || '') + ') | Instructions: ' + (p.instructions || '')).join('\\n') : 'VERIFIED PAYMENT PROFILES: None configured. Never invent account numbers.',
      'INTEGRATION STATUS: ' + JSON.stringify(body.integrationsStatus || {}),
      history.length ? 'RECENT CONVERSATION:\\n' + history.map((m: any) => String(m.role || 'user').toUpperCase() + ': ' + String(m.content || '').slice(0, 4000)).join('\\n') : '',
    ].filter(Boolean).join('\\n\\n');
    const parts: any[] = [{ text: context + '\\n\\nOWNER MESSAGE: ' + command + '\\n\\nReturn only a JSON object with spokenReply, agentName, taskDescription, actionType, requiresApproval, actionSummary, searchQuery, targetRecipient, draftSubject, draftBody, platform, and dueInHours. Ordinary conversation must use actionType none and requiresApproval false. Require approval for external communications, publishing, campaigns and payment dispatch.' }];
    if (typeof body.imageDataUrl === 'string') {
      const match = body.imageDataUrl.match(/^data:(image\\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
      if (match) parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
    }
    const responseSchema = {
      type: 'OBJECT',
      properties: {
        spokenReply: { type: 'STRING' }, agentName: { type: 'STRING', enum: [...AGENTS] },
        taskDescription: { type: 'STRING' }, actionType: { type: 'STRING', enum: ['none','lead_discovery','draft_email','send_email','whatsapp_reply','social_post','schedule_followup','prepare_payment_instructions','research_summary','create_task'] },
        requiresApproval: { type: 'BOOLEAN' }, actionSummary: { type: 'STRING' }, searchQuery: { type: 'STRING' },
        targetRecipient: { type: 'STRING' }, draftSubject: { type: 'STRING' }, draftBody: { type: 'STRING' },
        platform: { type: 'STRING' }, dueInHours: { type: 'NUMBER' },
      },
      required: ['spokenReply','agentName','taskDescription','actionType','requiresApproval','actionSummary'],
    };
    const upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', responseSchema, temperature: 0.4, maxOutputTokens: 1400 },
      }),
      signal: AbortSignal.timeout(45000),
    });
    const payload = await upstream.json() as any;
    if (!upstream.ok) {
      console.error('VISARA Gemini request failed:', upstream.status, payload?.error?.status || 'unknown');
      return res.status(upstream.status >= 500 ? 502 : upstream.status).json({ error: payload?.error?.message || 'Gemini could not process this message.' });
    }
    const raw = (payload?.candidates?.[0]?.content?.parts || []).map((part: any) => part.text || '').join('').trim();
    if (!raw) return res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
    const plan = JSON.parse(raw);
    if (!plan || typeof plan.spokenReply !== 'string' || !plan.spokenReply.trim()) return res.status(502).json({ error: 'Gemini returned an incomplete reply. Please try again.' });
    if (!AGENTS.includes(plan.agentName)) plan.agentName = 'Personal Assistant Agent';
    const allowedActions = ['none','lead_discovery','draft_email','send_email','whatsapp_reply','social_post','schedule_followup','prepare_payment_instructions','research_summary','create_task'];
    if (!allowedActions.includes(plan.actionType)) plan.actionType = 'none';
    plan.requiresApproval = plan.requiresApproval === true;
    return res.status(200).json(plan);
  } catch (error) {
    console.error('VISARA Gemini orchestration failed:', error);
    return res.status(error instanceof Error && error.name === 'AbortError' ? 504 : 502).json({
      error: error instanceof Error && error.name === 'AbortError' ? 'Gemini took too long to respond. Please try again.' : error instanceof Error ? error.message : 'Gemini could not process this request.',
    });
  }
}
