// Launch Radar's value model: peer-calibrated launch values, derived end to end from the snapshot.
//
// The idea in one paragraph. The snapshot itself holds the market's answer to "what is a protocol
// worth": every protocol whose token already trades carries both a TVL and a market cap — and
// across those 128 peers, market cap grows with the square root of TVL, not with TVL itself
// (the fitted log-log slope is 0.52, not 1.0), so a linear price-per-TVL multiple overvalues the
// giants and undervalues the early protocols a radar exists to find. This model fits that size
// curve from the snapshot's own peers, then prices each pre-token protocol at its own kind's
// scale — the median market-cap-per-TVL^0.52 of its category, winsorized and shrunk toward the
// global scale when a category has few tokenized peers — moved by this week's TVL momentum and
// by how long it has run with no token:
//
//   implied = peer_scale(category) x TVL^0.52 x momentum(change_7d) x longevity(age)
//
// momentum rewards a TVL that is still compounding and discounts one that is draining; longevity
// is the track record of running with no token at all, rising from 0.85 for a brand-new listing
// toward 1.15 for a protocol that has operated tokenless for years. The fit is checked, not
// trusted: pricing each tokenized peer from the other 127 (leave-one-out) is reported beside the
// model, so the board's reader can see how far the peers' own record carries it. Two further
// figures ride on that price without moving it: an integrity strip accounts for every protocol
// in the snapshot — ranked, already trading, or set aside, with the reason — and each row's farm
// verdict is also stated in net dollars per hour under stated airdrop assumptions, so a farmer
// can sort by the wage, not only by the prize. No protocol name, slug or figure is written into
// the model: point it at another snapshot and every number moves.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's version label: the dashboard names it and the board carries it. */
export const MODEL_VERSION = 'peer-calibrated-3';

/** Ratio window: tokenized peers count only inside it, so outliers cannot set the scale. */
export const RATIO_FLOOR = 0.02;
export const RATIO_CAP = 5;
/** The fitted size exponent is clamped to this window, so a thin or freak snapshot cannot bend it. */
export const SIZE_EXPONENT_MIN = 0.3;
export const SIZE_EXPONENT_MAX = 0.9;
/** A category needs this many tokenized peers before its own median moves the blend at all. */
export const PEER_MIN_SAMPLE = 3;
/** Shrinkage weight: the global median counts as this many extra peers in every blend. */
export const PEER_SHRINKAGE = 6;
/** Momentum: a +100% week is worth this much extra value, a -50% week the mirror discount. */
export const MOMENTUM_WEIGHT = 0.45;
export const MOMENTUM_FLOOR = -50;
export const MOMENTUM_CAP = 100;
/** Longevity: floor for a just-listed protocol, ceiling approached as age grows past AGE_SCALE. */
export const LONGEVITY_FLOOR = 0.85;
export const LONGEVITY_RANGE = 0.3;
export const AGE_SCALE_DAYS = 730;
/** The farm verdict's stated assumptions (assumptions, not snapshot data): this share of the
 *  implied launch value reaches farmers as an airdrop, split across this many farmers. */
export const AIRDROP_SHARE = 0.05;
export const ASSUMED_FARMERS = 10_000;
/** Hours a farm plan takes: per week of the plan, plus setup and exit. */
export const HOURS_PER_WEEK = 0.5;
export const SETUP_HOURS = 0.75;

/** One category's calibration row, computed from the snapshot's tokenized protocols. */
export interface CalibrationRow {
  category: string;
  peers: number;
  median_ratio: number;
  scale: number;
  multiple_at_100m: number;
}

/** The whole calibration: the fitted size curve, the global scale, plus one row per category that has any tokenized peer. */
export interface Calibration {
  global_median: number;
  peer_count: number;
  size_exponent: number;
  global_scale: number;
  scale_floor: number;
  scale_cap: number;
  categories: CalibrationRow[];
}

/** The model's three factors for one protocol, kept so the dashboard can show its working. */
export interface Factors {
  peer_multiple: number;
  peer_count: number;
  category_median: number;
  peer_scale: number;
  tvl_power: number;
  size_exponent: number;
  momentum_multiplier: number;
  longevity_multiplier: number;
  age_days: number | null;
}

