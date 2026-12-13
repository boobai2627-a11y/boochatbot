import {
  ArrowUp,
  Cloud,
  Compass,
  Loader2,
  MapPin,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getCategoryDef } from '../config/categories';
import { isGeminiEnabled } from '../services/gemini';
import type { ChatMessage, PlaceResult } from '../types/business';
import { formatDistance } from '../utils/distance';

interface ChatAssistantProps {
  messages: ChatMessage[];
  isProcessing: boolean;
  isCloudSynced: boolean;
  onSendMessage: (text: string) => void;
  onClearChat: () => void;
  onSelectPlacePreview: (place: PlaceResult) => void;
}

const STARTER_PROMPTS = [
  'Find mobile shops near Gandhipuram',
  'Show grocery shops within 2 km',
  'Is there a pharmacy nearby?',
  'Find restaurants near me',
];

export function ChatAssistant({
  messages,
  isProcessing,
  isCloudSynced,
  onSendMessage,
  onClearChat,
  onSelectPlacePreview,
}: ChatAssistantProps) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isProcessing) return;
    setInput('');
    onSendMessage(trimmed);
  };

  return (
    <section
      aria-label="NearMe Assistant Chat"
      className="flex h-full min-w-0 flex-col bg-transparent"
    >
      {/* Clean SaaS Assistant Header */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-[#32CD32]/15">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#32CD32]/35 bg-[#32CD32] text-[#0B0B0C]">
            <Compass className="h-4 w-4 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[13px] font-semibold tracking-tight text-slate-900 dark:text-white">
                Ask NearMe
              </h2>
              <span
                className="inline-flex items-center gap-1 rounded-full bg-[#32CD32] px-1.5 py-0.5 text-[10px] font-bold text-[#0B0B0C]"
                title={
                  isGeminiEnabled()
                    ? 'Smart search powered by Gemini + Google Places'
                    : 'Rule-based query parser + Google Places'
                }
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#0B0B0C]" />
                AI Live
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
              Natural search across Google Places
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isCloudSynced && (
            <span
              title="Chat history synced to Cloud Firestore"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200/80 bg-white/80 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:border-[#32CD32]/25 dark:bg-[#141518] dark:text-[#32CD32]"
            >
              <Cloud className="h-3 w-3 text-emerald-600 dark:text-[#32CD32]" />
              Synced
            </span>
          )}
          {messages.length > 1 && (
            <button
              type="button"
              onClick={onClearChat}
              aria-label="Clear chat history"
              title="Clear chat history"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-white/[0.07] dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Fade-masked Quick Prompts Strip */}
      <div className="border-b border-slate-100 bg-slate-50/50 px-3.5 py-2 dark:border-[#32CD32]/15 dark:bg-white/[0.02]">
        <div className="no-scrollbar scroll-fade-right flex items-center gap-1.5 overflow-x-auto pr-5">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isProcessing}
              onClick={() => onSendMessage(prompt)}
              className="shrink-0 rounded-full border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-2xs transition hover:border-[#32CD32] hover:bg-[#32CD32] hover:text-[#0B0B0C] focus:outline-none focus:ring-2 focus:ring-[#32CD32]/35 disabled:opacity-50 dark:border-[#32CD32]/25 dark:bg-[#141518] dark:text-slate-200 dark:hover:border-[#32CD32] dark:hover:bg-[#32CD32] dark:hover:text-[#0B0B0C]"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Message Feed */}
      <div
        className="flex-1 space-y-3.5 overflow-y-auto px-3.5 py-4"
        aria-live="polite"
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <div
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200/90 bg-slate-50 text-emerald-600 dark:border-[#32CD32]/30 dark:bg-[#141518] dark:text-[#32CD32]"
                  aria-hidden="true"
                >
                  <Compass className="h-3.5 w-3.5" />
                </div>
              )}

              <div
                className={`min-w-0 space-y-2 rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  isUser
                    ? 'max-w-[82%] rounded-tr-sm bg-[#32CD32] font-semibold text-[#0B0B0C] shadow-[0_0_16px_rgba(50,205,50,0.3)]'
                    : msg.isError
                      ? 'max-w-[88%] rounded-tl-sm border border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
                      : 'max-w-[88%] rounded-tl-sm border border-slate-200/80 bg-slate-50/70 text-slate-800 dark:border-[#32CD32]/20 dark:bg-[#141518] dark:text-slate-100'
                }`}
              >
                <p className="whitespace-pre-line break-words">{msg.text}</p>

                {/* Inline Real Place Previews */}
                {msg.placesPreview && msg.placesPreview.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {msg.placesPreview.map((place) => {
                      const cat = getCategoryDef(place.categoryId);
                      return (
                        <button
                          key={place.id}
                          type="button"
                          onClick={() => onSelectPlacePreview(place)}
                          className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-slate-200/90 bg-white px-2.5 py-2 text-left text-xs shadow-2xs transition hover:border-[#32CD32]/60 hover:bg-emerald-50/20 focus:outline-none focus:ring-2 focus:ring-[#32CD32]/35 dark:border-[#32CD32]/20 dark:bg-[#0B0B0C] dark:hover:border-[#32CD32]/60 dark:hover:bg-[#141618]"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-slate-900 dark:text-white">
                              {place.name}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-slate-500 dark:text-zinc-400">
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full"
                                style={{ backgroundColor: cat.markerColor }}
                              />
                              <MapPin className="hidden h-3 w-3 shrink-0" />
                              <span className="truncate">
                                {place.categoryLabel}
                                {place.rating ? ` • ★ ${place.rating}` : ''}
                              </span>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-[#32CD32] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#0B0B0C]">
                            {formatDistance(place.distanceMeters)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Clarifying Suggestion Chips */}
                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {msg.suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        disabled={isProcessing}
                        onClick={() => onSendMessage(suggestion)}
                        className="rounded-full border border-[#32CD32]/50 bg-[#32CD32] px-2.5 py-1 text-xs font-bold text-[#0B0B0C] transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#32CD32]/40"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isProcessing && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
            <div className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-slate-50 dark:border-[#32CD32]/25 dark:bg-[#141518]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600 dark:text-[#32CD32]" />
            </div>
            <span>Finding real places nearby...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Chat Input */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200/80 p-3 dark:border-[#32CD32]/15"
      >
        <div className="flex items-center rounded-full border border-slate-200/90 bg-slate-100/70 p-1 pl-3.5 shadow-2xs transition focus-within:border-[#32CD32] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#32CD32]/25 dark:border-[#32CD32]/25 dark:bg-[#141518] dark:focus-within:border-[#32CD32] dark:focus-within:bg-[#181a1f]">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything nearby (e.g. cafes within 2 km)..."
            aria-label="Ask NearMe"
            className="min-w-0 flex-1 bg-transparent py-1.5 pr-2 text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-zinc-400"
          />
          <button
            type="submit"
            disabled={!input.trim() || isProcessing}
            aria-label="Send message"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#32CD32] text-[#0B0B0C] shadow-[0_0_12px_rgba(50,205,50,0.4)] transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#32CD32] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowUp className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>
      </form>
    </section>
  );
}
