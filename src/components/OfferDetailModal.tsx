import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  Star,
  Clock,
  Calendar,
  Coins,
  CheckCircle2,
  AlertCircle,
  Lock,
  MessageSquare,
} from 'lucide-react';
import {
  type Booking,
  type Member,
  type Offer,
  getOfferRatingStats,
  getOpenSlots,
} from '../lib/engine';
import { formatRelativeTime, formatTimeRange } from '../lib/format';
import { CATEGORY_MEDIA } from '../lib/media';
import { MediaImage } from './MediaImage';

interface OfferDetailModalProps {
  offer: Offer | null;
  mentor: Member | undefined;
  members: Member[];
  currentMemberId: string;
  currentBalance: number;
  now: number;
  onClose: () => void;
  onBookSlot: (offerId: string, slotId: string) => { ok: boolean; message: string; booking?: Booking };
  onChatWithMentor: (mentorId: string, offerId: string) => void;
}

export function OfferDetailModal({
  offer,
  mentor,
  members,
  currentMemberId,
  currentBalance,
  now,
  onClose,
  onBookSlot,
  onChatWithMentor,
}: OfferDetailModalProps) {
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmedBooking(null);
    setInlineError(null);
  }, [offer?.id]);

  useEffect(() => {
    if (!offer) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [offer, onClose]);

  const isOwnOffer = offer ? offer.mentorId === currentMemberId : false;
  const ratingStats = offer ? getOfferRatingStats(offer) : { average: 0, count: 0 };
  const openSlots = offer ? getOpenSlots(offer, now) : [];
  const sortedSlots = offer ? [...offer.slots].sort((a, b) => a.startTime - b.startTime) : [];

  const memberNameById = (id: string | null) =>
    members.find((m) => m.id === id)?.name ?? 'Member';

  const handleBookClick = (slotId: string) => {
    if (!offer) return;
    setInlineError(null);
    const res = onBookSlot(offer.id, slotId);
    if (res.ok && res.booking) {
      setConfirmedBooking(res.booking);
    } else if (!res.ok) {
      setInlineError(res.message);
    }
  };

  return (
    <AnimatePresence>
      {offer && (
        <motion.div
          key="offer-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="offer-modal-title"
          onClick={onClose}
        >
          <motion.div
            key="offer-modal-panel"
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Visual Editorial Cover Header */}
            <div className="relative h-44 w-full shrink-0 sm:h-52">
              <MediaImage
                asset={CATEGORY_MEDIA[offer.category]}
                priority
                className="h-full w-full"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/20"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close offer details"
                className="absolute top-4 right-4 rounded-xl bg-slate-950/55 p-2.5 text-white backdrop-blur-xs transition-colors hover:bg-slate-950/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="absolute right-7 bottom-5 left-7 sm:right-8 sm:left-8">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-white/85 sm:text-sm">
                  <span className="font-semibold text-white">{offer.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{offer.level}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{offer.duration} min</span>
                  {openSlots.length === 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-rose-300">Fully Booked</span>
                    </>
                  )}
                </div>
                <h2
                  id="offer-modal-title"
                  className="mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
                >
                  {offer.title}
                </h2>
              </div>
            </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-7 py-6 sm:px-8 sm:py-7">
          {/* Mentor & Key Numbers */}
          <div className="flex flex-col justify-between gap-5 border-b border-slate-200/80 pb-6 sm:flex-row sm:items-center dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {mentor?.initials ?? '??'}
              </div>
              <div>
                <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {mentor?.name ?? 'Unknown Mentor'}
                  {isOwnOffer && (
                    <span className="ml-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                      (You)
                    </span>
                  )}
                </p>
                <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                  {mentor?.major}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-6 text-sm">
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" />
                <span className="font-semibold tabular-nums">
                  {ratingStats.count > 0 ? ratingStats.average.toFixed(1) : 'New'}
                </span>
                <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  ({ratingStats.count})
                </span>
              </div>

              <div className="flex items-center gap-1.5 font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-50">
                <Coins className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>
                  {offer.creditCost} {offer.creditCost === 1 ? 'credit' : 'credits'}
                </span>
              </div>

              {!isOwnOffer && (
                <button
                  type="button"
                  onClick={() => onChatWithMentor(offer.mentorId, offer.id)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 whitespace-nowrap transition-colors hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80"
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  Ask Mentor
                </button>
              )}
            </div>
          </div>

          <p className="mt-6 text-base leading-relaxed text-slate-600 dark:text-slate-300">
            {offer.description}
          </p>

          {/* Own Offer Notice */}
          {isOwnOffer && (
            <div className="mt-5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
              <Lock className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span>
                This is your own skill offer. Members cannot book their own sessions. Manage bookings from the Mentor Desk.
              </span>
            </div>
          )}

          {/* Confirmation Banner */}
          {confirmedBooking && (
            <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-5 py-4 text-sm text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-100">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="font-semibold">
                    Booking confirmed —{' '}
                    <span className="font-mono">{confirmedBooking.id}</span>
                  </p>
                  <p className="mt-1 text-emerald-800 dark:text-emerald-200">
                    {formatTimeRange(confirmedBooking.startTime, confirmedBooking.duration)} ·{' '}
                    {confirmedBooking.creditCost} credits deducted from your wallet. Credits transfer to {mentor?.name} only after completion.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Inline Error Banner */}
          {inlineError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 px-5 py-4 text-sm text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-100"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{inlineError}</span>
            </div>
          )}

          {/* Slots List */}
          <div className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Available Time Slots
              </h3>
              <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                {openSlots.length} open of {offer.slots.length} listed · Your balance: {currentBalance} cr
              </span>
            </div>

            <div className="mt-4 divide-y divide-slate-200/80 rounded-2xl border border-slate-200/90 dark:divide-slate-800 dark:border-slate-800">
              {sortedSlots.map((slot) => {
                const isPast = slot.startTime <= now;
                const isTaken = slot.bookedBy !== null;
                const isOpen = !isPast && !isTaken;
                const bookedBySelf = slot.bookedBy === currentMemberId;

                return (
                  <div
                    key={slot.id}
                    className="flex flex-col justify-between gap-4 px-5 py-4.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        <Calendar className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                        <span>{formatTimeRange(slot.startTime, offer.duration)}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2 pl-6.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{formatRelativeTime(slot.startTime, now)}</span>
                        {isTaken && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              Booked by {bookedBySelf ? 'You' : memberNameById(slot.bookedBy)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 pl-6.5 sm:pl-0">
                      {isOpen ? (
                        <button
                          type="button"
                          disabled={isOwnOffer}
                          onClick={() => handleBookClick(slot.id)}
                          className={`inline-flex min-h-[44px] items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                            isOwnOffer
                              ? 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500'
                              : 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-600'
                          }`}
                        >
                          {isOwnOffer ? 'Your Offer' : `Book · ${offer.creditCost} cr`}
                        </button>
                      ) : isTaken ? (
                        <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {bookedBySelf ? 'Booked by you' : 'Taken'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                          Past slot
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Policy Footer Note */}
          <p className="mt-6 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Cancellation policy: Cancel 2+ hours before start for a 100% credit refund, or under 2 hours for a 50% refund (rounded down). Max 3 active bookings per member; overlapping sessions are automatically blocked.
          </p>
        </div>
      </motion.div>
    </motion.div>
      )}
    </AnimatePresence>
  );
}
