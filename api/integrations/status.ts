export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  const geminiReady = Boolean(process.env.GEMINI_API_KEY);
  const placesReady = Boolean(process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY);
  const whatsappReady = Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
  const metaReady = Boolean(process.env.META_PAGE_ACCESS_TOKEN && (process.env.META_PAGE_ID || process.env.META_IG_USER_ID));
  return res.status(200).json({
    gemini: {
      connected: geminiReady,
      label: geminiReady ? 'Google Gemini API configured' : 'GEMINI_API_KEY required',
    },
    googlePlaces: {
      connected: placesReady,
      label: placesReady ? 'Places API (New) Ready' : 'Not Configured',
    },
    whatsappCloud: {
      connected: whatsappReady,
      label: whatsappReady ? 'WhatsApp Cloud API Ready' : 'Credentials Not Configured',
    },
    metaGraph: {
      connected: metaReady,
      label: metaReady ? 'Meta Graph API Ready' : 'Credentials Not Configured',
    },
    ownerAllowlist: process.env.OWNER_EMAIL || null,
  });
}
