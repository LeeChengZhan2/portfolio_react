"""
Refreshes src/data/moomoo.json, the Moomoo half of About › Investing on
/preview, from the author's Moomoo SG account. Run it by hand, and only when
the author asks, with moomoo OpenD open and logged in on 127.0.0.1:11111:

    ~/.venvs/moomoo/Scripts/python scripts/fetch-moomoo.py

The SDK (moomoo-api on PyPI, imported as moomoo) is installed in that venv,
outside the repo; keep its version in step with OpenD's. Nothing in the build
or on the page talks to Moomoo: the page reads the file this writes.

READ ONLY. It asks OpenD for the account list, the positions, the account's
funds, its past trades and its cash flows, and for nothing else. It never
unlocks trading and never places, changes or cancels an order. If OpenD
answers that a query needs unlocking or the API questionnaire, the run stops
with OpenD's own message. Daily closing prices come from Yahoo Finance, asked
by ticker and nothing else: Moomoo's own need quote rights this account does
not have.

WHERE THINGS GO
  - The whole answers (quantities, prices paid, market values, cash, deposits
    and account numbers) go to ~/Downloads/moomoo/<date>.json, outside the
    repo, and nowhere else. The cash flows in it save the next run from asking
    for them again: OpenD gives them a day at a time, so a first run with no
    such file takes a quarter of an hour.
  - The repo gets the date; each holding's name, ticker, share (%) and return
    (%); the day and the return (%) of each purchase and each sale, and which
    purchases have been sold since; and the account's return (%) each year. No
    amount of money, quantity, price, cash or account number.

WHAT THE FIGURES MEAN
  - Share: the holding's market value over all the holdings' market value,
    both in SGD at Moomoo's own rates, read off the account's market value
    asked for in each currency. Cash is left out, so the shares add up to 100
    and say nothing about it.
  - A holding's return: today's price against the average price paid for the
    shares still held (Moomoo's "average cost"), in the stock's own currency.
  - A purchase's: to today's price, or where all of it has been sold since, to
    the price it was sold at. Moomoo pools a holding's shares rather than tying
    a sale to a purchase, so a sale's is against the average paid until then.
    An order filled in parts is one purchase, and a price from before a share
    split is put on today's shares.
  - A year's: time-weighted, as eToro's are, in USD, for the whole account,
    cash included. Each day's value is set against the day before's plus what
    came in from outside, and the days compound, so a deposit moves nothing.
    Dividends and their tax count when they are paid. Moomoo's cash flows
    leave its fees out; what the trades and the flows come to, less the cash
    there is, is the fees, spread evenly over the orders.

IT STOPS RATHER THAN GUESS: when the trades do not add up to what is held; when
an average cost, the holdings' total or the account's value it works out is off
Moomoo's own, or Moomoo's rates are off the market's; when what is left over is
more than fees explain (a deposit made today may not be in the cash flows yet:
try tomorrow); and at a kind of cash flow or a holding it has not met.

    … scripts/fetch-moomoo.py --from <saved file> [--to <file>]

works the file out again from a saved answer, asking nobody anything.
"""

import argparse
import json
import math
import sys
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src" / "data" / "moomoo.json"
DUMP_DIR = Path.home() / "Downloads" / "moomoo"

HOST, PORT = "127.0.0.1", 11111
# Before the account's first deposit and its first trade.
OPENED = date(2024, 10, 1)

# How far the figures worked out here may be from Moomoo's own.
OFF_COST = 0.001
OFF_TOTAL = 0.002
OFF_VALUE = 0.002
OFF_RATE = 0.01
# The most fees can come to: so much an order, in USD, and of what was traded.
FEE_ORDER, FEE_TRADED = 5, 0.005

# Where a holding trades, by the start of Moomoo's code: its money, and the
# field of the account's funds that holds its cash.
MONEY = {"US": "USD", "HK": "HKD", "SG": "SGD"}
CASH = {"USD": "us_cash", "HKD": "hk_cash", "SGD": "sg_cash"}

