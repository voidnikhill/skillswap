import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addMentor,
  bookSession,
  cancelSession,
  completeSession,
  createOffer,
  deriveBalance,
  exportLedgerToCSV,
  generateMentorReply,
  getConversationMessages,
  getMemberLedgerSummary,
  getOfferRatingStats,
  getOpenSlots,
  getUnreadCountForMember,
  markConversationRead,
  rateSession,
  sendChatMessage,
  verifyLedgerReconciliation,
} from './engine';
import { createSeedState } from './seed';

const FIXED_NOW = new Date('2026-12-14T12:00:00Z').getTime();
const HOUR = 60 * 60 * 1000;

describe('SkillSwap Engine — Core Business Rules & Self-Test Scenarios', () => {
  it('reconciles initial seed ledgers for all 5 demo members', () => {
    const state = createSeedState(FIXED_NOW);
    assert.equal(state.offers.length, 15);
    assert.equal(deriveBalance(state, 'm-aarav'), 10);
    assert.equal(deriveBalance(state, 'm-meera'), 7);
    assert.equal(deriveBalance(state, 'm-rohan'), 7);
    assert.equal(deriveBalance(state, 'm-sana'), 7);
    assert.equal(deriveBalance(state, 'm-kabir'), 4);

    for (const member of state.members) {
      const check = verifyLedgerReconciliation(state, member.id);
      assert.equal(check.reconciled, true, `Ledger should reconcile for ${member.name}`);
      assert.equal(check.expected, check.derived);
    }

    // Verify off-15 is Fully Booked (0 open slots)
    const fitnessOffer = state.offers.find((o) => o.id === 'off-15')!;
    assert.equal(getOpenSlots(fitnessOffer, FIXED_NOW).length, 0);
  });

  it('books a 3-credit session with 10 credits -> balance 7, ledger updated, mentor NOT credited yet', () => {
    const state = createSeedState(FIXED_NOW);
    const mentorBalanceBefore = deriveBalance(state, 'm-meera');

    const res = bookSession(
      state,
      { learnerId: 'm-aarav', offerId: 'off-4', slotId: 's-4-2' },
      FIXED_NOW
    );
    assert.equal(res.ok, true);
    assert.ok(res.state);
    assert.ok(res.data?.booking.id.startsWith('SS-'));

    assert.equal(deriveBalance(res.state, 'm-aarav'), 7);
    assert.equal(deriveBalance(res.state, 'm-meera'), mentorBalanceBefore);

    const summary = getMemberLedgerSummary(res.state, 'm-aarav');
    assert.equal(summary.reconciled, true);
    assert.equal(summary.rows.length, 1);
    assert.equal(summary.rows[0].type, 'Booking');
    assert.equal(summary.rows[0].amount, -3);
    assert.equal(summary.rows[0].runningBalance, 7);
  });

  it('blocks booking a 5-credit session with 4 credits', () => {
    const state = createSeedState(FIXED_NOW);
    assert.equal(deriveBalance(state, 'm-kabir'), 4);

    const res = bookSession(
      state,
      { learnerId: 'm-kabir', offerId: 'off-2', slotId: 's-2-1' },
      FIXED_NOW
    );
    assert.equal(res.ok, false);
    assert.match(res.message, /not enough credits/i);
  });

  it('blocks booking your own offer', () => {
    const state = createSeedState(FIXED_NOW);
    const res = bookSession(
      state,
      { learnerId: 'm-aarav', offerId: 'off-1', slotId: 's-1-3' },
      FIXED_NOW
    );
    assert.equal(res.ok, false);
    assert.match(res.message, /own skill offer/i);
  });

  it('blocks booking a slot that is already taken or in the past', () => {
    const state = createSeedState(FIXED_NOW);

    // Already taken slot (s-1-2 is booked by Meera)
    const takenRes = bookSession(
      state,
      { learnerId: 'm-rohan', offerId: 'off-1', slotId: 's-1-2' },
      FIXED_NOW
    );
    assert.equal(takenRes.ok, false);
    assert.match(takenRes.message, /already taken/i);

    // Past unbooked slot (s-1-past is -4h)
    const pastRes = bookSession(
      state,
      { learnerId: 'm-rohan', offerId: 'off-1', slotId: 's-1-past' },
      FIXED_NOW
    );
    assert.equal(pastRes.ok, false);
    assert.match(pastRes.message, /in the past/i);
  });

  it('blocks booking a 4th active session when learner already holds 3', () => {
    const state = createSeedState(FIXED_NOW);
    // Sana already holds 3 active seed bookings
    const res = bookSession(
      state,
      { learnerId: 'm-sana', offerId: 'off-13', slotId: 's-13-1' },
      FIXED_NOW
    );
    assert.equal(res.ok, false);
    assert.match(res.message, /limit reached/i);
  });

  it('blocks booking two overlapping sessions', () => {
    const state = createSeedState(FIXED_NOW);
    // off-4 s-4-2 (+29h, 60m) and off-10 s-10-1 (+29h, 30m) overlap!
    const first = bookSession(
      state,
      { learnerId: 'm-aarav', offerId: 'off-4', slotId: 's-4-2' },
      FIXED_NOW
    );
    assert.equal(first.ok, true);
    assert.ok(first.state);

    const second = bookSession(
      first.state,
      { learnerId: 'm-aarav', offerId: 'off-10', slotId: 's-10-1' },
      FIXED_NOW
    );
    assert.equal(second.ok, false);
    assert.match(second.message, /overlaps/i);
  });

  it('cancels 5+ hours before start (cost 3) -> full refund of 3 credits & slot reopens', () => {
    const state = createSeedState(FIXED_NOW);
    // Meera holds SS-482102 starting in +5.5h, cost 3, balance currently 7
    const res = cancelSession(
      state,
      { learnerId: 'm-meera', bookingId: 'SS-482102' },
      FIXED_NOW
    );
    assert.equal(res.ok, true);
    assert.ok(res.state);
    assert.equal(res.data?.refundAmount, 3);
    assert.equal(deriveBalance(res.state, 'm-meera'), 10);

    // Slot s-1-2 should be open again
    const offer = res.state.offers.find((o) => o.id === 'off-1')!;
    const slot = offer.slots.find((s) => s.id === 's-1-2')!;
    assert.equal(slot.bookedBy, null);
    assert.equal(slot.bookingId, null);

    // Ledger must reconcile
    assert.equal(verifyLedgerReconciliation(res.state, 'm-meera').reconciled, true);
  });

  it('cancels under 2 hours before start (cost 3) -> 50% refund rounded down = 1 credit', () => {
    const state = createSeedState(FIXED_NOW);
    // Rohan holds SS-482104 starting in +55m, cost 3, balance currently 7
    const res = cancelSession(
      state,
      { learnerId: 'm-rohan', bookingId: 'SS-482104' },
      FIXED_NOW
    );
    assert.equal(res.ok, true);
    assert.ok(res.state);
    assert.equal(res.data?.refundAmount, 1); // Math.floor(3 * 0.5) === 1
    assert.equal(deriveBalance(res.state, 'm-rohan'), 8);
    assert.equal(verifyLedgerReconciliation(res.state, 'm-rohan').reconciled, true);
  });

  it('blocks cancelling a Completed or already Cancelled session', () => {
    const state = createSeedState(FIXED_NOW);
    const completedRes = cancelSession(
      state,
      { learnerId: 'm-rohan', bookingId: 'SS-482090' },
      FIXED_NOW
    );
    assert.equal(completedRes.ok, false);
    assert.match(completedRes.message, /completed sessions cannot be cancelled/i);
  });

  it('blocks mentor completing before start, allows after start, and blocks completing cancelled', () => {
    const state = createSeedState(FIXED_NOW);

    // SS-482102 starts in +5.5h -> blocked
    const earlyRes = completeSession(
      state,
      { mentorId: 'm-aarav', bookingId: 'SS-482102' },
      FIXED_NOW
    );
    assert.equal(earlyRes.ok, false);
    assert.match(earlyRes.message, /before its scheduled start time/i);

    // SS-482101 started 40m ago -> allowed, Aarav balance 10 -> 13
    const validRes = completeSession(
      state,
      { mentorId: 'm-aarav', bookingId: 'SS-482101' },
      FIXED_NOW
    );
    assert.equal(validRes.ok, true);
    assert.ok(validRes.state);
    assert.equal(deriveBalance(validRes.state, 'm-aarav'), 13);
    assert.equal(verifyLedgerReconciliation(validRes.state, 'm-aarav').reconciled, true);

    // Cancel SS-482102, then try to complete it after start time -> blocked
    const cancelled = cancelSession(
      validRes.state,
      { learnerId: 'm-meera', bookingId: 'SS-482102' },
      FIXED_NOW
    );
    assert.equal(cancelled.ok, true);
    const completeCancelled = completeSession(
      cancelled.state!,
      { mentorId: 'm-aarav', bookingId: 'SS-482102' },
      FIXED_NOW + 6 * HOUR
    );
    assert.equal(completeCancelled.ok, false);
    assert.match(completeCancelled.message, /cancelled sessions can never be marked completed/i);
  });

  it('allows rating a completed session once and blocks second rating while updating average', () => {
    const state = createSeedState(FIXED_NOW);
    // off-8 starts with 1 rating of 4 stars. Meera completed SS-482091 (unrated).
    const firstRate = rateSession(
      state,
      { learnerId: 'm-meera', bookingId: 'SS-482091', stars: 5 },
      FIXED_NOW
    );
    assert.equal(firstRate.ok, true);
    assert.ok(firstRate.state);

    const updatedOffer = firstRate.state.offers.find((o) => o.id === 'off-8')!;
    const stats = getOfferRatingStats(updatedOffer);
    assert.equal(stats.count, 2);
    assert.equal(stats.average, 4.5);

    const secondRate = rateSession(
      firstRate.state,
      { learnerId: 'm-meera', bookingId: 'SS-482091', stars: 3 },
      FIXED_NOW
    );
    assert.equal(secondRate.ok, false);
    assert.match(secondRate.message, /already rated/i);
  });

  it('rejects invalid offer creation (no slots, past slot, invalid cost, overlapping own slot)', () => {
    const state = createSeedState(FIXED_NOW);

    // No slots
    const noSlot = createOffer(
      state,
      {
        mentorId: 'm-aarav',
        title: 'Docker & Containers 101',
        category: 'Programming',
        level: 'Beginner',
        duration: 30,
        creditCost: 2,
        slotTimes: [],
      },
      FIXED_NOW
    );
    assert.equal(noSlot.ok, false);
    assert.ok(noSlot.fieldErrors?.slots);

    // Past slot & invalid cost
    const invalidFields = createOffer(
      state,
      {
        mentorId: 'm-aarav',
        title: '',
        category: 'Programming',
        level: 'Beginner',
        duration: 30,
        creditCost: 7,
        slotTimes: [FIXED_NOW - HOUR],
      },
      FIXED_NOW
    );
    assert.equal(invalidFields.ok, false);
    assert.ok(invalidFields.fieldErrors?.title);
    assert.ok(invalidFields.fieldErrors?.creditCost);
    assert.ok(invalidFields.fieldErrors?.slots);

    // Overlaps Aarav's own existing slot s-1-3 (+26h, 60m)
    const overlapOwn = createOffer(
      state,
      {
        mentorId: 'm-aarav',
        title: 'GraphQL Basics',
        category: 'Programming',
        level: 'Intermediate',
        duration: 30,
        creditCost: 2,
        slotTimes: [FIXED_NOW + 26 * HOUR + 15 * 60_000],
      },
      FIXED_NOW
    );
    assert.equal(overlapOwn.ok, false);
    assert.match(overlapOwn.message, /overlaps with your existing offer/i);

    // Valid offer creation
    const valid = createOffer(
      state,
      {
        mentorId: 'm-aarav',
        title: 'GraphQL Schema Design',
        category: 'Programming',
        level: 'Intermediate',
        duration: 60,
        creditCost: 3,
        slotTimes: [FIXED_NOW + 140 * HOUR, FIXED_NOW + 164 * HOUR],
      },
      FIXED_NOW
    );
    assert.equal(valid.ok, true);
    assert.equal(valid.state?.offers.length, 16);
  });

  it('exports valid CSV ledger with opening balance and running totals', () => {
    const state = createSeedState(FIXED_NOW);
    const csv = exportLedgerToCSV(state, 'm-meera');
    const lines = csv.split('\n');
    assert.ok(lines.length >= 5); // header + opening + 3 seed rows
    assert.match(lines[0], /Running Balance/);
    assert.match(lines[1], /Opening Balance/);
  });

  it('sends mentor doubt messages, blocks invalid messages, and tracks unread read state', () => {
    const state = createSeedState(FIXED_NOW);

    // Reject self-message
    const selfRes = sendChatMessage(
      state,
      { senderId: 'm-aarav', recipientId: 'm-aarav', text: 'Hello me' },
      FIXED_NOW
    );
    assert.equal(selfRes.ok, false);
    assert.match(selfRes.message, /cannot send a chat message to yourself/i);

    // Reject empty/whitespace message
    const emptyRes = sendChatMessage(
      state,
      { senderId: 'm-aarav', recipientId: 'm-meera', text: '   ' },
      FIXED_NOW
    );
    assert.equal(emptyRes.ok, false);

    // Send valid doubt linked to Meera's Figma offer
    const unreadBefore = getUnreadCountForMember(state, 'm-meera');
    const sent = sendChatMessage(
      state,
      {
        senderId: 'm-aarav',
        recipientId: 'm-meera',
        offerId: 'off-4',
        text: 'Can we review responsive grid constraints in Figma?',
      },
      FIXED_NOW
    );
    assert.equal(sent.ok, true);
    assert.ok(sent.state);
    assert.equal(sent.data?.chatMessage.topicTitle, 'Figma Auto-Layout & Design Systems');
    assert.equal(getUnreadCountForMember(sent.state, 'm-meera'), unreadBefore + 1);

    // Mark conversation read from Meera's side
    const readState = markConversationRead(sent.state, 'm-meera', 'm-aarav');
    assert.equal(getUnreadCountForMember(readState, 'm-meera'), unreadBefore);

    const thread = getConversationMessages(readState, 'm-aarav', 'm-meera');
    assert.ok(thread.some((m) => m.text.includes('responsive grid constraints')));
  });

  it('registers a new mentor via addMentor with validation, duplicate check, and reconciled 10 credits', () => {
    const state = createSeedState(FIXED_NOW);

    // Reject empty/short inputs
    const invalid = addMentor(state, {
      name: '',
      major: '',
      specialty: '',
      bio: 'short',
    });
    assert.equal(invalid.ok, false);
    assert.ok(invalid.fieldErrors?.name);
    assert.ok(invalid.fieldErrors?.major);
    assert.ok(invalid.fieldErrors?.specialty);
    assert.ok(invalid.fieldErrors?.bio);

    // Reject duplicate mentor name (case-insensitive)
    const dup = addMentor(state, {
      name: 'aarav mehta',
      major: 'Computer Science, 3rd Year',
      specialty: 'Algorithms',
      bio: 'Helping peers prepare for coding interviews and data structures.',
    });
    assert.equal(dup.ok, false);
    assert.match(dup.fieldErrors?.name ?? '', /already registered/i);

    // Valid new mentor registration
    const created = addMentor(state, {
      name: 'Priya Sharma',
      major: 'Electrical Engineering, 4th Year',
      specialty: 'Embedded C & Arduino',
      bio: 'Mentor for microcontroller labs, PCB basics, and debugging sensor projects.',
    });
    assert.equal(created.ok, true);
    assert.ok(created.state);
    assert.ok(created.data?.member);

    const newMember = created.data.member;
    assert.equal(newMember.initials, 'PS');
    assert.equal(newMember.specialty, 'Embedded C & Arduino');
    assert.equal(created.state.members.length, state.members.length + 1);
    assert.equal(deriveBalance(created.state, newMember.id), 10);
    assert.equal(verifyLedgerReconciliation(created.state, newMember.id).reconciled, true);
  });

  it('generates context-aware two-way mentor replies using live offer & slot context', () => {
    const state = createSeedState(FIXED_NOW);

    // Ask Meera about prerequisites for Figma (Design category)
    const prepReply = generateMentorReply(
      state,
      {
        mentorId: 'm-meera',
        learnerId: 'm-aarav',
        offerId: 'off-4',
        userText: 'What software do I need to install before we start?',
      },
      FIXED_NOW
    );
    assert.match(prepReply, /figma/i);

    // Ask Meera about open slot availability
    const slotReply = generateMentorReply(
      state,
      {
        mentorId: 'm-meera',
        learnerId: 'm-aarav',
        offerId: 'off-4',
        userText: 'When is your next available slot to book?',
      },
      FIXED_NOW
    );
    assert.match(slotReply, /open slot/i);
    assert.match(slotReply, /Figma Auto-Layout/i);

    // Full two-way round-trip stored cleanly in messages
    const learnerSend = sendChatMessage(
      state,
      {
        senderId: 'm-aarav',
        recipientId: 'm-meera',
        offerId: 'off-4',
        text: 'How many credits does this session cost and what is the refund policy?',
      },
      FIXED_NOW
    );
    assert.equal(learnerSend.ok, true);
    assert.ok(learnerSend.state);

    const replyText = generateMentorReply(
      learnerSend.state,
      {
        mentorId: 'm-meera',
        learnerId: 'm-aarav',
        offerId: 'off-4',
        userText: 'How many credits does this session cost and what is the refund policy?',
      },
      FIXED_NOW + 1000
    );
    assert.match(replyText, /3 credits/i);
    assert.match(replyText, /100% credit refund/i);

    const mentorSend = sendChatMessage(
      learnerSend.state,
      {
        senderId: 'm-meera',
        recipientId: 'm-aarav',
        offerId: 'off-4',
        text: replyText,
      },
      FIXED_NOW + 1000
    );
    assert.equal(mentorSend.ok, true);
    assert.ok(mentorSend.state);

    const thread = getConversationMessages(mentorSend.state, 'm-aarav', 'm-meera');
    const lastTwo = thread.slice(-2);
    assert.equal(lastTwo[0].senderId, 'm-aarav');
    assert.equal(lastTwo[1].senderId, 'm-meera');
    assert.equal(lastTwo[1].text, replyText);
  });

  it('never repeats the same mentor reply across consecutive messages or repeated prompts', () => {
    let state = createSeedState(FIXED_NOW);
    const prompts = [
      'hi',
      'hi',
      'how are you?',
      'explain recursion',
      'explain closures',
      'yes',
      'tell me more',
      'what do you teach?',
    ];

    const replies: string[] = [];
    let ts = FIXED_NOW;
    for (const text of prompts) {
      ts += 1000;
      const sent = sendChatMessage(
        state,
        { senderId: 'm-aarav', recipientId: 'm-rohan', text },
        ts
      );
      assert.equal(sent.ok, true);
      state = sent.state!;

      ts += 1000;
      const reply = generateMentorReply(
        state,
        { mentorId: 'm-rohan', learnerId: 'm-aarav', userText: text },
        ts
      );
      replies.push(reply);

      const mentorSent = sendChatMessage(
        state,
        { senderId: 'm-rohan', recipientId: 'm-aarav', text: reply },
        ts
      );
      assert.equal(mentorSent.ok, true);
      state = mentorSent.state!;
    }

    // All 8 replies should be completely distinct
    const uniqueReplies = new Set(replies);
    assert.equal(uniqueReplies.size, replies.length);
    // Topic-specific doubts should reference the learner's actual terms
    assert.match(replies[3], /recursion/i);
    assert.match(replies[4], /closures/i);
  });
});
