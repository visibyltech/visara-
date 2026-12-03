import React, { useEffect, useRef, useState } from 'react';
import {
  Check, Copy, Loader2, Menu, MessageSquarePlus, Mic, MicOff,
  Paperclip, Pencil, Plus, RefreshCw, Search, Send, Sparkles, ThumbsDown,
  ThumbsUp, Trash2, Volume2, X, Headphones, PhoneOff,
} from 'lucide-react';
import { playVisaraTts, stopSpokenAudio, transcribeAudioBlob, OpenAILiveSessionClient } from '../../services/voiceEngine';
import { type AssistantMessageDoc, type TaskDoc } from '../../types/visara';

interface AssistantScreenProps {
  theme: 'light' | 'dark';
  chatSessions: Array<{ id: string; title: string }>;
  activeChatId: string;
  responseRatings: Record<string, 'positive' | 'negative'>;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  messages: AssistantMessageDoc[];
  tasks: TaskDoc[];
  isBusy: boolean;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  onSendInstruction: (text: string, mode: 'voice' | 'text' | 'live', historyOverride?: AssistantMessageDoc[], imageDataUrl?: string) => Promise<void>;
  onEditMessage: (messageId: string, revisedText: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onRateResponse: (messageId: string, rating: 'positive' | 'negative') => Promise<void>;
  onRetryResponse: (messageId: string) => Promise<void>;
  onCreateLiveTask: (args: { agentName: string; description: string; requiresApproval: boolean; actionType: string }) => Promise<void>;
  onApproveTask: (task: TaskDoc) => Promise<void>;
  onCancelTask: (task: TaskDoc) => Promise<void>;
}

async function compressChatImage(file: File): Promise<string> {
  if (file.size > 15 * 1024 * 1024) throw new Error('Please choose an image smaller than 15 MB.');
  const source = await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image could not be opened.')); };
    img.src = url;
  });
  const scale = Math.min(1, 1280 / Math.max(source.naturalWidth, source.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image preparation is not supported.');
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.72, 0.58, 0.45, 0.34]) {
    const data = canvas.toDataURL('image/jpeg', quality);
    if (data.length < 620000) return data;
  }
  throw new Error('This image is too large to attach. Please choose a smaller image.');
}

