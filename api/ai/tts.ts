function pcmToWav(pcm: Buffer, sampleRate = 24000): Buffer {
 const h=Buffer.alloc(44); h.write('RIFF',0); h.writeUInt32LE(36+pcm.length,4); h.write('WAVE',8); h.write('fmt ',12); h.writeUInt32LE(16,16); h.writeUInt16LE(1,20); h.writeUInt16LE(1,22); h.writeUInt32LE(sampleRate,24); h.writeUInt32LE(sampleRate*2,28); h.writeUInt16LE(2,32); h.writeUInt16LE(16,34); h.write('data',36); h.writeUInt32LE(pcm.length,40); return Buffer.concat([h,pcm]);
}
export default async function handler(req:any,res:any) {
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Method not allowed.'});}
 const text=typeof req.body?.text==='string'?req.body.text.trim().slice(0,5000):'';
 if(!text)return res.status(400).json({error:'There is no response text to speak.'});
 const apiKey=process.env.GEMINI_API_KEY;
 if(!apiKey)return res.status(503).json({error:'Gemini voice is not configured on the server.'});
 try {
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},body:JSON.stringify({contents:[{parts:[{text:`Read the following text naturally and warmly in a friendly female voice. Speak the text exactly as written: ${text}`}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:'Kore'}}}}})});
  const payload=await response.json() as any;
  if(!response.ok){console.error('Gemini TTS API error:',payload);return res.status(response.status>=500?502:response.status).json({error:payload?.error?.message||'Gemini could not generate the voice response.'});}
  const part=payload?.candidates?.[0]?.content?.parts?.find((item:any)=>item.inlineData?.data);
  if(!part?.inlineData?.data)throw new Error('Gemini returned no audio data.');
  const mime=String(part.inlineData.mimeType||'audio/L16;rate=24000'); const rate=Number(mime.match(/rate=(\d+)/)?.[1]||24000);
  const audio=Buffer.from(part.inlineData.data,'base64'); const wav=mime.includes('wav')?audio:pcmToWav(audio,rate);
  return res.status(200).json({audioBase64:wav.toString('base64'),voice:'Kore'});
 } catch(error){console.error('VISARA TTS failed:',error);return res.status(502).json({error:error instanceof Error?error.message:'Gemini voice generation failed.'});}
}
