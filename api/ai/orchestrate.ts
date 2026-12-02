import { GoogleGenAI, Type } from '@google/genai';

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
Be concise, practical and honest. Never claim an integration or external action succeeded unless it actually did.
Never invent business listings, prices, account details or facts. Sending messages, publishing, payments and outreach always require explicit owner approval.
IMPORTANT TASK CLASSIFICATION: Ordinary conversation, greetings, questions, explanations, advice, and simple follow-up discussion are NOT tasks. For these, set actionType to "none" and requiresApproval to false. Only choose a non-"none" actionType when the owner has requested a concrete piece of work or operation that should appear in the Tasks area. Do not create a task just because you are replying.
Choose the most relevant specialist agent from the supplied list.`;

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return res.status(503).json({ error: 'Gemini is not configured on the production server. Check GEMINI_API_KEY in Vercel Production and redeploy.' });
  }

  const command = typeof req.body?.command === 'string' ? req.body.command.trim() : '';
  if (!command) return res.status(400).json({ error: 'Please enter an instruction for VISARA.' });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    const knowledge = Array.isArray(req.body?.knowledgeContext) ? req.body.knowledgeContext.slice(0, 12) : [];
    const payments = Array.isArray(req.body?.paymentProfiles) ? req.body.paymentProfiles : [];
    const context = [
      knowledge.length ? 'KNOWLEDGE BASE:\\n' + knowledge.map((k: any) => `[${k.category || 'General'}] ${k.title || ''}: ${k.content || ''}`).join('\\n') : '',
      payments.length ? 'VERIFIED PAYMENT PROFILES:\\n' + payments.map((p: any) => `${p.businessName} | ${p.bankName} | ${p.accountNumber} | ${p.accountName} | ${p.instructions}`).join('\\n') : '',
      history.length ? 'RECENT CONVERSATION:\\n' + history.map((m: any) => `${String(m.role || '').toUpperCase()}: ${String(m.content || '')}`).join('\\n') : '',
      req.body?.integrationsStatus ? 'INTEGRATION STATUS: ' + JSON.stringify(req.body.integrationsStatus) : '',
    ].filter(Boolean).join('\\n\\n');

    const generate = (model: string) => ai.models.generateContent({
      model,
      contents: [{
        role: 'user',
        parts: [
          { text: `${context}\\n\\nOWNER INSTRUCTION: "${command}"` },
          ...(typeof req.body?.imageDataUrl === 'string' && /^data:image\\/(jpeg|png|webp|gif);base64,/.test(req.body.imageDataUrl)
            ? [{ inlineData: { mimeType: req.body.imageDataUrl.slice(5, req.body.imageDataUrl.indexOf(';')), data: req.body.imageDataUrl.slice(req.body.imageDataUrl.indexOf(',') + 1) } }]
            : []),
        ],
      }],
      config: {
        systemInstruction: SYSTEM_PROMPT + '\\nReturn a structured execution plan. Do not execute external actions.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            spokenReply: { type: Type.STRING },
            agentName: { type: Type.STRING, enum: [...AGENTS] },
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
        },
      },
    
    });
    let response;
    try {
      response = await generate('gemini-4-hydrogen');
    } catch (primaryError: any) {
      const status = Number(primaryError?.status || primaryError?.code || primaryError?.error?.code);
      if (![429, 500, 502, 503, 504].includes(status)) throw primaryError;
      console.warn('VISARA primary Gemini model unavailable; retrying with stable Flash fallback.', { status });
      try {
        response = await generate('gemini-3.8-flash');
      } catch (fallbackError) {
        const fallbackStatus = Number((fallbackError as any)?.status || (fallbackError as any)?.code);
        if (![429, 500, 502, 503, 504].includes(fallbackStatus)) throw fallbackError;
        try {
          response = await generate('gemini-3.5-flash-lite');
        } catch (lastError) {
          console.error('VISARA Gemini models unavailable.', { primaryStatus: status, fallbackStatus, lastStatus: (lastError as any)?.status });
          return res.status(503).json({ error: "VISARA's AI service is temporarily busy. Please try again in a moment. Your message has not been lost." });
        }
      }
    }

    const raw = (response.text || '').trim();
    if (!raw) throw new Error('Gemini returned an empty response. Please try again.');
    const plan = JSON.parse(raw);
    return res.status(200).json(plan);
  } catch (error: any) {
    console.error('VISARA orchestrate failed:', error);
    const status = Number(error?.status || error?.code || error?.error?.code);
    if ([429, 500, 502, 503, 504].includes(status)) return res.status(503).json({ error: "VISARA's AI service is temporarily busy. Please try again in a moment. Your message has not been lost." });
    return res.status(502).json({ error: 'VISARA could not process that message just now. Please try again.' });
  }
}
