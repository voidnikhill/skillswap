import { motion } from 'motion/react';
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCcw,
  Wallet,
} from 'lucide-react';
import {
  INITIAL_CREDITS,
  type Member,
  type SkillSwapState,
  exportLedgerToCSV,
  getMemberLedgerSummary,
} from '../lib/engine';
import { formatLedgerTimestamp } from '../lib/format';

interface WalletViewProps {
  state: SkillSwapState;
  currentMember: Member;
  onBrowseMarketplace: () => void;
  onExportSuccess: (message: string) => void;
}

export function WalletView({
  state,
  currentMember,
  onBrowseMarketplace,
  onExportSuccess,
}: WalletViewProps) {
  const summary = getMemberLedgerSummary(state, currentMember.id);

  const handleExportCSV = () => {
    const csv = exportLedgerToCSV(state, currentMember.id);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = currentMember.name.toLowerCase().replace(/\s+/g, '-');
    link.href = url;
    link.download = `skillswap-ledger-${slug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onExportSuccess(`Exported ${summary.rows.length + 1} ledger rows as CSV.`);
  };

  // Display newest entries first in the UI while preserving exact chronological running balance
  const displayRows = [...summary.rows].reverse();

  return (
    <div className="space-y-10">
      {/* Header & Reconciliation Check */}
      <motion.section
        key={currentMember.id}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-3xl border border-slate-200/90 bg-gradient-to-br from-white via-white to-slate-50/70 p-8 sm:p-10 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900/90"
      >
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-semibold text-slate-500 sm:text-sm dark:text-slate-400">
              Credit Wallet · {currentMember.name}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <motion.h1
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="font-mono text-4xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-5xl dark:text-slate-50"
              >
                {summary.balance}
                <span className="ml-2 text-lg font-medium text-slate-500 dark:text-slate-400">
                  credits
                </span>
              </motion.h1>

              {summary.reconciled ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Ledger reconciled ✓
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-300">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  Ledger mismatch
                </span>
              )}
            </div>
            <p className="mt-3 font-mono text-xs text-slate-500 tabular-nums sm:text-sm dark:text-slate-400">
              Invariant: {INITIAL_CREDITS} opening {summary.netDelta >= 0 ? '+' : '−'}{' '}
              {Math.abs(summary.netDelta)} ledger net = {summary.balance} credits
            </p>
          </div>

          <div className="flex items-center gap-3">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleExportCSV}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export Ledger CSV
            </motion.button>
          </div>
        </div>

        {/* 4-column Credit Breakdown */}
        <div className="mt-8 grid grid-cols-2 gap-6 border-t border-slate-200/80 pt-8 sm:grid-cols-4 sm:gap-8 dark:border-slate-800">
          {[
            {
              label: 'Starting Credits',
              value: `+${summary.initialCredits}`,
              tone: 'text-slate-900 dark:text-slate-100',
            },
            {
              label: 'Mentor Earnings',
              value: `+${summary.totalEarned}`,
              tone: 'text-emerald-700 dark:text-emerald-400',
            },
            {
              label: 'Session Bookings',
              value: `−${summary.totalSpent}`,
              tone: 'text-rose-700 dark:text-rose-400',
            },
            {
              label: 'Cancellation Refunds',
              value: `+${summary.totalRefunded}`,
              tone: 'text-amber-700 dark:text-amber-400',
            },
          ].map((stat, idx) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: 0.05 + idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {stat.label}
              </p>
              <p className={`mt-2 font-mono text-2xl font-bold tabular-nums ${stat.tone}`}>
                {stat.value}
              </p>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* Full Ledger Table */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-200/80 px-7 py-5 sm:flex-row sm:items-center sm:px-8 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Transaction Ledger
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Every booking debit, cancellation refund, and completed mentoring earning.
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
            {summary.rows.length} {summary.rows.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {displayRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-8 py-20 text-center">
            <Wallet className="h-11 w-11 text-slate-400 dark:text-slate-500" aria-hidden="true" />
            <h3 className="mt-5 text-lg font-bold text-slate-900 dark:text-slate-100">
              No transactions yet
            </h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              {currentMember.name} starts with {INITIAL_CREDITS} opening credits. Book a session in the Marketplace or complete a mentored session to record your first ledger entry.
            </p>
            <button
              type="button"
              onClick={onBrowseMarketplace}
              className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
            >
              Explore Marketplace
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th scope="col" className="px-7 py-4 sm:px-8">
                    Date / Time
                  </th>
                  <th scope="col" className="px-5 py-4">
                    Type
                  </th>
                  <th scope="col" className="px-5 py-4">
                    Related Session
                  </th>
                  <th scope="col" className="px-5 py-4 text-right">
                    Amount
                  </th>
                  <th scope="col" className="px-7 py-4 text-right sm:px-8">
                    Running Balance
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {displayRows.map((row) => {
                  const isEarning = row.type === 'Earning';
                  const isRefund = row.type === 'Refund';
                  return (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      <td className="px-7 py-4.5 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums sm:px-8 dark:text-slate-400">
                        {formatLedgerTimestamp(row.timestamp)}
                      </td>
                      <td className="px-5 py-4.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                            isEarning
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : isRefund
                                ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300'
                                : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300'
                          }`}
                        >
                          {isEarning ? (
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : isRefund ? (
                            <RefreshCcw className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {row.type}
                        </span>
                      </td>
                      <td className="px-5 py-4.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {row.bookingId}
                          </span>
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {row.skillTitle}
                          </span>
                        </div>
                        {row.note && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {row.note}
                          </p>
                        )}
                      </td>
                      <td
                        className={`px-5 py-4.5 text-right font-mono font-semibold whitespace-nowrap tabular-nums ${
                          row.amount > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : row.amount < 0
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {row.amount > 0 ? `+${row.amount}` : row.amount === 0 ? '0' : row.amount} cr
                      </td>
                      <td className="px-7 py-4.5 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums sm:px-8 dark:text-slate-100">
                        {row.runningBalance} cr
                      </td>
                    </tr>
                  );
                })}
                {/* Opening Balance Baseline Row */}
                <tr className="bg-slate-50/50 dark:bg-slate-800/20">
                  <td className="px-7 py-4 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums sm:px-8 dark:text-slate-400">
                    {formatLedgerTimestamp(state.seededAt)}
                  </td>
                  <td className="px-5 py-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Opening Balance
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-500 dark:text-slate-400">
                    Initial member starting grant
                  </td>
                  <td className="px-5 py-4 text-right font-mono text-xs font-semibold text-slate-700 whitespace-nowrap tabular-nums dark:text-slate-300">
                    +{INITIAL_CREDITS} cr
                  </td>
                  <td className="px-7 py-4 text-right font-mono text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums sm:px-8 dark:text-slate-100">
                    {INITIAL_CREDITS} cr
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