# What the page calls each holding, by Moomoo's code, sold ones too. Where
# eToro holds the same company, the name is the one fetch-etoro.mjs gives it.
# A holding still held also needs a sector, in SECTOR_OF in
# src/preview/journey/investing/moomoo.ts.
NAMES = {
    "HK.09988": "Alibaba",
    "SG.U11": "UOB",
    "US.ADDYY": "Adidas",
    "US.AMD": "AMD",
    "US.ASML": "ASML",
    "US.EL": "Estée Lauder",
    "US.FUTU": "Futu",
    "US.GOOG": "Alphabet",
    "US.INTU": "Intuit",
    "US.LVMUY": "LVMH",
    "US.MCD": "McDonald’s",
    "US.MSFT": "Microsoft",
    "US.NFLX": "Netflix",
    "US.NKE": "Nike",
    "US.NVDA": "Nvidia",
    "US.PFE": "Pfizer",
    "US.QCOM": "Qualcomm",
    "US.TLT": "US Treasury bond fund",
    "US.TTWO": "Take-Two",
    "US.UNH": "UnitedHealth",
}

# Shares Moomoo gave, and the day. They are in neither its trades nor its cash
# flows: whatever is held beyond the trades came as the gift, worth that day's
# close, which is also what Moomoo's average cost counts it at.
GIVEN = {"US.NVDA": "2024-12-20"}

# The kinds of cash flow that are money from outside, which is no return: the
# bank's, and a voucher from Moomoo. "Others" without a remark is neither: it
# is a trade being settled.
OUTSIDE = {"Others", "Coupon"}
# The kinds the account itself makes, which are.
OWN_FLOWS = {
    "ADR Dividend Fee",
    "Cash Adjustment",
    "Cash Dividend",
    "Currency Exchange",
    "Dividend",
    "Dividend Tax",
    "Foreign Tax Withholding",
    "GST",
    "NRA Withholding Tax",
}


def stop(message):
    sys.exit(f"Stopped: {message}")


def money_of(code):
    return MONEY[code[:2]]


def days(first, last):
    while first <= last:
        yield first
        first += timedelta(1)


# ---------------------------------------------------------------------------
# Asking
# ---------------------------------------------------------------------------


def plain(value):
    """A value JSON can hold: numpy numbers as Python ones, NaN as null."""
    if hasattr(value, "item"):
        value = value.item()
    if isinstance(value, float) and math.isnan(value):
        return None
    if isinstance(value, (list, tuple)):
        return [plain(v) for v in value]
    return value


def records(frame):
    return [{k: plain(v) for k, v in row.items()} for row in frame.to_dict("records")]


def saved_flows():
    """The cash flows the last run saved, and the day they run to."""
    flows, to = [], None
    for file in DUMP_DIR.glob("*.json"):
        saved = json.loads(file.read_text(encoding="utf-8"))
        if isinstance(saved, dict) and saved.get("flowsTo") and (to is None or saved["flowsTo"] > to):
            flows, to = saved["flows"], saved["flowsTo"]
    return flows, to


