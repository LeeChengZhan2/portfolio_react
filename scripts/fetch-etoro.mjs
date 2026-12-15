/**
 * Refreshes src/data/investing.json, the record the About › Investing page
 * draws, from the author's public eToro profile. Run it by hand, and only
 * when the author asks:
 *
 *   node scripts/fetch-etoro.mjs
 *
 * Nothing in the build or on the page talks to eToro: the page reads the file
 * this writes. The profile is public (etoro.com/people/chengzhanlee) and every
 * endpoint below answers without a login, so this sends no credentials.
 *
 * WHAT ETORO PUBLISHES, and so all the page can show:
 *   - the return of every month and year since the account opened. eToro's
 *     returns are time-weighted, so deposits do not move them and the months
 *     compound exactly to the years;
 *   - every holding now, as its share of the account and its return;
 *   - every purchase still held, with its day and price;
 *   - purchases sold in the last twelve months, with the sale.
 * Not published: a return by day, any amount of money, and anything sold
 * before the last twelve months. The page says which purchases it shows.
 *
 * THE FILE keeps eToro's own figures, unrounded past what eToro sends, and the
 * page rounds them where it prints them. Names are the short ones in NAMES
 * below; a new holding without one stops the run, so a long legal name never
 * lands on the page unread.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const USER = 'chengzhanlee';
const CID = 13013394;
const OUT = fileURLToPath(new URL('../src/data/investing.json', import.meta.url));

/** What the page calls each holding, by eToro's symbol. */
const NAMES = {
  AMD: 'AMD',
  GOOG: 'Alphabet',
  U: 'Unity',
  NVDA: 'Nvidia',
  QQQ: 'Nasdaq-100 fund',
  SPY: 'S&P 500 fund',
  TSLA: 'Tesla',
  EL: 'Estée Lauder',
  PAYC: 'Paycom',
  '00175.HK': 'Geely',
  'MC.PA': 'LVMH',
  NKE: 'Nike',
  '9988.HK': 'Alibaba',
  '03690.HK': 'Meituan',
  PFE: 'Pfizer',
  'RMS.PA': 'Hermès',
  '0700.HK': 'Tencent',
  '01211.HK': 'BYD',
  SEDG: 'SolarEdge',
  ENPH: 'Enphase',
};

/** eToro's exchange ids: where a holding trades, and in what money. */
const EXCHANGES = {
  4: { market: 'Nasdaq', currency: 'USD' },
  5: { market: 'NYSE', currency: 'USD' },
  9: { market: 'Paris', currency: 'EUR' },
  21: { market: 'Hong Kong', currency: 'HKD' },
};

/** eToro's instrument types the page knows how to name. */
const KINDS = { 5: 'stock', 6: 'fund' };

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json',
};

async function get(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.json();
}

const day = (iso) => iso.slice(0, 10);
const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places;

/** A position the page can draw: bought, unleveraged, the author's own. */
function checkBuy(position, where) {
  if (!position.IsBuy || position.Leverage !== 1 || position.MirrorID !== 0) {
    throw new Error(
      `${where}: position ${position.PositionID} is short, leveraged or copied. ` +
        'The page draws only plain purchases; decide how to show this one first.',
    );
  }
}

// The day the account opened is where its first month starts.
const gains = await get(`https://www.etoro.com/sapi/userstats/gain/cid/${CID}/history?IncludeSimulation=true`);
if (gains.monthly.some((m) => m.isSimulation) || gains.yearly.some((y) => y.isSimulation)) {
  throw new Error('eToro marked part of the return history as simulated.');
}
const months = gains.monthly.map((m) => [m.start.slice(0, 7), m.gain]);
const years = gains.yearly.map((y) => [Number(y.start.slice(0, 4)), y.gain]);

const portfolio = await get(`https://www.etoro.com/sapi/trade-data-real/live/public/portfolios?cid=${CID}`);
if (portfolio.AggregatedMirrors?.length) throw new Error('The account now copies someone; the page has no place for that.');

