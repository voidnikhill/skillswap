/**
 * SkillSwap Pure Business Rules Engine
 *
 * ALL core state transitions (book, cancel, complete, rate, create offer)
 * and ledger invariants live in this single module as pure functions.
 * Every state-mutating function returns `{ ok, message, state?, ... }`.
 *
 * Core Invariant:
 *   memberBalance === INITIAL_CREDITS (10) + sum(all ledger entries for member)
 */

export const INITIAL_CREDITS = 10;
export const MAX_ACTIVE_BOOKINGS = 3;
export const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

export const CATEGORIES = [
  'Programming',
  'Languages',
  'Music',
  'Design',
  'Academics',
  'Fitness',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;
export type SkillLevel = (typeof LEVELS)[number];

export type DurationMinutes = 30 | 60;
export type BookingStatus = 'Booked' | 'Completed' | 'Cancelled';
export type LedgerType = 'Booking' | 'Refund' | 'Earning';

export interface Member {
  id: string;
  name: string;
  major: string;
  bio: string;
  initials: string;
  specialty?: string;
}

export interface Slot {
  id: string;
  startTime: number; // Unix timestamp in ms
  bookedBy: string | null;
  bookingId: string | null;
}

export interface RatingRecord {
  bookingId: string;
  learnerId: string;
  stars: number; // 1..5
  createdAt: number;
}

export interface Offer {
  id: string;
  mentorId: string;
  title: string;
  description: string;
  category: Category;
  level: SkillLevel;
  duration: DurationMinutes;
  creditCost: number; // integer 1..5
  slots: Slot[];
  ratings: RatingRecord[];
  createdAt: number;
}

export interface Booking {
  id: string; // e.g. SS-482101
  offerId: string;
  slotId: string;
  learnerId: string;
  mentorId: string;
  skillTitle: string;
  category: Category;
  startTime: number;
  duration: DurationMinutes;
  creditCost: number;
  status: BookingStatus;
  createdAt: number;
  completedAt?: number;
  cancelledAt?: number;
  refundAmount?: number;
  ratedStars?: number;
}

export interface LedgerEntry {
  id: string;
  memberId: string;
  timestamp: number;
  type: LedgerType;
  amount: number; // negative for Booking, positive/zero for Refund, positive for Earning
  bookingId: string;
  skillTitle: string;
  note?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  recipientId: string;
  offerId?: string;
  topicTitle?: string;
  text: string;
  timestamp: number;
  read: boolean;
}

export interface SkillSwapState {
  version: number;
  seededAt: number;
  members: Member[];
  offers: Offer[];
  bookings: Booking[];
  ledger: LedgerEntry[];
  messages: ChatMessage[];
}

export interface EngineResult<TExtra = object> {
  ok: boolean;
  message: string;
  state?: SkillSwapState;
  data?: TExtra;
  fieldErrors?: Record<string, string>;
}

export interface LedgerRow extends LedgerEntry {
  runningBalance: number;
}

export interface LedgerSummary {
  initialCredits: number;
  totalSpent: number;
  totalRefunded: number;
  totalEarned: number;
  netDelta: number;
  balance: number;
  reconciled: boolean;
  rows: LedgerRow[];
}

export interface RefundPreview {
  refundAmount: number;
  isFullRefund: boolean;
  rateLabel: string;
  msUntilStart: number;
}

// ---------------------------------------------------------------------------
// Pure Helper & Derivation Functions
// ---------------------------------------------------------------------------

/** Deep clone state so every engine operation remains strictly pure. */
function cloneState(state: SkillSwapState): SkillSwapState {
  return {
    ...state,
    members: state.members.map((m) => ({ ...m })),
    offers: state.offers.map((o) => ({
      ...o,
      slots: o.slots.map((s) => ({ ...s })),
      ratings: o.ratings.map((r) => ({ ...r })),
    })),
    bookings: state.bookings.map((b) => ({ ...b })),
    ledger: state.ledger.map((l) => ({ ...l })),
    messages: (state.messages ?? []).map((msg) => ({ ...msg })),
  };
}

/** Generate a unique booking ID formatted as SS-XXXXXX (6 uppercase alphanumerics). */
function generateBookingId(existingBookings: Booking[]): string {
  const existing = new Set(existingBookings.map((b) => b.id));
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 100; attempt++) {
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const candidate = `SS-${suffix}`;
    if (!existing.has(candidate)) {
      return candidate;
    }
  }
  return `SS-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Check whether two time intervals [startA, startA + durA) and [startB, startB + durB) overlap. */
export function isOverlapping(
  startA: number,
  durationAMin: number,
  startB: number,
  durationBMin: number
): boolean {
  const endA = startA + durationAMin * 60_000;
  const endB = startB + durationBMin * 60_000;
  return startA < endB && startB < endA;
}

/**
 * Derive a member's credit balance directly from the ledger.
 * Invariant: balance = INITIAL_CREDITS (10) + sum(all ledger entries for member).
 */
export function deriveBalance(state: SkillSwapState, memberId: string): number {
  const delta = state.ledger
    .filter((entry) => entry.memberId === memberId)
    .reduce((sum, entry) => sum + entry.amount, 0);
  return INITIAL_CREDITS + delta;
}

/**
 * Compute full chronological ledger rows with running balance and verify reconciliation invariant.
 */
export function getMemberLedgerSummary(
  state: SkillSwapState,
  memberId: string
): LedgerSummary {
  const entries = state.ledger
    .map((entry, idx) => ({ entry, idx }))
    .filter(({ entry }) => entry.memberId === memberId)
    .sort((a, b) => a.entry.timestamp - b.entry.timestamp || a.idx - b.idx)
    .map(({ entry }) => entry);

  let running = INITIAL_CREDITS;
  let totalSpent = 0;
  let totalRefunded = 0;
  let totalEarned = 0;

  const rows: LedgerRow[] = entries.map((entry) => {
    running += entry.amount;
    if (entry.type === 'Booking') {
      totalSpent += Math.abs(entry.amount);
    } else if (entry.type === 'Refund') {
      totalRefunded += entry.amount;
    } else if (entry.type === 'Earning') {
      totalEarned += entry.amount;
    }
    return {
      ...entry,
      runningBalance: running,
    };
  });

  const derived = deriveBalance(state, memberId);
  const netDelta = entries.reduce((acc, e) => acc + e.amount, 0);
  const reconciled = running === derived && INITIAL_CREDITS + netDelta === derived;

  return {
    initialCredits: INITIAL_CREDITS,
    totalSpent,
    totalRefunded,
    totalEarned,
    netDelta,
    balance: derived,
    reconciled,
    rows,
  };
}

/** Verify ledger reconciliation for a single member (or all members). */
export function verifyLedgerReconciliation(
  state: SkillSwapState,
  memberId: string
): { reconciled: boolean; expected: number; derived: number; entryCount: number } {
  const summary = getMemberLedgerSummary(state, memberId);
  const lastRunning =
    summary.rows.length > 0
      ? summary.rows[summary.rows.length - 1].runningBalance
      : INITIAL_CREDITS;
  return {
    reconciled: summary.reconciled && lastRunning === summary.balance,
    expected: INITIAL_CREDITS + summary.netDelta,
    derived: summary.balance,
    entryCount: summary.rows.length,
  };
}

/** Compute an offer's average rating and total rating count. */
export function getOfferRatingStats(offer: Offer): { average: number; count: number } {
  const count = offer.ratings.length;
  if (count === 0) {
    return { average: 0, count: 0 };
  }
  const sum = offer.ratings.reduce((acc, r) => acc + r.stars, 0);
  return {
    average: Math.round((sum / count) * 10) / 10,
    count,
  };
}

/** Return open slots (strictly in the future and not booked), sorted chronologically. */
export function getOpenSlots(offer: Offer, now: number = Date.now()): Slot[] {
  return offer.slots
    .filter((slot) => slot.bookedBy === null && slot.startTime > now)
    .sort((a, b) => a.startTime - b.startTime);
}

/** Count active ('Booked') sessions for a learner. */
export function getActiveBookingsForLearner(
  state: SkillSwapState,
  learnerId: string
): Booking[] {
  return state.bookings.filter(
    (b) => b.learnerId === learnerId && b.status === 'Booked'
  );
}

/** Preview cancellation refund using real current time. */
export function previewCancellationRefund(
  booking: Booking,
  now: number = Date.now()
): RefundPreview {
  const msUntilStart = booking.startTime - now;
  const isFullRefund = msUntilStart >= TWO_HOURS_MS;
  const refundAmount = isFullRefund
    ? booking.creditCost
    : Math.floor(booking.creditCost * 0.5);

  return {
    refundAmount,
    isFullRefund,
    rateLabel: isFullRefund
      ? 'Full refund (2+ hours before start)'
      : '50% refund, rounded down (under 2 hours before start)',
    msUntilStart,
  };
}

// ---------------------------------------------------------------------------
// Core Pure Business Rule Mutations
// ---------------------------------------------------------------------------

export interface BookSessionInput {
  learnerId: string;
  offerId: string;
  slotId: string;
}

/**
 * MODULE C: Book a session slot.
 * Enforces all 5 strict validation rules and writes an atomic negative Booking ledger entry.
 * Credits are NEVER transferred to the mentor until completion.
 */
export function bookSession(
  state: SkillSwapState,
  input: BookSessionInput,
  now: number = Date.now()
): EngineResult<{ booking: Booking }> {
  const { learnerId, offerId, slotId } = input;

  const learner = state.members.find((m) => m.id === learnerId);
  if (!learner) {
    return { ok: false, message: 'Selected member account was not found.' };
  }

  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) {
    return { ok: false, message: 'Skill offer was not found.' };
  }

  const slot = offer.slots.find((s) => s.id === slotId);
  if (!slot) {
    return { ok: false, message: 'Selected time slot was not found.' };
  }

  // Rule 5: Learner cannot book their own offer
  if (offer.mentorId === learnerId) {
    return {
      ok: false,
      message: 'You cannot book your own skill offer.',
    };
  }

  // Rule 2a: Slot already taken
  if (slot.bookedBy !== null) {
    return {
      ok: false,
      message: 'This time slot is already taken by another learner.',
    };
  }

  // Rule 2b: Slot start time is in the past
  if (slot.startTime <= now) {
    return {
      ok: false,
      message: 'This time slot is in the past and can no longer be booked.',
    };
  }

  // Rule 1: Enough credits
  const currentBalance = deriveBalance(state, learnerId);
  if (currentBalance < offer.creditCost) {
    return {
      ok: false,
      message: `Not enough credits: you have ${currentBalance} credit${currentBalance === 1 ? '' : 's'}, but "${offer.title}" costs ${offer.creditCost}.`,
    };
  }

  // Rule 3: Max 3 active (Booked) sessions
  const activeBookings = getActiveBookingsForLearner(state, learnerId);
  if (activeBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      ok: false,
      message: `Booking limit reached: you already have ${MAX_ACTIVE_BOOKINGS} active booked sessions. Cancel or complete one before booking another.`,
    };
  }

  // Rule 4: Overlapping Booked session check
  const conflict = activeBookings.find((b) =>
    isOverlapping(slot.startTime, offer.duration, b.startTime, b.duration)
  );
  if (conflict) {
    return {
      ok: false,
      message: `Schedule conflict: this slot overlaps with your booked session "${conflict.skillTitle}" (${conflict.id}).`,
    };
  }

  // All rules passed — apply immutable state transition
  const nextState = cloneState(state);
  const nextOffer = nextState.offers.find((o) => o.id === offerId)!;
  const nextSlot = nextOffer.slots.find((s) => s.id === slotId)!;

  const bookingId = generateBookingId(nextState.bookings);
  nextSlot.bookedBy = learnerId;
  nextSlot.bookingId = bookingId;

  const booking: Booking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    learnerId,
    mentorId: offer.mentorId,
    skillTitle: offer.title,
    category: offer.category,
    startTime: slot.startTime,
    duration: offer.duration,
    creditCost: offer.creditCost,
    status: 'Booked',
    createdAt: now,
  };

  nextState.bookings.push(booking);

  nextState.ledger.push({
    id: generateId('led'),
    memberId: learnerId,
    timestamp: now,
    type: 'Booking',
    amount: -offer.creditCost,
    bookingId,
    skillTitle: offer.title,
    note: `Booked ${offer.duration} min session`,
  });

  return {
    ok: true,
    message: `Booking confirmed (${bookingId}) for "${offer.title}". ${offer.creditCost} credit${offer.creditCost === 1 ? '' : 's'} deducted.`,
    state: nextState,
    data: { booking },
  };
}

export interface CancelSessionInput {
  learnerId: string;
  bookingId: string;
}

/**
 * MODULE D: Cancel a booked session.
 * - Allowed ONLY when status is 'Booked'.
 * - >= 2 hours before start: full refund.
 * - < 2 hours before start: 50% refund rounded DOWN (Math.floor).
 * - Frees the slot and writes a 'Refund' ledger entry.
 */
export function cancelSession(
  state: SkillSwapState,
  input: CancelSessionInput,
  now: number = Date.now()
): EngineResult<{ refundAmount: number; booking: Booking }> {
  const { learnerId, bookingId } = input;
  const existing = state.bookings.find((b) => b.id === bookingId);

  if (!existing) {
    return { ok: false, message: 'Booking record was not found.' };
  }

  if (existing.learnerId !== learnerId) {
    return {
      ok: false,
      message: 'Only the learner who booked this session can cancel it.',
    };
  }

  if (existing.status === 'Completed') {
    return {
      ok: false,
      message: 'Completed sessions cannot be cancelled.',
    };
  }

  if (existing.status === 'Cancelled') {
    return {
      ok: false,
      message: 'This session has already been cancelled.',
    };
  }

  const preview = previewCancellationRefund(existing, now);
  const nextState = cloneState(state);
  const nextBooking = nextState.bookings.find((b) => b.id === bookingId)!;

  nextBooking.status = 'Cancelled';
  nextBooking.cancelledAt = now;
  nextBooking.refundAmount = preview.refundAmount;

  // Free the slot so it becomes bookable again if still in the future
  const nextOffer = nextState.offers.find((o) => o.id === existing.offerId);
  if (nextOffer) {
    const nextSlot = nextOffer.slots.find((s) => s.id === existing.slotId);
    if (nextSlot && nextSlot.bookingId === bookingId) {
      nextSlot.bookedBy = null;
      nextSlot.bookingId = null;
    }
  }

  nextState.ledger.push({
    id: generateId('led'),
    memberId: learnerId,
    timestamp: now,
    type: 'Refund',
    amount: preview.refundAmount,
    bookingId: existing.id,
    skillTitle: existing.skillTitle,
    note: preview.isFullRefund
      ? 'Full refund (2+ hrs notice)'
      : '50% refund rounded down (<2 hrs notice)',
  });

  const refundText = `${preview.refundAmount} credit${preview.refundAmount === 1 ? '' : 's'}`;
  return {
    ok: true,
    message: `Cancelled ${existing.id}. Refunded ${refundText} (${preview.isFullRefund ? 'full refund' : '50% rounded down'}). Slot is open again.`,
    state: nextState,
    data: { refundAmount: preview.refundAmount, booking: nextBooking },
  };
}

export interface CompleteSessionInput {
  mentorId: string;
  bookingId: string;
}

/**
 * MODULE E: Mark a session as Completed.
 * - Allowed ONLY if status is 'Booked' AND current time >= session start time.
 * - Cancelled sessions can never be completed.
 * - Credits are paid to the mentor ONLY here via an 'Earning' ledger entry.
 */
export function completeSession(
  state: SkillSwapState,
  input: CompleteSessionInput,
  now: number = Date.now()
): EngineResult<{ booking: Booking }> {
  const { mentorId, bookingId } = input;
  const existing = state.bookings.find((b) => b.id === bookingId);

  if (!existing) {
    return { ok: false, message: 'Booking record was not found.' };
  }

  if (existing.mentorId !== mentorId) {
    return {
      ok: false,
      message: 'Only the mentor offering this session can mark it completed.',
    };
  }

  if (existing.status === 'Cancelled') {
    return {
      ok: false,
      message: 'Cancelled sessions can never be marked completed.',
    };
  }

  if (existing.status === 'Completed') {
    return {
      ok: false,
      message: 'This session has already been marked completed.',
    };
  }

  if (now < existing.startTime) {
    return {
      ok: false,
      message: 'Cannot complete this session before its scheduled start time.',
    };
  }

  const nextState = cloneState(state);
  const nextBooking = nextState.bookings.find((b) => b.id === bookingId)!;

  nextBooking.status = 'Completed';
  nextBooking.completedAt = now;

  nextState.ledger.push({
    id: generateId('led'),
    memberId: mentorId,
    timestamp: now,
    type: 'Earning',
    amount: existing.creditCost,
    bookingId: existing.id,
    skillTitle: existing.skillTitle,
    note: 'Completed mentoring session',
  });

  return {
    ok: true,
    message: `Marked "${existing.skillTitle}" (${existing.id}) as completed. +${existing.creditCost} credit${existing.creditCost === 1 ? '' : 's'} added to your wallet.`,
    state: nextState,
    data: { booking: nextBooking },
  };
}

export interface RateSessionInput {
  learnerId: string;
  bookingId: string;
  stars: number;
}

/**
 * MODULE D: Rate a completed session (1-5 stars, ONCE only).
 * Immediately updates the offer's ratings list, average rating, and count.
 */
export function rateSession(
  state: SkillSwapState,
  input: RateSessionInput,
  now: number = Date.now()
): EngineResult<{ booking: Booking; averageRating: number; ratingCount: number }> {
  const { learnerId, bookingId, stars } = input;

  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return {
      ok: false,
      message: 'Please select a valid star rating between 1 and 5.',
    };
  }

  const existing = state.bookings.find((b) => b.id === bookingId);
  if (!existing) {
    return { ok: false, message: 'Booking record was not found.' };
  }

  if (existing.learnerId !== learnerId) {
    return {
      ok: false,
      message: 'Only the learner who attended this session can rate it.',
    };
  }

  if (existing.status !== 'Completed') {
    return {
      ok: false,
      message: 'You can only rate sessions once the mentor marks them Completed.',
    };
  }

  const offer = state.offers.find((o) => o.id === existing.offerId);
  const alreadyRatedOnOffer = offer?.ratings.some((r) => r.bookingId === bookingId);
  if (existing.ratedStars !== undefined || alreadyRatedOnOffer) {
    return {
      ok: false,
      message: 'You have already rated this session. Each completed session can only be rated once.',
    };
  }

  const nextState = cloneState(state);
  const nextBooking = nextState.bookings.find((b) => b.id === bookingId)!;
  const nextOffer = nextState.offers.find((o) => o.id === existing.offerId);

  nextBooking.ratedStars = stars;
  if (nextOffer) {
    nextOffer.ratings.push({
      bookingId,
      learnerId,
      stars,
      createdAt: now,
    });
  }

  const stats = nextOffer
    ? getOfferRatingStats(nextOffer)
    : { average: stars, count: 1 };

  return {
    ok: true,
    message: `Rated "${existing.skillTitle}" ${stars}/5 stars. Offer rating is now ${stats.average.toFixed(1)} (${stats.count}).`,
    state: nextState,
    data: {
      booking: nextBooking,
      averageRating: stats.average,
      ratingCount: stats.count,
    },
  };
}

export interface CreateOfferInput {
  mentorId: string;
  title: string;
  description?: string;
  category: Category;
  level: SkillLevel;
  duration: DurationMinutes;
  creditCost: number;
  slotTimes: number[]; // Unix ms timestamps
}

/**
 * MODULE E: Create a new skill offer with strict inline validation.
 * Rejects empty title, cost outside 1-5, missing slots, past slots,
 * and duplicate or overlapping slots (within the form or across mentor's own offers).
 */
export function createOffer(
  state: SkillSwapState,
  input: CreateOfferInput,
  now: number = Date.now()
): EngineResult<{ offer: Offer }> {
  const fieldErrors: Record<string, string> = {};
  const title = (input.title ?? '').trim();
  const description = (input.description ?? '').trim();

  const mentor = state.members.find((m) => m.id === input.mentorId);
  if (!mentor) {
    return { ok: false, message: 'Mentor account not found.' };
  }

  if (!title) {
    fieldErrors.title = 'Skill title is required.';
  } else if (title.length < 4) {
    fieldErrors.title = 'Skill title must be at least 4 characters long.';
  } else if (title.length > 90) {
    fieldErrors.title = 'Skill title must be 90 characters or fewer.';
  }

  if (!CATEGORIES.includes(input.category)) {
    fieldErrors.category = 'Please choose a valid category.';
  }

  if (!LEVELS.includes(input.level)) {
    fieldErrors.level = 'Please choose a valid skill level.';
  }

  if (input.duration !== 30 && input.duration !== 60) {
    fieldErrors.duration = 'Duration must be either 30 or 60 minutes.';
  }

  if (
    typeof input.creditCost !== 'number' ||
    !Number.isInteger(input.creditCost) ||
    input.creditCost < 1 ||
    input.creditCost > 5
  ) {
    fieldErrors.creditCost = 'Credit cost must be a whole number from 1 to 5.';
  }

  const slotTimes = Array.isArray(input.slotTimes) ? input.slotTimes : [];
  if (slotTimes.length === 0) {
    fieldErrors.slots = 'Add at least one future time slot.';
  } else {
    const validTimestamps: number[] = [];
    for (let i = 0; i < slotTimes.length; i++) {
      const ts = slotTimes[i];
      if (!Number.isFinite(ts) || Number.isNaN(ts)) {
        fieldErrors.slots = `Slot #${i + 1} has an invalid date or time.`;
        break;
      }
      if (ts <= now) {
        fieldErrors.slots = `Slot #${i + 1} is in the past. Every slot must be in the future.`;
        break;
      }
      validTimestamps.push(ts);
    }

    // Check internal duplicate/overlapping slots
    if (!fieldErrors.slots) {
      const sorted = [...validTimestamps].sort((a, b) => a - b);
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i] === sorted[i - 1]) {
          fieldErrors.slots = 'Duplicate time slots are not allowed.';
          break;
        }
        if (isOverlapping(sorted[i - 1], input.duration, sorted[i], input.duration)) {
          fieldErrors.slots = `Two of your new slots overlap within the ${input.duration}-minute session window.`;
          break;
        }
      }
    }

    // Check overlap against mentor's own existing future/active offer slots
    if (!fieldErrors.slots) {
      const mentorOffers = state.offers.filter((o) => o.mentorId === input.mentorId);
      outer: for (const ts of validTimestamps) {
        for (const existingOffer of mentorOffers) {
          for (const existingSlot of existingOffer.slots) {
            if (
              isOverlapping(
                ts,
                input.duration,
                existingSlot.startTime,
                existingOffer.duration
              )
            ) {
              fieldErrors.slots = `A new slot overlaps with your existing offer "${existingOffer.title}".`;
              break outer;
            }
          }
        }
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstMsg = Object.values(fieldErrors)[0];
    return {
      ok: false,
      message: firstMsg,
      fieldErrors,
    };
  }

  const nextState = cloneState(state);
  const offerId = generateId('off');
  const sortedTimes = [...slotTimes].sort((a, b) => a - b);
  const slots: Slot[] = sortedTimes.map((ts, idx) => ({
    id: `${offerId}-s-${idx + 1}`,
    startTime: ts,
    bookedBy: null,
    bookingId: null,
  }));

  const newOffer: Offer = {
    id: offerId,
    mentorId: input.mentorId,
    title,
    description:
      description ||
      `Hands-on ${input.duration}-minute ${input.level.toLowerCase()} session covering ${title}.`,
    category: input.category,
    level: input.level,
    duration: input.duration,
    creditCost: input.creditCost,
    slots,
    ratings: [],
    createdAt: now,
  };

  nextState.offers.unshift(newOffer);

  return {
    ok: true,
    message: `Published "${newOffer.title}" with ${slots.length} open time slot${slots.length === 1 ? '' : 's'}.`,
    state: nextState,
    data: { offer: newOffer },
  };
}