def ask_moomoo(as_of):
    """Everything asked of OpenD, as it answers."""
    from moomoo import RET_OK, OpenSecTradeContext, SecurityFirm, TrdEnv, TrdMarket

    def ask(what, query, tries=1, **args):
        for left in reversed(range(tries)):
            ret, data = query(**args)
            if ret == RET_OK:
                return data
            if left:
                time.sleep(12)
        stop(f"OpenD refused the {what} query: {data}")

    ctx = OpenSecTradeContext(
        filter_trdmarket=TrdMarket.NONE, host=HOST, port=PORT, security_firm=SecurityFirm.FUTUSG
    )
    try:
        accounts = ask("account list", ctx.get_acc_list)
        real = accounts[(accounts["trd_env"] == TrdEnv.REAL) & (accounts["acc_status"] == "ACTIVE")]
        if len(real) != 1:
            stop(
                f"OpenD shows {len(real)} active real Moomoo SG accounts; decide which the page shows first."
            )
        mine = {"trd_env": TrdEnv.REAL, "acc_id": int(real.iloc[0]["acc_id"])}

        positions = records(
            ask(
                "positions",
                ctx.position_list_query,
                position_market=TrdMarket.NONE,
                refresh_cache=True,
                **mine,
            )
        )
        funds = {
            c: records(ask(f"funds in {c}", ctx.accinfo_query, refresh_cache=True, currency=c, **mine))[0]
            for c in CASH
        }

        # Half a year at a time, inside OpenD's limit of ten asks in 30 seconds.
        deals, start = [], OPENED
        while start <= as_of:
            end = min(start + timedelta(181), as_of)
            span = {"start": f"{start} 00:00:00", "end": f"{end} 23:59:59"}
            deals += records(
                ask("past trades", ctx.history_deal_list_query, deal_market=TrdMarket.NONE, **span, **mine)
            )
            start = end + timedelta(1)
            time.sleep(3.2)

        # A day at a time, inside its limit of twenty. The last week is asked
        # for again: a flow can be entered some days after its own.
        flows, to = saved_flows()
        start = date.fromisoformat(to) - timedelta(7) if to else OPENED
        wanted = [d for d in days(start, as_of) if d.weekday() < 5]
        flows = [f for f in flows if f["clearing_date"] < start.isoformat()]
        print(f"Cash flows: asking for {len(wanted)} days, about {math.ceil(len(wanted) * 1.8 / 60)} min.")
        for day in wanted:
            flows += records(
                ask("cash flow", ctx.get_acc_cash_flow, tries=3, clearing_date=day.isoformat(), **mine)
            )
            time.sleep(1.55)
    finally:
        ctx.close()
    return {
        "accounts": records(accounts),
        "positions": positions,
        "funds": funds,
        "deals": deals,
        "flows": flows,
        "flowsTo": as_of.isoformat(),
    }


def ask_yahoo(code, as_of):
    """A ticker's daily closes, on today's shares, and its splits."""
    market, ticker = code.split(".", 1) if "." in code else ("", code)
    name = {
        "US": ticker.replace(".", "-"),
        "HK": f"{int(ticker):04d}.HK" if market == "HK" else "",
        "SG": f"{ticker}.SI",
    }.get(market, f"{ticker}=X")
    at = lambda day: int(datetime(day.year, day.month, day.day, tzinfo=timezone.utc).timestamp())
    query = urllib.parse.urlencode(
        {"period1": at(OPENED), "period2": at(as_of + timedelta(2)), "interval": "1d", "events": "split"}
    )
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(name)}?{query}"
    ask = urllib.request.Request(
        url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Accept": "application/json"}
    )
    try:
        with urllib.request.urlopen(ask, timeout=30) as answer:
            chart = json.load(answer)["chart"]["result"][0]
    except OSError as error:
        stop(f"Yahoo Finance gave no prices for {name}: {error}")
    zone = ZoneInfo(chart["meta"]["exchangeTimezoneName"])
    on = lambda stamp: datetime.fromtimestamp(stamp, zone).date().isoformat()
    closes = {
        on(s): c
        for s, c in zip(chart["timestamp"], chart["indicators"]["quote"][0]["close"], strict=True)
        if c is not None
    }
    splits = {
        on(s["date"]): s["numerator"] / s["denominator"]
        for s in chart.get("events", {}).get("splits", {}).values()
    }
    time.sleep(0.5)
    return {"closes": closes, "splits": splits}


# ---------------------------------------------------------------------------
# Working out
# ---------------------------------------------------------------------------


def close(raw, code, day):
    """The last closing price there was on a day."""
    closes = raw["prices"][code]["closes"]
    return closes[max(d for d in closes if d <= day)]


def pct(ratio):
    return round((ratio - 1) * 100, 2)


def purchases(trades, price=None):
    """Each purchase's day and return: to a price, or to what it was sold at and marked so."""
    rows = []
    for i, t in enumerate(trades):
        if t["buy"] and not t["given"]:
            sold = [s for s in trades[i:] if not s["buy"]]
            end = price or sum(s["price"] * s["qty"] for s in sold) / sum(s["qty"] for s in sold)
            rows.append([t["on"], pct(end / t["price"]), *([] if price else [True])])
    return rows


