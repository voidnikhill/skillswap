import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Store,
  Wallet,
  CalendarCheck2,
  GraduationCap,
  MessageSquare,
  RotateCcw,
  Sun,
  Moon,
  AlertTriangle,
} from 'lucide-react';
import {
  type AddMentorInput,
  type Booking,
  type ChatMessage,
  type CreateOfferInput,
  type EngineResult,
  type Member,
  type Offer,
  type SendChatMessageInput,
  type SkillSwapState,
  addMentor,
  bookSession,
  cancelSession,
  completeSession,
  createOffer,
  deriveBalance,
  generateMentorReply,
  getUnreadCountForMember,
  markConversationRead,
  rateSession,
  sendChatMessage,
} from './lib/engine';
import {
  loadCurrentMemberId,
  loadState,
  loadTheme,
  resetDemoState,
  saveCurrentMemberId,
  saveState,
  saveTheme,
} from './lib/storage';
import { MarketplaceView } from './components/MarketplaceView';
import { WalletView } from './components/WalletView';
import { MySessionsView } from './components/MySessionsView';
import { MentorDeskView } from './components/MentorDeskView';
import { MentorChatView } from './components/MentorChatView';
import { OfferDetailModal } from './components/OfferDetailModal';
import { ToastContainer, type ToastItem } from './components/ToastContainer';

type NavTab = 'marketplace' | 'wallet' | 'sessions' | 'mentor' | 'chat';

const NAV_ITEMS: Array<{ id: NavTab; label: string; shortLabel: string; icon: typeof Store }> = [
  { id: 'marketplace', label: 'Marketplace', shortLabel: 'Market', icon: Store },
  { id: 'wallet', label: 'Wallet', shortLabel: 'Wallet', icon: Wallet },
  { id: 'sessions', label: 'My Sessions', shortLabel: 'Sessions', icon: CalendarCheck2 },
  { id: 'mentor', label: 'Mentor Desk', shortLabel: 'Mentor', icon: GraduationCap },
  { id: 'chat', label: 'Mentor Chat', shortLabel: 'Chat', icon: MessageSquare },
];