/** One row of board.json. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  token_status: 'pre-token';
  on_watchlist: boolean;
  age_days: number | null;
  peer_multiple: number;
  peer_count: number;
  peer_scale: number;
  tvl_power: number;
  size_exponent: number;
  momentum_multiplier: number;
  longevity_multiplier: number;
  implied_value_usd: number;
  expected_airdrop_usd: number;
  farm_hours: number;
  net_per_hour_usd: number;
  est_farm_cost_usd: number;
  farm_capital_usd: number;
  plan_weeks: number;
  farm_steps: string[];
}

/** A tokenized protocol, shown by the dashboard's live view and used for calibration. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number;
  change_7d: number | null;
  mcap_tvl_ratio: number;
}

/** The integrity strip: every protocol in the snapshot accounted for, and the snapshot's own coverage. */
export interface Integrity {
  protocols: number;
  board: number;
  tokenized: number;
  tokenized_with_mcap: number;
  priced_peers: number;
  set_aside: number;
  set_aside_reasons: { reason: string; count: number }[];
  coverage: { field: string; count: number; pct: number }[];
  as_of: string;
  newest_listing_days_before_asof: number | null;
  listed_within_30d: number;
  listed_unknown: number;
}

/** The held-out check: pricing each tokenized peer from the other peers, leave-one-out. */
export interface Validation {
  peers: number;
  spearman: number;
  median_log_err: number;
  within_2x: number;
}

/** Everything the dashboard renders. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  calibration: Calibration;
  validation: Validation | null;
  integrity: Integrity;
  stats: { protocols: number; pre_token: number; tokenized: number; watchlist: number; board: number; set_aside: number; live: number };
  rows: BoardRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const bySlugAsc = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** A whole day count from `listedAt` to `asOf`, clamped at zero; null when either date is unusable. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all in the snapshot. */
export function recordsNoToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is another protocol's pool, not a launch candidate. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** A whole word in the name that marks a wrapped or staked product of another asset. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/** An exchange's name at the head of the name: its house product, not an independent protocol. */
const EXCHANGE_HEAD = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/**
 * Categories that are products of a protocol whose token already trades — a bridge's wrapped
 * asset, a staking wrapper — plus exchanges themselves. The snapshot's own watchlist rule sets
 * these aside for the same reason; this board applies that rule to every row, not just the floor.
 */
const SET_ASIDE_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/**
 * Whether the board may rank a protocol: it records no token, and it is an independent protocol
 * that could plausibly launch one — not an exchange, not a wrapped, staked or bridged product of
 * a token that already trades, and not a versioned pool of a protocol beside it.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  return (
    recordsNoToken(p) &&
    !SET_ASIDE_CATEGORIES.has(p.category ?? '') &&
    !VERSIONED.test(p.name) &&
    !WRAPPED_WORD.test(p.name) &&
    !EXCHANGE_HEAD.test(p.name)
  );
}

/** A tokenized protocol whose market cap and TVL can both speak: a calibration peer. */
function isPeer(p: SnapshotProtocol): boolean {
  return !recordsNoToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0;
}

const clampRatio = (r: number): number => Math.min(RATIO_CAP, Math.max(RATIO_FLOOR, r));

/** The median of a non-empty list, on a sorted copy so the caller's order is untouched. */
function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** A sorted list's value at a quantile, by nearest rank. */
function quantileSorted(sorted: number[], q: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * sorted.length)))]!;
}

/**
 * The size exponent: the ordinary-least-squares slope of log market cap on log TVL over the
 * tokenized peers, clamped to its window. On this snapshot it is 0.52: market cap grows with
 * the square root of TVL, so a linear multiple would price a $2.7B protocol at the same rate
 * as a $50M one in its category. Two peers cannot fit a slope; the fallback is 1.0, the old
 * linear reading, so a thin snapshot still yields a board.
 */
export function fitSizeExponent(peers: SnapshotProtocol[]): number {
  if (peers.length < 2) return 1;
  const xs = peers.map((p) => Math.log(p.tvl_usd));
  const ys = peers.map((p) => Math.log(p.mcap_usd!));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let cov = 0;
  let vx = 0;
  for (let i = 0; i < xs.length; i++) {
    cov += (xs[i]! - mx) * (ys[i]! - my);
    vx += (xs[i]! - mx) ** 2;
  }
  if (vx === 0) return 1;
  return Math.min(SIZE_EXPONENT_MAX, Math.max(SIZE_EXPONENT_MIN, cov / vx));
}