def worked_out(raw, as_of):
    """The public record: dates and percentages, nothing else."""
    today = as_of.isoformat()
    held = {}
    # Rows a sale today has emptied still come back, at zero shares.
    for r in raw["positions"]:
        if not (r["qty"] or 0) > 0:
            continue
        if r["position_side"] != "LONG":
            stop(f"{r['code']} is held {r['position_side']}; the page draws only shares bought outright.")
        if not r["cost_price_valid"] or not r["average_cost"]:
            stop(f"Moomoo gives no average cost for {r['code']}.")
        held[r["code"]] = r
    if not held:
        stop("the account holds nothing.")

    # One row an order, on today's shares.
    orders = defaultdict(list)
    for d in raw["deals"]:
        if d["create_time"][:10] <= today:
            orders[d["order_id"]].append(d)
    trades = []
    for fills in orders.values():
        code, when = fills[0]["code"], min(f["create_time"] for f in fills)
        split = math.prod(n for day, n in raw["prices"][code]["splits"].items() if when[:10] < day)
        qty = sum(f["qty"] for f in fills)
        paid = sum(f["qty"] * f["price"] for f in fills) / qty
        trades.append(
            {
                "code": code,
                "at": when,
                "on": when[:10],
                "buy": fills[0]["trd_side"] == "BUY",
                "given": False,
                "qty": qty * split,
                "price": paid / split,
            }
        )

    moved = lambda code: sum(t["qty"] if t["buy"] else -t["qty"] for t in trades if t["code"] == code)
    for code, day in GIVEN.items():
        came = (held[code]["qty"] if code in held else 0) - moved(code)
        if day <= today and came > 1e-6:
            trades.append(
                {
                    "code": code,
                    "at": day,
                    "on": day,
                    "buy": True,
                    "given": True,
                    "qty": came,
                    "price": close(raw, code, day),
                }
            )
    trades.sort(key=lambda t: t["at"])

    codes = sorted({t["code"] for t in trades} | set(held))
    unnamed = [c for c in codes if c not in NAMES]
    if unnamed:
        called = {d["code"]: d["stock_name"] for d in raw["deals"]}
        stop(
            "add a short name for each of these to NAMES:\n"
            + "\n".join(f'    "{c}": "",  # {called.get(c, "")}' for c in unnamed)
        )

    # ---- Each holding, its purchases and its sales
    history, off = {}, []
    for code in codes:
        now, qty, average, buys, sales = held.get(code), 0.0, 0.0, [], []
        # The trades since none of it was held, which is when a sale ends them.
        since = []
        for t in (t for t in trades if t["code"] == code):
            since.append(t)
            if t["buy"]:
                average = (average * qty + t["price"] * t["qty"]) / (qty + t["qty"])
                qty += t["qty"]
            else:
                sales.append([t["on"], pct(t["price"] / average)])
                qty -= t["qty"]
            if abs(qty) < 1e-6:
                buys += purchases(since)
                qty, average, since = 0.0, 0.0, []
        if abs(qty - (now["qty"] if now else 0)) > 1e-6 * max(1, qty):
            off.append(code)
            continue
        if now:
            buys += purchases(since, now["nominal_price"])
            gap = average / now["average_cost"] - 1
            if abs(gap) > OFF_COST:
                stop(f"{code}: the average cost worked out from the trades is {gap:+.2%} off Moomoo's.")
        history[code] = (buys, sales)
    if off:
        stop(
            f"the past trades do not add up to what is held of {', '.join(off)}. "
            "If Moomoo gave some, add it to GIVEN; if one traded just now, run this again later."
        )

    # ---- What is held now, at Moomoo's rates
    totals = {c: raw["funds"][c]["market_val"] for c in CASH}
    if not all(totals.values()):
        stop("OpenD gave no market value in one of the account's currencies.")
    for money in set(CASH) - {"USD"}:
        gap = totals[money] / totals["USD"] / close(raw, money, today) - 1
        if abs(gap) > OFF_RATE:
            stop(f"Moomoo's rate for {money} is {gap:+.1%} off the market's; check how it converts.")
    value = {c: r["market_val"] * totals["SGD"] / totals[r["currency"]] for c, r in held.items()}
    cost = {c: r["average_cost"] * r["qty"] * totals["SGD"] / totals[r["currency"]] for c, r in held.items()}
    gap = sum(value.values()) / totals["SGD"] - 1
    if abs(gap) > OFF_TOTAL:
        stop(
            f"the holdings come to {gap:+.2%} off Moomoo's own total. "
            "If a market is open, run this again once it has closed."
        )

    row = lambda code, share, gain: {
        "ticker": code,
        "name": NAMES[code],
        "share": share,
        "gain": gain,
        "buys": history[code][0],
        "sales": history[code][1],
    }
    rows = [
        row(c, round(value[c] / sum(value.values()) * 100, 2), pct(r["nominal_price"] / r["average_cost"]))
        for c, r in held.items()
    ]
    rows.sort(key=lambda r: -r["share"])
    rows += [row(c, 0, None) for c in codes if c not in held]

    return {
        "asOf": today,
        "started": min(t["on"] for t in trades if not t["given"]),
        "gain": pct(sum(value.values()) / sum(cost.values())),
        "years": years(raw, held, trades, as_of),
        "holdings": rows,
    }


