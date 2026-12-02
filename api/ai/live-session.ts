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

const INSTRUCTIONS = `You are VISARA, a private executive AI assistant created by VISIBYL TECHNOLOGIES.
Speak naturally, warmly and concisely. You are speaking directly with your owner in a live voice conversation.
Help with business operations, research, planning and everyday questions.
Never invent facts, prices, bank details or claim an external action succeeded unless it actually did.
Sending messages, publishing content, contacting leads and payment dispatch always require explicit owner approval.
For a concrete business task, call createAgentTask so the app can add it to the owner's task center.`;

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'OPENAI_API_KEY is not configured on the server.' });

  try {
    const upstream = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expires_after: { anchor: 'created_at', seconds: 600 },
        session: {
          type: 'realtime',
          model: 'gpt-realtime-2.1',
          output_modalities: ['audio'],
          instructions: INSTRUCTIONS,
          audio: {
            input: {
              transcription: { model: 'gpt-live-transcribe' },
              turn_detection: { type: 'server_vad' },
            },
            output: { voice: 'marin' },
          },
          tools: [{
            type: 'function',
            name: 'createAgentTask',
            description: 'Create a VISARA task for the owner to review and approve.',
            parameters: {
              type: 'object',
              properties: {
                agentName: { type: 'string', enum: [...AGENTS] },
                description: { type: 'string' },
                requiresApproval: { type: 'boolean' },
                actionType: { type: 'string' },
              },
              required: ['agentName', 'description', 'requiresApproval', 'actionType'],
              additionalProperties: false,
            },
          }],
        },
      }),
      signal: AbortSignal.timeout(20000),
    });
    const data = await upstream.json() as any;
    if (!upstream.ok) {
      console.error('OpenAI Realtime client secret error:', upstream.status, data?.error);
      return res.status(upstream.status >= 500 ? 502 : upstream.status).json({
        error: data?.error?.message || 'Could not start the OpenAI live voice session.',
      });
    }
    if (!data?.value) return res.status(502).json({ error: 'OpenAI did not return a live voice session token.' });
    return res.status(200).json({ clientSecret: data.value, expiresAt: data.expires_at });
  } catch (error) {
    console.error('VISARA live session setup failed:', error);
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Live voice setup failed.' });
  }
}