// ---------------------------------------------------------------------------
// Analytics, Recommendations & Export Helpers (Pure)
// ---------------------------------------------------------------------------

/** Recommend up to 3 open offers from other mentors in categories the learner previously booked. */
export function getRecommendedOffers(
  state: SkillSwapState,
  memberId: string,
  now: number = Date.now()
): { categories: Category[]; offers: Offer[] } {
  const bookedCategories = Array.from(
    new Set(
      state.bookings
        .filter((b) => b.learnerId === memberId)
        .map((b) => b.category)
    )
  );

  if (bookedCategories.length === 0) {
    return { categories: [], offers: [] };
  }

  const bookedOfferIds = new Set(
    state.bookings
      .filter((b) => b.learnerId === memberId && b.status === 'Booked')
      .map((b) => b.offerId)
  );

  const recommended = state.offers
    .filter(
      (o) =>
        o.mentorId !== memberId &&
        bookedCategories.includes(o.category) &&
        !bookedOfferIds.has(o.id) &&
        getOpenSlots(o, now).length > 0
    )
    .sort((a, b) => getOfferRatingStats(b).average - getOfferRatingStats(a).average)
    .slice(0, 3);

  return { categories: bookedCategories, offers: recommended };
}

export interface MentorLeaderboardEntry {
  member: Member;
  completedSessions: number;
  creditsEarned: number;
  averageRating: number;
  ratingCount: number;
  activeOffers: number;
}