def years(raw, held, trades, as_of):
    """The whole account's time-weighted return each year, in USD."""
    today = as_of.isoformat()
    flows = [f for f in raw["flows"] if f["clearing_date"] <= today]
    new = {f["cashflow_type"] for f in flows} - OWN_FLOWS - OUTSIDE
    if new:
        stop(
            f"a kind of cash flow not met before: {', '.join(sorted(new))}. "
            "If the account makes it, add it to OWN_FLOWS; if it is money in or out, to OUTSIDE."
        )
    # On the last day a holding is worth what Moomoo says it is.
    price = lambda code, day: (
        held[code]["nominal_price"] if day == today and code in held else close(raw, code, day)
    )
    usd = lambda money, day: 1.0 if money == "USD" else 1 / close(raw, money, day)

    # A trade's money is read off the trade: Moomoo's cash counts it at once,
    # and its cash flows a day or so later. Where both are in, they must agree.
    paid, settled = defaultdict(float), defaultdict(float)
    for t in trades:
        t["paid"] = 0.0 if t["given"] else t["qty"] * t["price"] * (1 if t["buy"] else -1)
        paid[t["on"], money_of(t["code"])] += t["paid"]
    for f in flows:
        if f["cashflow_type"] == "Others" and not f["cashflow_remark"]:
            settled[f["clearing_date"], f["currency"]] -= f["cashflow_amount"]
    odd = sorted({on for (on, money), sum_ in settled.items() if abs(sum_ - paid[on, money]) > 0.05})
    if odd:
        stop(f"the cash flows do not match the trades of {', '.join(odd)}.")
    flows = [f for f in flows if f["cashflow_type"] != "Others" or f["cashflow_remark"]]

    fee = {}
    for money, field in CASH.items():
        mine = [t for t in trades if money_of(t["code"]) == money and not t["given"]]
        left = (
            sum(f["cashflow_amount"] for f in flows if f["currency"] == money)
            - sum(t["paid"] for t in mine)
            - raw["funds"][money][field]
        )
        most = FEE_ORDER * len(mine) + FEE_TRADED * sum(abs(t["paid"]) for t in mine) * usd(money, today)
        if not -0.01 <= left * usd(money, today) <= most + 0.01:
            stop(
                f"the trades and cash flows in {money} do not come to the cash there is, "
                "by more than fees explain. If money moved today, run this again tomorrow."
            )
        fee[money] = left / len(mine) if mine else 0.0

    flowed, traded = defaultdict(list), defaultdict(list)
    for f in flows:
        flowed[f["clearing_date"]].append(f)
    for t in trades:
        traded[t["on"]].append(t)

    cash, shares, grown, before = defaultdict(float), defaultdict(float), {}, 0.0
    for day in days(date.fromisoformat(min([*flowed, *traded])), as_of):
        k, came = day.isoformat(), 0.0
        for f in flowed[k]:
            cash[f["currency"]] += f["cashflow_amount"]
            if f["cashflow_type"] in OUTSIDE:
                came += f["cashflow_amount"] * usd(f["currency"], k)
        for t in traded[k]:
            shares[t["code"]] += t["qty"] if t["buy"] else -t["qty"]
            if t["given"]:
                came += t["qty"] * t["price"] * usd(money_of(t["code"]), k)
            else:
                cash[money_of(t["code"])] -= t["paid"] + fee[money_of(t["code"])]
        worth = sum(c * usd(m, k) for m, c in cash.items()) + sum(
            n * price(c, k) * usd(money_of(c), k) for c, n in shares.items() if abs(n) > 1e-9
        )
        if before + came > 0:
            grown[day.year] = grown.get(day.year, 1.0) * worth / (before + came)
        before = worth
    # Money on its way, which Moomoo's total also counts, is left until it lands.
    gap = before / (raw["funds"]["USD"]["cash"] + raw["funds"]["USD"]["market_val"]) - 1
    if abs(gap) > OFF_VALUE:
        stop(f"the account worked out day by day ends {gap:+.2%} off Moomoo's own value.")
    print(f"The account worked out day by day ends {gap:+.3%} off Moomoo's own value.")
    return [[year, round((growth - 1) * 100, 2)] for year, growth in grown.items()]


