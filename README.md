# SkillSwap — Peer Skill Exchange & Time-Credit Platform

SkillSwap is a client-side peer skill exchange web app where students teach and learn skills using time credits instead of money. All state is persisted locally in browser `localStorage` and every business rule is enforced in a single pure engine module (`src/lib/engine.ts`).

## Key Architecture

- **Single Pure Business Engine (`src/lib/engine.ts`)**: All core mutations (`bookSession`, `cancelSession`, `completeSession`, `rateSession`, `createOffer`) and ledger derivations (`deriveBalance`, `getMemberLedgerSummary`, `verifyLedgerReconciliation`) live in one module as pure functions returning `{ ok, message, state?, data?, fieldErrors? }`.
- **Ledger Reconciliation Invariant**: Every member's wallet balance is derived strictly from `10 + sum(ledger entries for that member)` so balance and ledger can never diverge.
- **Seed Data (`src/lib/seed.ts`)**: Generates 5 demo members and 15 offers across 6 categories with relative timestamps anchored to `Date.now()`, ready to test every booking, refund, completion, rating, and offer-creation rule out of the box.
- **Local Persistence (`src/lib/storage.ts`)**: Automatically stores offers, slots, bookings, ledger entries, active member, and light/dark theme in `localStorage`.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Running Unit Tests & Checks

```bash
npm test      # Runs 14 unit tests covering all engine rules and invariants
npm run lint  # TypeScript type-checking (tsc --noEmit)
npm run build # Static production build into dist/
```

## Deploying as a Static Site

### Vercel
1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the repository in Vercel.
3. Keep the detected **Vite** preset:
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Click **Deploy**.

### Netlify
1. Connect the repository in Netlify.
2. Set build settings:
   - **Build Command**: `npm run build`
   - **Publish Directory**: `dist`
3. Click **Deploy site**.

## Student Information

- **Roll No**: `4601040056`
