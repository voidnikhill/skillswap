import { useMemo, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  Plus,
  Trash2,
  CheckCircle2,
  Calendar,
  Clock,
  Star,
  Award,
  Users,
  BookMarked,
  XCircle,
  MessageSquare,
  UserPlus,
} from 'lucide-react';
import {
  CATEGORIES,
  LEVELS,
  type AddMentorInput,
  type Category,
  type CreateOfferInput,
  type DurationMinutes,
  type EngineResult,
  type Member,
  type Offer,
  type SkillLevel,
  type SkillSwapState,
  getMentorLeaderboard,
  getOfferRatingStats,
  getOpenSlots,
} from '../lib/engine';
import {
  formatRelativeTime,
  formatTimeRange,
  toDateTimeLocalValue,
} from '../lib/format';
import { HERO_PEER_MEDIA } from '../lib/media';
import { MediaImage } from './MediaImage';

interface MentorDeskViewProps {
  state: SkillSwapState;
  currentMember: Member;
  now: number;
  onCreateOffer: (input: CreateOfferInput) => EngineResult<{ offer: Offer }>;
  onAddMentor: (
    input: AddMentorInput,
    switchImmediately: boolean
  ) => EngineResult<{ member: Member }>;
  onCompleteBooking: (bookingId: string) => void;
  onSelectOffer: (offerId: string) => void;
  onChatWithPeer: (peerId: string, offerId: string) => void;
}