# ---------------------------------------------------------------------------


def write(record, out):
    """One holding to a line, so a refresh reads as a diff."""
    text = lambda value: json.dumps(value, ensure_ascii=False)
    head = [f'  "{k}": {text(record[k])}' for k in ("asOf", "started", "gain", "years")]
    rows = ",\n".join(f"    {text(h)}" for h in record["holdings"])
    body = ",\n".join([*head, f'  "holdings": [\n{rows}\n  ]'])
    out.write_text(f"{{\n{body}\n}}\n", encoding="utf-8", newline="\n")
    sold = sum(h["gain"] is None for h in record["holdings"])
    buys, sales = (sum(len(h[k]) for h in record["holdings"]) for k in ("buys", "sales"))
    print(
        f"Wrote {out}, as of {record['asOf']}: {len(record['holdings']) - sold} holdings, "
        f"{sold} more all sold, {buys} purchases and {sales} sales."
    )
    print("By year: " + ", ".join(f"{year} {gain:+.1f}%" for year, gain in record["years"]) + ".")


def main():
    options = argparse.ArgumentParser(
        description="Refreshes src/data/moomoo.json from the author's Moomoo SG account, read only."
    )
    options.add_argument(
        "--from", dest="saved", type=Path, help="a saved answer to work from, asking nobody anything"
    )
    options.add_argument(
        "--to", type=Path, default=OUT, help="where to write instead of src/data/moomoo.json"
    )
    chosen = options.parse_args()

    if chosen.saved:
        raw = json.loads(chosen.saved.read_text(encoding="utf-8"))
        as_of = datetime.fromisoformat(raw["fetched"]).date()
    else:
        if ROOT == DUMP_DIR or ROOT in DUMP_DIR.parents:
            stop(f"{DUMP_DIR} is inside the repo; the whole answers must stay out of it.")
        now = datetime.now().astimezone()
        as_of = now.date()
        raw = {"fetched": now.isoformat(timespec="seconds"), **ask_moomoo(as_of)}
        tickers = sorted({d["code"] for d in raw["deals"]} | {r["code"] for r in raw["positions"]})
        raw["prices"] = {c: ask_yahoo(c, as_of) for c in [*tickers, *(m for m in CASH if m != "USD")]}
        DUMP_DIR.mkdir(parents=True, exist_ok=True)
        dump = DUMP_DIR / f"{as_of}.json"
        dump.write_text(json.dumps(raw, indent=1, ensure_ascii=False), encoding="utf-8")
        print(f"Saved the whole answers to {dump}, outside the repo.")
    write(worked_out(raw, as_of), chosen.to)


if __name__ == "__main__":
    main()