/** One peer's scale at an exponent: the market cap its TVL^exponent carries. */
function peerScale(p: SnapshotProtocol, exponent: number): number {
  return p.mcap_usd! / Math.pow(p.tvl_usd, exponent);
}

/**
 * The calibration: what the market pays, globally and per category, on the fitted size curve.
 * A category's scale is its winsorized median (the 5th to 95th percentile of the peers' scales
 * caps the extremes) shrunk toward the global scale by PEER_SHRINKAGE phantom peers; a
 * category under PEER_MIN_SAMPLE tokenized peers simply takes the global scale. The median
 * market-cap/TVL ratio rides along for context, and the multiple at $100M TVL puts the scale
 * back into the familiar per-dollar terms at one reference size.
 */
export function calibrate(protocols: SnapshotProtocol[]): Calibration {
  const peers = protocols.filter(isPeer);
  const globalMedian = median(peers.map((p) => clampRatio(p.mcap_usd! / p.tvl_usd)));
  const exponent = fitSizeExponent(peers);
  const scales = peers.map((p) => peerScale(p, exponent)).sort((a, b) => a - b);
  const scaleFloor = scales.length > 0 ? quantileSorted(scales, 0.05) : 0;
  const scaleCap = scales.length > 0 ? quantileSorted(scales, 0.95) : 0;
  const winsor = (s: number): number => Math.min(scaleCap, Math.max(scaleFloor, s));
  const globalScale = scales.length > 0 ? median(peers.map((p) => winsor(peerScale(p, exponent)))) : 0;
  const ratiosByCategory = new Map<string, number[]>();
  const scalesByCategory = new Map<string, number[]>();
  for (const p of peers) {
    if (p.category === null) continue;
    const ratios = ratiosByCategory.get(p.category) ?? [];
    ratios.push(clampRatio(p.mcap_usd! / p.tvl_usd));
    ratiosByCategory.set(p.category, ratios);
    const sc = scalesByCategory.get(p.category) ?? [];
    sc.push(winsor(peerScale(p, exponent)));
    scalesByCategory.set(p.category, sc);
  }
  const categories: CalibrationRow[] = [];
  for (const [category, ratios] of ratiosByCategory) {
    const med = median(ratios);
    const catScales = scalesByCategory.get(category)!;
    const catMedian = median(catScales);
    const scale = catScales.length >= PEER_MIN_SAMPLE
      ? (catScales.length * catMedian + PEER_SHRINKAGE * globalScale) / (catScales.length + PEER_SHRINKAGE)
      : globalScale;
    categories.push({
      category,
      peers: ratios.length,
      median_ratio: round4(med),
      scale: Math.round(scale * 100) / 100,
      multiple_at_100m: round4(scale * Math.pow(100_000_000, exponent - 1)),
    });
  }
  categories.sort((a, b) => b.peers - a.peers || bySlugAsc(a.category, b.category));
  return {
    global_median: round4(globalMedian),
    peer_count: peers.length,
    size_exponent: round4(exponent),
    global_scale: Math.round(globalScale * 100) / 100,
    scale_floor: Math.round(scaleFloor * 100) / 100,
    scale_cap: Math.round(scaleCap * 100) / 100,
    categories,
  };
}

/** The category's calibration row, or null when it has no tokenized peers and rides the global scale. */
function calibrationFor(cal: Calibration, category: string | null): CalibrationRow | null {
  if (category === null) return null;
  return cal.categories.find((c) => c.category === category) ?? null;
}

/** The momentum factor: this week's TVL change, clamped, as a multiplier centred on 1. */
export function momentumOf(change7d: number | null): number {
  if (change7d === null || !Number.isFinite(change7d)) return 1;
  const c = Math.min(MOMENTUM_CAP, Math.max(MOMENTUM_FLOOR, change7d));
  return 1 + MOMENTUM_WEIGHT * (c / 100);
}

/** The longevity factor: how long the protocol has run with no token, saturating near two years. */
export function longevityOf(age: number | null): number {
  if (age === null) return 1;
  return LONGEVITY_FLOOR + LONGEVITY_RANGE * (age / (age + AGE_SCALE_DAYS));
}

