'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { ToolTraceEvent, ApprovalRequest } from '@mcp-web/shared';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Loader2, Trash2, PlusCircle, Edit, Search, FileText, CheckCircle, AlertCircle, Wrench, XCircle, Mic, MicOff, Volume2, VolumeX, ShieldAlert, X as XIcon, Image as ImageIcon, PanelLeftClose, PanelLeft, Plus, MessageSquare, ChevronDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

type ChatMessage =
  | { role: 'user'; content: string | any[] }
  | { role: 'assistant'; content: string };

interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  trace: ToolTraceEvent[];
  updatedAt: number;
}

interface ModelOption {
  id: string;
  label: string;
  vendor: 'Claude' | 'Gemini';
}

const MODELS: ModelOption[] = [
  { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5', vendor: 'Claude' },
  { id: 'claude-haiku-4-5', label: 'Claude Haiku 4.5', vendor: 'Claude' },
  { id: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro', vendor: 'Gemini' },
  { id: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash Lite', vendor: 'Gemini' },
  { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash', vendor: 'Gemini' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', vendor: 'Gemini' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', vendor: 'Gemini' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite', vendor: 'Gemini' },
];

function stripMarkdown(s: string): string {
  return s
    .replace(/```[\s\S]*?```/g, ' ')          // fenced code blocks
    .replace(/`([^`]+)`/g, '$1')               // inline code
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')   // [text](url) → text
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')  // image alt
    .replace(/(\*\*|__)(.*?)\1/g, '$2')        // bold
    .replace(/(\*|_)(.*?)\1/g, '$2')           // italic
    .replace(/~~(.*?)~~/g, '$1')               // strikethrough
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')        // heading markers
    .replace(/^\s{0,3}>\s?/gm, '')             // blockquote markers
    .replace(/^\s*[-*+]\s+/gm, '')             // list bullets
    .replace(/^\s*\d+\.\s+/gm, '')             // ordered list
    .replace(/\s+/g, ' ')
    .trim();
}

interface PendingApprovalState {
  request: ApprovalRequest;
  status: 'pending' | 'approving' | 'denying' | 'resolved';
  decision?: 'approve' | 'deny';
}

export default function Page() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [modelId, setModelId] = useState<string>(MODELS[0]!.id);
  const [trace, setTrace] = useState<ToolTraceEvent[]>([]);
  const [approvals, setApprovals] = useState<Record<string, PendingApprovalState>>({});
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [attachments, setAttachments] = useState<{url: string, type: string}[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  
  const [skillsAgents, setSkillsAgents] = useState<any[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // @mention dropdown state
  const [mentionDropdownOpen, setMentionDropdownOpen] = useState(false);
  const [mentionSearch, setMentionSearch] = useState('');
  const [mentionIndex, setMentionIndex] = useState(0);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const filteredAgents = useMemo(() => {
    if (!mentionSearch) return skillsAgents;
    return skillsAgents.filter(a => 
      a.name.toLowerCase().includes(mentionSearch.toLowerCase())
    );
  }, [skillsAgents, mentionSearch]);

  const fetchSkillsAgents = useCallback(async () => {
    try {
      const res = await fetch('/api/skills-agents');
      const data = await res.json();
      if (data.agents) setSkillsAgents(data.agents);
    } catch {}
  }, []);

  useEffect(() => {
    fetchSkillsAgents();
  }, [fetchSkillsAgents]);

  useEffect(() => {
    const stored = localStorage.getItem('mcp-chat-sessions');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setChatSessions(parsed);
      } catch {}
    }
    setIsLoaded(true);
  }, []);

  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingChatTitle, setEditingChatTitle] = useState('');

  const messagesRef = useRef<HTMLDivElement | null>(null);
  const traceRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioQueueRef = useRef<string[]>([]);
  const queueAbortRef = useRef<AbortController | null>(null);
  const playingRef = useRef(false);
  const PLAYBACK_RATE = 1.22;

  const drainQueue = useCallback(() => {
    if (playingRef.current) return;
    const nextUrl = audioQueueRef.current.shift();
    if (!nextUrl) { setSpeaking(false); return; }
    const audio = new Audio(nextUrl);
    audio.playbackRate = PLAYBACK_RATE;
    audioRef.current = audio;
    playingRef.current = true;
    setSpeaking(true);
    const finish = () => {
      playingRef.current = false;
      URL.revokeObjectURL(nextUrl);
      drainQueue();
    };
    audio.onended = finish;
    audio.onerror = finish;
    audio.play().catch(finish);
  }, []);

  const enqueueTts = useCallback(async (text: string, signal?: AbortSignal) => {
    const spoken = stripMarkdown(text);
    if (!spoken.trim()) return;
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: spoken }),
        signal,
      });
      if (!res.ok || signal?.aborted) return;
      const blob = await res.blob();
      if (signal?.aborted) return;
      const url = URL.createObjectURL(blob);
      audioQueueRef.current.push(url);
      drainQueue();
    } catch {
      /* aborted or network — fine, just drop it */
    }
  }, [drainQueue]);

  const stopAllAudio = useCallback(() => {
    queueAbortRef.current?.abort();
    queueAbortRef.current = null;
    for (const url of audioQueueRef.current) URL.revokeObjectURL(url);
    audioQueueRef.current = [];
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    playingRef.current = false;
    setSpeaking(false);
  }, []);


  useEffect(() => {
    if (!isLoaded) return;
    
    if (messages.length === 0 && trace.length === 0 && !currentSessionId) {
      // Create an initial empty session on first load if nothing exists
      if (chatSessions.length === 0) {
        createNewChat();
      }
      return; 
    }

    setChatSessions(prev => {
      let newSessions = [...prev];
      let id = currentSessionId;
      if (!id) return prev; // handled by createNewChat
      
      const existingIndex = newSessions.findIndex(s => s.id === id);
      const existingSession = existingIndex >= 0 ? newSessions[existingIndex] : null;
      
      // Attempt to extract a title from the first user message
      const firstUserMsg = messages.find(m => m.role === 'user')?.content;
      let titleStr = existingSession?.title || 'New Chat';
      
      if (titleStr === 'New Chat') {
        if (typeof firstUserMsg === 'string') {
          titleStr = firstUserMsg;
        } else if (Array.isArray(firstUserMsg)) {
          const textChunk = firstUserMsg.find(c => c.type === 'text');
          if (textChunk) titleStr = textChunk.text;
          else titleStr = 'Image Upload';
        }
        titleStr = titleStr.trim() || 'New Chat';
        titleStr = titleStr.slice(0, 30) + (titleStr.length > 30 ? '...' : '');
      }

      const sessionData: ChatSession = {
         id,
         title: titleStr,
         messages,
         trace,
         updatedAt: existingSession && messages.length === existingSession.messages.length ? existingSession.updatedAt : Date.now()
      };

      if (existingIndex >= 0) {
         newSessions[existingIndex] = sessionData;
      } else {
         newSessions.unshift(sessionData);
      }
      
      newSessions.sort((a, b) => b.updatedAt - a.updatedAt);
      localStorage.setItem('mcp-chat-sessions', JSON.stringify(newSessions));
      
      return newSessions;
    });
  }, [messages, trace, isLoaded, currentSessionId]);

  const createNewChat = useCallback(() => {
    if (busy) return;
    stopAllAudio();
    const newId = Math.random().toString(36).substring(2, 10);
    setMessages([]);
    setTrace([]);
    setCurrentSessionId(newId);
    setChatSessions(prev => {
      if (prev.some(s => s.id === newId)) return prev;
      const next = [{
         id: newId,
         title: 'New Chat',
         messages: [],
         trace: [],
         updatedAt: Date.now()
      }, ...prev];
      localStorage.setItem('mcp-chat-sessions', JSON.stringify(next));
      return next;
    });
  }, [busy, stopAllAudio]);


  const loadSession = useCallback((id: string) => {
    if (busy || currentSessionId === id) return;
    stopAllAudio();
    const session = chatSessions.find(s => s.id === id);
    if (session) {
      setMessages(session.messages || []);
      setTrace(session.trace || []);
      setCurrentSessionId(id);
    }
  }, [chatSessions, busy, currentSessionId, stopAllAudio]);


  const deleteSession = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setChatSessions(prev => {
      const next = prev.filter(s => s.id !== id);
      localStorage.setItem('mcp-chat-sessions', JSON.stringify(next));
      return next;
    });
    if (currentSessionId === id) {
      createNewChat();
    }
  }, [currentSessionId, createNewChat]);

  const handleRenameStart = useCallback((e: React.MouseEvent, chat: ChatSession) => {
    e.stopPropagation();
    setEditingChatId(chat.id);
    setEditingChatTitle(chat.title);
  }, []);

  const handleRenameSave = useCallback((e: React.FormEvent | React.FocusEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    setChatSessions(prev => {
      const next = [...prev];
      const session = next.find(s => s.id === id);
      if (session) {
        session.title = editingChatTitle.trim() || 'New Chat';
      }
      localStorage.setItem('mcp-chat-sessions', JSON.stringify(next));
      return next;
    });
    setEditingChatId(null);
  }, [editingChatTitle]);


  const approvalsRef = useRef(approvals);
  useEffect(() => { approvalsRef.current = approvals; }, [approvals]);
  const ttsEnabledRef = useRef(ttsEnabled);
  useEffect(() => { ttsEnabledRef.current = ttsEnabled; }, [ttsEnabled]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        setAttachments(prev => [...prev, { url: dataUrl, type: file.type }]);
      };
      reader.readAsDataURL(file);
    });
    if (e.target) {
      e.target.value = '';
    }
  }, []);

  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageItems = items.filter(item => item.type.startsWith('image/'));
    
    if (imageItems.length > 0) {
      // Prevent default pasting behavior if we handled images
      // (Optional: you might still want text to paste if there's both text and image)
      
      imageItems.forEach(item => {
        const file = item.getAsFile();
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          const dataUrl = event.target?.result as string;
          setAttachments(prev => [...prev, { url: dataUrl, type: file.type }]);
        };
        reader.readAsDataURL(file);
      });
    }
  }, []);

  useEffect(() => {
    // Only auto-scroll if the user is near the bottom
    const el = messagesRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 150;
    if (isNearBottom) {
      setTimeout(() => {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      }, 50);
    }
  }, [messages, approvals, busy]);

  useEffect(() => {
    const el = traceRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 150;
    if (isNearBottom) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [trace]);

  useEffect(() => {
    const es = new EventSource('/api/trace');
    es.onmessage = (msg) => {
      try {
        const ev = JSON.parse(msg.data) as ToolTraceEvent;
        setTrace((prev) => [...prev, ev]);
        if (ev.kind === 'approval-needed' && ev.payload) {
          const request = ev.payload as ApprovalRequest;
          setApprovals((prev) => ({
            ...prev,
            [request.id]: { request, status: 'pending' },
          }));
        }
        if (ev.kind === 'approval-resolved' && ev.payload) {
          const { id, decision } = ev.payload as { id: string; decision: 'approve' | 'deny' };
          setApprovals((prev) => {
            if (!prev[id]) return prev;
            return {
              ...prev,
              [id]: { ...prev[id], status: 'resolved', decision },
            };
          });
        }
      } catch {
        /* ignore parse errors */
      }
    };
    es.onerror = () => {
      // browser auto-reconnects
    };
    return () => es.close();
  }, []);


  const submit = useCallback(async () => {
    const text = input.trim();
    if ((!text && attachments.length === 0) || busy) return;
    
    let content: any = text;
    if (attachments.length > 0) {
      content = [];
      if (text) content.push({ type: 'text', text });
      attachments.forEach(att => {
        content.push({ type: 'image', image: att.url });
      });
    }

    const next: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(next);
    setInput('');
    setAttachments([]);
    setBusy(true);

    // New turn → drop any in-flight audio from the previous one.
    stopAllAudio();
    const abort = new AbortController();
    queueAbortRef.current = abort;
    const wantsVoice = ttsEnabledRef.current;
    let ttsOffset = 0;    // chars already sent to TTS
    let fullText = '';

    // Breaks on ". ", "! ", "? ", or newline — i.e. end of a sentence.
    const SENTENCE_BREAK = /([.!?]+["')\]]*[\s\u00A0])|(\n+)/g;
    const flushSentences = (final = false) => {
      if (!wantsVoice) return;
      SENTENCE_BREAK.lastIndex = ttsOffset;
      let lastMatch = -1;
      let m: RegExpExecArray | null;
      while ((m = SENTENCE_BREAK.exec(fullText))) lastMatch = m.index + m[0].length;
      const cut = final ? fullText.length : lastMatch;
      if (cut <= ttsOffset) return;
      const chunk = fullText.slice(ttsOffset, cut).trim();
      ttsOffset = cut;
      if (chunk.length > 2) void enqueueTts(chunk, abort.signal);
    };

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: next, modelId }),
      });
      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => '');
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: `⚠ request failed (${res.status}): ${errText}` },
        ]);
        return;
      }

      setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        if (!chunk) continue;
        fullText += chunk;
        setMessages((prev) => {
          const copy = prev.slice();
          const last = copy[copy.length - 1];
          if (last && last.role === 'assistant') {
            copy[copy.length - 1] = { role: 'assistant', content: last.content + chunk };
          }
          return copy;
        });
        flushSentences(false);
      }
      flushSentences(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setMessages((prev) => [...prev, { role: 'assistant', content: `⚠ ${message}` }]);
    } finally {
      setBusy(false);
      // Persist to session
      if (currentSessionId) {
        setChatSessions(prev => {
          const nextSessions = [...prev];
          const session = nextSessions.find(s => s.id === currentSessionId);
          if (session) {
            // Use functional state updates to get latest messages/trace if possible, 
            // but here we have the latest ones in the scope of this finally block (mostly).
            // Better to just grab current values from refs or state.
            session.messages = [...next, { role: 'assistant', content: fullText }];
            session.trace = trace; // This might be slightly behind if SSE is slow, but okay for now.
            session.updatedAt = Date.now();
          }
          localStorage.setItem('mcp-chat-sessions', JSON.stringify(nextSessions));
          return nextSessions;
        });
      }
    }
  }, [busy, input, messages, modelId, enqueueTts, stopAllAudio, attachments, currentSessionId, trace]);


  const decide = useCallback(
    async (id: string, decision: 'approve' | 'deny') => {
      setApprovals((prev) =>
        prev[id]
          ? { ...prev, [id]: { ...prev[id], status: decision === 'approve' ? 'approving' : 'denying' } }
          : prev,
      );
      try {
        await fetch(`/api/approval/${id}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ decision }),
        });
      } catch {
        // swallow — UI will update when SSE reports approval-resolved
      }
    },
    [],
  );

  const decideAll = useCallback(
    (decision: 'approve' | 'deny') => {
      const pendingIds = Object.values(approvalsRef.current)
        .filter((a) => a.status === 'pending')
        .map((a) => a.request.id);
      pendingIds.forEach((id) => void decide(id, decision));
    },
    [decide],
  );

  useEffect(() => {
    // If the user disables TTS mid-playback, cut audio immediately.
    if (!ttsEnabled) stopAllAudio();
  }, [ttsEnabled, stopAllAudio]);

  const handleVoiceCommand = useCallback((transcript: string) => {
    const norm = transcript.trim().toLowerCase();
    // "approve all" / "deny all" → batch
    if (/^(approve|accept|yes)\s+all\.?$/.test(norm)) {
      decideAll('approve');
      return;
    }
    if (/^(deny|reject|no)\s+all\.?$/.test(norm)) {
      decideAll('deny');
      return;
    }
    // Single approve/deny → oldest pending
    const isApprove = /^(approve|approve it|yes approve|okay approve)\.?$/.test(norm);
    const isDeny = /^(deny|deny it|reject|no deny)\.?$/.test(norm);
    if (isApprove || isDeny) {
      const pending = Object.values(approvalsRef.current)
        .filter((a) => a.status === 'pending')
        .sort((a, b) => a.request.createdAt - b.request.createdAt)[0];
      if (pending) {
        void decide(pending.request.id, isApprove ? 'approve' : 'deny');
        return;
      }
    }
    // Otherwise, put the transcript into the composer (user still needs to submit).
    setInput((prev) => (prev ? prev + ' ' + transcript : transcript));
  }, [decide, decideAll]);

  const toggleListening = useCallback(() => {
    if (typeof window === 'undefined') return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      alert('Speech recognition not supported. Use Chrome or Edge.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const rec = new SR();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.continuous = false;
    let finalText = '';
    rec.onresult = (ev: any) => {
      // Only take results that just finalized — ev.results is cumulative and
      // Chrome fires onresult repeatedly, so joining the whole list double-counts.
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) {
          const piece = r[0]?.transcript ?? '';
          if (piece) finalText += (finalText ? ' ' : '') + piece.trim();
        }
      }
    };
    rec.onend = () => {
      setListening(false);
      const text = finalText.trim();
      if (text) handleVoiceCommand(text);
    };
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }, [listening, handleVoiceCommand]);

  const stopSpeaking = stopAllAudio;

  const insertMention = useCallback((agentName: string) => {
    if (!composerRef.current) return;
    const text = input;
    const cursor = composerRef.current.selectionStart;
    const before = text.slice(0, cursor);
    const after = text.slice(cursor);
    
    const lastAt = before.lastIndexOf('@');
    if (lastAt === -1) return;
    
    const newText = before.slice(0, lastAt) + '@' + agentName + ' ' + after;
    setInput(newText);
    setMentionDropdownOpen(false);
    
    setTimeout(() => {
      if (composerRef.current) {
        composerRef.current.focus();
        const newCursor = lastAt + agentName.length + 2;
        composerRef.current.setSelectionRange(newCursor, newCursor);
      }
    }, 0);
  }, [input]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (mentionDropdownOpen) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setMentionIndex(prev => (prev + 1) % Math.max(1, filteredAgents.length));
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setMentionIndex(prev => (prev - 1 + filteredAgents.length) % Math.max(1, filteredAgents.length));
          return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          if (filteredAgents.length > 0) {
            e.preventDefault();
            insertMention(filteredAgents[mentionIndex].name);
            return;
          }
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setMentionDropdownOpen(false);
          return;
        }
      }

      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        void submit();
      }
    },
    [submit, mentionDropdownOpen, filteredAgents, mentionIndex, insertMention],
  );

  const handleInputChange = (val: string) => {
    setInput(val);
    
    if (!composerRef.current) return;
    const cursor = composerRef.current.selectionStart;
    const before = val.slice(0, cursor);
    
    const lastAt = before.lastIndexOf('@');
    if (lastAt !== -1) {
      const partAfterAt = before.slice(lastAt + 1);
      if (!partAfterAt.includes(' ') && !partAfterAt.includes('\n')) {
        setMentionDropdownOpen(true);
        setMentionSearch(partAfterAt);
        setMentionIndex(0);
        return;
      }
    }
    setMentionDropdownOpen(false);
  };

  const approvalList = useMemo(
    () => Object.values(approvals).sort((a, b) => a.request.createdAt - b.request.createdAt),
    [approvals],
  );
  const pendingCount = useMemo(
    () => approvalList.filter((a) => a.status === 'pending').length,
    [approvalList],
  );

  const [expandedApprovals, setExpandedApprovals] = useState<Record<string, boolean>>({});
  const toggleApproval = useCallback((id: string) => {
    setExpandedApprovals((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);
  const [approvalsModalOpen, setApprovalsModalOpen] = useState(false);
  const resolvedCount = useMemo(
    () => approvalList.filter((a) => a.status === 'resolved').length,
    [approvalList],
  );
  // Auto-open the modal as soon as anything new comes in (only if not already open).
  useEffect(() => {
    if (pendingCount > 0 && !approvalsModalOpen) setApprovalsModalOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCount]);

  return (
    <div className="shell">
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 260, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="history-sidebar"
          >
            <div className="sidebar-header">
              <button className="new-chat-btn" onClick={createNewChat}>
                <Plus size={16} />
                New Chat
              </button>
              <button onClick={() => setSidebarOpen(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.25rem', color: 'var(--muted)' }} title="Close sidebar">
                <PanelLeftClose size={20} />
              </button>
            </div>
            <div className="chat-list">
              <div style={{ padding: '0.5rem 0.75rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Recent</div>
               {chatSessions.length === 0 ? (
                <div style={{ padding: '0.5rem 0.75rem', fontSize: '0.85rem', color: 'var(--muted)' }}>No recent chats.</div>
              ) : (
                chatSessions.map((chat) => (
                  <div 
                    key={chat.id} 
                    className={`chat-item ${chat.id === currentSessionId ? 'active' : ''}`} 
                    onClick={() => loadSession(chat.id)}
                    style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '0.75rem', paddingRight: '2rem' }}
                  >
                    <MessageSquare size={16} style={{ flexShrink: 0, color: chat.id === currentSessionId ? 'var(--fg)' : 'var(--muted)' }} />
                    {editingChatId === chat.id ? (
                      <form onSubmit={(e) => handleRenameSave(e, chat.id)} style={{ flex: 1 }}>
                        <input
                          autoFocus
                          className="rename-input"
                          value={editingChatTitle}
                          onChange={(e) => setEditingChatTitle(e.target.value)}
                          onBlur={(e) => handleRenameSave(e, chat.id)}
                          style={{ width: '100%', background: 'transparent', border: 'none', color: 'inherit', outline: 'none', padding: 0, fontSize: 'inherit' }}
                        />
                      </form>
                    ) : (
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {chat.title}
                      </span>
                    )}
                    
                    <div className="chat-actions" style={{ position: 'absolute', right: '0.5rem', display: 'flex', gap: '4px' }}>
                      <button 
                        onClick={(e) => handleRenameStart(e, chat)}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '2px', color: 'var(--muted)' }}
                        title="Rename"
                      >
                        <Edit size={14} />
                      </button>
                      <button 
                        onClick={(e) => deleteSession(e, chat.id)}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '2px', color: 'var(--muted)' }}
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
              <div style={{ marginTop: '2rem', padding: '0.5rem 0.75rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                Specialists
                <Link href="/agents" style={{ color: 'var(--muted)', display: 'flex', alignItems: 'center' }} title="Manage Specialists">
                  <Plus size={14} />
                </Link>
              </div>
              <div className="skills-list" style={{ padding: '0 0.75rem' }}>
                {skillsAgents.length === 0 ? (
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)', padding: '0.5rem 0' }}>No specialists found.</div>
                ) : (
                  skillsAgents.map(agent => (
                    <div 
                      key={agent.id} 
                      className="skill-item"
                      title={agent.instructions}
                      style={{ padding: '0.5rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'help' }}
                    >
                      <span style={{ fontSize: '1rem' }}>{agent.icon || '🤖'}</span>
                      <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--fg)' }}>@{agent.name}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <section className="chat-col">
        <header className="topbar">
          <div className="brand" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '1rem' }}>
            {!sidebarOpen && (
              <button onClick={() => setSidebarOpen(true)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '0', color: 'var(--muted)' }} title="Open sidebar">
                <PanelLeft size={20} />
              </button>
            )}
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <h1 style={{ fontSize: '1.2rem', margin: 0, fontWeight: 600 }}>
                {currentSessionId ? chatSessions.find(s => s.id === currentSessionId)?.title || 'MCP Host' : 'MCP Host'}
              </h1>
              <span style={{ fontSize: '0.85rem', color: 'var(--muted)', display: 'block' }}>React Web Client</span>
            </div>
          </div>
          <div className="topbar-actions" style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <button
              onClick={() => {
                setMessages([]);
                setApprovals({});
                setExpandedApprovals({});
                setTrace([]);
                void fetch('/api/trace', { method: 'DELETE' }).catch(() => {});
              }}
              className="clear-btn"
              title="Clear Chat"
            >
              <Trash2 size={16} />
              Clear Chat
            </button>
            <div className="model-dropdown-container">
              <button
                type="button"
                className="model-dropdown-trigger"
                onClick={() => setModelPickerOpen(!modelPickerOpen)}
              >
                <span>{MODELS.find(m => m.id === modelId)?.label}</span>
                <ChevronDown size={14} style={{ transform: modelPickerOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
              </button>

              <AnimatePresence>
                {modelPickerOpen && (
                  <>
                    <div className="dropdown-overlay" onClick={() => setModelPickerOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                      className="model-dropdown-menu"
                    >
                      {MODELS.map((m) => (
                        <button
                          key={m.id}
                          className={`model-option ${m.id === modelId ? 'active' : ''}`}
                          onClick={() => {
                            setModelId(m.id);
                            setModelPickerOpen(false);
                          }}
                        >
                          <div className="option-label">{m.label}</div>
                          <div className="option-vendor">{m.vendor}</div>
                        </button>
                      ))}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <div className="messages" ref={messagesRef}>
          {messages.length === 0 && approvalList.length === 0 ? (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="empty-state"
            >
              <h3>Welcome to MCP Chat</h3>
              <div className="suggestions">
                <code onClick={() => setInput('List all posts.')}>List all posts.</code>
                <code onClick={() => setInput('Delete the first post.')}>Delete the first post.</code>
                <code onClick={() => setInput('Fetch the error logs and explain what went wrong.')}>Fetch the error logs and explain what went wrong.</code>
              </div>
            </motion.div>
          ) : null}

          <AnimatePresence initial={false}>
            {messages.map((m, i) => (
              <motion.div 
                key={`msg-${i}`}
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                className={`msg ${m.role}`}
              >
                {m.content ? (
                  m.role === 'assistant' ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content as string}</ReactMarkdown>
                  ) : (
                    Array.isArray(m.content) ? (
                      <div className="flex flex-col gap-2">
                        {m.content.map((c: any, idx: number) => {
                          if (c.type === 'text') return <span key={idx}>{c.text}</span>;
                          if (c.type === 'image') return <img key={idx} src={c.image} alt="attachment" className="max-w-[200px] max-h-[200px] rounded object-contain" />;
                          return null;
                        })}
                      </div>
                    ) : (
                      m.content
                    )
                  )
                ) : m.role === 'assistant' && busy && i === messages.length - 1 ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin opacity-50" />
                    Thinking...
                  </span>
                ) : ''}
              </motion.div>
            ))}

          </AnimatePresence>
        </div>

        <div className="composer-wrapper">
          {approvalList.length > 0 && (
            <motion.button
              type="button"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              onClick={() => setApprovalsModalOpen(true)}
              className={`approvals-trigger${pendingCount > 0 ? ' approvals-trigger--pending' : ''}`}
              title="Open approvals"
            >
              <ShieldAlert size={16} />
              <span className="approvals-trigger__label">Approvals</span>
              {pendingCount > 0 && (
                <span className="approvals-trigger__badge approvals-trigger__badge--pending">
                  {pendingCount} pending
                </span>
              )}
              {resolvedCount > 0 && (
                <span className="approvals-trigger__badge approvals-trigger__badge--done">
                  {resolvedCount} done
                </span>
              )}
            </motion.button>
          )}
          
          {attachments.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', padding: '8px 12px', overflowX: 'auto', background: 'var(--bg-card)', borderBottom: '1px solid var(--border)' }}>
              {attachments.map((att, i) => (
                <div key={i} style={{ position: 'relative', width: '64px', height: '64px', borderRadius: '4px', border: '1px solid var(--border)', overflow: 'hidden', flexShrink: 0 }}>
                  <img src={att.url} alt="attachment" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <button 
                    type="button"
                    onClick={() => setAttachments(prev => prev.filter((_, idx) => idx !== i))} 
                    style={{ position: 'absolute', top: '4px', right: '4px', background: 'rgba(0,0,0,0.5)', borderRadius: '50%', padding: '2px', color: 'white', border: 'none', cursor: 'pointer' }}
                  >
                    <XIcon size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div style={{ position: 'relative', width: '100%', maxWidth: '800px', pointerEvents: 'auto' }}>
            <AnimatePresence>
              {mentionDropdownOpen && filteredAgents.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="mention-dropdown"
                  style={{
                    position: 'absolute',
                    bottom: 'calc(100% + 12px)',
                    left: '0',
                    width: '300px',
                    background: 'rgba(255, 255, 255, 0.85)',
                    backdropFilter: 'blur(16px)',
                    WebkitBackdropFilter: 'blur(16px)',
                    borderRadius: '16px',
                    border: '1px solid var(--border)',
                    boxShadow: '0 20px 40px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.05)',
                    zIndex: 1000,
                    overflow: 'hidden',
                    padding: '6px',
                    pointerEvents: 'auto'
                  }}
                >
                  <div style={{ padding: '10px 14px', fontSize: '0.7rem', fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.1em', borderBottom: '1px solid var(--border)', marginBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
                    <span>Mention Specialist</span>
                    <span style={{ fontSize: '0.6rem', opacity: 0.6 }}>↑↓ to navigate • ↵ to select</span>
                  </div>
                  <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                    {filteredAgents.map((agent, i) => (
                      <button
                        key={agent.id}
                        type="button"
                        onMouseDown={(e) => {
                          // Use onMouseDown to prevent blur before click
                          e.preventDefault();
                          insertMention(agent.name);
                        }}
                        onMouseEnter={() => setMentionIndex(i)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          width: '100%',
                          padding: '10px 14px',
                          border: 'none',
                          background: i === mentionIndex ? 'var(--accent)' : 'transparent',
                          color: i === mentionIndex ? 'var(--accent-fg)' : 'var(--fg)',
                          textAlign: 'left',
                          cursor: 'pointer',
                          borderRadius: '10px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ 
                          width: '32px', 
                          height: '32px', 
                          borderRadius: '8px', 
                          background: i === mentionIndex ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.05)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.2rem'
                        }}>
                          {agent.icon || '🤖'}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}>
                          <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>@{agent.name}</span>
                          <span style={{ 
                            fontSize: '0.75rem', 
                            color: i === mentionIndex ? 'rgba(255,255,255,0.8)' : 'var(--muted)', 
                            whiteSpace: 'nowrap', 
                            overflow: 'hidden', 
                            textOverflow: 'ellipsis' 
                          }}>
                            {agent.description || 'Specialized AI Specialist'}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="composer"
              style={{ width: '100%', maxWidth: 'none' }}
            >
              <textarea
                ref={composerRef}
                value={input}
                onChange={(e) => handleInputChange(e.target.value)}
                onKeyDown={onKeyDown}
                onPaste={handlePaste}
                placeholder={listening ? 'Listening… speak now' : 'Type, attach, or paste an image…'}
                rows={1}
              />
              <input type="file" multiple accept="image/*" className="hidden" ref={fileInputRef} onChange={handleFileSelect} style={{ display: 'none' }} />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Attach image"
              >
                <ImageIcon className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => (speaking ? stopSpeaking() : setTtsEnabled((v) => !v))}
                title={speaking ? 'Stop speaking' : ttsEnabled ? 'Disable voice replies' : 'Enable voice replies'}
                aria-pressed={ttsEnabled}
                style={{ background: speaking ? 'var(--danger)' : ttsEnabled ? 'var(--accent, #4f46e5)' : undefined }}
              >
                {ttsEnabled || speaking ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={toggleListening}
                title={listening ? 'Stop listening' : 'Speak'}
                aria-pressed={listening}
                style={{ background: listening ? 'var(--danger)' : undefined }}
              >
                {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
              <button type="button" onClick={() => void submit()} disabled={busy || (!input.trim() && attachments.length === 0)}>
                {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              </button>
            </motion.div>
          </div>
        </div>
      </section>

      <aside className="trace-col">
        <div className="trace-head">
          <div>
            <strong>Tool call trace</strong>
            <small style={{ marginLeft: '8px' }}>{trace.length} events</small>
          </div>
          <button
            onClick={() => {
              setTrace([]);
              void fetch('/api/trace', { method: 'DELETE' }).catch(() => {});
            }}
            className="clear-btn"
            title="Clear Events"
          >
            <Trash2 size={14} />
            Clear
          </button>
        </div>
        <div className="trace-body" ref={traceRef}>
          {trace.length === 0 ? (
            <div className="empty-state">No MCP activity yet.</div>
          ) : (
            <AnimatePresence initial={false}>
              {trace.map((ev, i) => (
                <motion.div
                  key={`${ev.id}-${ev.kind}-${i}`}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <TraceEntry ev={ev} />
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
      </aside>

      <AnimatePresence>
        {approvalsModalOpen && (
          <motion.div
            key="approvals-modal"
            className="approvals-modal__backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setApprovalsModalOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Tool approvals"
              className="approvals-modal"
              initial={{ scale: 0.96, y: 16, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.96, y: 16, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
            >
              <header className="approvals-modal__header">
                <div className="approvals-modal__title">
                  <ShieldAlert size={18} />
                  <strong>Approvals</strong>
                  <span className="approvals-modal__subtitle">
                    {pendingCount > 0
                      ? `${pendingCount} pending · ${resolvedCount} resolved`
                      : `${resolvedCount} resolved`}
                  </span>
                </div>
                <div className="approvals-modal__tools">
                  {pendingCount > 0 && (
                    <>
                      <button type="button" className="approve" onClick={() => decideAll('approve')}>
                        Approve all
                      </button>
                      <button type="button" className="deny" onClick={() => decideAll('deny')}>
                        Deny all
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setApprovalsModalOpen(false)}
                    aria-label="Close approvals"
                  >
                    <XIcon size={16} />
                  </button>
                </div>
              </header>

              <div className="approvals-modal__list">
                {approvalList.length === 0 ? (
                  <div className="empty-state">No approvals yet.</div>
                ) : (
                  approvalList.map(({ request, status, decision }) => {
                    const expanded = !!expandedApprovals[request.id];
                    const isResolved = status === 'resolved';
                    return (
                      <div
                        key={request.id}
                        className={`approval-pill approval-pill--${status}${isResolved ? ` approval-pill--${decision}` : ''}${expanded ? ' open' : ''}`}
                      >
                        <div className="approval-pill__row">
                          <button
                            type="button"
                            className="approval-pill__toggle"
                            onClick={() => toggleApproval(request.id)}
                            aria-expanded={expanded}
                          >
                            <span className="approval-pill__chevron" aria-hidden>▸</span>
                            <AlertCircle size={14} className="approval-pill__icon" />
                            <code>{request.tool}</code>
                            {isResolved ? (
                              <span className={`approval-pill__status ${decision}`}>
                                {decision === 'approve' ? '✓ approved' : '✗ denied'}
                              </span>
                            ) : (
                              <span className="approval-pill__status pending">needs approval</span>
                            )}
                          </button>
                          {!isResolved && (
                            <div className="approval-pill__actions">
                              <button
                                type="button"
                                className="approve"
                                disabled={status !== 'pending'}
                                onClick={() => decide(request.id, 'approve')}
                              >
                                {status === 'approving' ? '…' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                className="deny"
                                disabled={status !== 'pending'}
                                onClick={() => decide(request.id, 'deny')}
                              >
                                {status === 'denying' ? '…' : 'Deny'}
                              </button>
                            </div>
                          )}
                        </div>
                        {expanded && (
                          <div className="approval-pill__body">
                            {request.reason && <p className="approval-pill__reason">{request.reason}</p>}
                            <pre>{JSON.stringify(request.args, null, 2)}</pre>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TraceEntry({ ev }: { ev: ToolTraceEvent }) {
  const time = new Date(ev.at).toLocaleTimeString();
  
  const getIconForEvent = () => {
    if (ev.kind === 'approval-needed') return <AlertCircle className="trace-icon warn" size={16} />;
    if (ev.kind === 'approval-resolved') return <CheckCircle className="trace-icon success" size={16} />;
    if (ev.kind === 'tool-error') return <XCircle className="trace-icon danger" size={16} />;
    
    const n = ev.name?.toLowerCase() || '';
    if (n.includes('create') || n.includes('add') || n.includes('insert')) return <PlusCircle className="trace-icon success" size={16} />;
    if (n.includes('delete') || n.includes('remove')) return <Trash2 className="trace-icon danger" size={16} />;
    if (n.includes('update') || n.includes('edit')) return <Edit className="trace-icon warn" size={16} />;
    if (n.includes('list') || n.includes('search') || n.includes('find')) return <Search className="trace-icon info" size={16} />;
    if (n.includes('get') || n.includes('read') || n.includes('view')) return <FileText className="trace-icon info" size={16} />;
    
    return <Wrench className="trace-icon default" size={16} />;
  };

  return (
    <div className="trace-entry">
      <div className="trace-header-row">
        <div className="trace-title">
          <motion.div
            initial={{ scale: 0.5, rotate: -45 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 15 }}
          >
            {getIconForEvent()}
          </motion.div>
          <span className={`kind ${ev.kind}`}>{ev.kind.replace('-', ' ')}</span>
          <span className="name">{ev.name}</span>
        </div>
        <div className="meta">
          {time}
          {typeof ev.durationMs === 'number' ? ` · ${ev.durationMs} ms` : ''}
        </div>
      </div>
      {ev.payload !== undefined ? <pre>{safeStringify(ev.payload)}</pre> : null}
    </div>
  );
}

function safeStringify(value: unknown): string {
  try {
    const s = JSON.stringify(value, null, 2);
    return s.length > 1200 ? `${s.slice(0, 1200)}\n… (truncated)` : s;
  } catch {
    return String(value);
  }
}
