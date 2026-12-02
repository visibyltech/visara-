import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  Pencil,
  Trash2,
  ThumbsUp,
  ThumbsDown,
  Check,
  Bot,
  Loader2,
  Search,
  Paperclip,
  X,
} from 'lucide-react';
import {
  playVisaraTts,
  stopSpokenAudio,
  transcribeAudioBlob,
} from '../../services/voiceEngine';
import {
  VISARA_AGENT_NAMES,
  type AssistantMessageDoc,
  type TaskDoc,
} from '../../types/visara';

interface AssistantScreenProps {
  chatSessions:Array<{id:string;title:string}>;activeChatId:string;responseRatings:Record<string,'positive'|'negative'>;onNewChat:()=>void;onSelectChat:(id:string)=>void;
  messages: AssistantMessageDoc[];
  tasks: TaskDoc[];
  isBusy: boolean;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  onSendInstruction: (
    text: string,
    mode: 'voice' | 'text' | 'live',
    historyOverride?: AssistantMessageDoc[],
    imageDataUrl?: string
  ) => Promise<void>;
  onEditMessage: (messageId: string, revisedText: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onRateResponse: (messageId: string, rating: 'positive' | 'negative') => Promise<void>;
  onCreateLiveTask: (args: {
    agentName: string;
    description: string;
    requiresApproval: boolean;
    actionType: string;
  }) => Promise<void>;
  onApproveTask: (task: TaskDoc) => Promise<void>;
  onCancelTask: (task: TaskDoc) => Promise<void>;
}

async function compressChatImage(file:File):Promise<string>{if(file.size>15*1024*1024)throw new Error('Please choose an image smaller than 15 MB.');const source=await new Promise<HTMLImageElement>((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img);};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('This image could not be opened.'));};img.src=url;});const scale=Math.min(1,1280/Math.max(source.naturalWidth,source.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(source.naturalWidth*scale));canvas.height=Math.max(1,Math.round(source.naturalHeight*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image preparation is not supported.');ctx.drawImage(source,0,0,canvas.width,canvas.height);for(const q of [0.72,0.58,0.45,0.34]){const data=canvas.toDataURL('image/jpeg',q);if(data.length<620000)return data;}throw new Error('This image is too large to attach. Please choose a smaller image.');}

export const AssistantScreen: React.FC<AssistantScreenProps> = ({
  messages, chatSessions, activeChatId, responseRatings, onNewChat, onSelectChat,
  tasks,
  isBusy,
  autoSpeak,
  onToggleAutoSpeak,
  onSendInstruction,
  onEditMessage,
  onDeleteMessage,
  onRateResponse,
  onCreateLiveTask,
  onApproveTask,
  onCancelTask,
}) => {
  const [textInput, setTextInput] = useState('');
  const [chatSearch,setChatSearch]=useState('');
  const [selectedImage,setSelectedImage]=useState<{dataUrl:string;name:string}|null>(null);
  const [isPreparingImage,setIsPreparingImage]=useState(false);
  const textAreaRef=useRef<HTMLTextAreaElement|null>(null);
  const imageInputRef=useRef<HTMLInputElement|null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [busyMessageId, setBusyMessageId] = useState<string | null>(null);
  const [ratedMessages, setRatedMessages] = useState<Record<string, 'positive' | 'negative'>>({});

  // Gemini Live Session State

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, liveTranscriptOut]);

  useEffect(() => {
    return () => {
      stopSpokenAudio();
    };
  }, []);

  const startVoiceRecording = async () => {
    setVoiceError(null);
    stopSpokenAudio();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 400) {
          setRecordingStatus(null);
          return;
        }
        setRecordingStatus('Transcribing voice with Gemini...');
        try {
          const transcript = await transcribeAudioBlob(blob);
          setRecordingStatus(null);
          if (transcript) {
            await onSendInstruction(transcript, 'voice');
          } else {
            setVoiceError('Could not detect speech. Please try again or type your command.');
          }
        } catch (err) {
          setRecordingStatus(null);
          setVoiceError(err instanceof Error ? err.message : 'Transcription error.');
        }
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordingStatus('Microphone Active — Listening...');
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : 'Microphone permission denied or unavailable.'
      );
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val=textInput.trim();if((!val&&!selectedImage)||isBusy||isPreparingImage)return;const prompt=val||'Please examine this image and describe what you can see.';const imageDataUrl=selectedImage?.dataUrl;setTextInput('');setSelectedImage(null);if(textAreaRef.current)textAreaRef.current.style.height='auto';await onSendInstruction(prompt,'text',undefined,imageDataUrl);
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-4">
      {/* Left/Main Column: Voice Studio + Conversation History */}
      <div className="space-y-4">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-3 space-y-3">
          <div className="flex items-center justify-between"><strong className="text-sm">Your chats</strong><div className="flex items-center gap-2"><button onClick={onToggleAutoSpeak} className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">{autoSpeak?"Voice on":"Voice off"}</button><button onClick={onNewChat} className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white">+ New chat</button></div></div>
          <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"/><input value={chatSearch} onChange={e=>setChatSearch(e.target.value)} placeholder="Search previous chats…" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] py-2.5 pl-9 pr-3 text-sm"/></div>
          <div className="flex gap-2 overflow-x-auto">{chatSessions.filter(c=>c.title.toLowerCase().includes(chatSearch.toLowerCase())).map(c=><button key={c.id} onClick={()=>onSelectChat(c.id)} className={'shrink-0 max-w-[220px] truncate rounded-full border px-3 py-2 text-xs '+(activeChatId===c.id?'border-blue-500 bg-blue-50 text-blue-700':'border-slate-200 dark:border-slate-700 text-slate-600')}>{c.title}</button>)}</div>
        </section>
        {/* Conversation History */}
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] flex flex-col h-[min(68vh,720px)] min-h-[420px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-2 text-sm text-slate-500 dark:text-slate-400">
                <Bot className="w-8 h-8 text-blue-600 dark:text-sky-400" />
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  VISARA Conversation History
                </p>
                <p className="max-w-sm text-xs">
                  Try saying or typing: &ldquo;Visara, find 15 electronics businesses in Lagos&rdquo; or &ldquo;Visara, prepare my tasks for tomorrow.&rdquo;
                </p>
              </div>
            ) : (
              [...messages]
                .reverse()
                .map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.role === 'owner' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-1.5 ${
                        m.role === 'owner'
                          ? 'bg-[#0B1B3A] dark:bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-[#071124] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-[11px] opacity-75">
                        <span>{m.role === 'owner' ? 'Boss' : 'VISARA'}</span>
                        {m.agentUsed && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{m.agentUsed}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{m.inputMode}</span>
                      </div>
                      {m.attachmentDataUrl&&<img src={m.attachmentDataUrl} alt="Attached image" className="mb-2 max-h-72 max-w-full rounded-xl object-contain"/>}<p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                      {editingMessageId === m.id ? (
                        <div className="pt-2 space-y-2">
                          <textarea value={editDraft} onChange={(event) => setEditDraft(event.target.value)} rows={3}
                            className="w-full min-w-[220px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#071124] p-3 text-sm text-slate-900 dark:text-white" />
                          <div className="flex gap-2">
                            <button disabled={!editDraft.trim() || busyMessageId === m.id}
                              onClick={async () => { setBusyMessageId(m.id); try { await onEditMessage(m.id, editDraft); setEditingMessageId(null); setEditDraft(''); } catch (error) { setVoiceError(error instanceof Error ? error.message : 'Could not edit this message.'); } finally { setBusyMessageId(null); } }}
                              className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 inline-flex items-center gap-1"><Check className="h-3.5 w-3.5" /> Save & resend</button>
                            <button onClick={() => { setEditingMessageId(null); setEditDraft(''); }} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          {m.role === 'owner' ? (
                            <>
                              <button onClick={() => { setEditingMessageId(m.id); setEditDraft(m.content); }} className="text-[11px] text-blue-600 dark:text-sky-400 inline-flex items-center gap-1"><Pencil className="h-3 w-3" /> Edit</button>
                              <button disabled={busyMessageId === m.id} onClick={async () => { setBusyMessageId(m.id); try { await onDeleteMessage(m.id); } catch (error) { setVoiceError(error instanceof Error ? error.message : 'Could not delete this message.'); } finally { setBusyMessageId(null); } }} className="text-[11px] text-rose-600 inline-flex items-center gap-1 disabled:opacity-50"><Trash2 className="h-3 w-3" /> Delete</button>
                            </>
                          ) : (
                            <>
                              <button disabled={busyMessageId === m.id} onClick={async () => { setBusyMessageId(m.id); setVoiceError(null); try { await playVisaraTts(m.content); } catch (error) { setVoiceError(error instanceof Error ? error.message : 'Voice playback failed.'); } finally { setBusyMessageId(null); } }} className="text-[11px] text-blue-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 disabled:opacity-50">
                                <Volume2 className="w-3 h-3" /><span>{busyMessageId === m.id ? 'Preparing voice…' : 'Play Voice'}</span>
                              </button>
                              {(responseRatings[m.id]||ratedMessages[m.id])?<span className="text-[11px]">{(responseRatings[m.id]||ratedMessages[m.id])==='positive'?'✓ Helpful':'✕ Not helpful'}</span>:<><button onClick={async()=>{setRatedMessages(p=>({...p,[m.id]:'positive'}));await onRateResponse(m.id,'positive');}} className="text-[11px] inline-flex items-center gap-1 text-slate-500"><ThumbsUp className="h-3.5 w-3.5"/> Helpful</button><button onClick={async()=>{setRatedMessages(p=>({...p,[m.id]:'negative'}));await onRateResponse(m.id,'negative');}} className="text-[11px] inline-flex items-center gap-1 text-slate-500"><ThumbsDown className="h-3.5 w-3.5"/> Not helpful</button></>}
                              <button disabled={busyMessageId === m.id} onClick={async () => { setBusyMessageId(m.id); try { await onDeleteMessage(m.id); } catch (error) { setVoiceError(error instanceof Error ? error.message : 'Could not delete this message.'); } finally { setBusyMessageId(null); } }} className="text-[11px] text-rose-600 inline-flex items-center gap-1 disabled:opacity-50"><Trash2 className="h-3 w-3" /> Delete</button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))
            )}
            {isBusy && (
              <div className="flex items-center gap-2 text-xs text-blue-600 dark:text-sky-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>VISARA Orchestrator is analyzing and routing your instruction...</span>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          <form onSubmit={handleTextSubmit} className="border-t border-slate-100 dark:border-slate-800 p-3">
            {selectedImage&&<div className="mb-2 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] p-2"><img src={selectedImage.dataUrl} alt="Image attachment preview" className="h-14 w-14 rounded-lg object-cover"/><span className="max-w-[180px] truncate text-xs text-slate-600 dark:text-slate-300">{selectedImage.name}</span><button type="button" onClick={()=>setSelectedImage(null)} aria-label="Remove image" className="rounded-full p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"><X className="h-4 w-4"/></button></div>}
            <div className="flex items-end gap-2 rounded-[26px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071124] px-2.5 py-2 shadow-sm focus-within:border-blue-500">
              <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;if(!file.type.startsWith('image/')){setVoiceError('Please choose an image file.');return;}setIsPreparingImage(true);setVoiceError(null);try{setSelectedImage({dataUrl:await compressChatImage(file),name:file.name});}catch(error){setVoiceError(error instanceof Error?error.message:'Could not prepare this image.');}finally{setIsPreparingImage(false);}}}/>
              <button type="button" onClick={()=>imageInputRef.current?.click()} disabled={isBusy||isPreparingImage} aria-label="Attach image" className="mb-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"><Paperclip className="h-5 w-5"/></button>
              <textarea ref={textAreaRef} rows={1} value={textInput} onChange={event=>{setTextInput(event.target.value);const el=textAreaRef.current;if(el){el.style.height='auto';el.style.height=Math.min(el.scrollHeight,192)+'px';}}} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();event.currentTarget.form?.requestSubmit();}}} placeholder="Message VISARA…" className="max-h-48 min-h-[42px] flex-1 resize-none overflow-y-auto border-0 bg-transparent px-1 py-2 text-[15px] leading-6 text-slate-900 outline-none placeholder:text-slate-400 focus:ring-0 dark:text-white"/>
              <button type="button" onClick={isRecording?stopVoiceRecording:startVoiceRecording} disabled={isBusy||isPreparingImage} aria-label={isRecording?'Stop voice recording':'Dictate message'} className={'mb-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40 '+(isRecording?'bg-rose-100 text-rose-600 dark:bg-rose-950':'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800')}>{isRecording?<MicOff className="h-5 w-5"/>:<Mic className="h-5 w-5"/>}</button>
              <button type="submit" disabled={isBusy||isPreparingImage||(!textInput.trim()&&!selectedImage)} aria-label="Send message" className="mb-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40"><Send className="h-4 w-4"/></button>
            </div>
            {(recordingStatus||isPreparingImage)&&<p className="px-3 pt-2 text-xs text-slate-500 dark:text-slate-400">{recordingStatus||'Preparing image…'}</p>}
          </form>
        </section>
      </div>

    </div>
  );
};
