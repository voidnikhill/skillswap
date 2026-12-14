import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  Send,
  MessageSquare,
  BookOpen,
  Sparkles,
  UserPlus,
  Zap,
} from 'lucide-react';
import {
  type EngineResult,
  type Member,
  type ChatMessage,
  type SendChatMessageInput,
  type SkillSwapState,
  getConversationMessages,
  getUnreadCountFromPeer,
} from '../lib/engine';
import { formatLedgerTimestamp } from '../lib/format';

interface MentorChatViewProps {
  state: SkillSwapState;
  currentMember: Member;
  selectedPeerId: string | null;
  selectedOfferId: string | null;
  autoReplyEnabled: boolean;
  typingPeerId: string | null;
  onToggleAutoReply: () => void;
  onSelectPeer: (peerId: string) => void;
  onSelectOfferContext: (offerId: string | null) => void;
  onSendMessage: (
    input: SendChatMessageInput,
    triggerMentorReply: boolean
  ) => EngineResult<{ chatMessage: ChatMessage }>;
  onMarkThreadRead: (peerId: string) => void;
  onViewOffer: (offerId: string) => void;
  onGoToAddMentor: () => void;
}

const QUICK_DOUBTS = [
  'What should I prepare or install before our session?',
  'Can we focus on a specific doubt from my current project?',
  'Is this session beginner-friendly if I am just getting started?',
  'When is your next open slot and how many credits is it?',
];

