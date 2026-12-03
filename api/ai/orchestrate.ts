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

  const apiKey = process.env.OPENAI_API_KEY;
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
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    let upstream: Response;
    try {
      upstream = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-6-luna',
          instructions: SYSTEM_PROMPT + `
Return ONLY a valid JSON object with these fields:
spokenReply (string), agentName (one of: ${AGENTS.join(', ')}), taskDescription (string),
actionType (one of: none, lead_discovery, draft_email, send_email, whatsapp_reply, social_post, schedule_followup, prepare_payment_instructions, research_summary, create_task),
requiresApproval (boolean), actionSummary (string), searchQuery (string), targetRecipient (string),
draftSubject (string), draftBody (string), platform (string), dueInHours (number).
For ordinary questions use actionType "none" and requiresApproval false. Require approval for all external communication, publishing, campaigns and payment dispatch. Never claim an integration action happened unless the app actually executed it. Include every field; use empty strings or 0 when not applicable.`,
          input: [{ role: 'user', content }],
          text: { format: { type: 'json_object' } },
          max_output_tokens: 1200,
        }),
      });
    } finally {
      clearTimeout(timeout);
    }

    const payload = await upstream.json() as any;
    if (!upstream.ok) {
      console.error('VISARA OpenAI request failed:', upstream.status, payload?.error?.type || 'unknown');
      return res.status(upstream.status >= 500 ? 502 : upstream.status).json({ error: payload?.error?.message || 'OpenAI could not process this message.' });
    }
    // The REST Responses API returns generated text inside output[].content[].
    // output_text is an SDK convenience field and may not be present in raw REST JSON.
    const outputText = Array.isArray(payload.output)
      ? payload.output.flatMap((item: any) => Array.isArray(item.content) ? item.content : [])
          .filter((part: any) => part.type === 'output_text' && typeof part.text === 'string')
          .map((part: any) => part.text).join('')
      : '';
    const refusal = Array.isArray(payload.output)
      ? payload.output.flatMap((item: any) => Array.isArray(item.content) ? item.content : [])
          .find((part: any) => part.type === 'refusal')?.refusal
      : undefined;
    const raw = String(payload.output_text || outputText || '').trim();
    if (!raw) {
      console.error('VISARA OpenAI response contained no text:', JSON.stringify({
        status: payload.status,
        incomplete_details: payload.incomplete_details,
        output_types: Array.isArray(payload.output) ? payload.output.map((item: any) => item.type) : [],
        refusal: refusal || null,
      }));
      return res.status(502).json({ error: refusal || (payload.incomplete_details?.reason === 'max_output_tokens'
        ? 'The AI response was cut short. Please try again.'
        : 'OpenAI returned no readable text. Please try again.') });
    }
    const plan = JSON.parse(raw);
    if (!plan || typeof plan.spokenReply !== 'string' || !plan.spokenReply.trim()) {
      return res.status(502).json({ error: 'VISARA could not prepare a reply. Please try again.' });
    }
    if (!AGENTS.includes(plan.agentName)) plan.agentName = 'Personal Assistant Agent';
    const allowedActions = ['none','lead_discovery','draft_email','send_email','whatsapp_reply','social_post','schedule_followup','prepare_payment_instructions','research_summary','create_task'];
    if (!allowedActions.includes(plan.actionType)) plan.actionType = 'none';
    plan.requiresApproval = plan.requiresApproval === true;
    return res.status(200).json(plan);
  } catch (error) {
    console.error('VISARA OpenAI orchestration failed:', errorText(error));
    return res.status(error instanceof Error && error.name === 'AbortError' ? 504 : 502).json({
      error: error instanceof Error && error.name === 'AbortError' ? 'OpenAI took too long to respond. Please try again.' : errorText(error),
    });
  }
}