/** Rank members by completed sessions taught, then average mentor rating. */
export function getMentorLeaderboard(state: SkillSwapState): MentorLeaderboardEntry[] {
  return state.members
    .map((member) => {
      const completed = state.bookings.filter(
        (b) => b.mentorId === member.id && b.status === 'Completed'
      );
      const creditsEarned = completed.reduce((acc, b) => acc + b.creditCost, 0);
      const memberOffers = state.offers.filter((o) => o.mentorId === member.id);
      const allRatings = memberOffers.flatMap((o) => o.ratings);
      const ratingCount = allRatings.length;
      const averageRating =
        ratingCount > 0
          ? Math.round(
              (allRatings.reduce((acc, r) => acc + r.stars, 0) / ratingCount) * 10
            ) / 10
          : 0;

      return {
        member,
        completedSessions: completed.length,
        creditsEarned,
        averageRating,
        ratingCount,
        activeOffers: memberOffers.length,
      };
    })
    .sort(
      (a, b) =>
        b.completedSessions - a.completedSessions ||
        b.averageRating - a.averageRating ||
        b.creditsEarned - a.creditsEarned
    );
}

/** Generate RFC-4180 CSV content for a member's wallet ledger. */
export function exportLedgerToCSV(state: SkillSwapState, memberId: string): string {
  const summary = getMemberLedgerSummary(state, memberId);
  const escapeCsv = (val: string | number) => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    'Date / Time (ISO)',
    'Type',
    'Amount',
    'Booking ID',
    'Skill Title',
    'Running Balance',
    'Note',
  ];

  const openingRow = [
    new Date(state.seededAt).toISOString(),
    'Opening Balance',
    `+${INITIAL_CREDITS}`,
    '-',
    'Initial Member Credits',
    INITIAL_CREDITS,
    'Starting balance',
  ];

  const dataRows = summary.rows.map((row) => [
    new Date(row.timestamp).toISOString(),
    row.type,
    row.amount >= 0 ? `+${row.amount}` : String(row.amount),
    row.bookingId,
    row.skillTitle,
    row.runningBalance,
    row.note ?? '',
  ]);

  return [headers, openingRow, ...dataRows]
    .map((cols) => cols.map(escapeCsv).join(','))
    .join('\n');
}