export function MentorChatView({
  state,
  currentMember,
  selectedPeerId,
  selectedOfferId,
  autoReplyEnabled,
  typingPeerId,
  onToggleAutoReply,
  onSelectPeer,
  onSelectOfferContext,
  onSendMessage,
  onMarkThreadRead,
  onViewOffer,
  onGoToAddMentor,
}: MentorChatViewProps) {
  const [draft, setDraft] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // List all other members sorted by unread count, then latest message timestamp
  const peers = useMemo(() => {
    return state.members
      .filter((m) => m.id !== currentMember.id)
      .map((peer) => {
        const msgs = getConversationMessages(state, currentMember.id, peer.id);
        const lastMsg = msgs[msgs.length - 1] ?? null;
        const unread = getUnreadCountFromPeer(state, currentMember.id, peer.id);
        const peerOffers = state.offers.filter((o) => o.mentorId === peer.id);
        return { peer, lastMsg, unread, peerOffers, messageCount: msgs.length };
      })
      .sort(
        (a, b) =>
          b.unread - a.unread ||
          (b.lastMsg?.timestamp ?? 0) - (a.lastMsg?.timestamp ?? 0) ||
          a.peer.name.localeCompare(b.peer.name)
      );
  }, [state, currentMember.id]);

  // Ensure a valid peer is always active
  const activePeerId =
    selectedPeerId &&
    selectedPeerId !== currentMember.id &&
    peers.some((p) => p.peer.id === selectedPeerId)
      ? selectedPeerId
      : peers[0]?.peer.id ?? null;

  const activePeerEntry = useMemo(
    () => peers.find((p) => p.peer.id === activePeerId) ?? null,
    [peers, activePeerId]
  );

  const conversation = useMemo(() => {
    if (!activePeerId) return [];
    return getConversationMessages(state, currentMember.id, activePeerId);
  }, [state, currentMember.id, activePeerId]);

  const isActivePeerTyping = Boolean(activePeerId && typingPeerId === activePeerId);

  // Offers relevant to this pair for topic tagging
  const relevantOffers = useMemo(() => {
    if (!activePeerId) return [];
    return state.offers.filter(
      (o) => o.mentorId === activePeerId || o.mentorId === currentMember.id
    );
  }, [state.offers, activePeerId, currentMember.id]);

  // Automatically mark incoming messages from active peer as read when viewed
  useEffect(() => {
    if (activePeerId && activePeerEntry && activePeerEntry.unread > 0) {
      onMarkThreadRead(activePeerId);
    }
  }, [activePeerId, activePeerEntry, onMarkThreadRead]);

  // Smooth scroll to latest message or typing indicator
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [conversation.length, isActivePeerTyping, activePeerId]);

  const submitMessage = () => {
    if (!activePeerId) return;
    setInlineError(null);

    const linkedOffer = selectedOfferId
      ? state.offers.find((o) => o.id === selectedOfferId)
      : undefined;

    const result = onSendMessage(
      {
        senderId: currentMember.id,
        recipientId: activePeerId,
        offerId: linkedOffer?.id,
        topicTitle: linkedOffer?.title,
        text: draft,
      },
      autoReplyEnabled
    );

    if (!result.ok) {
      setInlineError(result.message);
      return;
    }

    setDraft('');
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-50">
            Mentor Chat
          </h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base dark:text-slate-400">
            Two-way doubt resolution chat for{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-200">
              {currentMember.name}
            </strong>
            . Ask any mentor about sessions, prerequisites, or concepts and get immediate replies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={onToggleAutoReply}
            aria-pressed={autoReplyEnabled}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              autoReplyEnabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {autoReplyEnabled
                ? 'Mentor Auto-Reply: On'
                : 'Manual Mode (Switch Member to Reply)'}
            </span>
          </button>

          <button
            type="button"
            onClick={onGoToAddMentor}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Mentor</span>
          </button>
        </div>
      </section>

      {/* Two-Pane Spacious Chat Workspace */}
      <section className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        {/* Left Sidebar: Mentors & Peer Directory (4 cols) */}
        <aside
          aria-label="Mentor conversations"
          className="flex flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-5 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Mentors &amp; Peers
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {peers.length} available to chat
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
            {peers.map(({ peer, lastMsg, unread, peerOffers }) => {
              const isSelected = peer.id === activePeerId;
              const isTyping = typingPeerId === peer.id;
              const skillsSummary =
                peer.specialty ||
                peerOffers
                  .slice(0, 2)
                  .map((o) => o.category)
                  .filter((v, idx, arr) => arr.indexOf(v) === idx)
                  .join(' · ');

              return (
                <button
                  key={peer.id}
                  type="button"
                  onClick={() => {
                    onSelectPeer(peer.id);
                    onSelectOfferContext(null);
                    setInlineError(null);
                  }}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`flex w-full items-start gap-3.5 px-6 py-5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 ${
                    isSelected
                      ? 'bg-blue-50/70 dark:bg-blue-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      isSelected
                        ? 'bg-blue-600 text-white dark:bg-blue-500'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {peer.initials}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {peer.name}
                      </p>
                      {unread > 0 ? (
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 font-mono text-[11px] font-bold text-white tabular-nums dark:bg-blue-500">
                          {unread}
                        </span>
                      ) : lastMsg ? (
                        <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                          {formatLedgerTimestamp(lastMsg.timestamp)}
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {skillsSummary ? `Mentors ${skillsSummary}` : peer.major}
                    </p>

                    <p className="mt-2 line-clamp-1 text-xs text-slate-600 dark:text-slate-300">
                      {isTyping ? (
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          Typing a reply...
                        </span>
                      ) : lastMsg ? (
                        <>
                          {lastMsg.senderId === currentMember.id && (
                            <span className="font-semibold text-slate-500 dark:text-slate-400">
                              You:{' '}
                            </span>
                          )}
                          {lastMsg.text}
                        </>
                      ) : (
                        <span className="italic text-slate-400 dark:text-slate-500">
                          No messages yet — ask a doubt
                        </span>
                      )}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Main Pane: Active Thread & Composer (8 cols) */}
        <div className="flex min-h-[600px] flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          {activePeerEntry ? (
            <>
              {/* Conversation Header */}
              <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 px-6 py-5 sm:flex-row sm:items-center sm:px-8 dark:border-slate-800">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {activePeerEntry.peer.initials}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                      {activePeerEntry.peer.name}
                    </h2>
                    <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                      {activePeerEntry.peer.major}
                      {activePeerEntry.peer.specialty
                        ? ` · ${activePeerEntry.peer.specialty}`
                        : ` · ${activePeerEntry.peerOffers.length} skill ${
                            activePeerEntry.peerOffers.length === 1 ? 'offer' : 'offers'
                          }`}
                    </p>
                  </div>
                </div>

                {/* Optional Skill Topic Context Selector */}
                <div className="flex items-center gap-2">
                  <label htmlFor="chat-topic-select" className="sr-only">
                    Tag your doubt with a skill offer
                  </label>
                  <select
                    id="chat-topic-select"
                    value={selectedOfferId ?? ''}
                    onChange={(e) => onSelectOfferContext(e.target.value || null)}
                    className="h-10 max-w-[240px] truncate rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <option value="">Topic: General Doubt</option>
                    {relevantOffers.map((offer) => (
                      <option key={offer.id} value={offer.id}>
                        Re: {offer.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Mentor's Skills Quick Strip */}
              {activePeerEntry.peerOffers.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-slate-100 bg-slate-50/60 px-6 py-3 text-xs text-slate-600 sm:px-8 dark:border-slate-800/80 dark:bg-slate-950/40 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                    <BookOpen className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    Offers by {activePeerEntry.peer.name.split(' ')[0]}:
                  </span>
                  {activePeerEntry.peerOffers.map((offer) => (
                    <button
                      key={offer.id}
                      type="button"
                      onClick={() => onViewOffer(offer.id)}
                      className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      {offer.title} ({offer.creditCost} cr)
                    </button>
                  ))}
                </div>
              )}

              {/* Message Feed */}
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-7 sm:px-8">
                {conversation.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                    <MessageSquare
                      className="h-10 w-10 text-slate-300 dark:text-slate-600"
                      aria-hidden="true"
                    />
                    <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
                      Start a conversation with {activePeerEntry.peer.name.split(' ')[0]}
                    </h3>
                    <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                      {activePeerEntry.peer.bio}
                    </p>
                  </div>
                ) : (
                  conversation.map((msg) => {
                    const isOwn = msg.senderId === currentMember.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-5 py-3.5 sm:max-w-[75%] ${
                            isOwn
                              ? 'bg-blue-600 text-white dark:bg-blue-500'
                              : 'border border-slate-200/90 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100'
                          }`}
                        >
                          {msg.topicTitle && (
                            <p
                              className={`mb-1.5 text-[11px] font-semibold ${
                                isOwn
                                  ? 'text-blue-100'
                                  : 'text-blue-700 dark:text-blue-400'
                              }`}
                            >
                              Re: {msg.topicTitle}
                            </p>
                          )}
                          <p className="whitespace-pre-wrap text-sm leading-relaxed">
                            {msg.text}
                          </p>
                        </div>
                        <span className="mt-1.5 px-1 font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                          {isOwn ? 'You' : activePeerEntry.peer.name.split(' ')[0]} ·{' '}
                          {formatLedgerTimestamp(msg.timestamp)}
                        </span>
                      </div>
                    );
                  })
                )}

                {/* Responsive Typing Indicator while Mentor Composes Reply */}
                {isActivePeerTyping && (
                  <div className="flex flex-col items-start" aria-live="polite">
                    <div className="inline-flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-slate-50 px-5 py-3.5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-300">
                      <span className="font-medium">
                        {activePeerEntry.peer.name.split(' ')[0]} is typing
                      </span>
                      <span className="inline-flex gap-1" aria-hidden="true">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.2s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.1s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" />
                      </span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick Doubt Prompt Starters */}
              <div className="border-t border-slate-100 bg-slate-50/50 px-6 py-3 sm:px-8 dark:border-slate-800/80 dark:bg-slate-950/30">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                    Quick doubts:
                  </span>
                  {QUICK_DOUBTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => {
                        setDraft(prompt);
                        setInlineError(null);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-700 dark:hover:text-blue-400"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message Composer */}
              <form
                onSubmit={handleFormSubmit}
                className="border-t border-slate-200/80 bg-white px-6 py-5 sm:px-8 dark:border-slate-800 dark:bg-slate-900"
              >
                {inlineError && (
                  <p role="alert" className="mb-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {inlineError}
                  </p>
                )}

                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <label htmlFor="mentor-chat-input" className="sr-only">
                      Write your doubt or message to {activePeerEntry.peer.name}
                    </label>
                    <textarea
                      id="mentor-chat-input"
                      rows={2}
                      maxLength={1000}
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        if (inlineError) setInlineError(null);
                      }}
                      onKeyDown={handleKeyDown}
                      placeholder={`Ask ${activePeerEntry.peer.name.split(' ')[0]} a doubt... (Press Enter to send)`}
                      className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                    />
                  </div>

                  <button
                    type="submit"
                    className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-blue-700 active:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:hover:bg-blue-600"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Send</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-10 text-sm text-slate-500">
              Select a mentor from the left to begin chatting.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