/** Every factor the model applies to one protocol, with the peer evidence behind the scale. */
export function factorsFor(p: SnapshotProtocol, asOf: string, cal: Calibration): Factors {
  const age = ageDays(asOf, p.listed_at);
  const row = calibrationFor(cal, p.category);
  const usesCategory = row !== null && row.peers >= PEER_MIN_SAMPLE;
  const peerScale = usesCategory ? row.scale : cal.global_scale;
  const tvlPower = Math.pow(p.tvl_usd, cal.size_exponent);
  return {
    peer_multiple: round4(peerScale * Math.pow(p.tvl_usd, cal.size_exponent - 1)),
    peer_count: usesCategory ? row.peers : cal.peer_count,
    category_median: row !== null ? row.median_ratio : cal.global_median,
    peer_scale: peerScale,
    tvl_power: Math.round(tvlPower),
    size_exponent: cal.size_exponent,
    momentum_multiplier: round4(momentumOf(p.change_7d)),
    longevity_multiplier: round4(longevityOf(age)),
    age_days: age,
  };
}

/** The implied launch value: the peer scale times TVL raised to the fitted exponent, moved by momentum and longevity. */
export function impliedValue(p: SnapshotProtocol, f: Factors): number {
  const raw = f.peer_scale * f.tvl_power * f.momentum_multiplier * f.longevity_multiplier;
  return Math.max(1, Math.round(raw));
}

/** The hours one farm plan takes: the weekly work across its weeks, plus setup and exit. */
export function farmHours(weeks: number): number {
  return Math.round((weeks * HOURS_PER_WEEK + SETUP_HOURS) * 100) / 100;
}

/**
 * The farm verdict in dollars per hour: the expected airdrop — the implied value's AIRDROP_SHARE,
 * split across ASSUMED_FARMERS farmers — minus the plan's cash cost, over the plan's hours.
 * The share and the farmer count are stated assumptions, not snapshot data; the dashboard names
 * them beside every verdict. Negative when the expected airdrop does not cover the costs.
 */
export function netPerHour(implied: number, cost: number, hours: number): number {
  const expectedAirdrop = (implied * AIRDROP_SHARE) / ASSUMED_FARMERS;
  return Math.round(((expectedAirdrop - cost) / hours) * 100) / 100;
}

/** The expected airdrop per farmer behind the verdict, in dollars. */
export function expectedAirdrop(implied: number): number {
  return Math.round(((implied * AIRDROP_SHARE) / ASSUMED_FARMERS) * 100) / 100;
}

/** Ranks with average ranks for ties, for the validation's rank correlation. */
function ranks(values: number[]): number[] {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const out = new Array<number>(values.length);
  let k = 0;
  while (k < order.length) {
    let j = k;
    while (j + 1 < order.length && order[j + 1]!.v === order[k]!.v) j++;
    const avg = (k + j) / 2 + 1;
    for (let t = k; t <= j; t++) out[order[t]!.i] = avg;
    k = j + 1;
  }
  return out;
}

/** Spearman's rank correlation between two equal-length lists. */
function spearman(a: number[], b: number[]): number {
  const ra = ranks(a);
  const rb = ranks(b);
  const n = a.length;
  const ma = ra.reduce((x, y) => x + y, 0) / n;
  const mb = rb.reduce((x, y) => x + y, 0) / n;
  let cov = 0;
  let va = 0;
  let vb = 0;
  for (let i = 0; i < n; i++) {
    cov += (ra[i]! - ma) * (rb[i]! - mb);
    va += (ra[i]! - ma) ** 2;
    vb += (rb[i]! - mb) ** 2;
  }
  if (va === 0 || vb === 0) return 0;
  return cov / Math.sqrt(va * vb);
}

/**
 * The held-out check: for each tokenized peer, refit the exponent and the scales on the other
 * peers alone and price it, then compare with its real market cap. Null under ten peers: too
 * few to say anything. The refit per fold is the honest version — the peer under test never
 * sets its own scale.
 */
export function validateCalibration(protocols: SnapshotProtocol[], asOf: string): Validation | null {
  const peers = protocols.filter(isPeer);
  if (peers.length < 10) return null;
  const preds: number[] = [];
  const actuals: number[] = [];
  const errs: number[] = [];
  for (let i = 0; i < peers.length; i++) {
    const p = peers[i]!;
    const rest = peers.filter((_, j) => j !== i);
    const cal = calibrate(rest);
    const f = factorsFor(p, asOf, cal);
    const pred = impliedValue(p, f);
    preds.push(pred);
    actuals.push(p.mcap_usd!);
    errs.push(Math.abs(Math.log(pred / p.mcap_usd!)));
  }
  errs.sort((a, b) => a - b);
  return {
    peers: peers.length,
    spearman: Math.round(spearman(preds, actuals) * 1000) / 1000,
    median_log_err: Math.round(errs[Math.floor(errs.length / 2)]! * 1000) / 1000,
    within_2x: Math.round((errs.filter((e) => e <= Math.log(2)).length / errs.length) * 1000) / 1000,
  };
}

