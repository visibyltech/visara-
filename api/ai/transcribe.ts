export default async function handler(req:any,res:any) {
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Method not allowed.'});}
 const audioBase64=typeof req.body?.audioBase64==='string'?req.body.audioBase64:'';
 const mimeType=typeof req.body?.mimeType==='string'?req.body.mimeType:'audio/webm';
 if(!audioBase64)return res.status(400).json({error:'No voice recording was received.'});
 if(audioBase64.length>15000000)return res.status(413).json({error:'The recording is too large. Please record a shorter command.'});
 if(!/^(audio\/(webm|mp4|mpeg|mp3|wav|ogg|flac|m4a|aac)|video\/webm)(;.*)?$/i.test(mimeType))return res.status(400).json({error:'This recording format is not supported. Please try recording again.'});
 const apiKey=process.env.GEMINI_API_KEY;
 if(!apiKey)return res.status(503).json({error:'Gemini voice recognition is not configured on the server.'});
 try{
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-transcribe:generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},body:JSON.stringify({contents:[{parts:[{inlineData:{mimeType:mimeType.split(';')[0],data:audioBase64}},{text:'Transcribe the audio accurately in the language spoken. Preserve the speaker's words and return only the transcription, without explanations or quotation marks.'}]}],generationConfig:{responseMimeType:'text/plain'}})});
  const payload=await response.json() as any;
  if(!response.ok){console.error('Gemini transcription API error:',payload);return res.status(response.status>=500?502:response.status).json({error:payload?.error?.message||'Gemini could not transcribe this recording.'});}
  const transcript=payload?.candidates?.[0]?.content?.parts?.map((p:any)=>p.text||'').join('').trim()||'';
  if(!transcript)return res.status(422).json({error:'No clear speech was detected. Please try again.'});
  return res.status(200).json({transcript});
 }catch(error){console.error('VISARA transcription failed:',error);return res.status(502).json({error:error instanceof Error?error.message:'Voice transcription failed.'});}
}
