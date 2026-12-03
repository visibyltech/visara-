export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  return res.status(503).json({
    error: 'Continuous hands-free voice is being moved to the free Gemini service. For now, use the microphone button to speak to VISARA; replies can be read aloud using your phone speech engine.',
  });
}