export default function App() {
  const [state, setState] = useState<SkillSwapState>(() => loadState());
  const [currentMemberId, setCurrentMemberId] = useState<string>(() => {
    const initial = loadState();
    const stored = loadCurrentMemberId(initial.members[0].id);
    return initial.members.some((m) => m.id === stored) ? stored : initial.members[0].id;
  });
  const [activeTab, setActiveTab] = useState<NavTab>('marketplace');
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [chatPeerId, setChatPeerId] = useState<string | null>(null);
  const [chatOfferContextId, setChatOfferContextId] = useState<string | null>(null);
  const [autoReplyEnabled, setAutoReplyEnabled] = useState<boolean>(true);
  const [typingPeerId, setTypingPeerId] = useState<string | null>(null);
  const replyTimerRef = useRef<number | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  // Keep relative timestamps & past/future slot states fresh in real time
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Sync dark mode class and native color-scheme on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    saveTheme(theme);
  }, [theme]);

  // Persist state on every update
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Persist selected demo member
  useEffect(() => {
    saveCurrentMemberId(currentMemberId);
  }, [currentMemberId]);

  const pushToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const currentMember = useMemo(
    () => state.members.find((m) => m.id === currentMemberId) ?? state.members[0],
    [state.members, currentMemberId]
  );

  const currentBalance = useMemo(
    () => deriveBalance(state, currentMember.id),
    [state, currentMember.id]
  );

  const selectedOffer = useMemo(
    () => (selectedOfferId ? state.offers.find((o) => o.id === selectedOfferId) ?? null : null),
    [state.offers, selectedOfferId]
  );

  const selectedOfferMentor = useMemo(
    () =>
      selectedOffer
        ? state.members.find((m) => m.id === selectedOffer.mentorId)
        : undefined,
    [state.members, selectedOffer]
  );

  const unreadChatCount = useMemo(
    () => getUnreadCountForMember(state, currentMember.id),
    [state, currentMember.id]
  );

  // ---------------------------------------------------------------------------
  // Pure Engine Action Wrappers (all business logic delegated to src/lib/engine.ts)
  // ---------------------------------------------------------------------------

  const handleMemberSwitch = (memberId: string) => {
    setCurrentMemberId(memberId);
    const member = state.members.find((m) => m.id === memberId);
    if (member) {
      const bal = deriveBalance(state, member.id);
      pushToast('success', `Switched to ${member.name} (${bal} credits).`);
    }
  };

  const handleBookSlot = (
    offerId: string,
    slotId: string
  ): { ok: boolean; message: string; booking?: Booking } => {
    const currentNow = Date.now();
    setNow(currentNow);
    const result = bookSession(
      state,
      { learnerId: currentMember.id, offerId, slotId },
      currentNow
    );
    if (result.ok && result.state) {
      setState(result.state);
      pushToast('success', result.message);
      return { ok: true, message: result.message, booking: result.data?.booking };
    }
    pushToast('error', result.message);
    return { ok: false, message: result.message };
  };

  const handleCancelBooking = (bookingId: string) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const result = cancelSession(
      state,
      { learnerId: currentMember.id, bookingId },
      currentNow
    );
    if (result.ok && result.state) {
      setState(result.state);
      pushToast('success', result.message);
    } else {
      pushToast('error', result.message);
    }
  };

  const handleCompleteBooking = (bookingId: string) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const result = completeSession(
      state,
      { mentorId: currentMember.id, bookingId },
      currentNow
    );
    if (result.ok && result.state) {
      setState(result.state);
      pushToast('success', result.message);
    } else {
      pushToast('error', result.message);
    }
  };

  const handleRateBooking = (bookingId: string, stars: number) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const result = rateSession(
      state,
      { learnerId: currentMember.id, bookingId, stars },
      currentNow
    );
    if (result.ok && result.state) {
      setState(result.state);
      pushToast('success', result.message);
    } else {
      pushToast('error', result.message);
    }
  };

  const handleCreateOffer = (
    input: CreateOfferInput
  ): EngineResult<{ offer: Offer }> => {
    const currentNow = Date.now();
    setNow(currentNow);
    const result = createOffer(state, input, currentNow);
    if (result.ok && result.state) {
      setState(result.state);
      pushToast('success', result.message);
    } else {
      pushToast('error', result.message);
    }
    return result;
  };

  const handleAddMentor = (
    input: AddMentorInput,
    switchImmediately: boolean
  ): EngineResult<{ member: Member }> => {
    const result = addMentor(state, input);
    if (result.ok && result.state && result.data?.member) {
      setState(result.state);
      if (switchImmediately) {
        setCurrentMemberId(result.data.member.id);
      }
      pushToast('success', result.message);
    } else {
      pushToast('error', result.message);
    }
    return result;
  };

  const handleOpenChatWith = useCallback((peerId: string, offerId?: string) => {
    setSelectedOfferId(null);
    setChatPeerId(peerId);
    setChatOfferContextId(offerId ?? null);
    setActiveTab('chat');
  }, []);

  const handleGoToAddMentor = useCallback(() => {
    setActiveTab('mentor');
    window.setTimeout(() => {
      document
        .getElementById('add-mentor-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const handleSendChatMessage = (
    input: SendChatMessageInput,
    triggerMentorReply: boolean
  ): EngineResult<{ chatMessage: ChatMessage }> => {
    const currentNow = Date.now();
    setNow(currentNow);
    const result = sendChatMessage(state, input, currentNow);
    if (result.ok && result.state) {
      setState(result.state);

      if (triggerMentorReply) {
        const mentorId = input.recipientId;
        const learnerId = input.senderId;
        const userText = input.text;
        const offerId = input.offerId;
        const topicTitle = input.topicTitle;

        if (replyTimerRef.current !== null) {
          window.clearTimeout(replyTimerRef.current);
        }
        setTypingPeerId(mentorId);

        replyTimerRef.current = window.setTimeout(() => {
          const replyNow = Date.now();
          setNow(replyNow);
          setState((latest) => {
            const replyText = generateMentorReply(
              latest,
              { mentorId, learnerId, userText, offerId },
              replyNow
            );
            const replyRes = sendChatMessage(
              latest,
              {
                senderId: mentorId,
                recipientId: learnerId,
                offerId,
                topicTitle,
                text: replyText,
              },
              replyNow
            );
            if (!replyRes.ok || !replyRes.state) return latest;
            return replyRes.state;
          });
          setTypingPeerId(null);
          replyTimerRef.current = null;
        }, 750);
      } else {
        pushToast('success', result.message);
      }
    } else {
      pushToast('error', result.message);
    }
    return result;
  };

  const handleMarkThreadRead = useCallback(
    (peerId: string) => {
      setState((prev) => markConversationRead(prev, currentMember.id, peerId));
    },
    [currentMember.id]
  );

  const handleResetDemo = () => {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    setTypingPeerId(null);
    const fresh = resetDemoState();
    setState(fresh);
    setCurrentMemberId(fresh.members[0].id);
    setSelectedOfferId(null);
    setChatPeerId(null);
    setChatOfferContextId(null);
    setNow(Date.now());
    setShowResetDialog(false);
    pushToast('success', 'Demo data restored to original seed state.');
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex min-h-screen flex-col bg-slate-50/90 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:h-20 sm:px-8 lg:gap-10 lg:px-10">
          {/* Zone 1: Top-Left Brand + Roll Number */}
          <div className="flex items-center gap-3.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('marketplace')}
              className="font-display text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-slate-50"
            >
              SkillSwap
            </button>
            <span
              className="hidden h-4 w-px bg-slate-200 sm:inline-block dark:bg-slate-700"
              aria-hidden="true"
            />
            <span className="font-mono text-xs font-semibold tracking-tight text-slate-600 whitespace-nowrap shrink-0 sm:text-[13px] dark:text-slate-300">
              Roll No: 4601040056
            </span>
          </div>

          {/* Zone 2: Primary Desktop Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              const showUnread = item.id === 'chat' && unreadChatCount > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative inline-flex items-center gap-1.5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    active
                      ? 'font-semibold text-blue-600 dark:text-blue-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <span>{item.label}</span>
                  {showUnread && (
                    <span className="font-mono text-xs font-bold text-blue-600 tabular-nums dark:text-blue-400">
                      ({unreadChatCount})
                    </span>
                  )}
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-underline"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      aria-hidden="true"
                      className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-blue-600 dark:bg-blue-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Member Switcher + Reset Demo + Theme Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center">
              <label htmlFor="member-switcher" className="sr-only">
                Switch active demo member
              </label>
              <select
                id="member-switcher"
                value={currentMember.id}
                onChange={(e) => handleMemberSwitch(e.target.value)}
                className="h-10 max-w-[165px] truncate rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 tabular-nums transition-colors hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none sm:max-w-none sm:px-3.5 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600"
              >
                {state.members.map((member) => {
                  const bal = deriveBalance(state, member.id);
                  return (
                    <option key={member.id} value={member.id}>
                      {member.name} ({bal} cr)
                    </option>
                  );
                })}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowResetDialog(true)}
              title="Reset demo data"
              aria-label="Reset demo data"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:px-3.5 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset demo</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              aria-pressed={theme === 'dark'}
              title={theme === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:px-3.5 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-4 w-4 text-slate-700" aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              ) : (
                <>
                  <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Tablet Secondary Nav Row (between md and lg where space is tighter) */}
        <nav
          aria-label="Tablet navigation"
          className="hidden border-t border-slate-100 px-8 py-2 md:flex md:items-center md:gap-8 lg:hidden dark:border-slate-800"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`py-1 text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'font-semibold text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 pt-8 pb-28 sm:px-8 sm:pt-12 md:pb-20 lg:px-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'marketplace' && (
              <MarketplaceView
                state={state}
                currentMember={currentMember}
                currentBalance={currentBalance}
                now={now}
                onSelectOffer={(id) => setSelectedOfferId(id)}
                onChatWithMentor={(mentorId, offerId) => handleOpenChatWith(mentorId, offerId)}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'wallet' && (
              <WalletView
                state={state}
                currentMember={currentMember}
                onBrowseMarketplace={() => setActiveTab('marketplace')}
                onExportSuccess={(msg) => pushToast('success', msg)}
              />
            )}

            {activeTab === 'sessions' && (
              <MySessionsView
                state={state}
                currentMember={currentMember}
                now={now}
                onCancelBooking={handleCancelBooking}
                onRateBooking={handleRateBooking}
                onBrowseMarketplace={() => setActiveTab('marketplace')}
                onChatWithMentor={(mentorId, offerId) => handleOpenChatWith(mentorId, offerId)}
              />
            )}

            {activeTab === 'mentor' && (
              <MentorDeskView
                state={state}
                currentMember={currentMember}
                now={now}
                onCreateOffer={handleCreateOffer}
                onAddMentor={handleAddMentor}
                onCompleteBooking={handleCompleteBooking}
                onSelectOffer={(id) => setSelectedOfferId(id)}
                onChatWithPeer={(peerId, offerId) => handleOpenChatWith(peerId, offerId)}
              />
            )}

            {activeTab === 'chat' && (
              <MentorChatView
                state={state}
                currentMember={currentMember}
                selectedPeerId={chatPeerId}
                selectedOfferId={chatOfferContextId}
                autoReplyEnabled={autoReplyEnabled}
                typingPeerId={typingPeerId}
                onToggleAutoReply={() => setAutoReplyEnabled((prev) => !prev)}
                onSelectPeer={setChatPeerId}
                onSelectOfferContext={setChatOfferContextId}
                onSendMessage={handleSendChatMessage}
                onMarkThreadRead={handleMarkThreadRead}
                onViewOffer={(id) => setSelectedOfferId(id)}
                onGoToAddMentor={handleGoToAddMentor}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Quiet Footer */}
      <footer className="hidden border-t border-slate-200/80 bg-white py-7 text-xs text-slate-500 md:block dark:border-slate-800/80 dark:bg-slate-900 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-8 lg:px-10">
          <p>
            SkillSwap · Peer Skill Exchange &amp; Time-Credit Platform ·{' '}
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
              Roll No: 4601040056
            </span>
          </p>
          <p>All data persisted locally in your browser via localStorage.</p>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 grid h-15 grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-sm md:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const showUnread = item.id === 'chat' && unreadChatCount > 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>
                {item.shortLabel}
                {showUnread ? ` (${unreadChatCount})` : ''}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Offer Detail & Slot Booking Modal */}
      <OfferDetailModal
        offer={selectedOffer}
        mentor={selectedOfferMentor}
        members={state.members}
        currentMemberId={currentMember.id}
        currentBalance={currentBalance}
        now={now}
        onClose={() => setSelectedOfferId(null)}
        onBookSlot={handleBookSlot}
        onChatWithMentor={(mentorId, offerId) => handleOpenChatWith(mentorId, offerId)}
      />

      {/* Reset Demo Confirmation Modal */}
      <AnimatePresence>
        {showResetDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-dialog-title"
            onClick={() => setShowResetDialog(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="reset-dialog-title"
                    className="text-lg font-bold text-slate-900 dark:text-slate-50"
                  >
                    Reset Demo Data?
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    This will restore all 5 demo members, 15 seeded skill offers, fresh relative time slots, bookings, and ledgers back to their initial state.
                  </p>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowResetDialog(false)}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="inline-flex min-h-[40px] items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  Reset Demo
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
    </MotionConfig>
  );
}
