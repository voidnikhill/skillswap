import type { Member, Offer, Booking, LedgerEntry, ChatMessage, SkillSwapState } from './engine';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const DEMO_MEMBERS: Member[] = [
  {
    id: 'm-aarav',
    name: 'Aarav Mehta',
    major: 'Computer Science · Year 3',
    bio: 'Builds TypeScript web apps and mentors peers on system architecture and clean React patterns.',
    initials: 'AM',
  },
  {
    id: 'm-meera',
    name: 'Meera Nair',
    major: 'Interaction Design · Year 4',
    bio: 'Design systems enthusiast focused on typography, accessible UI layouts, and Figma workflows.',
    initials: 'MN',
  },
  {
    id: 'm-rohan',
    name: 'Rohan Kapoor',
    major: 'Economics & Data · Year 3',
    bio: 'Teaches applied statistics, Python notebooks, and calculus problem-solving strategies.',
    initials: 'RK',
  },
  {
    id: 'm-sana',
    name: 'Sana Qureshi',
    major: 'Applied Linguistics · Year 2',
    bio: 'Polyglot student hosting conversational Spanish, beginner Japanese, and academic writing clinics.',
    initials: 'SQ',
  },
  {
    id: 'm-kabir',
    name: 'Kabir Verma',
    major: 'Mechanical Eng. · Year 3',
    bio: 'Acoustic guitarist and calisthenics coach helping classmates build creative and physical habits.',
    initials: 'KV',
  },
];

/**
 * Generates deterministic, realistic seed data relative to `now` (Date.now()).
 *
 * Built-in test fixtures ready immediately on load or Reset Demo:
 * - Aarav Mehta (10 cr, 0 active learner bookings):
 *     • Book any 3-cr session -> balance drops to 7.
 *     • Mentor Desk has 1 started session (SS-482101, started 40m ago) ready to Mark Completed,
 *       and 1 future session (SS-482102, starts in +5.5h) to verify early completion is blocked.
 * - Meera Nair (7 cr):
 *     • Active booking SS-482102 starting in +5.5h (cost 3) -> full 3-cr refund on cancel.
 *     • Completed unrated booking SS-482091 -> rate once (updates offer rating), 2nd attempt blocked.
 * - Rohan Kapoor (7 cr):
 *     • Active booking SS-482104 starting in +55m (cost 3) -> 50% rounded-down refund = 1 cr.
 *     • Completed & rated booking SS-482090 -> cancel blocked, second rating blocked.
 * - Sana Qureshi (7 cr):
 *     • Holds 3 active bookings -> attempting a 4th triggers the 3-booking limit.
 * - Kabir Verma (4 cr):
 *     • Low balance (4 cr) -> attempting any 5-cr offer triggers insufficient credits.
 * - Overlapping open slots:
 *     • off-4 ("Figma Auto-Layout") and off-10 ("Conversational Spanish") both have an open slot at +29h.
 *     • off-7 ("Applied Statistics") and off-11 ("Japanese Hiragana") both have an open slot at +34h.
 * - Fully Booked offer:
 *     • off-15 ("Calisthenics Form & Mobility Foundations") has 0 open slots.
 */
