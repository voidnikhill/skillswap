import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  Clock,
  Star,
  CheckCircle2,
  XCircle,
  BookMarked,
  List,
  CalendarDays,
  AlertTriangle,
  MessageSquare,
} from 'lucide-react';
import {
  type Booking,
  type BookingStatus,
  type Member,
  type SkillSwapState,
  previewCancellationRefund,
} from '../lib/engine';
import {
  formatDayHeading,
  formatRelativeTime,
  formatTimeRange,
} from '../lib/format';
import { CATEGORY_MEDIA } from '../lib/media';
import { MediaImage } from './MediaImage';

interface MySessionsViewProps {
  state: SkillSwapState;
  currentMember: Member;
  now: number;
  onCancelBooking: (bookingId: string) => void;
  onRateBooking: (bookingId: string, stars: number) => void;
  onBrowseMarketplace: () => void;
  onChatWithMentor: (mentorId: string, offerId: string) => void;
}

export function MySessionsView({
  state,
  currentMember,
  now,
  onCancelBooking,
  onRateBooking,
  onBrowseMarketplace,
  onChatWithMentor,
}: MySessionsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [draftStars, setDraftStars] = useState<Record<string, number>>({});

  const mentorMap = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of state.members) map.set(m.id, m);
    return map;
  }, [state.members]);

  const myBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.learnerId === currentMember.id)
      .sort((a, b) => {
        // Active Booked upcoming first, then most recent
        if (a.status === 'Booked' && b.status !== 'Booked') return -1;
        if (b.status === 'Booked' && a.status !== 'Booked') return 1;
        if (a.status === 'Booked' && b.status === 'Booked') {
          return a.startTime - b.startTime;
        }
        return b.startTime - a.startTime;
      });
  }, [state.bookings, currentMember.id]);

  const counts = useMemo(() => {
    return {
      All: myBookings.length,
      Booked: myBookings.filter((b) => b.status === 'Booked').length,
      Completed: myBookings.filter((b) => b.status === 'Completed').length,
      Cancelled: myBookings.filter((b) => b.status === 'Cancelled').length,
    };
  }, [myBookings]);

  const visibleBookings = useMemo(() => {
    if (statusFilter === 'All') return myBookings;
    return myBookings.filter((b) => b.status === statusFilter);
  }, [myBookings, statusFilter]);

  // Group upcoming Booked sessions by calendar date for Calendar View
  const upcomingByDay = useMemo(() => {
    const upcoming = myBookings
      .filter((b) => b.status === 'Booked')
      .sort((a, b) => a.startTime - b.startTime);

    const groups: Array<{ dayKey: string; heading: string; items: Booking[] }> = [];
    for (const booking of upcoming) {
      const d = new Date(booking.startTime);
      const dayKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      let group = groups.find((g) => g.dayKey === dayKey);
      if (!group) {
        group = { dayKey, heading: formatDayHeading(booking.startTime), items: [] };
        groups.push(group);
      }
      group.items.push(booking);
    }
    return groups;
  }, [myBookings]);

  const bookingToCancel = confirmCancelId
    ? myBookings.find((b) => b.id === confirmCancelId) ?? null
    : null;
  const cancelPreview = bookingToCancel
    ? previewCancellationRefund(bookingToCancel, now)
    : null;

  const renderStatusBadge = (status: BookingStatus) => {
    if (status === 'Booked') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
          <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
          Booked
        </span>
      );
    }
    if (status === 'Completed') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Completed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Cancelled
      </span>
    );
  };

  return (
    <div className="space-y-8">
      {/* Header & Controls */}
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-50">
            My Sessions
          </h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base dark:text-slate-400">
            Sessions booked by {currentMember.name}. Cancel upcoming bookings or rate completed sessions.
          </p>
        </div>

        {/* View Toggle: List vs Upcoming Calendar */}
        <div
          className="inline-flex self-start rounded-xl border border-slate-200 bg-slate-100/90 p-1 sm:self-auto dark:border-slate-800 dark:bg-slate-900"
          role="group"
          aria-label="Sessions view mode"
        >
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              viewMode === 'list'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            All Sessions
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              viewMode === 'calendar'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            Upcoming Calendar
          </button>
        </div>
      </section>

      {viewMode === 'list' ? (
        <>
          {/* Status Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter sessions by status">
            {(['All', 'Booked', 'Completed', 'Cancelled'] as const).map((tab) => {
              const active = statusFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab} ({counts[tab]})
                </button>
              );
            })}
          </div>

          {visibleBookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-8 py-20 text-center dark:border-slate-700 dark:bg-slate-900">
              <Calendar className="h-11 w-11 text-slate-400 dark:text-slate-500" aria-hidden="true" />
              <h2 className="mt-5 text-xl font-bold text-slate-900 dark:text-slate-100">
                {statusFilter === 'All'
                  ? 'No booked sessions yet'
                  : `No ${statusFilter.toLowerCase()} sessions`}
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                {statusFilter === 'All'
                  ? 'Head to the Marketplace to book a peer mentoring slot using your time credits.'
                  : 'Switch filter tabs to view sessions in other states.'}
              </p>
              {statusFilter === 'All' && (
                <button
                  type="button"
                  onClick={onBrowseMarketplace}
                  className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                >
                  Browse Marketplace
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {visibleBookings.map((booking, idx) => {
                const mentor = mentorMap.get(booking.mentorId);
                const selectedStar = draftStars[booking.id] ?? 0;
                const refundPreview =
                  booking.status === 'Booked'
                    ? previewCancellationRefund(booking, now)
                    : null;

                return (
                  <motion.article
                    key={booking.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.22,
                      delay: Math.min(idx * 0.04, 0.2),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-6 transition-colors hover:border-slate-300 sm:p-7 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                  >
                    <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                      <div className="flex min-w-0 items-start gap-5">
                        <div className="hidden h-20 w-28 shrink-0 overflow-hidden rounded-xl sm:block">
                          <MediaImage
                            asset={CATEGORY_MEDIA[booking.category]}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {booking.id}
                            </span>
                            {renderStatusBadge(booking.status)}
                            <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                              {booking.creditCost} {booking.creditCost === 1 ? 'credit' : 'credits'}
                            </span>
                          </div>

                          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                            {booking.skillTitle}
                          </h2>

                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-slate-600 dark:text-slate-400">
                          <span>
                            Mentor:{' '}
                            <strong className="font-semibold text-slate-900 dark:text-slate-200">
                              {mentor?.name ?? 'Unknown'}
                            </strong>
                          </span>
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                            {formatTimeRange(booking.startTime, booking.duration)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs tabular-nums">
                            <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            {formatRelativeTime(booking.startTime, now)}
                          </span>
                        </div>

                        {booking.status === 'Cancelled' && booking.refundAmount !== undefined && (
                          <p className="text-xs font-medium text-amber-700 tabular-nums dark:text-amber-400">
                            Refunded {booking.refundAmount}{' '}
                            {booking.refundAmount === 1 ? 'credit' : 'credits'} on cancellation.
                          </p>
                        )}
                        </div>
                      </div>

                      {/* Right Action Zone */}
                      <div className="flex shrink-0 flex-col items-start gap-2.5 lg:items-end">
                        {booking.status === 'Booked' && (
                          <>
                            <div className="flex flex-wrap items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => onChatWithMentor(booking.mentorId, booking.offerId)}
                                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              >
                                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                                Ask Mentor
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(booking.id)}
                                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-5 py-2.5 text-sm font-semibold text-rose-700 whitespace-nowrap transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
                              >
                                Cancel Booking
                              </button>
                            </div>
                            {refundPreview && (
                              <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                Cancel now: {refundPreview.refundAmount} cr refund (
                                {refundPreview.isFullRefund ? '100%' : '50% floor'})
                              </p>
                            )}
                          </>
                        )}

                        {booking.status === 'Completed' && (
                          <div className="flex flex-col items-start gap-2 lg:items-end">
                            {booking.ratedStars !== undefined ? (
                              <div className="flex items-center gap-2">
                                <div
                                  className="flex items-center gap-0.5"
                                  aria-label={`Rated ${booking.ratedStars} out of 5 stars`}
                                >
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <Star
                                      key={star}
                                      className={`h-4 w-4 ${
                                        star <= booking.ratedStars!
                                          ? 'fill-amber-400 text-amber-500'
                                          : 'text-slate-300 dark:text-slate-700'
                                      }`}
                                    />
                                  ))}
                                </div>
                                <span className="text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
                                  Rated {booking.ratedStars}/5
                                </span>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2.5">
                                <div
                                  className="flex items-center gap-1"
                                  role="radiogroup"
                                  aria-label={`Rate ${booking.skillTitle} from 1 to 5 stars`}
                                >
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                      key={star}
                                      type="button"
                                      onClick={() =>
                                        setDraftStars((prev) => ({ ...prev, [booking.id]: star }))
                                      }
                                      aria-label={`${star} star${star === 1 ? '' : 's'}`}
                                      aria-pressed={selectedStar === star}
                                      className="rounded p-1 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-blue-600"
                                    >
                                      <Star
                                        className={`h-5 w-5 ${
                                          star <= selectedStar
                                            ? 'fill-amber-400 text-amber-500'
                                            : 'text-slate-300 hover:text-amber-400 dark:text-slate-600'
                                        }`}
                                      />
                                    </button>
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  disabled={selectedStar < 1}
                                  onClick={() => onRateBooking(booking.id, selectedStar)}
                                  className={`inline-flex min-h-[38px] items-center rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                                    selectedStar < 1
                                      ? 'cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                                      : 'bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600'
                                  }`}
                                >
                                  Submit Rating
                                </button>
                              </div>
                            )}
                            <span className="text-xs text-slate-400 dark:text-slate-500">
                              Completed sessions cannot be cancelled
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Upcoming Calendar Agenda View */
        <section aria-label="Upcoming sessions calendar" className="space-y-5">
          {upcomingByDay.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
              <CalendarDays className="h-10 w-10 text-slate-400 dark:text-slate-500" aria-hidden="true" />
              <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
                Your upcoming calendar is clear
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                Book an open time slot in the Marketplace to populate your weekly schedule.
              </p>
              <button
                type="button"
                onClick={onBrowseMarketplace}
                className="mt-5 inline-flex min-h-[40px] items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
              >
                Browse Marketplace
              </button>
            </div>
          ) : (
            upcomingByDay.map((group) => (
              <div
                key={group.dayKey}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {group.heading}
                  </h2>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {group.items.map((booking) => {
                    const mentor = mentorMap.get(booking.mentorId);
                    return (
                      <div
                        key={booking.id}
                        className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="font-mono text-xs font-medium text-blue-600 tabular-nums dark:text-blue-400">
                            {formatTimeRange(booking.startTime, booking.duration)} ·{' '}
                            {formatRelativeTime(booking.startTime, now)}
                          </p>
                          <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                            {booking.skillTitle}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Mentor: {mentor?.name} · <span className="font-mono">{booking.id}</span> ·{' '}
                            {booking.creditCost} cr
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(booking.id)}
                          className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 whitespace-nowrap hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                        >
                          Cancel
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Cancel Confirmation Dialog with Exact Refund Preview */}
      {bookingToCancel && cancelPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-dialog-title"
          onClick={() => setConfirmCancelId(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3
                  id="cancel-dialog-title"
                  className="text-lg font-bold text-slate-900 dark:text-slate-50"
                >
                  Confirm Cancellation
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Are you sure you want to cancel{' '}
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    {bookingToCancel.skillTitle}
                  </strong>{' '}
                  (<span className="font-mono text-xs">{bookingToCancel.id}</span>)?
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400">Original cost</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {bookingToCancel.creditCost} credits
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400">Refund amount</span>
                <span className="font-mono text-base font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                  +{cancelPreview.refundAmount}{' '}
                  {cancelPreview.refundAmount === 1 ? 'credit' : 'credits'}
                </span>
              </div>
              <p className="mt-2.5 border-t border-slate-200 pt-2.5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Policy applied: {cancelPreview.rateLabel}. The time slot will immediately reopen for other learners.
              </p>
            </div>

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmCancelId(null)}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Keep Session
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = bookingToCancel.id;
                  setConfirmCancelId(null);
                  onCancelBooking(id);
                }}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600"
              >
                Cancel &amp; Refund {cancelPreview.refundAmount} cr
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