function formatMessageTimestamp(value: unknown): string {
  if (!value) return '';
  const candidate = value as { toMillis?: () => number; seconds?: number };
  const milliseconds = typeof candidate.toMillis === 'function'
    ? candidate.toMillis()
    : typeof candidate.seconds === 'number'
      ? candidate.seconds * 1000
      : new Date(value as string | number | Date).getTime();
  if (!Number.isFinite(milliseconds)) return '';
  const date = new Date(milliseconds);
  return `${date.toLocaleDateString([], { day: 'numeric', month: 'short' })} · ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
}

export const AssistantScreen: React.FC<AssistantScreenProps> = ({
  theme, messages, chatSessions, activeChatId, responseRatings, onNewChat, onSelectChat,
  isBusy, autoSpeak, onToggleAutoSpeak, onSendInstruction, onEditMessage,
  onDeleteMessage, onRateResponse, onRetryResponse,
}) => {
  const [textInput, setTextInput] = useState('');
  const [chatSearch, setChatSearch] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ dataUrl: string; name: string } | null>(null);
  const [isPreparingImage, setIsPreparingImage] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [busyMessageId, setBusyMessageId] = useState<string | null>(null);
  const [ratedMessages, setRatedMessages] = useState<Record<string, 'positive' | 'negative'>>({});
  const [liveConnecting, setLiveConnecting] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveCaption, setLiveCaption] = useState('');
  const liveClientRef = useRef<OpenAILiveSessionClient | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isBusy]);

  useEffect(() => () => stopSpokenAudio(), []);
  useEffect(() => () => { liveClientRef.current?.stop(); liveClientRef.current = null; }, []);

  const startLiveVoice = async () => {
    if (liveConnecting || liveConnected) return;
    setVoiceError(null);
    setLiveCaption('');
    setLiveConnecting(true);
    const client = new OpenAILiveSessionClient();
    liveClientRef.current = client;
    await client.start({
      onStatus: (status, detail) => {
        if (status === 'connected') { setLiveConnecting(false); setLiveConnected(true); }
        if (status === 'closed') { setLiveConnecting(false); setLiveConnected(false); }
        if (status === 'error') { setLiveConnecting(false); setLiveConnected(false); setVoiceError(detail || 'OpenAI live voice failed.'); }
      },
      onInputTranscript: (text) => setLiveCaption('You: ' + text),
      onOutputTranscript: (text) => setLiveCaption((previous) => previous.startsWith('VISARA: ') ? 'VISARA: ' + previous.slice(8) + text : 'VISARA: ' + text),
      onInterrupted: () => setLiveCaption('Listening…'),
      onToolTriggered: async (tool) => {
        if (tool.name !== 'createAgentTask') return;
        const args = tool.args || {};
        await onCreateLiveTask({
          agentName: String(args.agentName || 'Personal Assistant Agent'),
          description: String(args.description || 'Live voice task'),
          requiresApproval: args.requiresApproval === true,
          actionType: String(args.actionType || 'create_task'),
        });
      },
    });
    setLiveConnecting(false);
  };

  const stopLiveVoice = () => {
    liveClientRef.current?.stop();
    liveClientRef.current = null;
    setLiveConnecting(false);
    setLiveConnected(false);
    setLiveCaption('');
  };

  const startVoiceRecording = async () => {
    setVoiceError(null);
    stopSpokenAudio();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setIsRecording(false);
        if (blob.size < 400) { setRecordingStatus(null); return; }
        setRecordingStatus('Transcribing your voice…');
        try {
          const transcript = await transcribeAudioBlob(blob);
          setRecordingStatus(null);
          if (transcript) await onSendInstruction(transcript, 'voice');
          else setVoiceError('I could not detect speech. Please try again or type your message.');
        } catch (error) {
          setRecordingStatus(null);
          setVoiceError(error instanceof Error ? error.message : 'Voice transcription failed.');
        }
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordingStatus('Listening… tap the microphone again to stop');
    } catch (error) {
      setVoiceError(error instanceof Error ? error.message : 'Microphone permission was denied.');
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') mediaRecorderRef.current.stop();
    setIsRecording(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = textInput.trim();
    if ((!value && !selectedImage) || isBusy || isPreparingImage) return;
    const prompt = value || 'Please examine this image and describe what you can see.';
    const imageDataUrl = selectedImage?.dataUrl;
    setTextInput('');
    setSelectedImage(null);
    if (textAreaRef.current) textAreaRef.current.style.height = 'auto';
    setVoiceError(null);
    await onSendInstruction(prompt, 'text', undefined, imageDataUrl);
  };

  const filteredSessions = chatSessions.filter((chat) => chat.title.toLowerCase().includes(chatSearch.toLowerCase()));
  const chronologicalMessages = [...messages].reverse();

  const historyPanel = (
    <div className="flex h-full flex-col bg-[#0b1220] text-slate-200">
      <div className="flex items-center justify-between gap-2 p-4">
        <div className="flex items-center gap-2 font-semibold tracking-tight"><img src="/visara-logo.png" alt="VISARA" className="h-7 w-7 rounded-full object-cover" /> VISARA</div>
        <button onClick={() => setShowHistory(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 lg:hidden" aria-label="Close chat history"><X className="h-5 w-5" /></button>
      </div>
      <button onClick={() => { onNewChat(); setShowHistory(false); }} className="mx-3 mb-4 flex items-center gap-3 rounded-xl border border-slate-700 px-3 py-3 text-left text-sm hover:bg-white/5">
        <MessageSquarePlus className="h-4 w-4" /> New chat <Plus className="ml-auto h-4 w-4" />
      </button>
      <div className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Your conversations</div>
      <div className="relative mx-3 mb-3">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input value={chatSearch} onChange={(event) => setChatSearch(event.target.value)} placeholder="Search chats" className="w-full rounded-lg border border-slate-700 bg-[#111b2c] py-2.5 pl-9 pr-3 text-sm outline-none placeholder:text-slate-500 focus:border-sky-500" />
      </div>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-4">
        {filteredSessions.map((chat) => (
          <button key={chat.id} onClick={() => { onSelectChat(chat.id); setShowHistory(false); }} className={'flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ' + (activeChatId === chat.id ? 'bg-slate-700/80 text-white' : 'text-slate-300 hover:bg-white/5')}>
            <MessageSquarePlus className="h-4 w-4 shrink-0 text-slate-500" /><span className="truncate">{chat.title}</span>
          </button>
        ))}
        {filteredSessions.length === 0 && <p className="px-3 py-4 text-xs text-slate-500">No matching conversations.</p>}
      </div>
      <div className="border-t border-slate-800 p-3">
        <button onClick={onToggleAutoSpeak} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs text-slate-400 hover:bg-white/5"><span>Read responses aloud</span><span className={autoSpeak ? 'text-sky-400' : 'text-slate-500'}>{autoSpeak ? 'On' : 'Off'}</span></button>
      </div>
    </div>
  );

  return (
    <div data-theme={theme} className={'visara-chat fixed inset-0 z-40 flex h-[100dvh] min-h-0 w-screen max-w-none overflow-hidden rounded-none border-0 pb-[env(safe-area-inset-bottom)] shadow-none ' + (theme === 'light' ? 'bg-white text-slate-900' : 'bg-[#101827] text-slate-100')}>
      <aside className="hidden w-[260px] shrink-0 border-r border-slate-800 lg:block">{historyPanel}</aside>
      {showHistory && <div className="absolute inset-0 z-40 lg:hidden"><button aria-label="Close history overlay" onClick={() => setShowHistory(false)} className="absolute inset-0 bg-black/60" /><div className="relative h-full w-[min(300px,86%)] shadow-2xl">{historyPanel}</div></div>}

      <section className={'flex min-w-0 flex-1 flex-col ' + (theme === 'light' ? 'bg-white' : 'bg-[#111827]')}>
        <header className={'flex h-14 shrink-0 items-center justify-between border-b px-3 sm:px-5 ' + (theme === 'light' ? 'border-slate-200 bg-white' : 'border-slate-800 bg-[#111827]')}>
          <div className="flex min-w-0 items-center gap-2">
            <button onClick={() => setShowHistory(true)} aria-label="Open chat history" className="rounded-lg p-2 text-slate-400 hover:bg-white/5 lg:hidden"><Menu className="h-5 w-5" /></button>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/15 text-sky-400"><img src="/visara-logo.png" alt="VISARA" className="h-8 w-8 shrink-0 rounded-full object-cover" /></div>
            <div className="min-w-0"><p className={'truncate text-sm font-semibold ' + (theme === 'light' ? 'text-slate-900' : 'text-white')}>VISARA</p><p className={'text-[10px] ' + (theme === 'light' ? 'text-slate-500' : 'text-slate-500')}>Your personal AI assistant</p></div>
          </div>
          <div className="flex items-center gap-1">
            <span className="hidden rounded-full border border-slate-700 px-2.5 py-1 text-[10px] text-slate-400 sm:inline-flex">{autoSpeak ? 'Voice replies on' : 'Voice replies off'}</span>
            <button onClick={() => { onNewChat(); setShowHistory(false); }} aria-label="Start a new chat" className="rounded-lg p-2 text-slate-400 hover:bg-white/5 lg:hidden"><Plus className="h-5 w-5" /></button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
          <div className="mx-auto max-w-3xl space-y-7">
            {chronologicalMessages.length === 0 && (
              <div className="flex min-h-[48vh] flex-col items-center justify-center px-5 text-center">
                <div className="mb-5 flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-sky-500/10"><img src="/visara-logo.png" alt="VISARA" className="h-full w-full object-cover" /></div>
                <h2 className="text-2xl font-semibold tracking-tight text-white">How can I help you today?</h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">Ask VISARA to help with your business, research, planning, communication or everyday questions.</p>
                <div className="mt-6 grid w-full max-w-xl gap-2 sm:grid-cols-2">
                  {['Help me plan my tasks for today','Find potential customers for my business','Draft a professional email','Research a business idea'].map((suggestion) => <button key={suggestion} onClick={() => setTextInput(suggestion)} className="rounded-xl border border-slate-700 bg-white/[0.02] p-3 text-left text-xs text-slate-300 hover:border-sky-500/60 hover:bg-sky-500/5">{suggestion}</button>)}
                </div>
              </div>
            )}

            {chronologicalMessages.map((message) => {
              const isOwner = message.role === 'owner';
              const rating = responseRatings[message.id] || ratedMessages[message.id];
              const timestamp = formatMessageTimestamp(message.createdAt);
              return (
                <div key={message.id} className={'flex w-full gap-3 ' + (isOwner ? 'justify-end' : 'justify-start')}>
                  {!isOwner && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-sky-400"><img src="/visara-logo.png" alt="VISARA" className="h-8 w-8 shrink-0 rounded-full object-cover" /></div>}
                  <div className={'min-w-0 ' + (isOwner ? 'max-w-[88%] sm:max-w-[78%]' : 'max-w-[94%] flex-1 sm:max-w-[88%]')}>
                    <div className={'mb-1.5 flex items-center gap-2 text-[11px] ' + (isOwner ? 'justify-end text-slate-500' : 'text-slate-500')}><span>{isOwner ? 'You' : 'VISARA'}</span>{message.agentUsed && !isOwner && <><span>·</span><span>{message.agentUsed}</span></>}{timestamp && <span className="text-[10px] text-slate-600">{timestamp}</span>}</div>
                    {editingMessageId === message.id ? (
                      <div className="space-y-2">
                        <textarea value={editDraft} onChange={(event) => setEditDraft(event.target.value)} rows={3} className="w-full rounded-xl border border-slate-600 bg-[#0b1220] p-3 text-sm text-white outline-none focus:border-sky-500" />
                        <div className="flex gap-2"><button disabled={!editDraft.trim() || busyMessageId === message.id} onClick={async () => { setBusyMessageId(message.id); try { await onEditMessage(message.id, editDraft); setEditingMessageId(null); setEditDraft(''); } catch (error) { setVoiceError(error instanceof Error ? error.message : 'Could not edit this message.'); } finally { setBusyMessageId(null); } }} className="rounded-lg bg-sky-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-50">Save & resend</button><button onClick={() => setEditingMessageId(null)} className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300">Cancel</button></div>
                      </div>
                    ) : (
                      <>
                        {message.attachmentDataUrl && <img src={message.attachmentDataUrl} alt="Your attachment" className="mb-2 max-h-72 max-w-full rounded-xl object-contain" />}
                        <div style={isOwner ? { backgroundColor: '#2563eb', color: '#ffffff' } : { color: theme === 'light' ? '#1e293b' : '#f1f5f9' }} className={isOwner ? 'rounded-2xl rounded-br-md px-4 py-3 text-sm leading-7 shadow-sm' : 'whitespace-pre-wrap text-[15px] leading-7'}>
                          <p className="whitespace-pre-wrap break-words">{message.content}</p>
                        </div>
                        <div className={'mt-2 flex flex-wrap items-center gap-3 ' + (isOwner ? 'justify-end' : 'justify-start')}>
                          {isOwner ? (
                            <>
                              <button onClick={() => { setEditingMessageId(message.id); setEditDraft(message.content); }} className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-200"><Pencil className="h-3 w-3" /> Edit</button>
                              <button disabled={busyMessageId === message.id} onClick={async () => { setBusyMessageId(message.id); try { await onDeleteMessage(message.id); } catch (error) { setVoiceError(error instanceof Error ? error.message : 'Could not delete this message.'); } finally { setBusyMessageId(null); } }} className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-400"><Trash2 className="h-3 w-3" /> Delete</button>
                            </>
                          ) : (
                            <>
                              <button onClick={() => { navigator.clipboard?.writeText(message.content).then(() => setVoiceError(null)).catch(() => setVoiceError('Could not copy this response.')); }} aria-label="Copy response" className="text-slate-500 hover:text-slate-200"><Copy className="h-4 w-4" /></button>
                              <button disabled={busyMessageId === message.id} onClick={async () => { setBusyMessageId(message.id); try { await playVisaraTts(message.content); } catch (error) { setVoiceError(error instanceof Error ? error.message : 'Voice playback failed.'); } finally { setBusyMessageId(null); } }} aria-label="Read response aloud" className="text-slate-500 hover:text-slate-200 disabled:opacity-40"><Volume2 className="h-4 w-4" /></button>
                              <button onClick={async () => { setRatedMessages((previous) => ({ ...previous, [message.id]: 'positive' })); await onRateResponse(message.id, 'positive'); }} aria-label="Helpful response" className={rating === 'positive' ? 'text-sky-400' : 'text-slate-500 hover:text-slate-200'}><ThumbsUp className="h-4 w-4" /></button>
                              <button onClick={async () => { setRatedMessages((previous) => ({ ...previous, [message.id]: 'negative' })); await onRateResponse(message.id, 'negative'); }} aria-label="Not helpful response" className={rating === 'negative' ? 'text-sky-400' : 'text-slate-500 hover:text-slate-200'}><ThumbsDown className="h-4 w-4" /></button>
                              <button disabled={busyMessageId === message.id || isBusy} onClick={async () => { setBusyMessageId(message.id); try { await onRetryResponse(message.id); } catch (error) { setVoiceError(error instanceof Error ? error.message : 'Could not retry this response.'); } finally { setBusyMessageId(null); } }} aria-label="Retry response" title="Try this answer again" className="text-slate-500 hover:text-sky-400 disabled:opacity-40"><RefreshCw className={'h-4 w-4 ' + (busyMessageId === message.id ? 'animate-spin' : '')} /></button>
                              <button disabled={busyMessageId === message.id} onClick={async () => { setBusyMessageId(message.id); try { await onDeleteMessage(message.id); } catch (error) { setVoiceError(error instanceof Error ? error.message : 'Could not delete this message.'); } finally { setBusyMessageId(null); } }} aria-label="Delete response" className="text-slate-500 hover:text-rose-400"><Trash2 className="h-4 w-4" /></button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                  {isOwner && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-[11px] font-semibold text-slate-200">You</div>}
                </div>
              );
            })}

            {isBusy && <div className="flex items-start gap-3"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/15 text-sky-400"><img src="/visara-logo.png" alt="VISARA" className="h-8 w-8 shrink-0 rounded-full object-cover" /></div><div className="pt-1 text-sm text-slate-400"><span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin text-sky-400" /> VISARA is thinking…</span></div></div>}
            <div ref={scrollEndRef} />
          </div>
        </div>

        <div className={'shrink-0 border-t px-3 pb-3 pt-3 sm:px-6 sm:pb-4 ' + (theme === 'light' ? 'border-slate-200 bg-white' : 'border-slate-800 bg-[#111827]')}>
          <div className="mx-auto max-w-3xl">
            {selectedImage && <div className="mb-2 inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0b1220] p-2"><img src={selectedImage.dataUrl} alt="Attachment preview" className="h-12 w-12 rounded-lg object-cover" /><span className="max-w-[160px] truncate text-xs text-slate-300">{selectedImage.name}</span><button type="button" onClick={() => setSelectedImage(null)} aria-label="Remove attachment" className="rounded-full p-1 text-slate-400 hover:bg-white/10"><X className="h-4 w-4" /></button></div>}
            {voiceError && <div role="status" className="mb-2 flex items-start justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"><span>{voiceError}</span><button onClick={() => setVoiceError(null)} aria-label="Dismiss message"><X className="h-4 w-4" /></button></div>}
            <form onSubmit={handleSubmit} style={theme === 'light' ? { backgroundColor: '#f1f5f9', borderColor: '#94a3b8' } : { backgroundColor: '#0b1220', borderColor: '#475569' }} className="rounded-2xl border-2 p-2 shadow-lg focus-within:border-blue-500">
              <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={async (event) => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; if (!file.type.startsWith('image/')) { setVoiceError('Please choose an image file.'); return; } setIsPreparingImage(true); setVoiceError(null); try { setSelectedImage({ dataUrl: await compressChatImage(file), name: file.name }); } catch (error) { setVoiceError(error instanceof Error ? error.message : 'Could not prepare this image.'); } finally { setIsPreparingImage(false); } }} />
              <textarea ref={textAreaRef} rows={1} value={textInput} onChange={(event) => { setTextInput(event.target.value); const element = textAreaRef.current; if (element) { element.style.height = 'auto'; element.style.height = Math.min(element.scrollHeight, 180) + 'px'; } }} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Message VISARA" style={{ color: theme === 'light' ? '#0f172a' : '#ffffff', caretColor: theme === 'light' ? '#1d4ed8' : '#38bdf8' }} className={'max-h-44 min-h-[42px] w-full resize-none overflow-y-auto border-0 bg-transparent px-3 py-2 text-[15px] leading-6 outline-none focus:ring-0 ' + (theme === 'light' ? 'placeholder:text-slate-500' : 'placeholder:text-slate-400')} />
              <div className="flex items-center justify-between px-1 pt-1">
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => imageInputRef.current?.click()} disabled={isBusy || isPreparingImage} aria-label="Attach a photo" className={'rounded-lg p-2 disabled:opacity-40 ' + (theme === 'light' ? 'text-slate-600 hover:bg-slate-200 hover:text-slate-950' : 'text-slate-400 hover:bg-white/5 hover:text-white')}><Paperclip className="h-5 w-5" /></button>
                  <button type="button" onClick={isRecording ? stopVoiceRecording : startVoiceRecording} disabled={isBusy || isPreparingImage} aria-label={isRecording ? 'Stop recording' : 'Record voice message'} className={'rounded-lg p-2 disabled:opacity-40 ' + (isRecording ? 'bg-rose-500/15 text-rose-500' : theme === 'light' ? 'text-slate-700 hover:bg-slate-200 hover:text-slate-950' : 'text-slate-400 hover:bg-white/5 hover:text-white')}>{isRecording ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}</button>
                  <button type="button" onClick={liveConnected ? stopLiveVoice : startLiveVoice} disabled={isBusy || isPreparingImage || liveConnecting || isRecording} aria-label={liveConnected ? 'End live voice conversation' : 'Start live voice conversation'} title={liveConnected ? 'End live voice' : 'Talk live with VISARA'} className={'rounded-lg p-2 disabled:opacity-40 ' + (liveConnected ? 'bg-emerald-500/15 text-emerald-600' : theme === 'light' ? 'text-slate-700 hover:bg-slate-200 hover:text-slate-950' : 'text-slate-400 hover:bg-white/5 hover:text-white')}>{liveConnected ? <PhoneOff className="h-5 w-5" /> : <Headphones className="h-5 w-5" />}</button>
                </div>
                <div className="flex items-center gap-2"><span className="hidden text-[10px] text-slate-600 sm:inline">Enter to send · Shift + Enter for a new line</span><button type="submit" disabled={isBusy || isPreparingImage || (!textInput.trim() && !selectedImage)} aria-label="Send message" className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 text-white transition-colors hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40"><Send className="h-4 w-4" /></button></div>
              </div>
            </form>
            {liveConnecting && <p className="px-2 pt-2 text-xs text-sky-300">Connecting to OpenAI live voice…</p>}
            {liveConnected && <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"><span className="min-w-0 truncate">Live with VISARA · {liveCaption || 'Speak naturally. VISARA is listening.'}</span><button type="button" onClick={stopLiveVoice} className="shrink-0 font-semibold">End</button></div>}
            {(recordingStatus || isPreparingImage) && <p className="px-2 pt-2 text-xs text-slate-500">{recordingStatus || 'Preparing image…'}</p>}
            <p className={'pt-2 text-center text-[10px] ' + (theme === 'light' ? 'text-slate-500' : 'text-slate-600')}>VISARA can make mistakes. Check important information before acting on it.</p>
          </div>
        </div>
      </section>
    </div>
  );
};
