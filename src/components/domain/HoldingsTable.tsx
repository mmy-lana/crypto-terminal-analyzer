import React, { useCallback, useMemo } from 'react';

import { LiveHolding } from '../../utils/finance';
import { useTerminal } from '../../context/TerminalContext';
import { formatCurrency, formatPercent, formatQuantity, formatSignedCurrency } from '../../utils/formatters';
import { ActionButton } from '../primitives/ActionButton';
import { SparklineChart } from '../compound/SparklineChart';
import { TabularCell, TabularGrid, TabularTable } from '../primitives/TabularGrid';

export interface HoldingsTableProps {
  /** Renders the 24h sparkline column. Shown from the tablet breakpoint up. */
  showSparkline?: boolean;
  className?: string;
}

// Column widths, in the same order as the cells below. Each numeric track's
// minimum is the width of a realistic formatted value at 12px monospace
// ("$123,456.78", "12,345.6789") plus the cell padding, so a value never has to
// paint outside its track — when the panel is narrower than the table the panel
// scrolls deliberately instead of numbers overlapping their neighbours.
const HOLDINGS_COLUMNS = [
  'minmax(64px, 1.1fr)', // symbol
  'minmax(92px, 1.15fr)', // amount
  'minmax(92px, 1fr)', // entry
  'minmax(92px, 1fr)', // mark
  'minmax(100px, 1.1fr)', // value
  'minmax(104px, 1.15fr)', // pnl (amount above, percentage below)
  'minmax(52px, 0.6fr)', // action
];
const SPARKLINE_COLUMN = 'minmax(80px, 0.9fr)';
// Literal class (Tailwind scans source text): the table scrolls inside its panel
// below this width instead of compressing the numeric tracks.

function buildColumns(withSparkline: boolean): string {
  if (!withSparkline) return HOLDINGS_COLUMNS.join(' ');
  return [...HOLDINGS_COLUMNS.slice(0, 2), SPARKLINE_COLUMN, ...HOLDINGS_COLUMNS.slice(2)].join(' ');
}

/** Numeric cell text: never wider than its track, full value in the tooltip. */
const NUMERIC = 'block max-w-full truncate text-xs tabular-nums';

/**
 * Open position inventory.
 *
 * Reads `livePortfolio.holdings` rather than `schema.holdings`: the schema
 * stores committed cost basis, while the live valuation re-marks every
 * position against the current tick, so a fill or a price move shows up here on
 * the same frame as the rest of the terminal.
 */
