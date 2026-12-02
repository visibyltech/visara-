import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  VolumeX,
  Volume2,
  XCircle,
  CheckCircle2,
  Pencil,
  Trash2,
  ThumbsUp,
  ThumbsDown,
  Check,
  Bot,
  Loader2,
  Search,
} from 'lucide-react';
import {
  GeminiLiveSessionClient,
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
    mode: 'voice' | 'text' | 'live'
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
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStatus, setRecordingStatus] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [busyMessageId, setBusyMessageId] = useState<string | null>(null);
  const [ratedMessages, setRatedMessages] = useState<Record<string, 'positive' | 'negative'>>({});

  // Gemini Live Session State
  const [liveStatus, setLiveStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [liveTranscriptIn, setLiveTranscriptIn] = useState('');
  const [liveTranscriptOut, setLiveTranscriptOut] = useState('');
  const liveClientRef = useRef<GeminiLiveSessionClient | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, liveTranscriptOut]);

  useEffect(() => {
    return () => {
      liveClientRef.current?.stop();
      stopSpokenAudio();
    };
  }, []);

  const activeTasks = tasks.filter(
    (t) => t.status === 'running' || t.status === 'awaiting_approval' || t.status === 'pending'
  );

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

  const startLiveCall = async () => {
    setVoiceError(null);
    stopSpokenAudio();
    setLiveTranscriptIn('');
    setLiveTranscriptOut('');
    const client = new GeminiLiveSessionClient();
    liveClientRef.current = client;
    try {
      await client.start({
        onStatus: (status, detail) => {
          if (status === 'connecting') setLiveStatus('connecting');
          else if (status === 'connected') setLiveStatus('connected');
          else if (status === 'closed') setLiveStatus('idle');
          else if (status === 'error') {
            setLiveStatus('error');
            setVoiceError(detail || 'Gemini Live audio error.');
          }
        },
        onInputTranscript: (t) => setLiveTranscriptIn((prev) => `${prev} ${t}`.trim()),
        onOutputTranscript: (t) => setLiveTranscriptOut((prev) => `${prev} ${t}`.trim()),
        onInterrupted: () => {
          setLiveTranscriptOut((prev) => `${prev} [interrupted]`.trim());
        },
        onToolTriggered: (tool) => {
          if (tool.name === 'createAgentTask' && tool.args) {
            onCreateLiveTask({
              agentName: String(tool.args.agentName || 'Personal Assistant Agent'),
              description: String(tool.args.description || 'Voice-delegated task'),
              requiresApproval: Boolean(tool.args.requiresApproval ?? true),
              actionType: String(tool.args.actionType || 'create_task'),
            });
          }
        },
      });
    } catch (err) {
      setLiveStatus('error');
      setVoiceError(err instanceof Error ? err.message : 'Could not start Gemini Live call.');
    }
  };

  const stopLiveCall = () => {
    liveClientRef.current?.stop();
    liveClientRef.current = null;
    setLiveStatus('idle');
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = textInput.trim();
    if (!val || isBusy) return;
    setTextInput('');
    await onSendInstruction(val, 'text');
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-4">
      {/* Left/Main Column: Voice Studio + Conversation History */}
      <div className="space-y-4">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-3 space-y-3">
          <div className="flex items-center justify-between"><strong className="text-sm">Your chats</strong><button onClick={onNewChat} className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white">+ New chat</button></div>
          <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"/><input value={chatSearch} onChange={e=>setChatSearch(e.target.value)} placeholder="Search previous chats…" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] py-2.5 pl-9 pr-3 text-sm"/></div>
          <div className="flex gap-2 overflow-x-auto">{chatSessions.filter(c=>c.title.toLowerCase().includes(chatSearch.toLowerCase())).map(c=><button key={c.id} onClick={()=>onSelectChat(c.id)} className={'shrink-0 max-w-[220px] truncate rounded-full border px-3 py-2 text-xs '+(activeChatId===c.id?'border-blue-500 bg-blue-50 text-blue-700':'border-slate-200 dark:border-slate-700 text-slate-600')}>{c.title}</button>)}</div>
        </section>
        {/* Voice & Gemini Live Control Bar */}
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-lg font-bold text-[#0B1B3A] dark:text-white">
                VISARA Voice &amp; Command Studio
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Natural speech recognition · Spoken responses · Gemini Live real-time audio
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  stopSpokenAudio();
                  liveClientRef.current?.clearPlaybackQueue();
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
              >
                <VolumeX className="w-3.5 h-3.5" />
                <span>Interrupt</span>
              </button>
              <button
                onClick={onToggleAutoSpeak}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                  autoSpeak
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{autoSpeak ? 'Spoken Replies On' : 'Spoken Replies Off'}</span>
              </button>
            </div>
          </div>

          {/* Primary Voice Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={isRecording ? stopVoiceRecording : startVoiceRecording}
              disabled={liveStatus === 'connected' || isBusy}
              className={`min-h-[52px] px-6 py-3 rounded-2xl font-semibold text-sm inline-flex items-center gap-3 transition-colors ${
                isRecording
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-[#0B1B3A] dark:bg-blue-600 hover:bg-[#152d5c] dark:hover:bg-blue-500 text-white'
              } disabled:opacity-50`}
            >
              {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              <span>{isRecording ? 'Stop & Send Voice Command' : 'Tap to Speak Command'}</span>
            </button>

            {liveStatus === 'idle' || liveStatus === 'error' ? (
              <button
                onClick={startLiveCall}
                disabled={isRecording}
                className="min-h-[52px] px-5 py-3 rounded-2xl border border-blue-600 dark:border-sky-500 text-blue-700 dark:text-sky-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 font-semibold text-sm inline-flex items-center gap-2.5 transition-colors disabled:opacity-50"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Start Gemini Live Voice Call</span>
              </button>
            ) : (
              <button
                onClick={stopLiveCall}
                className="min-h-[52px] px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm inline-flex items-center gap-2.5 transition-colors"
              >
                <PhoneOff className="w-4 h-4" />
                <span>
                  {liveStatus === 'connecting' ? 'Connecting Live...' : 'End Gemini Live Call'}
                </span>
              </button>
            )}
          </div>

          {/* Active Mic / Live Indicator */}
          {(isRecording || recordingStatus || liveStatus === 'connected') && (
            <div className="p-3.5 rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-blue-700 dark:text-sky-300">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                <span>
                  {liveStatus === 'connected'
                    ? 'Gemini Live Microphone Active — Speak naturally (say anything to interrupt)'
                    : recordingStatus}
                </span>
              </div>
              {liveTranscriptIn && (
                <p className="text-slate-700 dark:text-slate-200">
                  <strong>You:</strong> {liveTranscriptIn}
                </p>
              )}
              {liveTranscriptOut && (
                <p className="text-blue-900 dark:text-sky-200">
                  <strong>VISARA:</strong> {liveTranscriptOut}
                </p>
              )}
            </div>
          )}

          {voiceError && (
            <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
              {voiceError}
            </div>
          )}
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
                      <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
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

          <form
            onSubmit={handleTextSubmit}
            className="p-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2.5"
          >
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Type a fallback command to VISARA..."
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-slate-50 dark:bg-[#071124] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={isBusy || !textInput.trim()}
              className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>
      </div>

    </div>
  );
};