export function createSeedState(now: number = Date.now()): SkillSwapState {
  // Round base down to nearest minute for clean display timestamps
  const base = Math.floor(now / MINUTE) * MINUTE;

  const offers: Offer[] = [
    // --- Aarav Mehta (3 offers) ---
    {
      id: 'off-1',
      mentorId: 'm-aarav',
      title: 'TypeScript & React State Patterns',
      description:
        'Learn how to structure predictable state transitions, custom hooks, and type-safe component APIs without unnecessary re-renders.',
      category: 'Programming',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      slots: [
        { id: 's-1-past', startTime: base - 4 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-1-1', startTime: base - 40 * MINUTE, bookedBy: 'm-kabir', bookingId: 'SS-482101' },
        { id: 's-1-2', startTime: base + 5.5 * HOUR, bookedBy: 'm-meera', bookingId: 'SS-482102' },
        { id: 's-1-3', startTime: base + 26 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-1-4', startTime: base + 74 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-01', learnerId: 'm-rohan', stars: 5, createdAt: base - 96 * HOUR },
        { bookingId: 'SS-HIST-02', learnerId: 'm-sana', stars: 5, createdAt: base - 72 * HOUR },
      ],
      createdAt: base - 120 * HOUR,
    },
    {
      id: 'off-2',
      mentorId: 'm-aarav',
      title: 'System Design Interview Drills',
      description:
        'Mock architectural whiteboard walkthrough covering caching, rate limiters, queues, and scaling trade-offs with structured feedback.',
      category: 'Programming',
      level: 'Advanced',
      duration: 60,
      creditCost: 5,
      slots: [
        { id: 's-2-1', startTime: base + 28 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-2-2', startTime: base + 76 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-2-3', startTime: base + 124 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-03', learnerId: 'm-meera', stars: 5, createdAt: base - 84 * HOUR },
        { bookingId: 'SS-HIST-04', learnerId: 'm-kabir', stars: 4, createdAt: base - 60 * HOUR },
      ],
      createdAt: base - 115 * HOUR,
    },
    {
      id: 'off-3',
      mentorId: 'm-aarav',
      title: 'Git Workflows & Code Review Clinics',
      description:
        'Master interactive rebase, clean pull request etiquette, and resolving merge conflicts calmly on student team projects.',
      category: 'Programming',
      level: 'Beginner',
      duration: 30,
      creditCost: 1,
      slots: [
        { id: 's-3-1', startTime: base + 18 * HOUR, bookedBy: 'm-sana', bookingId: 'SS-482103' },
        { id: 's-3-2', startTime: base + 44 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-3-3', startTime: base + 92 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-05', learnerId: 'm-kabir', stars: 4, createdAt: base - 50 * HOUR },
      ],
      createdAt: base - 110 * HOUR,
    },

    // --- Meera Nair (3 offers) ---
    {
      id: 'off-4',
      mentorId: 'm-meera',
      title: 'Figma Auto-Layout & Design Systems',
      description:
        'Build responsive component variants, spacing tokens, and clean handoff files in Figma. (Shares +29h overlap slot with Conversational Spanish.)',
      category: 'Design',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      slots: [
        { id: 's-4-1', startTime: base + 55 * MINUTE, bookedBy: 'm-rohan', bookingId: 'SS-482104' },
        { id: 's-4-2', startTime: base + 29 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-4-3', startTime: base + 53 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-06', learnerId: 'm-aarav', stars: 5, createdAt: base - 100 * HOUR },
        { bookingId: 'SS-HIST-07', learnerId: 'm-sana', stars: 4, createdAt: base - 64 * HOUR },
      ],
      createdAt: base - 108 * HOUR,
    },
    {
      id: 'off-5',
      mentorId: 'm-meera',
      title: 'UI Typography & Visual Hierarchy Audit',
      description:
        'Bring a portfolio or side project for a rapid 30-minute critique of font pairing, contrast ratios, and grid alignment.',
      category: 'Design',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      slots: [
        { id: 's-5-1', startTime: base - 26 * HOUR, bookedBy: 'm-rohan', bookingId: 'SS-482090' },
        { id: 's-5-2', startTime: base + 32 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-5-3', startTime: base + 80 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-482090', learnerId: 'm-rohan', stars: 5, createdAt: base - 24 * HOUR },
      ],
      createdAt: base - 104 * HOUR,
    },
    {
      id: 'off-6',
      mentorId: 'm-meera',
      title: 'Interactive Prototyping & Micro-Interactions',
      description:
        'Design fluid state transitions, smart animate flows, and usability test scripts for capstone presentations.',
      category: 'Design',
      level: 'Advanced',
      duration: 60,
      creditCost: 5,
      slots: [
        { id: 's-6-1', startTime: base + 36 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-6-2', startTime: base + 84 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-08', learnerId: 'm-aarav', stars: 5, createdAt: base - 48 * HOUR },
      ],
      createdAt: base - 100 * HOUR,
    },

    // --- Rohan Kapoor (3 offers) ---
    {
      id: 'off-7',
      mentorId: 'm-rohan',
      title: 'Applied Statistics & Hypothesis Testing',
      description:
        'Demystify p-values, confidence intervals, t-tests, and ANOVA using real experimental datasets. (Shares +34h overlap slot with Japanese Hiragana.)',
      category: 'Academics',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      slots: [
        { id: 's-7-1', startTime: base + 30 * HOUR, bookedBy: 'm-kabir', bookingId: 'SS-482105' },
        { id: 's-7-2', startTime: base + 34 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-7-3', startTime: base + 104 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-09', learnerId: 'm-sana', stars: 4, createdAt: base - 78 * HOUR },
        { bookingId: 'SS-HIST-10', learnerId: 'm-meera', stars: 5, createdAt: base - 52 * HOUR },
      ],
      createdAt: base - 98 * HOUR,
    },
    {
      id: 'off-8',
      mentorId: 'm-rohan',
      title: 'Python for Data Cleaning & Pandas',
      description:
        'Turn messy CSV datasets into clean analysis tables with groupby pipelines, pivot tables, and quick validation checks.',
      category: 'Programming',
      level: 'Beginner',
      duration: 60,
      creditCost: 2,
      slots: [
        { id: 's-8-1', startTime: base - 30 * HOUR, bookedBy: 'm-meera', bookingId: 'SS-482091' },
        { id: 's-8-2', startTime: base + 40 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-8-3', startTime: base + 88 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-11', learnerId: 'm-kabir', stars: 4, createdAt: base - 45 * HOUR },
      ],
      createdAt: base - 95 * HOUR,
    },
    {
      id: 'off-9',
      mentorId: 'm-rohan',
      title: 'Calculus II Series & Integration Clinic',
      description:
        'Focused problem-solving practice on integration by parts, convergence tests, and Taylor series before midterms.',
      category: 'Academics',
      level: 'Beginner',
      duration: 30,
      creditCost: 1,
      slots: [
        { id: 's-9-1', startTime: base + 22 * HOUR, bookedBy: 'm-sana', bookingId: 'SS-482106' },
        { id: 's-9-2', startTime: base + 68 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-9-3', startTime: base + 116 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-12', learnerId: 'm-aarav', stars: 4, createdAt: base - 70 * HOUR },
      ],
      createdAt: base - 92 * HOUR,
    },

    // --- Sana Qureshi (3 offers) ---
    {
      id: 'off-10',
      mentorId: 'm-sana',
      title: 'Conversational Spanish for Everyday Travel',
      description:
        'Low-pressure speaking practice for ordering food, navigating transit, and natural small talk. (Shares +29h overlap slot with Figma Auto-Layout.)',
      category: 'Languages',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      slots: [
        { id: 's-10-1', startTime: base + 29 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-10-2', startTime: base + 57 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-10-3', startTime: base + 101 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-13', learnerId: 'm-meera', stars: 5, createdAt: base - 66 * HOUR },
        { bookingId: 'SS-HIST-14', learnerId: 'm-rohan', stars: 5, createdAt: base - 40 * HOUR },
      ],
      createdAt: base - 88 * HOUR,
    },
    {
      id: 'off-11',
      mentorId: 'm-sana',
      title: 'Japanese Hiragana & Essential Phrases',
      description:
        'Learn mnemonic drills for reading Hiragana quickly alongside polite self-introductions. (Shares +34h overlap slot with Applied Statistics.)',
      category: 'Languages',
      level: 'Beginner',
      duration: 60,
      creditCost: 3,
      slots: [
        { id: 's-11-1', startTime: base + 34 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-11-2', startTime: base + 82 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-11-3', startTime: base + 130 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-15', learnerId: 'm-kabir', stars: 4, createdAt: base - 58 * HOUR },
      ],
      createdAt: base - 85 * HOUR,
    },
    {
      id: 'off-12',
      mentorId: 'm-sana',
      title: 'Academic Essay Structure & Thesis Editing',
      description:
        'Sharpen thesis statements, paragraph flow, and citation discipline on your draft research paper or statement of purpose.',
      category: 'Academics',
      level: 'Advanced',
      duration: 60,
      creditCost: 4,
      slots: [
        { id: 's-12-1', startTime: base + 48 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-12-2', startTime: base + 96 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-16', learnerId: 'm-aarav', stars: 5, createdAt: base - 36 * HOUR },
      ],
      createdAt: base - 80 * HOUR,
    },

    // --- Kabir Verma (3 offers) ---
    {
      id: 'off-13',
      mentorId: 'm-kabir',
      title: 'Acoustic Guitar Fingerpicking Basics',
      description:
        'Build clean right-hand thumb independence, Travis picking patterns, and smooth chord changes in 30 minutes.',
      category: 'Music',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      slots: [
        { id: 's-13-1', startTime: base + 27 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-13-2', startTime: base + 51 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-13-3', startTime: base + 99 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-17', learnerId: 'm-sana', stars: 5, createdAt: base - 62 * HOUR },
        { bookingId: 'SS-HIST-18', learnerId: 'm-meera', stars: 4, createdAt: base - 38 * HOUR },
      ],
      createdAt: base - 76 * HOUR,
    },
    {
      id: 'off-14',
      mentorId: 'm-kabir',
      title: 'Music Theory & Chord Progressions Workshop',
      description:
        'Understand modal interchange, seventh voicings, and ear training so you can arrange songs on guitar or keyboard.',
      category: 'Music',
      level: 'Intermediate',
      duration: 60,
      creditCost: 5,
      slots: [
        { id: 's-14-1', startTime: base + 46 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-14-2', startTime: base + 94 * HOUR, bookedBy: null, bookingId: null },
      ],
      ratings: [
        { bookingId: 'SS-HIST-19', learnerId: 'm-rohan', stars: 5, createdAt: base - 44 * HOUR },
      ],
      createdAt: base - 74 * HOUR,
    },
    {
      id: 'off-15',
      mentorId: 'm-kabir',
      title: 'Calisthenics Form & Mobility Foundations',
      description:
        'Master bodyweight push-up alignment, hollow-body core tension, and shoulder mobility routines for busy students.',
      category: 'Fitness',
      level: 'Beginner',
      duration: 30,
      creditCost: 1,
      // All future slots booked + 1 past unbooked slot => 0 open slots ("Fully Booked")
      slots: [
        { id: 's-15-past', startTime: base - 5 * HOUR, bookedBy: null, bookingId: null },
        { id: 's-15-1', startTime: base + 42 * HOUR, bookedBy: 'm-sana', bookingId: 'SS-482107' },
      ],
      ratings: [
        { bookingId: 'SS-HIST-20', learnerId: 'm-aarav', stars: 5, createdAt: base - 55 * HOUR },
      ],
      createdAt: base - 70 * HOUR,
    },
  ];

  const bookings: Booking[] = [
    // Completed & already rated (Rohan learned from Meera)
    {
      id: 'SS-482090',
      offerId: 'off-5',
      slotId: 's-5-1',
      learnerId: 'm-rohan',
      mentorId: 'm-meera',
      skillTitle: 'UI Typography & Visual Hierarchy Audit',
      category: 'Design',
      startTime: base - 26 * HOUR,
      duration: 30,
      creditCost: 2,
      status: 'Completed',
      createdAt: base - 40 * HOUR,
      completedAt: base - 25 * HOUR,
      ratedStars: 5,
    },
    // Completed & NOT YET rated (Meera learned from Rohan)
    {
      id: 'SS-482091',
      offerId: 'off-8',
      slotId: 's-8-1',
      learnerId: 'm-meera',
      mentorId: 'm-rohan',
      skillTitle: 'Python for Data Cleaning & Pandas',
      category: 'Programming',
      startTime: base - 30 * HOUR,
      duration: 60,
      creditCost: 2,
      status: 'Completed',
      createdAt: base - 44 * HOUR,
      completedAt: base - 28 * HOUR,
    },
    // Active Booked — started 40 min ago (Kabir booked Aarav -> Aarav can Mark Completed!)
    {
      id: 'SS-482101',
      offerId: 'off-1',
      slotId: 's-1-1',
      learnerId: 'm-kabir',
      mentorId: 'm-aarav',
      skillTitle: 'TypeScript & React State Patterns',
      category: 'Programming',
      startTime: base - 40 * MINUTE,
      duration: 60,
      creditCost: 3,
      status: 'Booked',
      createdAt: base - 16 * HOUR,
    },
    // Active Booked — starts in +5.5h (Meera booked Aarav -> tests >=2h full refund)
    {
      id: 'SS-482102',
      offerId: 'off-1',
      slotId: 's-1-2',
      learnerId: 'm-meera',
      mentorId: 'm-aarav',
      skillTitle: 'TypeScript & React State Patterns',
      category: 'Programming',
      startTime: base + 5.5 * HOUR,
      duration: 60,
      creditCost: 3,
      status: 'Booked',
      createdAt: base - 14 * HOUR,
    },
    // Active Booked — Sana #1 of 3
    {
      id: 'SS-482103',
      offerId: 'off-3',
      slotId: 's-3-1',
      learnerId: 'm-sana',
      mentorId: 'm-aarav',
      skillTitle: 'Git Workflows & Code Review Clinics',
      category: 'Programming',
      startTime: base + 18 * HOUR,
      duration: 30,
      creditCost: 1,
      status: 'Booked',
      createdAt: base - 12 * HOUR,
    },
    // Active Booked — starts in +55 min (Rohan booked Meera -> tests <2h 50% floor refund: floor(3*0.5)=1)
    {
      id: 'SS-482104',
      offerId: 'off-4',
      slotId: 's-4-1',
      learnerId: 'm-rohan',
      mentorId: 'm-meera',
      skillTitle: 'Figma Auto-Layout & Design Systems',
      category: 'Design',
      startTime: base + 55 * MINUTE,
      duration: 60,
      creditCost: 3,
      status: 'Booked',
      createdAt: base - 10 * HOUR,
    },
    // Active Booked — Kabir #2 (brings Kabir to 4 credits -> tests insufficient credits on 5-cr offers)
    {
      id: 'SS-482105',
      offerId: 'off-7',
      slotId: 's-7-1',
      learnerId: 'm-kabir',
      mentorId: 'm-rohan',
      skillTitle: 'Applied Statistics & Hypothesis Testing',
      category: 'Academics',
      startTime: base + 30 * HOUR,
      duration: 60,
      creditCost: 3,
      status: 'Booked',
      createdAt: base - 8 * HOUR,
    },
    // Active Booked — Sana #2 of 3
    {
      id: 'SS-482106',
      offerId: 'off-9',
      slotId: 's-9-1',
      learnerId: 'm-sana',
      mentorId: 'm-rohan',
      skillTitle: 'Calculus II Series & Integration Clinic',
      category: 'Academics',
      startTime: base + 22 * HOUR,
      duration: 30,
      creditCost: 1,
      status: 'Booked',
      createdAt: base - 6 * HOUR,
    },
    // Active Booked — Sana #3 of 3 (fills off-15 so it is Fully Booked!)
    {
      id: 'SS-482107',
      offerId: 'off-15',
      slotId: 's-15-1',
      learnerId: 'm-sana',
      mentorId: 'm-kabir',
      skillTitle: 'Calisthenics Form & Mobility Foundations',
      category: 'Fitness',
      startTime: base + 42 * HOUR,
      duration: 30,
      creditCost: 1,
      status: 'Booked',
      createdAt: base - 4 * HOUR,
    },
  ];

  // Every booking has a matching debit; every Completed booking has a matching mentor Earning.
  // Balances:
  //   Aarav: 10
  //   Meera: 10 - 2 + 2 - 3 = 7
  //   Rohan: 10 - 2 + 2 - 3 = 7
  //   Sana:  10 - 1 - 1 - 1 = 7
  //   Kabir: 10 - 3 - 3     = 4
  const ledger: LedgerEntry[] = [
    {
      id: 'led-seed-1',
      memberId: 'm-meera',
      timestamp: base - 44 * HOUR,
      type: 'Booking',
      amount: -2,
      bookingId: 'SS-482091',
      skillTitle: 'Python for Data Cleaning & Pandas',
      note: 'Booked 60 min session',
    },
    {
      id: 'led-seed-2',
      memberId: 'm-rohan',
      timestamp: base - 40 * HOUR,
      type: 'Booking',
      amount: -2,
      bookingId: 'SS-482090',
      skillTitle: 'UI Typography & Visual Hierarchy Audit',
      note: 'Booked 30 min session',
    },
    {
      id: 'led-seed-3',
      memberId: 'm-rohan',
      timestamp: base - 28 * HOUR,
      type: 'Earning',
      amount: 2,
      bookingId: 'SS-482091',
      skillTitle: 'Python for Data Cleaning & Pandas',
      note: 'Completed mentoring session',
    },
    {
      id: 'led-seed-4',
      memberId: 'm-meera',
      timestamp: base - 25 * HOUR,
      type: 'Earning',
      amount: 2,
      bookingId: 'SS-482090',
      skillTitle: 'UI Typography & Visual Hierarchy Audit',
      note: 'Completed mentoring session',
    },
    {
      id: 'led-seed-5',
      memberId: 'm-kabir',
      timestamp: base - 16 * HOUR,
      type: 'Booking',
      amount: -3,
      bookingId: 'SS-482101',
      skillTitle: 'TypeScript & React State Patterns',
      note: 'Booked 60 min session',
    },
    {
      id: 'led-seed-6',
      memberId: 'm-meera',
      timestamp: base - 14 * HOUR,
      type: 'Booking',
      amount: -3,
      bookingId: 'SS-482102',
      skillTitle: 'TypeScript & React State Patterns',
      note: 'Booked 60 min session',
    },
    {
      id: 'led-seed-7',
      memberId: 'm-sana',
      timestamp: base - 12 * HOUR,
      type: 'Booking',
      amount: -1,
      bookingId: 'SS-482103',
      skillTitle: 'Git Workflows & Code Review Clinics',
      note: 'Booked 30 min session',
    },
    {
      id: 'led-seed-8',
      memberId: 'm-rohan',
      timestamp: base - 10 * HOUR,
      type: 'Booking',
      amount: -3,
      bookingId: 'SS-482104',
      skillTitle: 'Figma Auto-Layout & Design Systems',
      note: 'Booked 60 min session',
    },
    {
      id: 'led-seed-9',
      memberId: 'm-kabir',
      timestamp: base - 8 * HOUR,
      type: 'Booking',
      amount: -3,
      bookingId: 'SS-482105',
      skillTitle: 'Applied Statistics & Hypothesis Testing',
      note: 'Booked 60 min session',
    },
    {
      id: 'led-seed-10',
      memberId: 'm-sana',
      timestamp: base - 6 * HOUR,
      type: 'Booking',
      amount: -1,
      bookingId: 'SS-482106',
      skillTitle: 'Calculus II Series & Integration Clinic',
      note: 'Booked 30 min session',
    },
    {
      id: 'led-seed-11',
      memberId: 'm-sana',
      timestamp: base - 4 * HOUR,
      type: 'Booking',
      amount: -1,
      bookingId: 'SS-482107',
      skillTitle: 'Calisthenics Form & Mobility Foundations',
      note: 'Booked 30 min session',
    },
  ];

  const messages: ChatMessage[] = [
    {
      id: 'msg-seed-1',
      senderId: 'm-meera',
      recipientId: 'm-aarav',
      offerId: 'off-1',
      topicTitle: 'TypeScript & React State Patterns',
      text: 'Hi Aarav! Before our session later today, should I bring my React form hook that keeps re-rendering on every keystroke?',
      timestamp: base - 3 * HOUR,
      read: false,
    },
    {
      id: 'msg-seed-2',
      senderId: 'm-kabir',
      recipientId: 'm-aarav',
      offerId: 'off-1',
      topicTitle: 'TypeScript & React State Patterns',
      text: 'Quick doubt: when separating pure state logic into an engine module, should derived totals live in state or be computed on the fly?',
      timestamp: base - 75 * MINUTE,
      read: true,
    },
    {
      id: 'msg-seed-3',
      senderId: 'm-aarav',
      recipientId: 'm-kabir',
      offerId: 'off-1',
      topicTitle: 'TypeScript & React State Patterns',
      text: 'Always compute derived totals on the fly from the ledger! That way they can never drift out of sync. We will walk through a live refactor in our session.',
      timestamp: base - 55 * MINUTE,
      read: true,
    },
    {
      id: 'msg-seed-4',
      senderId: 'm-rohan',
      recipientId: 'm-meera',
      offerId: 'off-4',
      topicTitle: 'Figma Auto-Layout & Design Systems',
      text: 'Hey Meera, do I need the Figma desktop app installed for our Auto-Layout session or is the browser version fine?',
      timestamp: base - 2 * HOUR,
      read: false,
    },
    {
      id: 'msg-seed-5',
      senderId: 'm-sana',
      recipientId: 'm-rohan',
      offerId: 'off-9',
      topicTitle: 'Calculus II Series & Integration Clinic',
      text: 'Hi Rohan! I am stuck on deciding between the Ratio Test and Comparison Test for alternating series—can we cover 2–3 examples?',
      timestamp: base - 90 * MINUTE,
      read: false,
    },
  ];

  return {
    version: 1,
    seededAt: base - 48 * HOUR,
    members: DEMO_MEMBERS,
    offers,
    bookings,
    ledger,
    messages,
  };
}