export const HoldingsTable: React.FC<HoldingsTableProps> = ({ showSparkline = false, className = '' }) => {
  const { livePortfolio, assets, selectedSymbol, setSelectedSymbol, isSubmitting } = useTerminal();

  const holdings = useMemo(
    () =>
      Object.values(livePortfolio.holdings)
        .filter((holding) => holding.amount > 0)
        .sort((a, b) => b.currentValue - a.currentValue),
    [livePortfolio.holdings]
  );

  const totalInvested = holdings.reduce((acc, holding) => acc + holding.totalCost, 0);
  const isFlat = totalInvested <= 0;

  const handleSelect = useCallback(
    (symbol: string) => {
      setSelectedSymbol(symbol);
    },
    [setSelectedSymbol]
  );

  if (holdings.length === 0) {
    return (
      <div
        className={`flex h-full min-h-[120px] flex-col items-center justify-center gap-1 p-3 text-center ${className}`}
      >
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-neutral-500">Flat position</span>
        <span className="max-w-[42ch] text-xs leading-snug text-neutral-600">
          No open holdings. Execute a buy from the ticket to open a position — cost basis and allocation appear here
          immediately.
        </span>
      </div>
    );
  }

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <TabularTable label="Open positions" className="min-h-0 flex-1">
        <TabularGrid columns={buildColumns(showSparkline)} className="min-w-[600px]">
          <TabularCell header>Symbol</TabularCell>
          <TabularCell header align="right">
            Amount
          </TabularCell>
          {showSparkline ? <TabularCell header align="right">24h</TabularCell> : null}
          <TabularCell header align="right">
            Entry
          </TabularCell>
          <TabularCell header align="right">
            Mark
          </TabularCell>
          <TabularCell header align="right">
            Value
          </TabularCell>
          <TabularCell header align="right">
            P&amp;L
          </TabularCell>
          <TabularCell header align="center">
            Action
          </TabularCell>
        </TabularGrid>

        {holdings.map((holding, index) => (
          <HoldingRow
            key={holding.symbol}
            holding={holding}
            index={index}
            isSelected={holding.symbol === selectedSymbol}
            isFlat={isFlat}
            change24h={assets[holding.symbol]?.change24h ?? 0}
            sparkline={assets[holding.symbol]?.sparkline ?? []}
            showSparkline={showSparkline}
            disabled={isSubmitting}
            onSelect={handleSelect}
          />
        ))}
      </TabularTable>

      {/* Sits outside the table: a totals strip is not a row, and a bare div
          child of role="table" is invisible to the table's own semantics. */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-t border-[#262c36] bg-[#0d1014] px-2 py-1 text-xs">
        <span className="text-neutral-600">
          {holdings.length} position{holdings.length === 1 ? '' : 's'}
        </span>
        <span className="tabular-nums text-neutral-400">
          Invested {formatCurrency(totalInvested)} · Marked {formatCurrency(livePortfolio.totalMarketValue)}
        </span>
      </div>
    </div>
  );
};

interface HoldingRowProps {
  holding: LiveHolding;
  index: number;
  isSelected: boolean;
  isFlat: boolean;
  change24h: number;
  sparkline: number[];
  showSparkline: boolean;
  disabled: boolean;
  onSelect: (symbol: string) => void;
}

const HoldingRow: React.FC<HoldingRowProps> = ({
  holding,
  index,
  isSelected,
  isFlat,
  change24h,
  sparkline,
  showSparkline,
  disabled,
  onSelect,
}) => {
  const striped = index % 2 === 1;
  const isProfit = holding.unrealizedPnL >= 0;
  const isUp = change24h >= 0;

  return (
    <TabularGrid role="row" columns={buildColumns(showSparkline)}>
      <TabularCell
        striped={striped}
        active={isSelected}
        rowHeader
        // Freeze pane: on a phone the position columns scroll sideways under
        // this one, so the symbol never leaves the screen.
        //
        // A sticky cell has to carry an opaque background of its own or the rows
        // show straight through it — and it has to be the background this row
        // would have had anyway. Pinning one colour here would flatten the
        // zebra stripe and the selected-row highlight, leaving the symbol cell
        // disagreeing with the rest of its own row. `TabularCell` already
        // paints those two states, so this only supplies the plain case, where
        // its siblings are transparent and the panel colour shows through.
        // z-20 keeps it above the sticky header row where the two cross at the
        // top-left corner.
        className={`sticky left-0 z-20 shadow-[1px_0_0_0_#262c36] ${
          isSelected || striped ? '' : 'bg-[#12151a]'
        }`}
      >
        <span
          className={`block min-h-[44px] min-w-0 truncate py-1 text-xs font-bold leading-[1.6] ${
            isSelected ? 'text-cyan-500' : 'text-neutral-100'
          }`}
          translate="no"
        >
          {holding.symbol}
        </span>
      </TabularCell>

      <TabularCell align="right" striped={striped} active={isSelected}>
        <span className={`${NUMERIC} text-neutral-300`} title={formatQuantity(holding.amount)}>
          {formatQuantity(holding.amount, 4, 2)}
        </span>
      </TabularCell>

      {showSparkline ? (
        <TabularCell align="right" striped={striped} active={isSelected}>
          <span
            className="inline-flex items-center gap-1"
            title={`24h change ${formatPercent(change24h, 2)}`}
          >
            <SparklineChart
              data={sparkline}
              color={isUp ? '#10b981' : '#f43f5e'}
              showGrid={false}
              showLastPoint={false}
              viewBoxWidth={60}
              viewBoxHeight={16}
              className="!h-4 w-12"
              label={`${holding.symbol} 24h price trend`}
            />
            <span className={`${NUMERIC} ${isUp ? 'text-emerald-500' : 'text-rose-500'}`}>
              {formatPercent(change24h, 1)}
            </span>
          </span>
        </TabularCell>
      ) : null}

      <TabularCell align="right" striped={striped} active={isSelected}>
        <span className={`${NUMERIC} text-neutral-400`} title={formatCurrency(holding.averageEntryPrice)}>
          {formatCurrency(holding.averageEntryPrice)}
        </span>
      </TabularCell>

      <TabularCell align="right" striped={striped} active={isSelected}>
        <span className={`${NUMERIC} text-cyan-500`} title={formatCurrency(holding.liveMarketPrice)}>
          {formatCurrency(holding.liveMarketPrice)}
        </span>
      </TabularCell>

      <TabularCell align="right" striped={striped} active={isSelected}>
        <span className={`${NUMERIC} text-neutral-200`} title={formatCurrency(holding.currentValue)}>
          {formatCurrency(holding.currentValue)}
        </span>
      </TabularCell>

      <TabularCell align="right" striped={striped} active={isSelected}>
        <span
          className="flex min-w-0 flex-col items-end"
          title={`${formatSignedCurrency(holding.unrealizedPnL)} (${isFlat ? '--' : formatPercent(holding.unrealizedPnLPercent, 2)})`}
        >
          <span className={`${NUMERIC} ${isProfit ? 'text-emerald-500' : 'text-rose-500'}`}>
            {formatSignedCurrency(holding.unrealizedPnL)}
          </span>
          <span className={`${NUMERIC} ${isProfit ? 'text-emerald-500' : 'text-rose-500'}`}>
            {isFlat ? '--' : formatPercent(holding.unrealizedPnLPercent, 2)}
          </span>
        </span>
      </TabularCell>

      <TabularCell align="center" striped={striped} active={isSelected}>
        <ActionButton
          variant="ghost"
          className="!min-h-[44px] !min-w-[44px] !px-1 !text-xs"
          disabled={disabled || holding.amount <= 0}
          onClick={() => onSelect(holding.symbol)}
          aria-label={`Load ${holding.symbol} into the order ticket`}
        >
          TRADE
        </ActionButton>
      </TabularCell>
    </TabularGrid>
  );
};

export default HoldingsTable;