const held = new Map();
for (const p of portfolio.AggregatedPositions) {
  if (p.Direction !== 'Buy') throw new Error(`Instrument ${p.InstrumentID} is held short.`);
  const lots = await get(
    `https://www.etoro.com/sapi/trade-data-real/live/public/positions?InstrumentID=${p.InstrumentID}&cid=${CID}&format=json`,
  );
  for (const lot of lots.PublicPositions) checkBuy(lot, `Instrument ${p.InstrumentID}`);
  held.set(p.InstrumentID, { share: p.Value, gain: p.NetProfit, lots: lots.PublicPositions });
}

// Closed positions: eToro answers with the last twelve months whatever the
// start time asks for, a page at a time.
const sold = [];
const since = new Date(Date.now() - 366 * 864e5).toISOString();
for (let page = 1; ; page++) {
  const history = await get(
    `https://www.etoro.com/sapi/trade-data-real/history/public/credit/flat?CID=${CID}&ItemsPerPage=100&PageNumber=${page}&StartTime=${since}`,
  );
  const rows = history.PublicHistoryPositions ?? [];
  for (const row of rows) checkBuy(row, `Closed position ${row.PositionID}`);
  sold.push(...rows);
  if (rows.length < 100) break;
}

const ids = [...new Set([...held.keys(), ...sold.map((s) => s.InstrumentID)])];
const meta = await get(`https://api.etorostatic.com/sapi/instrumentsmetadata/V1.1/instruments?InstrumentIds=${ids.join(',')}`);
const info = new Map(meta.InstrumentDisplayDatas.map((i) => [i.InstrumentID, i]));

const holdings = ids.map((id) => {
  const i = info.get(id);
  if (!i) throw new Error(`No name from eToro for instrument ${id}.`);
  const name = NAMES[i.SymbolFull];
  if (!name) throw new Error(`Add a short name for ${i.SymbolFull} ("${i.InstrumentDisplayName}") to NAMES.`);
  const exchange = EXCHANGES[i.ExchangeID];
  if (!exchange) throw new Error(`Add eToro exchange ${i.ExchangeID} (${i.SymbolFull}) to EXCHANGES.`);
  const kind = KINDS[i.InstrumentTypeID];
  if (!kind) throw new Error(`${i.SymbolFull} is eToro instrument type ${i.InstrumentTypeID}, which the page has no word for.`);
  const now = held.get(id);
  return {
    symbol: i.SymbolFull,
    name,
    kind,
    ...exchange,
    share: now ? round(now.share, 2) : 0,
    gain: now ? round(now.gain, 2) : null,
    buys: (now?.lots ?? [])
      .map((lot) => ({ on: day(lot.OpenDateTime), price: round(lot.OpenRate, 4), gain: round(lot.NetProfit, 2) }))
      .sort((a, b) => a.on.localeCompare(b.on)),
    sold: sold
      .filter((s) => s.InstrumentID === id)
      .map((s) => ({
        on: day(s.OpenDateTime),
        price: round(s.OpenRate, 4),
        soldOn: day(s.CloseDateTime),
        soldAt: round(s.CloseRate, 4),
        gain: round(s.NetProfit, 2),
      }))
      .sort((a, b) => a.on.localeCompare(b.on)),
  };
});

const record = {
  profile: `https://www.etoro.com/people/${USER}`,
  // The author's own date, in Malaysia, rather than the machine's.
  asOf: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date()),
  opened: day(gains.monthly[0].start),
  cash: round(portfolio.CreditByUnrealizedEquity, 2),
  months,
  years,
  holdings,
};

// One month, year, purchase or sale to a line, so a refresh reads as a diff.
const json = JSON.stringify(record, null, 2).replace(/\{\n\s+([^{}[\]]*?)\n\s+\}/g, (_, body) => `{ ${body.split(/,\n\s+/).join(', ')} }`).replace(/\[\n\s+("[^"]*"|-?\d[^,\n]*),\n\s+(-?[\d.]+)\n\s+\]/g, '[$1, $2]');
writeFileSync(OUT, `${json}\n`);

const buys = holdings.reduce((n, h) => n + h.buys.length, 0);
const sales = holdings.reduce((n, h) => n + h.sold.length, 0);
console.log(`Wrote ${OUT}: ${months.length} months, ${holdings.length} holdings, ${buys} purchases held, ${sales} sold, cash ${record.cash}%, as of ${record.asOf}.`);