// ---------------------------------------------------------------------------
// Mentor Chat & Doubt Messaging (Pure Rules)
// ---------------------------------------------------------------------------

export interface SendChatMessageInput {
  senderId: string;
  recipientId: string;
  offerId?: string;
  topicTitle?: string;
  text: string;
}

/**
 * Send a peer-to-peer doubt or reply message to another member (mentor or learner).
 * Validates non-empty text, length limit, and prevents self-messaging.
 */
export function sendChatMessage(
  state: SkillSwapState,
  input: SendChatMessageInput,
  now: number = Date.now()
): EngineResult<{ chatMessage: ChatMessage }> {
  const { senderId, recipientId, offerId } = input;
  const trimmed = (input.text ?? '').trim();

  const sender = state.members.find((m) => m.id === senderId);
  if (!sender) {
    return { ok: false, message: 'Sender account was not found.' };
  }

  const recipient = state.members.find((m) => m.id === recipientId);
  if (!recipient) {
    return { ok: false, message: 'Recipient member was not found.' };
  }

  if (senderId === recipientId) {
    return { ok: false, message: 'You cannot send a chat message to yourself.' };
  }

  if (!trimmed) {
    return { ok: false, message: 'Please write a message or doubt before sending.' };
  }

  if (trimmed.length > 1000) {
    return { ok: false, message: 'Message is too long (maximum 1,000 characters).' };
  }

  const linkedOffer = offerId
    ? state.offers.find((o) => o.id === offerId)
    : undefined;
  const topicTitle = input.topicTitle?.trim() || linkedOffer?.title;

  const nextState = cloneState(state);
  const chatMessage: ChatMessage = {
    id: generateId('msg'),
    senderId,
    recipientId,
    offerId: linkedOffer?.id ?? offerId,
    topicTitle,
    text: trimmed,
    timestamp: now,
    read: false,
  };

  nextState.messages.push(chatMessage);

  return {
    ok: true,
    message: `Message sent to ${recipient.name}.`,
    state: nextState,
    data: { chatMessage },
  };
}

