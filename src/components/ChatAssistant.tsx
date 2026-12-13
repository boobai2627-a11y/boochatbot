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
      className="flex h-full min-w-0 flex-col bg-white dark:bg-[#101115]"
    >
      {/* Clean SaaS Assistant Header */}
      <div className="flex items-center justify-between border-b border-zinc-200/80 px-4 py-3 dark:border-white/[0.07]">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-teal-500/20 bg-teal-500/10 text-teal-700 dark:text-teal-300">
            <Compass className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[13px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                Ask NearMe
              </h2>
              <span
                className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                title={
                  isGeminiEnabled()
                    ? 'Smart search powered by Gemini + Google Places'
                    : 'Rule-based query parser + Google Places'
                }
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            </div>
            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
              Natural search across Google Places
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isCloudSynced && (
            <span
              title="Chat history synced to Cloud Firestore"
              className="inline-flex items-center gap-1 rounded-md border border-zinc-200/80 bg-zinc-50 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-400"
            >
              <Cloud className="h-3 w-3 text-teal-600 dark:text-teal-400" />
              Synced
            </span>
          )}
          {messages.length > 1 && (
            <button
              type="button"
              onClick={onClearChat}
              aria-label="Clear chat history"
              title="Clear chat history"
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-rose-600 dark:hover:bg-white/[0.07] dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Fade-masked Quick Prompts Strip */}
      <div className="border-b border-zinc-100 bg-zinc-50/50 px-3.5 py-2 dark:border-white/[0.05] dark:bg-white/[0.015]">
        <div className="no-scrollbar scroll-fade-right flex items-center gap-1.5 overflow-x-auto pr-5">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isProcessing}
              onClick={() => onSendMessage(prompt)}
              className="shrink-0 rounded-lg border border-zinc-200/90 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600 shadow-2xs transition hover:border-teal-500/50 hover:bg-teal-50/40 hover:text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30 disabled:opacity-50 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-teal-400/50 dark:hover:bg-teal-500/10 dark:hover:text-teal-200"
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
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-zinc-200/90 bg-zinc-50 text-teal-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-teal-400"
                  aria-hidden="true"
                >
                  <Compass className="h-3.5 w-3.5" />
                </div>
              )}

              <div
                className={`min-w-0 space-y-2 rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  isUser
                    ? 'max-w-[82%] rounded-tr-sm bg-zinc-900 text-white shadow-xs dark:bg-gradient-to-br dark:from-teal-600 dark:to-emerald-600 dark:text-white'
                    : msg.isError
                      ? 'max-w-[88%] rounded-tl-sm border border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
                      : 'max-w-[88%] rounded-tl-sm border border-zinc-200/80 bg-zinc-50/70 text-zinc-800 dark:border-white/[0.07] dark:bg-white/[0.03] dark:text-zinc-200'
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
                          className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-zinc-200/90 bg-white px-2.5 py-2 text-left text-xs shadow-2xs transition hover:border-teal-500/50 hover:bg-teal-50/20 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:border-white/[0.08] dark:bg-[#16181f] dark:hover:border-teal-400/50 dark:hover:bg-[#1b1e27]"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                              {place.name}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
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
                          <span className="shrink-0 rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-700 dark:bg-white/[0.07] dark:text-zinc-200">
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
                        className="rounded-lg border border-teal-500/30 bg-white px-2.5 py-1 text-xs font-medium text-teal-700 transition hover:bg-teal-50 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-300 dark:hover:bg-teal-500/20"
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
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex h-6 w-6 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 dark:border-white/[0.08] dark:bg-white/[0.04]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600 dark:text-teal-400" />
            </div>
            <span>Finding real places nearby...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Chat Input */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-zinc-200/80 bg-white p-3 dark:border-white/[0.07] dark:bg-[#101115]"
      >
        <div className="flex items-center rounded-xl border border-zinc-200/90 bg-zinc-100/70 p-1 pl-3 shadow-2xs transition focus-within:border-teal-500/70 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-500/20 dark:border-white/[0.09] dark:bg-white/[0.04] dark:focus-within:border-teal-400/60 dark:focus-within:bg-[#15171d]">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything nearby (e.g. cafes within 2 km)..."
            aria-label="Ask NearMe"
            className="min-w-0 flex-1 bg-transparent py-1.5 pr-2 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
          <button
            type="submit"
            disabled={!input.trim() || isProcessing}
            aria-label="Send message"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white shadow-2xs transition hover:bg-zinc-700 focus:outline-none focus:ring-2 focus:ring-teal-500/40 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </form>
    </section>
  );
}