// ---------------------------------------------------------------- farm plans
//
// A farm plan is derived from the protocol's own record: its category picks the actions, its
// chains pick the gas bill, its TVL picks the position size, its age picks the qualifying
// window. Every step names its cost and its time; nothing is a slogan.

/**
 * Gas for one on-chain action in dollars, by the chain the action runs on: a mainnet action is
 * the dear one, an L2 or sidechain action is cents. A chain the table does not name rides the
 * default below, unless the protocol also runs on Ethereum or Bitcoin, whose gas it would pay.
 */
const GAS_BY_CHAIN: Record<string, number> = {
  Ethereum: 14,
  Bitcoin: 3,
  Tron: 1.1,
  Avalanche: 0.5,
  Binance: 0.3,
  Arbitrum: 0.3,
  Optimism: 0.2,
  Base: 0.1,
  Polygon: 0.05,
  Solana: 0.02,
};

/** Gas for one on-chain action, priced on the protocol's main chain, the first its record names. */
export function gasPerAction(p: SnapshotProtocol): number {
  const main = p.chains[0];
  if (main !== undefined && GAS_BY_CHAIN[main] !== undefined) return GAS_BY_CHAIN[main]!;
  if (p.chains.includes('Ethereum')) return 14;
  if (p.chains.includes('Bitcoin')) return 3;
  return 0.4;
}

/** The position size a farm plan commits, scaled to the protocol's own TVL tier. */
export function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 500;
  if (p.tvl_usd >= 1_000_000_000) return 250;
  if (p.tvl_usd >= 250_000_000) return 150;
  if (p.tvl_usd >= 50_000_000) return 100;
  return 50;
}

/** The qualifying window in weeks: younger protocols ask for a longer counted history. */
export function planWeeks(age: number | null): number {
  if (age === null) return 8;
  if (age < 180) return 10;
  if (age < 365) return 8;
  if (age < 730) return 6;
  return 5;
}

/** The plan's cash cost besides the position itself: setup gas plus the weekly actions' gas. */
export function farmCost(p: SnapshotProtocol, age: number | null): number {
  const gas = gasPerAction(p);
  const weeks = planWeeks(age);
  return Math.round((gas * 2 + weeks * gas + weeks * 1.5) * 100) / 100;
}