/** Mark all incoming messages from `peerId` to `memberId` as read. */
export function markConversationRead(
  state: SkillSwapState,
  memberId: string,
  peerId: string
): SkillSwapState {
  const hasUnread = (state.messages ?? []).some(
    (m) => m.senderId === peerId && m.recipientId === memberId && !m.read
  );
  if (!hasUnread) return state;

  const nextState = cloneState(state);
  for (const msg of nextState.messages) {
    if (msg.senderId === peerId && msg.recipientId === memberId && !msg.read) {
      msg.read = true;
    }
  }
  return nextState;
}

/** Count unread messages waiting for `memberId`. */
export function getUnreadCountForMember(
  state: SkillSwapState,
  memberId: string
): number {
  return (state.messages ?? []).filter(
    (m) => m.recipientId === memberId && !m.read
  ).length;
}

/** Count unread messages sent specifically by `peerId` to `memberId`. */
export function getUnreadCountFromPeer(
  state: SkillSwapState,
  memberId: string,
  peerId: string
): number {
  return (state.messages ?? []).filter(
    (m) => m.senderId === peerId && m.recipientId === memberId && !m.read
  ).length;
}

/** Get all chronological messages exchanged between two members. */
export function getConversationMessages(
  state: SkillSwapState,
  memberAId: string,
  memberBId: string
): ChatMessage[] {
  return (state.messages ?? [])
    .filter(
      (m) =>
        (m.senderId === memberAId && m.recipientId === memberBId) ||
        (m.senderId === memberBId && m.recipientId === memberAId)
    )
    .sort((a, b) => a.timestamp - b.timestamp);
}

// ---------------------------------------------------------------------------
// Add Mentor Registration (Pure Rule)
// ---------------------------------------------------------------------------

export interface AddMentorInput {
  name: string;
  major: string;
  specialty: string;
  bio: string;
}

/**
 * Register a new member/mentor profile so someone can join SkillSwap as a mentor.
 * Starts with INITIAL_CREDITS (10) automatically via the ledger invariant.
 */
export function addMentor(
  state: SkillSwapState,
  input: AddMentorInput
): EngineResult<{ member: Member }> {
  const fieldErrors: Record<string, string> = {};
  const name = (input.name ?? '').trim();
  const major = (input.major ?? '').trim();
  const specialty = (input.specialty ?? '').trim();
  const bio = (input.bio ?? '').trim();

  if (!name) {
    fieldErrors.name = 'Full name is required.';
  } else if (name.length < 2) {
    fieldErrors.name = 'Name must be at least 2 characters long.';
  } else if (name.length > 60) {
    fieldErrors.name = 'Name must be 60 characters or fewer.';
  } else if (
    state.members.some((m) => m.name.toLowerCase() === name.toLowerCase())
  ) {
    fieldErrors.name = `A mentor named "${name}" is already registered.`;
  }

  if (!major) {
    fieldErrors.major = 'Department / year or background is required.';
  } else if (major.length > 80) {
    fieldErrors.major = 'Department / background must be 80 characters or fewer.';
  }

  if (!specialty) {
    fieldErrors.specialty = 'Please enter the main skill or topic you mentor.';
  } else if (specialty.length > 80) {
    fieldErrors.specialty = 'Primary specialty must be 80 characters or fewer.';
  }

  if (!bio) {
    fieldErrors.bio = 'Write a short bio describing how you can help learners.';
  } else if (bio.length < 10) {
    fieldErrors.bio = 'Bio must be at least 10 characters long.';
  } else if (bio.length > 260) {
    fieldErrors.bio = 'Bio must be 260 characters or fewer.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      message: Object.values(fieldErrors)[0],
      fieldErrors,
    };
  }

  const words = name.split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();

  const newMember: Member = {
    id: generateId('m'),
    name,
    major,
    specialty,
    bio,
    initials,
  };

  const nextState = cloneState(state);
  nextState.members.push(newMember);

  return {
    ok: true,
    message: `Welcome, ${newMember.name}! Added as a mentor with ${INITIAL_CREDITS} starting credits.`,
    state: nextState,
    data: { member: newMember },
  };
}

// ---------------------------------------------------------------------------
// Responsive Two-Way Mentor Reply Generator (Pure, Conversational & Non-Repeating)
// ---------------------------------------------------------------------------

const REPLY_STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'i', 'me', 'my', 'mine', 'we', 'our', 'you', 'your', 'he', 'she', 'it', 'they',
  'this', 'that', 'these', 'those', 'do', 'does', 'did', 'done', 'can', 'could',
  'would', 'should', 'will', 'shall', 'may', 'might', 'must', 'have', 'has', 'had',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'from', 'by', 'about', 'into', 'as',
  'and', 'or', 'but', 'if', 'so', 'not', 'no', 'yes', 'please', 'pls', 'plz',
  'tell', 'explain', 'help', 'understand', 'learn', 'know', 'want', 'need',
  'question', 'doubt', 'ask', 'asking', 'what', 'how', 'why', 'when', 'where', 'which',
  'give', 'get', 'make', 'just', 'like', 'some', 'any', 'very', 'really', 'actually',
]);

