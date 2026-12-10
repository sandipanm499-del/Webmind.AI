/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AtomLogo, ColorAnimationMode } from './components/AtomLogo.tsx';
import { RelatedImage, ChatAttachment } from './types.ts';
import { AddToChatModal } from './components/AddToChatModal.tsx';
import { CameraViewfinderModal } from './components/CameraViewfinderModal.tsx';
import { ImageLightboxModal } from './components/ImageLightboxModal.tsx';

interface SourceItem {
  id: number;
  title: string;
  url: string;
  domain: string;
}

interface ChatMessageItem {
  role: 'user' | 'assistant';
  content: string;
  attachments?: ChatAttachment[];
  sources?: SourceItem[];
  images?: RelatedImage[];
  status?: string;
  promptReference?: string;
}

interface ChatThread {
  id: string;
  title: string;
  msgs: ChatMessageItem[];
}

export type VoiceAgeProfile = 'youthful' | 'natural' | 'mature';
type Theme = 'light' | 'dark';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c);

const safeSources = (list: any): SourceItem[] =>
  (Array.isArray(list) ? list : []).filter(s => s && typeof s.url === 'string' && /^https?:\/\//i.test(s.url));

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Formulate a clean, short spoken briefing of the prompt & direct output
function getShortSpokenBrief(promptText: string, botContent: string): string {
  const cleaned = botContent
    .replace(/\[\d+\]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*#`_~]/g, '')
    .replace(/###?\s+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(s => s.trim().length > 6);
  const coreAnswer = sentences.slice(0, 2).join(' ') || cleaned.slice(0, 200);

  if (promptText && promptText.trim()) {
    return `For prompt: ${promptText.trim()}. The answer is: ${coreAnswer}`;
  }
  return coreAnswer;
}

// Minimal, escape-first markdown parser
function renderMarkdown(text: string): string {
  const inline = (t: string) =>
    esc(t)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\[\d+\]/g, ''); // Hide/strip source citation brackets

  const out: string[] = [];
  let list = false;
  for (const line of text.split('\n')) {
    const li = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/);
    if (li) {
      if (!list) out.push('<ul>');
      list = true;
      out.push(`<li>${inline(li[1])}</li>`);
      continue;
    }
    if (list) {
      out.push('</ul>');
      list = false;
    }
    const h = line.match(/^#{1,4}\s+(.*)/);
    if (h) out.push(`<h4>${inline(h[1])}</h4>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push('</ul>');
  return out.join('');
}

const STARTER_CHIPS = ['Latest SpaceX news', 'Top tech headlines today', 'Explain how vaccines work'];

const loadChats = (): ChatThread[] => {
  try {
    const saved = localStorage.getItem('webmind-chats');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
    // Migrate the old single-chat history if present
    const old = localStorage.getItem('webmind-history');
    if (old) {
      const msgs = JSON.parse(old);
      if (Array.isArray(msgs) && msgs.length) {
        const first = msgs.find((m: ChatMessageItem) => m.role === 'user')?.content || 'Previous chat';
        return [{ id: 'legacy', title: String(first).slice(0, 40), msgs }];
      }
    }
  } catch {
    // Ignore
  }
  return [];
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export default function App() {
  const [chats, setChats] = useState<ChatThread[]>(loadChats);
  const [activeId, setActiveId] = useState<string | null>(() => chats[0]?.id ?? null);
  const activeRef = useRef<string | null>(activeId);

  const [history, setHistory] = useState<ChatMessageItem[]>(
    () => chats.find(c => c.id === activeId)?.msgs ?? []
  );

  const [inputVal, setInputVal] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [sideOpen, setSideOpen] = useState<boolean>(() => window.innerWidth > 760);

  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const t = localStorage.getItem('webmind-theme');
      if (t === 'light' || t === 'dark') return t;
    } catch {
      // Ignore
    }
    return 'light';
  });

  // Voice state
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [autoVoice, setAutoVoice] = useState<boolean>(() => {
    try {
      return localStorage.getItem('webmind-auto-voice') === 'true';
    } catch {
      return false;
    }
  });

  const [voiceAge, setVoiceAge] = useState<VoiceAgeProfile>(() => {
    try {
      const v = localStorage.getItem('webmind-voice-age');
      if (v === 'youthful' || v === 'natural' || v === 'mature') return v;
    } catch {
      // Ignore
    }
    return 'youthful';
  });

  const [animMode, setAnimMode] = useState<ColorAnimationMode>(() => {
    try {
      const saved = localStorage.getItem('webmind-anim-mode');
      if (
        saved === 'video-match' ||
        saved === 'monochrome' ||
        saved === 'gerua' ||
        saved === 'chromatic' ||
        saved === 'aurora' ||
        saved === 'neon' ||
        saved === 'solar'
      ) {
        return saved;
      }
    } catch {
      // Ignore
    }
    return 'video-match';
  });

  useEffect(() => {
    try {
      localStorage.setItem('webmind-anim-mode', animMode);
    } catch {
      // Ignore
    }
  }, [animMode]);

  const feedRef = useRef<HTMLElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortCtrlRef = useRef<AbortController | null>(null);

  // Attachments and Modal state
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);

  const speechRecRef = useRef<any>(null);

  const stopListening = useCallback(() => {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {}
      speechRecRef.current = null;
    }
    setIsListening(false);
  }, []);

  const handleToggleVoice = useCallback(() => {
    if (isListening) {
      stopListening();
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRec) {
      alert('Speech recognition is not supported in this browser. Please try Chrome, Edge, or Safari.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = navigator.language || 'en-US';

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) {
          setInputVal(transcript);
          if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
          }
        }
      };

      rec.onerror = (e: any) => {
        console.warn('Speech recognition error:', e.error);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      speechRecRef.current = rec;
      rec.start();
    } catch (err) {
      console.warn('Failed to start speech recognition:', err);
      setIsListening(false);
    }
  }, [isListening, stopListening]);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  // Persist chats whenever chats collection changes

  // Persist chats
  useEffect(() => {
    try {
      const trimmed = chats.slice(0, 30).map(c => ({ ...c, msgs: c.msgs.slice(-40) }));
      localStorage.setItem('webmind-chats', JSON.stringify(trimmed));
    } catch {
      // Ignore
    }
  }, [chats]);

  // Theme
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('webmind-theme', theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  // Sync voice preferences
  useEffect(() => {
    try {
      localStorage.setItem('webmind-auto-voice', String(autoVoice));
    } catch {
      // Ignore
    }
  }, [autoVoice]);

  useEffect(() => {
    try {
      localStorage.setItem('webmind-voice-age', voiceAge);
    } catch {
      // Ignore
    }
  }, [voiceAge]);

  const scrollRafRef = useRef<number | null>(null);
  const isPinnedToBottomRef = useRef(true);

  const handleFeedScroll = () => {
    if (!feedRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = feedRef.current;
    // Pinned if user is within 80px from bottom
    isPinnedToBottomRef.current = scrollHeight - scrollTop - clientHeight < 80;
  };

  const scrollToBottom = (instant = false) => {
    if (!feedRef.current) return;
    if (!isPinnedToBottomRef.current && !instant) return;

    if (instant) {
      if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
      return;
    }

    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      if (feedRef.current && isPinnedToBottomRef.current) {
        feedRef.current.scrollTop = feedRef.current.scrollHeight;
      }
      scrollRafRef.current = null;
    });
  };

  useEffect(() => {
    if (!busy) {
      scrollToBottom(false);
    }
  }, [activeId]);

  // Real-time Text-to-Speech Engine
  const stopSpeech = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingIndex(null);
  };

  const speakShortBrief = (promptText: string, botContent: string, index: number) => {
    if (!('speechSynthesis' in window)) return;

    window.speechSynthesis.cancel();
    const spokenText = getShortSpokenBrief(promptText, botContent);
    if (!spokenText.trim()) return;

    const utterance = new SpeechSynthesisUtterance(spokenText);

    if (voiceAge === 'youthful') {
      utterance.pitch = 1.25;
      utterance.rate = 1.05;
    } else if (voiceAge === 'mature') {
      utterance.pitch = 0.82;
      utterance.rate = 0.95;
    } else {
      utterance.pitch = 1.0;
      utterance.rate = 1.0;
    }

    const voices = window.speechSynthesis.getVoices();
    const naturalVoice =
      voices.find(
        v =>
          (v.lang.startsWith('en') || v.lang.startsWith('en-US')) &&
          (v.name.includes('Natural') ||
            v.name.includes('Google') ||
            v.name.includes('Samantha') ||
            v.name.includes('Karen') ||
            v.name.includes('Zira') ||
            v.name.includes('Alex'))
      ) || voices.find(v => v.lang.startsWith('en'));

    if (naturalVoice) {
      utterance.voice = naturalVoice;
    }

    utterance.onstart = () => setSpeakingIndex(index);
    utterance.onend = () => setSpeakingIndex(null);
    utterance.onerror = () => setSpeakingIndex(null);

    window.speechSynthesis.speak(utterance);
  };

  const handleAsk = async (text: string, currentAttachments?: ChatAttachment[]) => {
    const trimmed = text.trim();
    const hasAttachments = !!(currentAttachments && currentAttachments.length > 0);
    if ((!trimmed && !hasAttachments) || busy) return;

    stopSpeech();
    stopListening();

    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    setBusy(true);

    let currentId = activeRef.current;
    if (!currentId) {
      currentId = String(Date.now());
      activeRef.current = currentId;
      setActiveId(currentId);
    }

    const effectiveText = trimmed || (hasAttachments ? `Analyze attached ${currentAttachments!.map(a => a.name).join(', ')}` : '');
    const userMsg: ChatMessageItem = {
      role: 'user',
      content: effectiveText,
      attachments: hasAttachments ? [...currentAttachments!] : undefined,
    };
    const botPlaceholder: ChatMessageItem = {
      role: 'assistant',
      content: '',
      sources: [],
      status: '',
      promptReference: effectiveText,
    };

    const newHistory = [...history, userMsg, botPlaceholder];
    setHistory(newHistory);
    setInputVal('');
    setAttachments([]);
    isPinnedToBottomRef.current = true;
    scrollToBottom(true);

    // Sync initial prompt to chats list
    setChats(prev => {
      const exists = prev.some(c => c.id === currentId);
      if (exists) {
        return prev.map(c => (c.id === currentId ? { ...c, msgs: newHistory } : c));
      }
      return [{ id: currentId, title: effectiveText.slice(0, 40), msgs: newHistory }, ...prev];
    });

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    let answer = '';
    let sources: SourceItem[] = [];
    let images: RelatedImage[] = [];
    const botMsgIndex = newHistory.length - 1;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: [...history, userMsg].map(({ role, content, attachments: atts }) => ({
            role,
            content,
            attachments: atts?.map(a => ({
              id: a.id,
              name: a.name,
              size: a.size,
              type: a.type,
              mimeType: a.mimeType,
              textContent: a.textContent,
              dimensions: a.dimensions,
            })),
          })),
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Request failed.');
      }

      if (!res.body) throw new Error('ReadableStream not supported.');

      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buf += dec.decode(value, { stream: true });
        const parts = buf.split('\n\n');
        buf = parts.pop() || '';

        for (const part of parts) {
          const ev = /^event: (.+)$/m.exec(part)?.[1];
          const dataMatch = /^data: (.+)$/m.exec(part)?.[1];
          let data: any = {};
          try {
            data = JSON.parse(dataMatch || '{}');
          } catch {
            // Ignore parse errors
          }

          if (ev === 'status') {
            const statusText = data.text || '';
            setHistory(prev => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last && last.role === 'assistant') {
                updated[updated.length - 1] = { ...last, status: statusText };
              }
              return updated;
            });
            scrollToBottom(false);
          } else if (ev === 'images') {
            images = Array.isArray(data) ? data : [];
            setHistory(prev => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last && last.role === 'assistant') {
                updated[updated.length - 1] = { ...last, images };
              }
              return updated;
            });
            scrollToBottom(false);
          } else if (ev === 'sources') {
            sources = safeSources(data);
            setHistory(prev => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last && last.role === 'assistant') {
                updated[updated.length - 1] = { ...last, sources };
              }
              return updated;
            });
            scrollToBottom(false);
          } else if (ev === 'token') {
            answer += data.text || '';
            setHistory(prev => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last && last.role === 'assistant') {
                updated[updated.length - 1] = {
                  ...last,
                  content: answer,
                  status: '',
                };
              }
              return updated;
            });
            scrollToBottom(false);
          } else if (ev === 'error') {
            throw new Error(data.text || 'Processing error');
          }
        }
      }

      if (!answer) throw new Error('No answer came back. Try again.');

      const finalAssistantMsg: ChatMessageItem = {
        role: 'assistant',
        content: answer,
        sources,
        images,
        status: '',
        promptReference: trimmed,
      };

      setHistory(prev => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.role === 'assistant') {
          updated[updated.length - 1] = finalAssistantMsg;
        }
        return updated;
      });

      // Update chats list once stream is fully finished
      setChats(prev =>
        prev.map(c => {
          if (c.id === currentId) {
            const msgs = [...c.msgs];
            if (msgs.length > 0 && msgs[msgs.length - 1].role === 'assistant') {
              msgs[msgs.length - 1] = finalAssistantMsg;
            } else {
              msgs.push(finalAssistantMsg);
            }
            return { ...c, msgs };
          }
          return c;
        })
      );

      scrollToBottom(false);

      if (autoVoice && answer) {
        speakShortBrief(trimmed, answer, botMsgIndex);
      }
    } catch (err: any) {
      const isAbort = err.name === 'AbortError';
      const finalBotMsg: ChatMessageItem =
        isAbort && answer
          ? { role: 'assistant', content: answer, sources, status: '', promptReference: trimmed }
          : {
              role: 'assistant',
              content: isAbort ? 'Stopped.' : `⚠️ ${err.message || 'Something went wrong.'}`,
              sources: [],
              status: '',
              promptReference: trimmed,
            };

      setHistory(prev => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.role === 'assistant') {
          updated[updated.length - 1] = finalBotMsg;
        }
        return updated;
      });

      setChats(prev =>
        prev.map(c => {
          if (c.id === currentId) {
            const msgs = [...c.msgs];
            if (msgs.length > 0 && msgs[msgs.length - 1].role === 'assistant') {
              msgs[msgs.length - 1] = finalBotMsg;
            } else {
              msgs.push(finalBotMsg);
            }
            return { ...c, msgs };
          }
          return c;
        })
      );
    } finally {
      setBusy(false);
      abortCtrlRef.current = null;
      textareaRef.current?.focus();
    }
  };

  const handleStop = () => {
    if (abortCtrlRef.current) {
      abortCtrlRef.current.abort();
    }
    stopSpeech();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) {
      handleStop();
      return;
    }
    handleAsk(inputVal, attachments);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!busy) {
        handleAsk(inputVal, attachments);
      }
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputVal(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  };

  const closeSideOnMobile = () => {
    if (window.innerWidth <= 760) setSideOpen(false);
  };

  const handleNewChat = () => {
    if (busy) return;
    stopSpeech();
    activeRef.current = null;
    setActiveId(null);
    setHistory([]);
    closeSideOnMobile();
    textareaRef.current?.focus();
  };

  const openChat = (id: string) => {
    if (busy) return;
    const c = chats.find(x => x.id === id);
    if (!c) return;
    stopSpeech();
    activeRef.current = id;
    setActiveId(id);
    setHistory(c.msgs);
    closeSideOnMobile();
    isPinnedToBottomRef.current = true;
    setTimeout(() => scrollToBottom(true), 40);
  };

  const deleteChat = (id: string) => {
    if (busy && id === activeRef.current) return;
    setChats(prev => prev.filter(c => c.id !== id));
    if (activeRef.current === id) {
      stopSpeech();
      activeRef.current = null;
      setActiveId(null);
      setHistory([]);
    }
  };

  const handleCopy = async (text: string, index: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      // Ignore
    }
  };

  const activeTitle = chats.find(c => c.id === activeId)?.title || '';
  const shownChats = chats.filter(c => c.title.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      {/* Sidebar */}
      <aside className={`side ${sideOpen ? 'open' : ''}`}>
        <div className="side-top">
          <AtomLogo size="sm" animMode={animMode} className="sidebar-atom" />
          <span className="wm">
            WebMind <b>AI</b>
          </span>
          <button type="button" className="icon" onClick={() => setSideOpen(false)} aria-label="Close sidebar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="M9 4v16" />
            </svg>
          </button>
        </div>

        <button type="button" className="nav-new" onClick={handleNewChat}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          New chat
        </button>

        <label className="find">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search chats" aria-label="Search chats" />
        </label>

        <div className="sec">Recents</div>
        <div className="chat-list">
          {shownChats.length === 0 && <div className="empty">No chats yet</div>}
          {shownChats.map(c => (
            <div
              key={c.id}
              className={`chat ${c.id === activeId ? 'on' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => openChat(c.id)}
              onKeyDown={e => {
                if (e.key === 'Enter') openChat(c.id);
              }}
            >
              <span>{c.title}</span>
              <button
                type="button"
                className="x"
                aria-label="Delete chat"
                onClick={e => {
                  e.stopPropagation();
                  deleteChat(c.id);
                }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </aside>
      {sideOpen && <div className="scrim" onClick={() => setSideOpen(false)} />}

      <div className="main">
        <header>
          <div className="hl">
            <button type="button" className="icon" onClick={() => setSideOpen(o => !o)} aria-label="Toggle sidebar">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <path d="M9 4v16" />
              </svg>
            </button>
            <span className="ttl">{activeTitle}</span>
          </div>

          <div className="hdr-controls">
            <select
              className="color-anim-select"
              value={animMode}
              onChange={e => setAnimMode(e.target.value as ColorAnimationMode)}
              title="Quantum Color Animation Style"
              aria-label="Quantum Color Animation Style"
            >
              <option value="video-match">✨ Cooking Quantum (Video)</option>
              <option value="gerua">🔥 Gerua (Saffron)</option>
              <option value="monochrome">🖤 Classic Ink (Monochrome)</option>
              <option value="chromatic">🌈 Chromatic</option>
              <option value="aurora">🌌 Aurora</option>
              <option value="neon">⚡ Neon</option>
              <option value="solar">☀️ Solar</option>
            </select>

            <select
              className="voice-select"
              value={voiceAge}
              onChange={e => {
                setVoiceAge(e.target.value as VoiceAgeProfile);
                stopSpeech();
              }}
              title="Voice Age & Tone Profile"
              aria-label="Voice Age & Tone Profile"
            >
              <option value="youthful">🌟 Youthful</option>
              <option value="natural">🎙️ Natural</option>
              <option value="mature">🏛️ Mature</option>
            </select>

            <button
              type="button"
              className={`voice-pill ${autoVoice ? 'on' : ''}`}
              onClick={() => {
                setAutoVoice(!autoVoice);
                if (autoVoice) stopSpeech();
              }}
              title={autoVoice ? 'Auto-Voice is ON (reads short answer automatically)' : 'Auto-Voice is OFF (click to enable)'}
            >
              <span>{autoVoice ? '🔊 ON' : '🔈 OFF'}</span>
            </button>

            <button
              type="button"
              className="icon"
              onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="Switch theme"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z" />
                </svg>
              )}
            </button>
          </div>
        </header>

        {/* Feed Container */}
        <main id="feed" ref={feedRef} onScroll={handleFeedScroll} aria-live="polite">
          <div className="col">
            {history.length === 0 ? (
              <div className="hero" id="hero">
                <div className="hero-emblem-wrap">
                  <AtomLogo size="xl" animMode={animMode} isSpinning={busy} glow />
                </div>
                <h1>{greeting()}</h1>
                <p>Ask anything. I answer from general knowledge and search the web when you need current information.</p>
                <div className="chips">
                  {STARTER_CHIPS.map(chipText => (
                    <button key={chipText} type="button" className="chip" onClick={() => handleAsk(chipText)}>
                      {chipText}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              history.map((msg, idx) => {
                if (msg.role === 'user') {
                  return (
                    <div key={idx} className="msg user">
                      <div className="bubble">
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="msg-attachments-container">
                            {msg.attachments.map(att => (
                              <div key={att.id} className={`msg-att-item ${att.type}`}>
                                {att.type === 'image' && att.dataUrl ? (
                                  <div
                                    className="msg-att-img-card"
                                    onClick={() => setLightboxImage({ url: att.dataUrl!, title: att.name })}
                                    title="Click to view full image"
                                  >
                                    <img src={att.dataUrl} alt={att.name} />
                                    <div className="msg-att-zoom-badge">
                                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                        <circle cx="11" cy="11" r="8" />
                                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                                      </svg>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="msg-att-file-card">
                                    <span className="msg-file-icon">📄</span>
                                    <div className="msg-file-info">
                                      <span className="msg-file-name">{att.name}</span>
                                      <span className="msg-file-size">{formatBytes(att.size)}</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        {msg.content && <div className="msg-user-text">{msg.content}</div>}
                      </div>
                    </div>
                  );
                }

                const sources = msg.sources || [];
                const isLatest = idx === history.length - 1;
                const isSpeakingThis = speakingIndex === idx;

                let promptText = msg.promptReference || '';
                if (!promptText && idx > 0 && history[idx - 1].role === 'user') {
                  promptText = history[idx - 1].content;
                }

                return (
                  <div key={idx} className="msg bot">
                    <div className="avatar">
                      <AtomLogo
                        size="sm"
                        animMode={animMode}
                        isSpinning={busy && isLatest}
                        glow={isLatest}
                      />
                    </div>
                    <div className="card">
                      {msg.content ? (
                        <div className="body">
                          <span dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
                          {busy && isLatest && <span className="cursor-blink" aria-hidden="true" />}
                        </div>
                      ) : (
                        busy && isLatest && (
                          <div className="body">
                            <span className="cursor-blink" aria-hidden="true" />
                          </div>
                        )
                      )}

                      {msg.images && msg.images.length > 0 && (
                        <div className="related-images-row">
                          {msg.images.map((img, iIdx) => (
                            <a
                              key={iIdx}
                              href={img.sourceUrl || img.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="related-image-item"
                              title={`${img.title} (Click to open full web image)`}
                            >
                              <img
                                src={img.url}
                                alt={img.title}
                                loading="lazy"
                                onError={e => {
                                  (e.currentTarget.parentElement as HTMLElement).style.display = 'none';
                                }}
                              />
                              <div className="image-overlay-title">
                                <span>{img.title}</span>
                              </div>
                            </a>
                          ))}
                        </div>
                      )}

                      {msg.content && (
                        <div className="card-actions">
                          <button
                            type="button"
                            className={`voice-btn ${isSpeakingThis ? 'active' : ''}`}
                            onClick={() => {
                              if (isSpeakingThis) {
                                stopSpeech();
                              } else {
                                speakShortBrief(promptText, msg.content, idx);
                              }
                            }}
                            title="Read prompt and short answer aloud in real time"
                          >
                            {isSpeakingThis ? (
                              <>
                                <span className="wave-dot" />
                                <span>Stop Voice</span>
                              </>
                            ) : (
                              <>
                                <span>🔊</span>
                                <span>Read Brief</span>
                              </>
                            )}
                          </button>

                          <button type="button" className="copy" onClick={() => handleCopy(msg.content, idx)}>
                            {copiedIndex === idx ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </main>

        {/* Message Input Form */}
        <form id="form" onSubmit={handleSubmit}>
          <div className="box">
            {/* Attachment preview chips above input */}
            {attachments.length > 0 && (
              <div className="prompt-attachments-bar">
                {attachments.map(att => (
                  <div key={att.id} className={`prompt-att-chip ${att.type}`}>
                    {att.type === 'image' && att.dataUrl ? (
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        className="prompt-chip-thumb"
                        onClick={() => setLightboxImage({ url: att.dataUrl!, title: att.name })}
                        title="View photo"
                      />
                    ) : (
                      <span className="prompt-chip-doc-icon">📄</span>
                    )}
                    <span className="prompt-chip-name" title={att.name}>
                      {att.name}
                    </span>
                    <button
                      type="button"
                      className="prompt-chip-remove"
                      onClick={() => setAttachments(prev => prev.filter(a => a.id !== att.id))}
                      title="Remove"
                      aria-label="Remove attachment"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="input-row">
              {/* Left Circle Button: "+" (Camera, Photos, Files) */}
              <button
                type="button"
                className="prompt-circle-btn plus-btn"
                onClick={() => setIsAddModalOpen(true)}
                title="Add to chat (Camera, Photos, Files)"
                aria-label="Add to chat"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </button>

              <textarea
                ref={textareaRef}
                id="input"
                rows={1}
                value={inputVal}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={isListening ? 'Listening… speak now' : 'Ask anything…'}
                aria-label="Message"
              />

              <div className="input-actions-right">
                {/* Right Circle Button: Voice waveform */}
                <button
                  type="button"
                  className={`prompt-circle-btn voice-waveform-btn ${isListening ? 'listening' : ''}`}
                  onClick={handleToggleVoice}
                  title={isListening ? 'Listening… tap to stop' : 'Voice input (Speech to Text)'}
                  aria-label="Voice input"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <line x1="4" y1="9" x2="4" y2="15" className="wave-bar bar-1" />
                    <line x1="8" y1="5" x2="8" y2="19" className="wave-bar bar-2" />
                    <line x1="12" y1="2" x2="12" y2="22" className="wave-bar bar-3" />
                    <line x1="16" y1="7" x2="16" y2="17" className="wave-bar bar-4" />
                    <line x1="20" y1="10" x2="20" y2="14" className="wave-bar bar-5" />
                  </svg>
                </button>

                {/* Send / Stop button */}
                {(inputVal.trim() || attachments.length > 0 || busy) && (
                  <button
                    id="send"
                    type="submit"
                    disabled={!busy && !inputVal.trim() && attachments.length === 0}
                    aria-label={busy ? 'Stop generating' : 'Send message'}
                    title={busy ? 'Stop generating' : 'Send message (Enter)'}
                  >
                    {busy ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                        <rect x="5" y="5" width="14" height="14" rx="2" />
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="12" y1="19" x2="12" y2="5" />
                        <polyline points="5 12 12 5 19 12" />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>

        <p className="note">WebMind AI can make mistakes. Verify important information.</p>
      </div>

      {/* Modals for Add to Chat, Camera Viewfinder, and Image Lightbox */}
      <AddToChatModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddAttachments={(newAtts) => setAttachments(prev => [...prev, ...newAtts])}
        onRequestCameraViewfinder={() => setIsCameraModalOpen(true)}
      />

      <CameraViewfinderModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={(att) => setAttachments(prev => [...prev, att])}
      />

      <ImageLightboxModal
        isOpen={!!lightboxImage}
        imageUrl={lightboxImage?.url || null}
        imageTitle={lightboxImage?.title}
        onClose={() => setLightboxImage(null)}
      />
    </>
  );
}