/** The category's two hands-on actions: opening the position, then working it. */
function actionsFor(p: SnapshotProtocol, capital: number, chain: string): [string, string] {
  const c = (p.category ?? '').toLowerCase();
  const n = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral'))
    return [
      `Supply $${capital} of USDC as collateral in ${n} on ${chain}, then borrow about 40% of it and re-supply the borrow once`,
      `Rebalance the loan weekly to keep the health factor above 1.6, repaying part of the borrow whenever it slips under`,
    ];
  if (c.includes('dex') || c.includes('liquidity'))
    return [
      `Add $${capital} of liquidity to ${n}'s highest-TVL pool on ${chain}, split evenly across both assets of the pair`,
      `Claim the pool fees every week and re-deposit them into the same pool so the position compounds`,
    ];
  if (c.includes('bridge') || c.includes('cross chain'))
    return [
      `Bridge $${capital} of USDC from Ethereum to ${chain} through ${n}, then deposit the bridged funds in the destination app it opens`,
      `Make one bridge trip back and forth each week at off-peak hours, keeping each leg under the fee tier's ceiling`,
    ];
  if (c.includes('staking') || c.includes('restak'))
    return [
      `Stake $${capital} of the chain's staking asset through ${n} on ${chain} and keep the staking receipt in the same wallet`,
      `Restake or re-delegate the rewards once a week instead of selling them, so the staked balance keeps growing`,
    ];
  if (c.includes('derivative') || c.includes('perpetual') || c.includes('options'))
    return [
      `Deposit $${capital} of USDC as margin on ${n} and open one small hedged pair trade, long and short legs equal`,
      `Roll the hedge once a week and keep the total open interest steady, so volume and time in market both count`,
    ];
  if (c.includes('curator') || c.includes('allocator') || c.includes('yield') || c.includes('farm'))
    return [
      `Deposit $${capital} into the largest ${n} vault on ${chain} and keep the vault shares untouched in the farming wallet`,
      `Move 10% of the position into a second ${n} vault after two weeks, so activity spans more than one strategy`,
    ];
  if (c.includes('rwa'))
    return [
      `Mint $${capital} of ${n}'s yield-bearing asset on ${chain} after its onboarding check, and hold the minted asset`,
      `Add $25 a week from the same wallet until the position reaches the plan's size, building a steady deposit history`,
    ];
  if (c.includes('stable') || c.includes('algo'))
    return [
      `Mint or deposit $${capital} of the stable asset through ${n} on ${chain}, then supply half of it to its main lending market`,
      `Swap a small amount through the stable asset's pool each week to keep both sides of the position active`,
    ];
  if (c.includes('prediction'))
    return [
      `Fund the wallet with $${capital} and take one position in ${n}'s most liquid market, sized under 5% of its book`,
      `Trade one further market each week and settle every position at expiry rather than selling out early`,
    ];
  if (c.includes('insurance'))
    return [
      `Underwrite $${capital} of cover in ${n}'s largest pool on ${chain} and keep the underwriting position open`,
      `Renew the cover position each week and add any premiums earned back into the pool`,
    ];
  if (c.includes('chain'))
    return [
      `Bridge $${capital} of USDC to ${chain} and make the wallet a weekly user of ${n}'s native apps, starting with its main DEX`,
      `Pay gas in the chain's native asset for every weekly action, so the wallet's history is native, not bridged-only`,
    ];
  if (c.includes('privacy'))
    return [
      `Deposit $${capital} of USDC into ${n} on ${chain} in two equal tranches a week apart, using its standard deposit flow`,
      `Make one shielded transfer a week between your own wallets on ${n}, keeping the amounts ordinary`,
    ];
  return [
    `Deposit $${capital} of USDC into ${n} on ${chain} through its main app and keep the position open`,
    `Repeat one small deposit or interaction each week from the same wallet, so the history is steady rather than a single spike`,
  ];
}

const money = (n: number): string => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

/**
 * What the week's TVL move tells the plan, read off the snapshot's own change_7d: a draining
 * protocol is farmed in halves, a compounding one is opened at once, an unreported one on
 * schedule. The clause lands inside the plan's duration step, so every plan visibly reacts to
 * the same figure the value model priced.
 */
export function momentumClause(p: SnapshotProtocol): string {
  if (p.change_7d === null) return 'Its seven-day TVL change is unreported in the snapshot: open on schedule and let the counted weeks speak.';
  const c = p.change_7d;
  const mag = Math.abs(c).toFixed(1);
  if (c <= -10) return `Its TVL fell ${mag}% in the seven days to the snapshot: open with half the position and add the rest only after two weekly snapshots stop falling.`;
  if (c >= 10) return `Its TVL grew ${mag}% in the seven days to the snapshot: open the full position in week one, while the growth this board priced is still live.`;
  return `Its TVL moved ${c >= 0 ? '+' : '-'}${mag}% in the seven days to the snapshot: open on the plan's schedule, neither chasing the move nor waiting it out.`;
}