export function MentorDeskView({
  state,
  currentMember,
  now,
  onCreateOffer,
  onAddMentor,
  onCompleteBooking,
  onSelectOffer,
  onChatWithPeer,
}: MentorDeskViewProps) {
  const defaultSlotValue = () => {
    const tomorrow = Math.ceil((now + 24 * 60 * 60 * 1000) / (15 * 60_000)) * (15 * 60_000);
    return toDateTimeLocalValue(tomorrow);
  };

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Category>('Programming');
  const [level, setLevel] = useState<SkillLevel>('Beginner');
  const [duration, setDuration] = useState<DurationMinutes>(60);
  const [creditCost, setCreditCost] = useState<string>('2');
  const [slotInputs, setSlotInputs] = useState<string[]>([defaultSlotValue()]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Add Mentor registration form state
  const [mentorName, setMentorName] = useState('');
  const [mentorMajor, setMentorMajor] = useState('');
  const [mentorSpecialty, setMentorSpecialty] = useState('');
  const [mentorBio, setMentorBio] = useState('');
  const [switchToNewMentor, setSwitchToNewMentor] = useState(true);
  const [mentorErrors, setMentorErrors] = useState<Record<string, string>>({});

  const memberMap = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of state.members) map.set(m.id, m);
    return map;
  }, [state.members]);

  // All bookings made on this mentor's offers, sorted chronologically by startTime
  const mentorBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.mentorId === currentMember.id)
      .sort((a, b) => a.startTime - b.startTime);
  }, [state.bookings, currentMember.id]);

  const myOffers = useMemo(() => {
    return state.offers.filter((o) => o.mentorId === currentMember.id);
  }, [state.offers, currentMember.id]);

  const leaderboard = useMemo(() => getMentorLeaderboard(state), [state]);

  const handleAddSlotField = () => {
    const lastStr = slotInputs[slotInputs.length - 1];
    const lastMs = lastStr ? new Date(lastStr).getTime() : now + 24 * 60 * 60 * 1000;
    const nextMs = Number.isFinite(lastMs) ? lastMs + 24 * 60 * 60 * 1000 : now + 48 * 60 * 60 * 1000;
    setSlotInputs((prev) => [...prev, toDateTimeLocalValue(nextMs)]);
    if (fieldErrors.slots) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy.slots;
        return copy;
      });
    }
  };

  const handleRemoveSlotField = (index: number) => {
    setSlotInputs((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSlotChange = (index: number, value: string) => {
    setSlotInputs((prev) => prev.map((item, i) => (i === index ? value : item)));
    if (fieldErrors.slots) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy.slots;
        return copy;
      });
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsedCost = Number(creditCost);
    const parsedSlots = slotInputs.map((str) => {
      if (!str.trim()) return Number.NaN;
      return new Date(str).getTime();
    });

    const result = onCreateOffer({
      mentorId: currentMember.id,
      title,
      description,
      category,
      level,
      duration,
      creditCost: parsedCost,
      slotTimes: parsedSlots,
    });

    if (!result.ok) {
      setFieldErrors(result.fieldErrors ?? { form: result.message });
      return;
    }

    // Clear form cleanly on success
    setTitle('');
    setDescription('');
    setCategory('Programming');
    setLevel('Beginner');
    setDuration(60);
    setCreditCost('2');
    setSlotInputs([defaultSlotValue()]);
    setFieldErrors({});
  };

  const handleAddMentorSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = onAddMentor(
      {
        name: mentorName,
        major: mentorMajor,
        specialty: mentorSpecialty,
        bio: mentorBio,
      },
      switchToNewMentor
    );
    if (!res.ok) {
      setMentorErrors(res.fieldErrors ?? { form: res.message });
      return;
    }
    setMentorName('');
    setMentorMajor('');
    setMentorSpecialty('');
    setMentorBio('');
    setMentorErrors({});
  };

  return (
    <div className="space-y-12">
      {/* Page Title */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-50">
            Mentor Desk
          </h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base dark:text-slate-400">
            Manage incoming bookings for {currentMember.name}, mark sessions completed to earn credits, publish offers, or register as a new mentor.
          </p>
        </div>
        <a
          href="#add-mentor-section"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-blue-200 bg-blue-50 px-5 py-2.5 text-sm font-semibold text-blue-700 whitespace-nowrap transition-colors hover:bg-blue-100 sm:self-auto dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-950/80"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Add Yourself as a Mentor
        </a>
      </div>

      {/* Add Yourself as a Mentor Section with Editorial Visual */}
      <motion.section
        id="add-mentor-section"
        aria-labelledby="add-mentor-heading"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        className="scroll-mt-24 overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-white via-white to-blue-50/40 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/20"
      >
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="p-7 sm:p-8 lg:col-span-8">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 pb-6 sm:flex-row sm:items-center dark:border-slate-800">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white dark:bg-blue-500">
                  <UserPlus className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="add-mentor-heading"
                    className="text-xl font-bold text-slate-900 dark:text-slate-50"
                  >
                    Add Mentor Profile
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Join SkillSwap as a mentor with 10 starting credits. Your profile appears immediately in the header switcher, Mentor Chat, and leaderboard.
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                {state.members.length} mentors
              </span>
            </div>

        <form
          onSubmit={handleAddMentorSubmit}
          noValidate
          className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-12"
        >
          <div className="md:col-span-4">
            <label
              htmlFor="new-mentor-name"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="new-mentor-name"
              type="text"
              value={mentorName}
              onChange={(e) => {
                setMentorName(e.target.value);
                if (mentorErrors.name) {
                  setMentorErrors((prev) => {
                    const next = { ...prev };
                    delete next.name;
                    return next;
                  });
                }
              }}
              placeholder="e.g., Priya Sharma"
              aria-invalid={Boolean(mentorErrors.name)}
              className={`mt-1.5 h-11 w-full rounded-xl border bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none dark:bg-slate-950 dark:text-slate-100 ${
                mentorErrors.name
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
              }`}
            />
            {mentorErrors.name && (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                {mentorErrors.name}
              </p>
            )}
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="new-mentor-major"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Department &amp; Year <span className="text-rose-500">*</span>
            </label>
            <input
              id="new-mentor-major"
              type="text"
              value={mentorMajor}
              onChange={(e) => {
                setMentorMajor(e.target.value);
                if (mentorErrors.major) {
                  setMentorErrors((prev) => {
                    const next = { ...prev };
                    delete next.major;
                    return next;
                  });
                }
              }}
              placeholder="e.g., Computer Science · Year 2"
              aria-invalid={Boolean(mentorErrors.major)}
              className={`mt-1.5 h-11 w-full rounded-xl border bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none dark:bg-slate-950 dark:text-slate-100 ${
                mentorErrors.major
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
              }`}
            />
            {mentorErrors.major && (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                {mentorErrors.major}
              </p>
            )}
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="new-mentor-specialty"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Primary Skill / Specialty <span className="text-rose-500">*</span>
            </label>
            <input
              id="new-mentor-specialty"
              type="text"
              value={mentorSpecialty}
              onChange={(e) => {
                setMentorSpecialty(e.target.value);
                if (mentorErrors.specialty) {
                  setMentorErrors((prev) => {
                    const next = { ...prev };
                    delete next.specialty;
                    return next;
                  });
                }
              }}
              placeholder="e.g., DSA, Java & System Design"
              aria-invalid={Boolean(mentorErrors.specialty)}
              className={`mt-1.5 h-11 w-full rounded-xl border bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none dark:bg-slate-950 dark:text-slate-100 ${
                mentorErrors.specialty
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
              }`}
            />
            {mentorErrors.specialty && (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                {mentorErrors.specialty}
              </p>
            )}
          </div>

          <div className="md:col-span-12">
            <label
              htmlFor="new-mentor-bio"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Mentor Bio <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="new-mentor-bio"
              rows={2}
              value={mentorBio}
              onChange={(e) => {
                setMentorBio(e.target.value);
                if (mentorErrors.bio) {
                  setMentorErrors((prev) => {
                    const next = { ...prev };
                    delete next.bio;
                    return next;
                  });
                }
              }}
              placeholder="Share what skills you teach and what kinds of doubts learners can ask you..."
              aria-invalid={Boolean(mentorErrors.bio)}
              className={`mt-1.5 w-full rounded-xl border bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none dark:bg-slate-950 dark:text-slate-100 ${
                mentorErrors.bio
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
              }`}
            />
            {mentorErrors.bio && (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                {mentorErrors.bio}
              </p>
            )}
          </div>

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center md:col-span-12">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={switchToNewMentor}
                onChange={(e) => setSwitchToNewMentor(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Switch active account to this new mentor profile immediately</span>
            </label>

            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Add as Mentor
            </button>
          </div>
        </form>
          </div>

          {/* Right Editorial Mentoring Visual */}
          <div className="relative hidden min-h-[260px] lg:col-span-4 lg:block">
            <MediaImage
              asset={HERO_PEER_MEDIA}
              className="h-full w-full"
              imgClassName="lg:h-full"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent"
            />
            <div className="pointer-events-none absolute right-6 bottom-6 left-6 text-white">
              <p className="text-xs font-medium text-white/80">
                Peer-to-Peer Teaching
              </p>
              <p className="mt-1 text-base font-bold leading-snug">
                Share a 30 or 60-minute skill session and earn time credits you can spend learning anything else.
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Main Two-Column Split: Bookings Queue + Create Offer Form */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Incoming Bookings on Mentor's Offers (7 cols) */}
        <section
          aria-labelledby="mentor-bookings-heading"
          className="space-y-6 lg:col-span-7"
        >
          <div className="flex items-center justify-between">
            <h2
              id="mentor-bookings-heading"
              className="text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              Bookings on Your Offers
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {mentorBookings.length} total · sorted by start time
            </span>
          </div>

          {mentorBookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-8 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
              <Users className="h-10 w-10 text-slate-400 dark:text-slate-500" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
                No learner bookings yet
              </h3>
              <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                When other students book your open time slots, they will appear here ready for completion.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {mentorBookings.map((booking, idx) => {
                const learner = memberMap.get(booking.learnerId);
                const hasStarted = now >= booking.startTime;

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
                    className="rounded-2xl border border-slate-200/90 bg-white p-6 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                  >
                    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {booking.id}
                          </span>
                          {booking.status === 'Booked' ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
                              <BookMarked className="h-3 w-3" aria-hidden="true" />
                              Booked
                            </span>
                          ) : booking.status === 'Completed' ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Completed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                              <XCircle className="h-3 w-3" aria-hidden="true" />
                              Cancelled
                            </span>
                          )}
                          <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                            +{booking.creditCost} cr on completion
                          </span>
                        </div>

                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                          {booking.skillTitle}
                        </h3>

                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          Learner:{' '}
                          <strong className="font-semibold text-slate-900 dark:text-slate-200">
                            {learner?.name ?? 'Member'}
                          </strong>
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            {formatTimeRange(booking.startTime, booking.duration)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {formatRelativeTime(booking.startTime, now)}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                        {booking.status === 'Booked' ? (
                          <>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onChatWithPeer(booking.learnerId, booking.offerId)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              >
                                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                                Chat
                              </button>
                              <button
                                type="button"
                                onClick={() => onCompleteBooking(booking.id)}
                                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                                  hasStarted
                                    ? 'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600'
                                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                                }`}
                              >
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                Mark Completed
                              </button>
                            </div>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {hasStarted
                                ? 'Eligible to complete now'
                                : 'Starts in future (blocked until start)'}
                            </span>
                          </>
                        ) : booking.status === 'Completed' ? (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            +{booking.creditCost} cr credited
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-500">
                            Cancelled — cannot complete
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}

          {/* Mentor's Own Listed Offers */}
          <div className="pt-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Your Listed Offers
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {myOffers.length} {myOffers.length === 1 ? 'offer' : 'offers'}
              </span>
            </div>

            {myOffers.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                You have not listed any skill offers yet. Use the form to publish your first one.
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-200/80 overflow-hidden rounded-2xl border border-slate-200/90 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {myOffers.map((offer) => {
                  const openCount = getOpenSlots(offer, now).length;
                  const bookedCount = offer.slots.filter((s) => s.bookedBy !== null).length;
                  const rating = getOfferRatingStats(offer);

                  return (
                    <div
                      key={offer.id}
                      className="flex flex-col justify-between gap-3 px-6 py-5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {offer.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{offer.level}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{offer.duration} min</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-semibold text-slate-700 tabular-nums dark:text-slate-300">
                            {offer.creditCost} cr
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectOffer(offer.id)}
                          className="mt-1.5 text-left text-base font-bold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                        >
                          {offer.title}
                        </button>
                      </div>

                      <div className="flex shrink-0 items-center gap-4 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                          {rating.count > 0 ? `${rating.average.toFixed(1)} (${rating.count})` : 'New'}
                        </span>
                        <span>{openCount} open</span>
                        <span>{bookedCount} booked</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right: Create New Skill Offer Form (5 cols) */}
        <section
          aria-labelledby="create-offer-heading"
          className="lg:col-span-5"
        >
          <div className="rounded-3xl border border-slate-200/90 bg-white p-7 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <h2
              id="create-offer-heading"
              className="text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              Publish a Skill Offer
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              Earn time credits when learners book and you complete their sessions.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
              {/* Title */}
              <div>
                <label
                  htmlFor="offer-title"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Skill Title <span className="text-rose-500">*</span>
                </label>
                <input
                  id="offer-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (fieldErrors.title) {
                      setFieldErrors((prev) => {
                        const copy = { ...prev };
                        delete copy.title;
                        return copy;
                      });
                    }
                  }}
                  placeholder="e.g., SQL Query Optimization Basics"
                  aria-invalid={Boolean(fieldErrors.title)}
                  className={`mt-1.5 h-10 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none dark:bg-slate-950 dark:text-slate-100 ${
                    fieldErrors.title
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
                  }`}
                />
                {fieldErrors.title && (
                  <p role="alert" className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {fieldErrors.title}
                  </p>
                )}
              </div>

              {/* Description */}
              <div>
                <label
                  htmlFor="offer-description"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Short Description
                </label>
                <textarea
                  id="offer-description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What will the learner walk away with?"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              {/* Category & Level */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="offer-category"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Category
                  </label>
                  <select
                    id="offer-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Category)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="offer-level"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Level
                  </label>
                  <select
                    id="offer-level"
                    value={level}
                    onChange={(e) => setLevel(e.target.value as SkillLevel)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Duration & Credit Cost */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="offer-duration"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Duration
                  </label>
                  <select
                    id="offer-duration"
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value) as DurationMinutes)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value={30}>30 minutes</option>
                    <option value={60}>60 minutes</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="offer-cost"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Credit Cost (1–5) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="offer-cost"
                    type="number"
                    min={1}
                    max={5}
                    step={1}
                    value={creditCost}
                    onChange={(e) => {
                      setCreditCost(e.target.value);
                      if (fieldErrors.creditCost) {
                        setFieldErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.creditCost;
                          return copy;
                        });
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.creditCost)}
                    className={`mt-1.5 h-10 w-full rounded-xl border bg-white px-3.5 font-mono text-sm text-slate-900 tabular-nums focus:ring-2 focus:outline-none dark:bg-slate-950 dark:text-slate-100 ${
                      fieldErrors.creditCost
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
                    }`}
                  />
                  {fieldErrors.creditCost && (
                    <p role="alert" className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                      {fieldErrors.creditCost}
                    </p>
                  )}
                </div>
              </div>

              {/* Dynamic Future Time Slots */}
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Future Time Slots <span className="text-rose-500">*</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleAddSlotField}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Slot
                  </button>
                </div>

                {slotInputs.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-dashed border-slate-300 px-3 py-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    No slots added. Click &ldquo;Add Slot&rdquo; to schedule at least one future time.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {slotInputs.map((slotVal, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <label htmlFor={`offer-slot-${idx}`} className="sr-only">
                          Time slot {idx + 1}
                        </label>
                        <input
                          id={`offer-slot-${idx}`}
                          type="datetime-local"
                          value={slotVal}
                          onChange={(e) => handleSlotChange(idx, e.target.value)}
                          className={`h-10 flex-1 rounded-xl border bg-white px-3 font-mono text-xs text-slate-900 focus:ring-2 focus:outline-none dark:bg-slate-950 dark:text-slate-100 ${
                            fieldErrors.slots
                              ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                              : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveSlotField(idx)}
                          aria-label={`Remove time slot ${idx + 1}`}
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:border-rose-900 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {fieldErrors.slots && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {fieldErrors.slots}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 active:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:hover:bg-blue-600"
              >
                Publish Offer to Marketplace
              </button>
            </form>
          </div>
        </section>
      </div>

      {/* Mentor Leaderboard (by completed sessions) */}
      <section
        aria-labelledby="leaderboard-heading"
        className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200/80 px-7 py-5 sm:px-8 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <Award className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <div>
              <h2
                id="leaderboard-heading"
                className="text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                Mentor Leaderboard
              </h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Ranked by completed mentoring sessions taught and learner ratings.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                <th scope="col" className="px-7 py-4 sm:px-8">
                  Rank
                </th>
                <th scope="col" className="px-5 py-4">
                  Mentor
                </th>
                <th scope="col" className="px-5 py-4 text-right">
                  Completed Sessions
                </th>
                <th scope="col" className="px-5 py-4 text-right">
                  Credits Earned
                </th>
                <th scope="col" className="px-7 py-4 text-right sm:px-8">
                  Avg Rating
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {leaderboard.map((row, index) => {
                const isCurrent = row.member.id === currentMember.id;
                return (
                  <tr
                    key={row.member.id}
                    className={
                      isCurrent
                        ? 'bg-blue-50/50 dark:bg-blue-950/20'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                    }
                  >
                    <td className="px-7 py-4 font-mono text-xs font-bold text-slate-500 tabular-nums sm:px-8 dark:text-slate-400">
                      #{index + 1}
                    </td>
                    <td className="px-5 py-4">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {row.member.name}
                      </span>
                      {isCurrent && (
                        <span className="ml-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                          (You)
                        </span>
                      )}
                      <span className="ml-2 hidden text-xs text-slate-500 sm:inline dark:text-slate-400">
                        {row.member.major}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {row.completedSessions}
                    </td>
                    <td className="px-5 py-4 text-right font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                      +{row.creditsEarned} cr
                    </td>
                    <td className="px-7 py-4 text-right font-mono text-xs font-semibold text-slate-700 tabular-nums sm:px-8 dark:text-slate-300">
                      {row.ratingCount > 0
                        ? `★ ${row.averageRating.toFixed(1)} (${row.ratingCount})`
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
