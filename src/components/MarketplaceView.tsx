import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  Star,
  Clock,
  Calendar,
  ArrowUpDown,
  RotateCcw,
  Sparkles,
  BookOpen,
  ArrowRight,
  MessageSquare,
} from 'lucide-react';
import {
  CATEGORIES,
  LEVELS,
  MAX_ACTIVE_BOOKINGS,
  type Category,
  type Member,
  type SkillLevel,
  type SkillSwapState,
  getActiveBookingsForLearner,
  getOfferRatingStats,
  getOpenSlots,
  getRecommendedOffers,
} from '../lib/engine';
import { formatRelativeTime } from '../lib/format';
import { CATEGORY_MEDIA, HERO_PEER_MEDIA } from '../lib/media';
import { MediaImage } from './MediaImage';

type SortOption = 'featured' | 'cost-asc' | 'cost-desc' | 'rating-desc';

interface MarketplaceViewProps {
  state: SkillSwapState;
  currentMember: Member;
  currentBalance: number;
  now: number;
  onSelectOffer: (offerId: string) => void;
  onChatWithMentor: (mentorId: string, offerId: string) => void;
  onNavigate: (tab: 'marketplace' | 'wallet' | 'sessions' | 'mentor' | 'chat') => void;
}

export function MarketplaceView({
  state,
  currentMember,
  currentBalance,
  now,
  onSelectOffer,
  onChatWithMentor,
  onNavigate,
}: MarketplaceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | Category>('All');
  const [selectedLevel, setSelectedLevel] = useState<'All' | SkillLevel>('All');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const mentorMap = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of state.members) map.set(m.id, m);
    return map;
  }, [state.members]);

  const activeBookingsCount = useMemo(
    () => getActiveBookingsForLearner(state, currentMember.id).length,
    [state, currentMember.id]
  );

  const recommended = useMemo(
    () => getRecommendedOffers(state, currentMember.id, now),
    [state, currentMember.id, now]
  );

  const totalOpenOffers = useMemo(
    () => state.offers.filter((o) => getOpenSlots(o, now).length > 0).length,
    [state.offers, now]
  );

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matched = state.offers.filter((offer) => {
      if (selectedCategory !== 'All' && offer.category !== selectedCategory) {
        return false;
      }
      if (selectedLevel !== 'All' && offer.level !== selectedLevel) {
        return false;
      }
      if (q) {
        const mentorName = mentorMap.get(offer.mentorId)?.name.toLowerCase() ?? '';
        const titleMatch = offer.title.toLowerCase().includes(q);
        const mentorMatch = mentorName.includes(q);
        if (!titleMatch && !mentorMatch) return false;
      }
      return true;
    });

    const sorted = [...matched];
    if (sortBy === 'cost-asc') {
      sorted.sort((a, b) => a.creditCost - b.creditCost || a.title.localeCompare(b.title));
    } else if (sortBy === 'cost-desc') {
      sorted.sort((a, b) => b.creditCost - a.creditCost || a.title.localeCompare(b.title));
    } else if (sortBy === 'rating-desc') {
      sorted.sort((a, b) => {
        const rA = getOfferRatingStats(a);
        const rB = getOfferRatingStats(b);
        return rB.average - rA.average || rB.count - rA.count;
      });
    }
    return sorted;
  }, [state.offers, searchQuery, selectedCategory, selectedLevel, sortBy, mentorMap]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'All' ||
    selectedLevel !== 'All' ||
    sortBy !== 'featured';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedLevel('All');
    setSortBy('featured');
  };

  return (
    <div className="space-y-12">
      {/* Spacious 2-Column Editorial Hero with Visual + Full-Width KPI Strip */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          {/* Left Copy Column */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-center bg-gradient-to-br from-white via-white to-blue-50/50 p-8 sm:p-10 lg:col-span-7 lg:p-12 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/20"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
              <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                Roll No: 4601040056
              </span>
              <span aria-hidden="true">·</span>
              <span>Peer Skill Exchange</span>
              <span aria-hidden="true">·</span>
              <span>Time-Credit Economy</span>
            </div>

            <h1 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-balance text-slate-900 sm:text-4xl lg:text-[40px] lg:leading-[1.12] dark:text-slate-50">
              Teach what you know, spend time credits to learn what you need.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              Book focused 1-on-1 sessions with fellow students across code, design, languages, music, academics, and fitness. Every credit is tracked in a transparent, self-reconciling ledger.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#explore-offers-section"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:hover:bg-blue-600"
              >
                Explore Skill Offers
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => onNavigate('chat')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 whitespace-nowrap transition-colors hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-700 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Ask a Mentor
              </button>
            </div>
          </motion.div>

          {/* Right Editorial Photography Panel */}
          <motion.div
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="relative min-h-[240px] sm:min-h-[290px] lg:col-span-5 lg:min-h-full"
          >
            <MediaImage
              asset={HERO_PEER_MEDIA}
              priority
              className="h-full w-full"
              imgClassName="lg:h-full"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent"
            />
            <div className="pointer-events-none absolute right-5 bottom-5 left-5 flex items-end justify-between gap-4 text-white">
              <div>
                <p className="text-xs font-medium text-white/80">
                  Live Campus Exchange
                </p>
                <p className="mt-0.5 text-sm font-bold tracking-tight sm:text-base">
                  {state.members.length} peer mentors · {totalOpenOffers} open skill offers
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-Width Animated KPI Snapshot Strip Below Hero Split */}
        <div
          key={currentMember.id}
          className="grid grid-cols-1 divide-y divide-slate-200/80 border-t border-slate-200/80 bg-slate-50/60 sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.22, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => onNavigate('wallet')}
            className="group flex items-center justify-between px-8 py-6 text-left transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 dark:hover:bg-slate-800/50"
          >
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Your Balance ({currentMember.name.split(' ')[0]})
              </p>
              <p className="mt-1.5 font-mono text-3xl font-bold text-slate-900 tabular-nums transition-colors group-hover:text-blue-600 dark:text-slate-50 dark:group-hover:text-blue-400">
                {currentBalance}
                <span className="ml-1 text-sm font-normal text-slate-500">cr</span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
              View wallet
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </motion.button>

          <motion.button
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.22, delay: 0.09, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => onNavigate('sessions')}
            className="group flex items-center justify-between px-8 py-6 text-left transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 dark:hover:bg-slate-800/50"
          >
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Active Booked Slots
              </p>
              <p className="mt-1.5 font-mono text-3xl font-bold text-slate-900 tabular-nums transition-colors group-hover:text-blue-600 dark:text-slate-50 dark:group-hover:text-blue-400">
                {activeBookingsCount}
                <span className="text-base font-normal text-slate-400">/{MAX_ACTIVE_BOOKINGS}</span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 transition-colors group-hover:text-blue-600 dark:text-slate-400 dark:group-hover:text-blue-400">
              My sessions
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </motion.button>

          <motion.button
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.22, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => onNavigate('mentor')}
            className="group flex items-center justify-between px-8 py-6 text-left transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 dark:hover:bg-slate-800/50"
          >
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Open Marketplace Offers
              </p>
              <p className="mt-1.5 font-mono text-3xl font-bold text-slate-900 tabular-nums transition-colors group-hover:text-blue-600 dark:text-slate-50 dark:group-hover:text-blue-400">
                {totalOpenOffers}
                <span className="text-base font-normal text-slate-400">/{state.offers.length}</span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 transition-colors group-hover:text-blue-600 dark:text-slate-400 dark:group-hover:text-blue-400">
              Teach a skill
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </motion.button>
        </div>
      </section>

      {/* Recommended For You */}
      {recommended.offers.length > 0 && (
        <section aria-labelledby="recommended-heading" className="space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <h2
                id="recommended-heading"
                className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
              >
                Recommended for {currentMember.name.split(' ')[0]}
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Matched to your {recommended.categories.join(', ')} history
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {recommended.offers.map((offer, idx) => {
              const mentor = mentorMap.get(offer.mentorId);
              const stats = getOfferRatingStats(offer);
              const openCount = getOpenSlots(offer, now).length;
              return (
                <motion.button
                  key={offer.id}
                  type="button"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.22, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                  onClick={() => onSelectOffer(offer.id)}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-blue-200/75 bg-white text-left transition-shadow duration-150 hover:border-blue-300 hover:shadow-md hover:shadow-blue-950/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-blue-900/50 dark:bg-slate-900 dark:hover:border-blue-700"
                >
                  <div className="aspect-[16/8] w-full overflow-hidden">
                    <MediaImage
                      asset={CATEGORY_MEDIA[offer.category]}
                      className="h-full w-full"
                      imgClassName="transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          {offer.category} · {offer.level}
                        </span>
                        <span className="font-mono text-sm font-bold text-blue-700 tabular-nums dark:text-blue-400">
                          {offer.creditCost} cr
                        </span>
                      </div>
                      <p className="mt-2 text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
                        {offer.title}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                      <span>{mentor?.name}</span>
                      <span className="tabular-nums">
                        {stats.count > 0 ? `★ ${stats.average.toFixed(1)}` : 'New'} · {openCount} open
                      </span>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>
      )}

      {/* Spacious Search, Filters & Sort Section */}
      <section id="explore-offers-section" aria-label="Filter skill offers" className="scroll-mt-24 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-50">
              Explore Skill Offers
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Filter by topic, experience level, or credit cost to find an open session.
            </p>
          </div>

          <div className="flex items-center gap-4 text-sm text-slate-500 tabular-nums dark:text-slate-400">
            <span>
              Showing <strong className="font-semibold text-slate-900 dark:text-slate-100">{filteredOffers.length}</strong> of {state.offers.length} offers
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Clean Control Bar */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Search Input */}
            <div className="relative md:col-span-5">
              <label htmlFor="marketplace-search" className="sr-only">
                Search offers by skill title or mentor name
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="marketplace-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by skill title or mentor name..."
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-4 pl-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900 dark:placeholder:text-slate-500"
              />
            </div>

            {/* Category Select */}
            <div className="md:col-span-2">
              <label htmlFor="marketplace-category" className="sr-only">
                Filter by category
              </label>
              <select
                id="marketplace-category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as 'All' | Category)}
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm text-slate-900 transition-colors focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Level Select */}
            <div className="md:col-span-2">
              <label htmlFor="marketplace-level" className="sr-only">
                Filter by difficulty level
              </label>
              <select
                id="marketplace-level"
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value as 'All' | SkillLevel)}
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 text-sm text-slate-900 transition-colors focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
              >
                <option value="All">All Levels</option>
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Select */}
            <div className="relative md:col-span-3">
              <label htmlFor="marketplace-sort" className="sr-only">
                Sort offers
              </label>
              <ArrowUpDown
                className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <select
                id="marketplace-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-4 pl-11 text-sm text-slate-900 transition-colors focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
              >
                <option value="featured">Sort: Featured</option>
                <option value="cost-asc">Credits: Low to High</option>
                <option value="cost-desc">Credits: High to Low</option>
                <option value="rating-desc">Rating: Highest First</option>
              </select>
            </div>
          </div>

          {/* Interactive Category Quick Filter Tabs */}
          <div
            className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-5 dark:border-slate-800"
            role="group"
            aria-label="Quick category filter"
          >
            {(['All', ...CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Spacious Offers Grid or Empty State */}
      {filteredOffers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-8 py-20 text-center dark:border-slate-700 dark:bg-slate-900">
          <BookOpen className="h-11 w-11 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          <h3 className="mt-5 text-xl font-bold text-slate-900 dark:text-slate-100">
            No matching skill offers
          </h3>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Try widening your search query, choosing another category, or clearing active filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <section
          aria-label="Skill offers marketplace"
          className="grid grid-cols-1 gap-7 md:grid-cols-2 xl:grid-cols-3"
        >
          {filteredOffers.map((offer, idx) => {
            const mentor = mentorMap.get(offer.mentorId);
            const openSlots = getOpenSlots(offer, now);
            const isFullyBooked = openSlots.length === 0;
            const isOwnOffer = offer.mentorId === currentMember.id;
            const rating = getOfferRatingStats(offer);
            const nextSlot = openSlots[0];

            return (
              <motion.article
                key={offer.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -3 }}
                transition={{
                  duration: 0.24,
                  delay: Math.min(idx * 0.03, 0.24),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition-shadow duration-150 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:shadow-black/25"
              >
                <div>
                  {/* Category Editorial Cover Photo */}
                  <div className="relative aspect-[16/9] w-full overflow-hidden">
                    <MediaImage
                      asset={CATEGORY_MEDIA[offer.category]}
                      className="h-full w-full"
                      imgClassName="transition-transform duration-300 group-hover:scale-105"
                    />
                    {(isFullyBooked || isOwnOffer) && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/35 via-transparent to-transparent"
                      />
                    )}
                    {isFullyBooked ? (
                      <span className="absolute top-3.5 right-3.5 rounded-md border border-rose-300/60 bg-rose-950/85 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                        Fully Booked
                      </span>
                    ) : isOwnOffer ? (
                      <span className="absolute top-3.5 right-3.5 rounded-md border border-white/25 bg-slate-900/85 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                        Your Offer
                      </span>
                    ) : null}
                  </div>

                  <div className="px-6 pt-5 sm:px-7 sm:pt-6">
                    {/* Metadata Line */}
                    <div className="flex min-w-0 items-center gap-1.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {offer.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{offer.level}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{offer.duration} min</span>
                    </div>

                    {/* Title */}
                    <h3 className="mt-2.5 text-xl font-bold leading-snug tracking-tight text-slate-900 dark:text-slate-50">
                      <button
                        type="button"
                        onClick={() => onSelectOffer(offer.id)}
                        className="text-left transition-colors hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:hover:text-blue-400"
                      >
                        {offer.title}
                      </button>
                    </h3>

                    {/* Mentor Lockup with Avatar Initials */}
                    <div className="mt-4 flex items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {mentor?.initials ?? '??'}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200">
                          {mentor?.name ?? 'Member'}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {mentor?.major}
                        </p>
                      </div>
                    </div>

                    {/* Description */}
                    <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {offer.description}
                    </p>
                  </div>
                </div>

                {/* Spacious Footer */}
                <div className="mx-6 mt-6 border-t border-slate-100 pt-5 pb-6 sm:mx-7 sm:pb-7 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        <Star
                          className="h-4 w-4 fill-amber-400 text-amber-500"
                          aria-hidden="true"
                        />
                        {rating.count > 0 ? rating.average.toFixed(1) : 'New'}
                        {rating.count > 0 && (
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            ({rating.count})
                          </span>
                        )}
                      </span>

                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {openSlots.length === 0
                          ? '0 open slots'
                          : `${openSlots.length} open ${openSlots.length === 1 ? 'slot' : 'slots'}`}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-50">
                        {offer.creditCost}
                      </span>
                      <span className="ml-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                        {offer.creditCost === 1 ? 'credit' : 'credits'}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2.5 flex min-h-[18px] items-center gap-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {nextSlot ? (
                      <>
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Next open slot {formatRelativeTime(nextSlot.startTime, now).toLowerCase()}</span>
                      </>
                    ) : (
                      <span>No open future slots available</span>
                    )}
                  </p>

                  <div className="mt-5 flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isFullyBooked || isOwnOffer}
                      onClick={() => onSelectOffer(offer.id)}
                      className={`inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                        isFullyBooked || isOwnOffer
                          ? 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500'
                          : 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800 dark:bg-blue-500 dark:hover:bg-blue-600'
                      }`}
                    >
                      {isFullyBooked
                        ? 'Fully Booked'
                        : isOwnOffer
                          ? 'Cannot Book Own Offer'
                          : 'View & Book Slots'}
                    </button>

                    {!isOwnOffer && (
                      <button
                        type="button"
                        onClick={() => onChatWithMentor(offer.mentorId, offer.id)}
                        title={`Chat with ${mentor?.name ?? 'mentor'} about this skill`}
                        aria-label={`Ask ${mentor?.name ?? 'mentor'} about ${offer.title}`}
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-700 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
                      >
                        <MessageSquare className="h-4 w-4" aria-hidden="true" />
                        <span>Ask</span>
                      </button>
                    )}

                    {(isFullyBooked || isOwnOffer) && (
                      <button
                        type="button"
                        onClick={() => onSelectOffer(offer.id)}
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Details
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </section>
      )}
    </div>
  );
}