/**
 * Concrete steps for one protocol, each 20 to 600 characters with its cost and its time. Six
 * steps for a single-chain protocol, seven for a multi-chain one: the extra step runs the
 * position natively on its second chain too, because a launch counts native history per chain.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): string[] {
  const chain = p.chains.length > 0 ? p.chains[0]! : 'its main chain';
  const capital = capitalFor(p);
  const gas = gasPerAction(p);
  const weeks = planWeeks(age);
  const [open, work] = actionsFor(p, capital, chain);
  const ageNote = age === null ? 'an unrecorded listing date' : `${age} days on DefiLlama's record`;
  const steps = [
    `Open a fresh wallet for ${p.name} alone and fund it with ${money(capital + gas * 3)} on ${chain}; a wallet shared with other farms muddies every count. Cost: about ${money(gas)} of gas to fund. Time: 10 minutes.`,
    `${open}. Cost: ${money(capital)} of position plus about ${money(gas)} of gas. Time: 20 minutes to set up.`,
    `${work}. Cost: about ${money(gas)} of gas each time. Time: 10 minutes a week.`,
    `Keep the position live for ${weeks} weeks so it appears in at least ${weeks} weekly snapshots; ${p.name} carries ${ageNote}, and counted history is what a launch rewards. ${momentumClause(p)} Cost: the ${money(capital)} stays in. Time: ${weeks} weeks.`,
    `Check ${p.name}'s own points or rewards page once a week, only from the link its app publishes, and screenshot the balance. Cost: nothing; never pay a third party to check or claim. Time: 5 minutes a week.`,
    `Keep a farm log of the wallet, dates and transaction hashes, and pre-fund ${money(gas * 2)} of exit gas so a claim window can be met the day it opens. Cost: about ${money(gas)} to unwind. Time: 15 minutes.`,
  ];
  if (p.chains.length >= 2) {
    const second = p.chains[1]!;
    const part = Math.max(25, Math.round(capital * 0.3));
    steps.splice(3, 0, `From week two, move ${money(part)} of the position to ${second} and run the same position there, so the wallet's history is native on two of ${p.name}'s chains, not bridged through one. Cost: about ${money(2 + gas)} in bridge and gas fees. Time: 25 minutes, once.`);
  }
  return steps.map((s) => (s.length > 600 ? `${s.slice(0, 596)}...` : s));
}

// ---------------------------------------------------------------- integrity
//
// The integrity strip accounts for every protocol in the snapshot: the board's rows, the ones
// whose token already trades, and the pre-token ones set aside, with the reason each was set
// aside. Field coverage and the snapshot's freshness are read off the same record.

/** Why a pre-token protocol is set aside, in the same priority order isRankable applies. */
function setAsideReason(p: SnapshotProtocol): string | null {
  if (!recordsNoToken(p)) return null;
  if (SET_ASIDE_CATEGORIES.has(p.category ?? '')) return 'category the snapshot sets aside (bridge, liquid staking, CEX)';
  if (VERSIONED.test(p.name)) return 'versioned pool of another protocol';
  if (WRAPPED_WORD.test(p.name)) return 'wrapped or staked product of a token that trades';
  if (EXCHANGE_HEAD.test(p.name)) return 'exchange house product';
  return null;
}

/** The integrity strip, computed from the snapshot and the board it produced. */
export function buildIntegrity(snapshot: Snapshot, board: BoardRow[]): Integrity {
  const tokenized = snapshot.protocols.filter((p) => !recordsNoToken(p));
  const reasons = new Map<string, number>();
  for (const p of snapshot.protocols) {
    const r = setAsideReason(p);
    if (r !== null) reasons.set(r, (reasons.get(r) ?? 0) + 1);
  }
  const setAsideReasons = [...reasons.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count || bySlugAsc(a.reason, b.reason));
  const field = (test: (p: SnapshotProtocol) => boolean): { count: number; pct: number } => {
    const count = snapshot.protocols.filter(test).length;
    return { count, pct: Math.round((count / snapshot.protocols.length) * 1000) / 10 };
  };
  const ages = snapshot.protocols
    .map((p) => ageDays(snapshot.as_of, p.listed_at))
    .filter((a): a is number => a !== null);
  const newest = ages.length > 0 ? Math.min(...ages) : null;
  return {
    protocols: snapshot.protocols.length,
    board: board.length,
    tokenized: tokenized.length,
    tokenized_with_mcap: tokenized.filter((p) => p.mcap_usd !== null).length,
    priced_peers: snapshot.protocols.filter(isPeer).length,
    set_aside: snapshot.protocols.filter((p) => recordsNoToken(p) && !isRankable(p)).length,
    set_aside_reasons: setAsideReasons,
    coverage: [
      { field: 'category', ...field((p) => p.category !== null) },
      { field: 'chains', ...field((p) => p.chains.length > 0) },
      { field: '7d TVL change', ...field((p) => p.change_7d !== null) },
      { field: 'listing date', ...field((p) => p.listed_at !== null) },
      { field: 'market cap', ...field((p) => p.mcap_usd !== null) },
      { field: 'gecko id', ...field((p) => p.gecko_id !== null) },
      { field: 'symbol', ...field((p) => p.symbol !== null) },
    ],
    as_of: snapshot.as_of,
    newest_listing_days_before_asof: newest,
    listed_within_30d: ages.filter((a) => a <= 30).length,
    listed_unknown: snapshot.protocols.length - ages.length,
  };
}