function hashText(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

/** Pick a response from `candidates` that hasn't already been sent in this thread. */
function pickFresh(
  candidates: string[],
  previousMentorTexts: Set<string>,
  seed: number
): string {
  const unused = candidates.filter((c) => !previousMentorTexts.has(c));
  const pool = unused.length > 0 ? unused : candidates;
  return pool[Math.abs(seed) % pool.length];
}

/** Extract a clean, human-readable subject phrase from the learner's message. */
function extractUserTopic(raw: string): string | null {
  const cleaned = raw
    .replace(/[?!.,;:()[\]"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  const words = cleaned.split(' ').filter((w) => {
    const lw = w.toLowerCase();
    return lw.length > 1 && !REPLY_STOPWORDS.has(lw);
  });

  if (words.length === 0) return null;
  return words.slice(0, 5).join(' ');
}

/**
 * Generates a realistic, varied, context-aware mentor reply tailored to the learner's
 * actual message, conversation history (preventing duplicate replies), mentor profile,
 * linked skill offer, and live open time slots.
 */
export function generateMentorReply(
  state: SkillSwapState,
  params: {
    mentorId: string;
    learnerId: string;
    userText: string;
    offerId?: string;
  },
  now: number = Date.now()
): string {
  const mentor = state.members.find((m) => m.id === params.mentorId);
  const learner = state.members.find((m) => m.id === params.learnerId);
  const learnerFirst = learner?.name.split(' ')[0] ?? 'there';
  const mentorFirst = mentor?.name.split(' ')[0] ?? 'I';

  const mentorOffers = state.offers.filter((o) => o.mentorId === params.mentorId);
  const linkedOffer =
    (params.offerId
      ? state.offers.find((o) => o.id === params.offerId)
      : undefined) ?? mentorOffers[0];

  const openSlots = linkedOffer ? getOpenSlots(linkedOffer, now) : [];
  const raw = params.userText.trim();
  const q = raw.toLowerCase();

  // Inspect conversation history so we never repeat the same reply and can follow up naturally
  const thread = getConversationMessages(state, params.mentorId, params.learnerId);
  const previousMentorMsgs = thread.filter((m) => m.senderId === params.mentorId);
  const previousMentorTexts = new Set(previousMentorMsgs.map((m) => m.text));
  const lastMentorMsg = previousMentorMsgs[previousMentorMsgs.length - 1];
  const turnSeed = previousMentorMsgs.length + hashText(q);

  const focusArea = linkedOffer
    ? `"${linkedOffer.title}"`
    : mentor?.specialty ?? mentor?.major ?? 'this topic';

  // 1. Short greetings (only when message is primarily a greeting)
  if (/^(hi|hello|hey|hii+|yo|hola|namaste|sup|good morning|good afternoon|good evening)[!.\s,?]*$/i.test(q)) {
    return pickFresh(
      [
        linkedOffer
          ? `Hey ${learnerFirst}! Happy to help. What doubt or topic from "${linkedOffer.title}" are you working on right now?`
          : `Hey ${learnerFirst}! Great to hear from you. Drop any doubt around ${mentor?.specialty ?? mentor?.major ?? 'my topics'} and we'll tackle it together.`,
        `Hi ${learnerFirst}! I'm around—feel free to share the exact concept, bug, or question you want to untangle today.`,
        `Hey ${learnerFirst}, welcome! Tell me what you're trying to learn or build in ${focusArea} and where it's getting tricky.`,
        `Hello ${learnerFirst}! Ready whenever you are—ask a specific doubt, or ask about slots and how the session works.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 2. Small talk: "how are you" / "how's it going"
  if (/(how are you|how r u|how's it going|hows it going|what's up|whats up|doing well)/i.test(q)) {
    return pickFresh(
      [
        `Doing great, thanks for asking, ${learnerFirst}! Just wrapping up some notes for ${focusArea}. What are you working on today?`,
        `All good on my end, ${learnerFirst}! Always happy to take a quick break to help a peer out—what doubt can I help you with?`,
        `Pretty good, ${learnerFirst}! Excited to dive into ${focusArea} whenever you're ready. Got a specific question in mind?`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 3. About the mentor / what they teach / their offers
  if (/(what do you teach|what can you teach|your offers|your skills|who are you|about you|your specialty|what topics)/i.test(q)) {
    const offerList =
      mentorOffers.length > 0
        ? mentorOffers.map((o) => `"${o.title}" (${o.creditCost} cr, ${o.duration}m)`).join(', ')
        : mentor?.specialty ?? mentor?.major ?? 'peer mentoring';
    return pickFresh(
      [
        `I'm ${mentor?.name ?? mentorFirst} (${mentor?.major ?? 'Peer Mentor'}). Right now I mentor on: ${offerList}. Which one sounds closest to what you need?`,
        `My main focus is ${mentor?.specialty ?? mentor?.major ?? 'hands-on mentoring'}—specifically ${offerList}. ${mentor?.bio ?? ''} Let me know what you'd like to focus on!`,
        `Good question, ${learnerFirst}! I currently host ${mentorOffers.length > 0 ? `${mentorOffers.length} skill offer${mentorOffers.length === 1 ? '' : 's'}: ${offerList}` : focusArea}. Ask me any doubt about them before booking.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 4. Follow-up / affirmative / "tell me more" / "give an example"
  if (/^(yes|yeah|yep|yup|sure|ok|okay|alright|go ahead|tell me more|more|explain more|continue|example|give me an example|show me|like what|how so)[!.\s?]*$/i.test(q)) {
    const lastText = lastMentorMsg?.text.toLowerCase() ?? '';
    if (lastText.includes('slot') || lastText.includes('book')) {
      if (linkedOffer && openSlots.length > 0) {
        const slotSummary = openSlots
          .slice(0, 2)
          .map((s) =>
            new Intl.DateTimeFormat(undefined, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            }).format(new Date(s.startTime))
          )
          .join(' or ');
        return pickFresh(
          [
            `Awesome—my next open times for "${linkedOffer.title}" are ${slotSummary}. Click the offer card above to lock one in, and send me your main doubt beforehand!`,
            `Great! You can grab ${slotSummary} directly from the Marketplace card. Once booked, we'll use the full ${linkedOffer.duration} minutes on your specific goal.`,
          ],
          previousMentorTexts,
          turnSeed
        );
      }
    }

    return pickFresh(
      [
        `Let's make it concrete: pick one real task or exercise you're trying to finish in ${focusArea} and tell me the exact step where it breaks down or feels fuzzy.`,
        `Here's a quick mini-roadmap we can use: (1) clarify the core rule behind the problem, (2) trace one small working example line by line, and (3) apply it directly to your own case. What's the exact problem you're tackling?`,
        `Sure thing, ${learnerFirst}! To give you an example that actually fits, are you looking for a quick conceptual explanation right here in chat, or a step-by-step practice problem?`,
        `Sounds good! Drop a 1–2 line summary of what you've tried so far—even a rough guess—and I'll show you the cleanest way to move forward.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 5. Credits / cost / refund / cancellation policy
  if (/(credit|cost|price|free|refund|cancel|pay|money|fee)/i.test(q)) {
    if (linkedOffer) {
      return pickFresh(
        [
          `"${linkedOffer.title}" is ${linkedOffer.creditCost} ${linkedOffer.creditCost === 1 ? 'credit' : 'credits'} for ${linkedOffer.duration} minutes. Credits only transfer to me once the session is completed—and if plans change, cancelling 2+ hours early gives a full 100% credit refund.`,
          `It costs ${linkedOffer.creditCost} ${linkedOffer.creditCost === 1 ? 'credit' : 'credits'} (${linkedOffer.duration} min) with zero money involved. Cancel at least 2 hours before start for a full 100% credit refund, or within 2 hours for 50% rounded down.`,
        ],
        previousMentorTexts,
        turnSeed
      );
    }
    return pickFresh(
      [
        `SkillSwap runs purely on time credits—no money involved. You can check any offer's credit cost in the Marketplace, and cancelling 2+ hours before start gives a full 100% credit refund.`,
        `Every member starts with 10 time credits! You spend credits to learn and earn them back by teaching your own skill—and cancelling 2+ hours early always gives a full refund.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 6. Slots / schedule / timing / availability / booking
  if (/(slot|when|schedule|available|availability|book|today|tomorrow|reschedule|timing|calendar)/i.test(q)) {
    if (linkedOffer && openSlots.length > 0) {
      const formatSlot = (ts: number) =>
        new Intl.DateTimeFormat(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        }).format(new Date(ts));
      const firstDate = formatSlot(openSlots[0].startTime);
      const secondDate = openSlots[1] ? formatSlot(openSlots[1].startTime) : null;

      return pickFresh(
        [
          `I currently have ${openSlots.length} open ${openSlots.length === 1 ? 'slot' : 'slots'} on "${linkedOffer.title}"—the earliest is ${firstDate}. You can book it directly from the offer card above!`,
          secondDate
            ? `Good timing, ${learnerFirst}! For "${linkedOffer.title}", I have open slots on ${firstDate} and ${secondDate} (${openSlots.length} total). Pick whichever fits your schedule best.`
            : `I have 1 open slot left on "${linkedOffer.title}" at ${firstDate}. Grab it from the offer card if that time works for you!`,
          `My calendar has ${openSlots.length} open ${openSlots.length === 1 ? 'slot' : 'slots'} for "${linkedOffer.title}" starting ${firstDate}. If you need a different day, let me know your preferred window and I can publish a new slot.`,
        ],
        previousMentorTexts,
        turnSeed
      );
    }
    if (linkedOffer && openSlots.length === 0) {
      return pickFresh(
        [
          `All current slots on "${linkedOffer.title}" are filled right now, ${learnerFirst}, but I'll be adding fresh slots from the Mentor Desk soon. Tell me what days work best for you!`,
          `"${linkedOffer.title}" is fully booked at the moment—share two time windows that suit you and I'll open up an extra slot.`,
        ],
        previousMentorTexts,
        turnSeed
      );
    }
    return pickFresh(
      [
        `I'm flexible this week! Let me know what day and time works best for you and I'll publish a matching slot on my Mentor Desk.`,
        `I haven't published my next batch of slots yet—tell me whether mornings or evenings work better for you and I'll add one.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 7. Duration / session structure / agenda
  if (/(how long|duration|minutes|agenda|structure|what will we do|cover in the session)/i.test(q)) {
    const dur = linkedOffer?.duration ?? 30;
    return pickFresh(
      [
        dur === 60
          ? `In our 60-minute session on ${focusArea}, we usually spend 10 min diagnosing your goals, 35 min working hands-on through examples or your project, and 15 min summarizing next steps and practice tasks.`
          : `Our 30-minute session on ${focusArea} is super focused: 5 min to pinpoint your exact blocker, 20 min solving it together live, and 5 min recapping the takeaways so it sticks.`,
        `It's a ${dur}-minute 1-on-1 session—no boring slides! We go straight into your doubts and practice live so you leave with a clear solution.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 8. Prerequisites / setup / tools / prepare
  if (/(prepare|prep|install|tool|setup|bring|prereq|before|need to know|laptop|software)/i.test(q)) {
    const cat = linkedOffer?.category;
    if (cat === 'Programming') {
      return pickFresh(
        [
          `Great question, ${learnerFirst}! Just have your code editor open with the repo or a small snippet ready to share. No heavy setup needed—we'll walk through the concepts step by step during the ${linkedOffer.duration}-minute session.`,
          `All you need is VS Code (or any editor you like) and the snippet or exercise you want to work on. If anything won't run locally, we can debug the setup in the first 3 minutes.`,
        ],
        previousMentorTexts,
        turnSeed
      );
    }
    if (cat === 'Design') {
      return pickFresh(
        [
          `No desktop install required—Figma in the browser works great! If you have an existing screen or wireframe you want feedback on, keep the link handy so we can inspect it live together.`,
          `Just sign into Figma in your browser and bring 1–2 screens or inspiration links you like. We'll build components and layout constraints live.`,
        ],
        previousMentorTexts,
        turnSeed
      );
    }
    if (cat === 'Languages') {
      return pickFresh(
        [
          `Nothing formal to prepare! Just bring a notebook for a few useful phrases and let me know any real-life situations you'd like us to practice speaking through.`,
          `No textbook needed—just come ready to speak! If there are 2–3 scenarios (like ordering food, introductions, or travel) you want to rehearse, tell me here first.`,
        ],
        previousMentorTexts,
        turnSeed
      );
    }
    if (cat === 'Music') {
      return pickFresh(
        [
          `Just have your instrument tuned and ready before we start! If there's a particular song or chord progression you're practicing, send the name here so I can prep a quick exercise.`,
          `Bring your instrument and a metronome app (even on your phone). Let me know the song or technique you want to nail and we'll break down the tricky bars slowly.`,
        ],
        previousMentorTexts,
        turnSeed
      );
    }
    if (cat === 'Fitness') {
      return pickFresh(
        [
          `Just wear comfortable clothes and clear a little floor space (a mat helps if you have one). We'll start with a quick form check and tailor the progressions to your current level.`,
          `Water bottle, comfortable gear, and enough room to stretch out—no gym equipment required. Let me know if you have any tight joints or prior injuries beforehand.`,
        ],
        previousMentorTexts,
        turnSeed
      );
    }
    return pickFresh(
      [
        `Just bring your notes and the 1–2 trickiest problems or doubts you've hit so far, ${learnerFirst}. That way we spend our time directly on what helps you most!`,
        `No heavy prep required—jot down 2 specific questions you want answered by the end of our session and we'll prioritize those first.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 9. Beginner-friendly / difficulty / level
  if (/(beginner|new to|scratch|advanced|hard|difficult|level|experience|basics)/i.test(q)) {
    if (linkedOffer) {
      return pickFresh(
        [
          `Yes, totally comfortable to adapt to your pace! "${linkedOffer.title}" is listed as ${linkedOffer.level}, and I always start with a quick 5-minute check of where you are so we never rush past fundamentals.`,
          `Don't worry about the level tag (${linkedOffer.level})—I tailor every session to your background. Tell me what feels most intimidating right now and we'll start right there.`,
        ],
        previousMentorTexts,
        turnSeed
      );
    }
    return pickFresh(
      [
        `Absolutely—no prior mastery needed! Tell me what you've tried so far and I'll pitch the explanation right at your comfort level.`,
        `Starting from scratch is totally fine, ${learnerFirst}. We'll skip the jargon and build intuition with simple examples first.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 10. Specific technical & subject mini-explanations (genuine direct answers!)
  if (/(useeffect|use effect)/i.test(q)) {
    return pickFresh(
      [
        `Quick tip on useEffect, ${learnerFirst}: think of it as syncing React with something outside React (API fetches, timers, subscriptions)—not for computing derived values. Always check the dependency array: every reactive value read inside the effect belongs in that array, and return a cleanup function for timers or listeners.`,
        `Most useEffect bugs come from infinite loops (updating state that's also in the dependency array) or stale closures. If you paste your effect snippet here, I'll point out the exact line causing it!`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  if (/(usestate|use state|react state|re-?render|rerender)/i.test(q)) {
    return pickFresh(
      [
        `With React state, two rules save tons of headaches: (1) never mutate arrays/objects in place—create a fresh copy (` + '`[...prev, item]`' + `), and (2) when the next state depends on the previous state, pass an updater function (` + '`setCount(c => c + 1)`' + `). What component state are you managing?`,
        `Remember that calling a state setter schedules a re-render rather than updating the variable immediately on the next line. If you're seeing an old value logged right after setState, that's usually why!`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  if (/(typescript|generic|interface|type error|tsconfig)/i.test(q)) {
    return pickFresh(
      [
        `For TypeScript, start by typing your data shapes (inputs & return types) and let inference handle local variables. If you're stuck on a red squiggly, share the exact error message—TypeScript errors usually read clearest from the bottom line up!`,
        `A neat rule of thumb in TypeScript: use ` + '`interface`' + ` for extensible object shapes and ` + '`type`' + ` for unions or mapped types. Want to walk through generics or narrowing with a real snippet?`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  if (/(python|pandas|dataframe|numpy|matplotlib)/i.test(q)) {
    return pickFresh(
      [
        `In Python/Pandas, inspect ` + '`df.info()`' + ` and ` + '`df.head()`' + ` first so you catch null values or wrong dtypes early, and prefer vectorized column operations over ` + '`for`' + ` loops. What dataset or transformation are you working on?`,
        `If a Pandas filter or groupby is throwing an error, double-check whether you need ` + '`.loc[row_cond, col]`' + ` and parentheses around each boolean condition (` + '`(df["a"] > 1) & (df["b"] < 5)`' + `). Drop your snippet if you want me to look!`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  if (/(sql|join|group by|database|query|normalization|index)/i.test(q)) {
    return pickFresh(
      [
        `For SQL queries, think in execution order: FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY. That explains why you filter raw rows in WHERE and aggregated totals in HAVING! Which query are you writing?`,
        `Quick JOIN cheat-sheet: INNER JOIN keeps only matching rows in both tables, while LEFT JOIN keeps every row from the left table (filling unmatched right columns with NULL). Share your table schema if you want to test a query together.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  if (/(git|github|merge|rebase|conflict|branch|commit)/i.test(q)) {
    return pickFresh(
      [
        `Git rule of thumb: run ` + '`git status`' + ` and ` + '`git log --oneline -5`' + ` before any risky command so you always know where HEAD points. For merge conflicts, keep the markers (` + '`<<<<<<<`' + `) clean and test right after resolving. What Git situation hit you?`,
        `Use ` + '`merge`' + ` on shared branches to preserve history safely, and save ` + '`rebase`' + ` for tidying up your own local branch before opening a PR. Happy to rescue a messy branch live!`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  if (/(figma|auto-?layout|wireframe|flexbox|css grid|responsive|typography|ux|ui)/i.test(q)) {
    return pickFresh(
      [
        `For clean layouts in Figma or CSS, think in nested containers: set consistent spacing tokens (4px/8px grid), use Fill Container for fluid children and Hug Contents for buttons/labels. Are you designing a card, navbar, or full page?`,
        `When a design feels cluttered, try fixing three things first: increase whitespace around sections, limit yourself to 2 font weights with clear size hierarchy, and align everything to a single left edge. Share what screen you're building!`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  if (/(calculus|derivative|integral|limit|probability|bayes|statistics|matrix|linear algebra)/i.test(q)) {
    return pickFresh(
      [
        `For math problems, always write down what's given and what you're solving for before touching formulas—half of calculus and probability mistakes happen in the setup! Paste the problem statement here and we'll map out the first step.`,
        `A helpful habit: test your formula or derivative on a tiny boundary case (like x = 0 or x = 1) to sanity-check your algebra immediately. Which chapter or theorem is tripping you up?`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  if (/(spanish|japanese|hiragana|pronunciation|grammar|vocabulary|speaking)/i.test(q)) {
    return pickFresh(
      [
        `The fastest way to level up speaking is shadowing short 5-second native clips and reusing 3 core sentence patterns with different nouns—don't try to memorize isolated word lists! Want to try a mini 2-line practice right here?`,
        `Focus on high-frequency verbs and natural connectors first; perfection comes later. Tell me what situation you want to speak confidently in and I'll give you 3 starter phrases.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  if (/(guitar|chord|barre|strumming|piano|scale|rhythm|tempo|music)/i.test(q)) {
    return pickFresh(
      [
        `Biggest music breakthrough: slow the metronome down to 60% speed until transitions are effortless and relaxed, then bump up by 5 BPM at a time. For barre chords, roll your index finger slightly onto its bony outer edge rather than squeezing harder!`,
        `Practice clean chord switches in tiny 2-chord loops for 2 minutes—muscle memory builds way faster in short focused reps than playing a whole song sloppily. Which chord change or passage is buzzing?`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  if (/(workout|fitness|form|squat|pushup|stretch|mobility|posture|core|warm ?up)/i.test(q)) {
    return pickFresh(
      [
        `Always prioritize full range of motion and controlled tempo over high reps—a 3-second lowering phase builds way better form and joint stability. Are you aiming for mobility, strength, or fixing posture?`,
        `Start with 5 minutes of dynamic mobility (hips, thoracic spine, shoulders) before loading any movement. Tell me your current routine or goal and I'll suggest a clean progression.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  if (/(roadmap|study plan|exam|interview|resume|portfolio|assignment|career|tips)/i.test(q)) {
    return pickFresh(
      [
        `Here's a proven 3-step approach, ${learnerFirst}: (1) identify the top 20% high-frequency topics, (2) practice under timed/real conditions without peeking at notes, and (3) keep a short "mistake log" to review before the deadline. When is your target date?`,
        `Happy to help you build a focused plan! Tell me how many days you have and what feels weakest right now so we can prioritize what actually moves the needle.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 11. Comparing two concepts ("X vs Y" or "difference between X and Y")
  const vsMatch = raw.match(/(?:difference between|compare)\s+(.+?)\s+and\s+([^?.!]+)/i)
    ?? raw.match(/([a-z0-9_+#.-]+(?:\s+[a-z0-9_+#.-]+)?)\s+(?:vs\.?|versus)\s+([a-z0-9_+#.-]+(?:\s+[a-z0-9_+#.-]+)?)/i);
  if (vsMatch) {
    const itemA = vsMatch[1].trim();
    const itemB = vsMatch[2].trim();
    return pickFresh(
      [
        `Great comparison, ${learnerFirst}! When weighing ${itemA} vs ${itemB}, look at two things: what problem each one was designed to solve, and what trade-off you accept (simplicity vs flexibility). Are you choosing between them for a specific project or an exam question?`,
        `Comparing ${itemA} and ${itemB} side by side is a super smart way to learn! Tell me your exact use case and I'll walk through when ${itemA} wins and when ${itemB} is the better fit.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 12. Debugging / stuck / error / project review
  if (/(project|bug|debug|error|stuck|issue|fix|review|broken|doesn't work|not working|fail|crash)/i.test(q)) {
    return pickFresh(
      [
        `Definitely, ${learnerFirst}! Let's debug it systematically: (1) what did you expect to happen, (2) what actually happened (or what's the exact error message), and (3) what changed right before it broke? Share those and we'll narrow it down fast.`,
        `Working through a real blocker is the fastest way to learn ${focusArea}. Paste the tricky snippet or describe the exact step that fails, and I'll help you spot the root cause.`,
        `I love live debugging sessions! Before we jump in, check the inputs right before the failure point—9 times out of 10 it's an unexpected value or edge case. Tell me what error you're seeing.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 13. Thanks / appreciation / sign-off
  if (/(thanks|thank you|thx|tysm|awesome|great|got it|cool|perfect|sounds good|appreciate|bye|see ya|helpful)/i.test(q)) {
    return pickFresh(
      [
        `You're welcome, ${learnerFirst}! Reach out anytime if another doubt pops up—looking forward to our session.`,
        `Glad that helped, ${learnerFirst}! Feel free to message back whenever you hit the next milestone or question.`,
        `Anytime, ${learnerFirst}! Good luck practicing—I'm right here if you want to book a session or double-check something later.`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 14. Dynamic topic-aware coaching responses (6 distinct angles, never repeating!)
  const topic = extractUserTopic(raw);
  if (topic) {
    return pickFresh(
      [
        `Good question about "${topic}", ${learnerFirst}! The cleanest way to wrap your head around ${topic} is to trace one tiny concrete example from start to finish before generalizing. What part of ${topic} feels most confusing right now?`,
        `Let's break "${topic}" down simply: first clarify the core goal (what input goes in and what outcome you want), then check the single rule connecting them. Have you tried working through a small example of ${topic} yet?`,
        `A common trap with "${topic}" is trying to memorize every edge case upfront. Instead, nail the happy-path pattern in ${focusArea} first—then the exceptions make total sense. Want me to walk through a real case with you?`,
        `Regarding "${topic}"—this comes up all the time in ${focusArea}! If you tell me whether you're prepping for class, building something, or stuck on a specific step, I can give you a much sharper answer.`,
        `For "${topic}", try explaining your current understanding in one sentence here—even if it's rough. Spotting the exact gap in that sentence lets us fix it in 2 minutes flat!`,
        `I cover "${topic}" directly inside ${focusArea}. Share the exact prompt or snippet you're looking at right now, and I'll point you to the next step!`,
      ],
      previousMentorTexts,
      turnSeed
    );
  }

  // 15. Final varied fallback for very short / ambiguous messages (e.g. "?", "hmm", "what?")
  return pickFresh(
    [
      `Could you share a little more detail, ${learnerFirst}? Tell me the exact topic or question in ${focusArea} you'd like help with.`,
      `I want to make sure I give you a useful answer—what specific concept, problem, or slot question can I help with today?`,
      `Drop your doubt in a sentence or two (for example, a concept you want explained, a bug you hit, or a question about ${focusArea}) and I'll jump right in!`,
      `I'm listening, ${learnerFirst}! Give me a bit more context on what you're stuck on so I can tailor my reply.`,
    ],
    previousMentorTexts,
    turnSeed
  );
}