// ---------------------------------------------------------------- the board

/** The ranked board: every rankable pre-token protocol, watchlist rows flagged, ranks by implied value. */
export function buildBoard(snapshot: Snapshot, cal: Calibration): BoardRow[] {
  const watch = new Set(snapshot.watchlist);
  const scored = snapshot.protocols
    .filter(isRankable)
    .map((p) => {
      const f = factorsFor(p, snapshot.as_of, cal);
      return { p, f, implied: impliedValue(p, f) };
    });
  scored.sort((a, b) => b.implied - a.implied || b.p.tvl_usd - a.p.tvl_usd || bySlugAsc(a.p.slug, b.p.slug));
  return scored.map((s, i) => {
    const weeks = planWeeks(s.f.age_days);
    const cost = farmCost(s.p, s.f.age_days);
    const hours = farmHours(weeks);
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      listed_at: s.p.listed_at,
      token_status: 'pre-token' as const,
      on_watchlist: watch.has(s.p.slug),
      age_days: s.f.age_days,
      peer_multiple: s.f.peer_multiple,
      peer_count: s.f.peer_count,
      peer_scale: s.f.peer_scale,
      tvl_power: s.f.tvl_power,
      size_exponent: s.f.size_exponent,
      momentum_multiplier: s.f.momentum_multiplier,
      longevity_multiplier: s.f.longevity_multiplier,
      implied_value_usd: s.implied,
      expected_airdrop_usd: expectedAirdrop(s.implied),
      farm_hours: hours,
      net_per_hour_usd: netPerHour(s.implied, cost, hours),
      est_farm_cost_usd: cost,
      farm_capital_usd: capitalFor(s.p),
      plan_weeks: weeks,
      farm_steps: farmSteps(s.p, s.f.age_days),
    };
  });
}

/** The tokenized set for the dashboard's live view: the calibration peers, by market cap. */
export function buildLive(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter(isPeer)
    .sort((a, b) => b.mcap_usd! - a.mcap_usd! || bySlugAsc(a.slug, b.slug))
    .slice(0, 60)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd!,
      change_7d: p.change_7d,
      mcap_tvl_ratio: round4(p.mcap_usd! / p.tvl_usd),
    }));
}

/** Everything: calibrate, rank, account for the snapshot, and package for the dashboard. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const cal = calibrate(snapshot.protocols);
  const board = buildBoard(snapshot, cal);
  const live = buildLive(snapshot);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    calibration: cal,
    validation: validateCalibration(snapshot.protocols, snapshot.as_of),
    integrity: buildIntegrity(snapshot, board),
    stats: {
      protocols: snapshot.protocols.length,
      pre_token: snapshot.protocols.filter(recordsNoToken).length,
      tokenized: snapshot.protocols.filter((p) => !recordsNoToken(p)).length,
      watchlist: snapshot.watchlist.length,
      board: board.length,
      set_aside: snapshot.protocols.filter((p) => recordsNoToken(p) && !isRankable(p)).length,
      live: live.length,
    },
    rows: board,
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it carries the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, values and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `the board holds ${board.length} rows, outside 100..4000`;
  const seen = new Set<string>();
  for (const r of board) {
    if (seen.has(r.slug)) return `slug ${r.slug} appears twice`;
    seen.add(r.slug);
  }
  const missing = snapshot.watchlist.filter((s) => !seen.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slugs: ${missing.slice(0, 5).join(', ')}`;
  for (let i = 0; i < board.length; i++) {
    if (board[i]!.rank !== i + 1) return `row ${i} carries rank ${board[i]!.rank}`;
    if (i > 0 && board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
    const v = board[i]!.implied_value_usd;
    if (!Number.isSafeInteger(v) || v <= 0 || v > 100_000_000_000_000) return `${board[i]!.slug} has implied value ${v}`;
    const steps = board[i]!.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${board[i]!.slug} has ${steps.length} farm steps`;
    for (const s of steps) {
      const t = s.trim();
      if (t.length < 20 || t.length > 600) return `${board[i]!.slug} has a farm step of ${t.length} characters`;
    }
  }
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) return 'every row shares one implied value';
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
