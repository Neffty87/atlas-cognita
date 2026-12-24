"""Independent cross-check of stats numbers from a click log (written from the
Log review reading rules, not from src/history.js).

Usage: python -I tools/check_stats.py <log.jsonl> [--layer location|capital|city]
       [--qtype locate|name|all] [--set world|us]
(--layer: the quiz, Countries by default; --qtype: click answers, the default,
typed ones, or all of them (as the stats page shows Capitals); --set: one map
set only.)
Capitals (2026-11-27): a "place" line (Hard) belongs to its question (placed
too far is a miss, none yet is left); a line's `capital` says which capital
its question is about; mix-ups are between countries.
Prints JSON. Lines without `tz` are assumed UTC-3 (the browser test pane).
"""
import json
import os
import sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

ASSUMED_TZ_MIN = -180
MAX_TRIES = {'easy': 3, 'normal': 2, 'hard': 2}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def parse_ts(s):
    return datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)


def mode_of(d):
    m = d.get('mode')
    if d.get('v') == 1 or d.get('v') is None:
        return 'normal' if m == 'hard' else 'easy' if m in (None, 'normal', 'easy') else m
    return m or 'easy'


def answer_of(layer, target):
    """What answers a target: a capital's country (ZAF~cape-town -> ZAF)."""
    return target.split('~')[0] if layer == 'capital' and target else target


def main(path, qtype='locate', set_id=None, layer='location'):
    lines = []
    with open(path, encoding='utf8') as f:
        for raw in f:
            try:
                d = json.loads(raw)
                if not isinstance(d, dict) or 'ts' not in d:
                    continue
                parse_ts(d['ts'])
            except Exception:
                continue
            lines.append(d)

    # rule 1: drop repeats (identity)
    seen, uniq = set(), []
    for d in lines:
        if d.get('seq') is not None:
            key = ('s', d['session'], d['seq'])
        else:
            key = ('o', d['session'], d['round'], d.get('type'), d['target'],
                   d.get('attempt'), d['ts'], d.get('clicked'))
        if key in seen:
            continue
        seen.add(key)
        uniq.append(d)
    lines = uniq

    # a round removed on the end screen is left out; the latest line wins
    gone = {}
    for d in sorted((d for d in lines if d.get('type') == 'remove'), key=lambda d: (d['ts'], d.get('seq') or 0)):
        gone[(d['session'], d['round'])] = d.get('value') is not False
    lines = [d for d in lines if not gone.get((d.get('session'), d.get('round')))]

    # the stats page shows one quiz (layer) at a time, click answers (qtype
    # "locate"), typed ones ("name") or both
    def keep(d):
        return ((qtype == 'all' or d.get('qtype', 'locate') == qtype) and d.get('layer', 'location') == layer
                and (set_id is None or d.get('set', 'world') == set_id))
    answers = [d for d in lines if d.get('type', 'answer') == 'answer' and keep(d)]
    undos = [d for d in lines if d.get('type') == 'undo']
    marks = [d for d in lines if d.get('type') == 'mark']
    dropped = {(u['session'], u['of_seq']) for u in undos if u.get('of_seq') is not None}
    live = [d for d in answers if (d['session'], d.get('seq')) not in dropped]
    placing = {}
    for d in lines:
        if d.get('type') == 'place' and keep(d) and (d['session'], d.get('seq')) not in dropped:
            placing[(d['session'], d['round'], d['target'])] = d   # the latest counts

    # guess marks: latest wins per session+round+target
    guess = {}
    for m in marks:
        if m.get('mark') == 'guess':
            guess[(m['session'], m['round'], m['target'])] = bool(m.get('value'))

    asks = defaultdict(list)
    for d in live:
        asks[(d['session'], d['round'], d['target'])].append(d)

    # what each question is about: its slot, or the capital its last line names
    about = {k: ls[-1].get('capital') or k[2] for k, ls in asks.items()}
    # wrong clicks per round: place clicked wrongly -> set of targets
    wrong_for = defaultdict(lambda: defaultdict(set))
    for k, ls in asks.items():
        for d in ls:
            if d.get('clicked') is not None and not d.get('correct'):
                wrong_for[(k[0], k[1])][d['clicked']].add(about[k])

    results = Counter()
    first = 0
    mode_asks, mode_first = Counter(), Counter()
    per_day = Counter()
    ask_list = []
    for (s, r, t), ls in asks.items():
        last = ls[-1]
        mode = mode_of(last)
        mx = last.get('tries') or MAX_TRIES.get(mode, 3)
        # "I don't know": nothing clicked and nothing typed (a typed word that
        # names no place is a wrong answer; so is a place step's `at`)
        if last.get('clicked') is None and 'typed' not in last and 'at' not in last:
            res = 'idk'
        elif last.get('correct'):
            res = 'guess' if guess.get((s, r, t)) else str(last['attempt'])
        elif last['attempt'] >= mx:
            res = 'miss'
        else:
            res = 'left'
        # capitals Hard: the name, then the place
        if layer == 'capital' and mode == 'hard' and last.get('qtype') == 'name' and res in ('1', '2', '3'):
            pl = placing.get((s, r, t))
            res = 'left' if pl is None else res if pl.get('correct') else 'miss'
        t = about[(s, r, t)]
        mix = bool(wrong_for[(s, r)].get(answer_of(layer, t), set()) - {t})
        ft = res == '1' and not mix
        results[res] += 1
        first += ft
        mode_asks[mode] += 1
        mode_first[mode] += ft
        tz = last.get('tz')
        tzm = tz if tz is not None else ASSUMED_TZ_MIN
        day = (parse_ts(last['ts']) + timedelta(minutes=tzm)).strftime('%Y-%m-%d')
        per_day[day] += 1
        ask_list.append((s, r, t, res, mix))

    # rounds
    places = json.load(open(os.path.join(ROOT, 'data/sets/world/places.json'), encoding='utf8'))
    scopes = {sc['id']: sc for sc in places['scopes']}

    def askable(scope_id):
        sc = scopes.get(scope_id)
        if not sc:
            return None
        regs = sc['regions']
        return sum(1 for p in places['places']
                   if p.get('askable') and (regs is None or p['region'] in regs))

    rounds = defaultdict(list)
    for d in answers + list(placing.values()):
        rounds[(d['session'], d['round'])].append(d)
    live_by_round = defaultdict(list)
    for d in live:
        live_by_round[(d['session'], d['round'])].append(d)
    replay_rounds = 0
    play_ms = 0
    play_ms_alt = 0
    for k, ls in rounds.items():
        if any(d.get('replay') is True for d in ls):
            replay_rounds += 1
        elif not any('tz' in d for d in ls):
            lefts = [d['left'] for d in ls if d.get('left') is not None]
            n = askable(ls[0]['scope'])
            if lefts and n is not None and max(lefts) < n:
                replay_rounds += 1
        rm = [d['round_ms'] for d in ls if d.get('round_ms') is not None]
        if rm:
            play_ms += max(rm)
            play_ms_alt += max(rm)
        else:
            play_ms += sum(min(d.get('ms') or 0, 60000) for d in live_by_round.get(k, []) + [d for d in ls if d.get('type') == 'place'])
            play_ms_alt += sum(min(d.get('ms') or 0, 60000) for d in ls)

    # streak
    days = sorted(per_day)
    best = cur = 0
    prev = None
    for ds in days:
        dt = datetime.strptime(ds, '%Y-%m-%d').date()
        cur = cur + 1 if prev and (dt - prev).days == 1 else 1
        best = max(best, cur)
        prev = dt

    # mix-up pairs (both ways round)
    # once per question, like the page (a place clicked twice counts once)
    pairs = Counter()
    for k, ls in asks.items():
        for c in {d['clicked'] for d in ls if d.get('clicked') is not None and not d.get('correct')}:
            pairs[tuple(sorted((answer_of(layer, about[k]), c)))] += 1
    top = sorted(pairs.items(), key=lambda kv: (-kv[1], kv[0]))[:5]

    out = {
        'note': 'lines without tz assumed UTC%+d min' % ASSUMED_TZ_MIN,
        'layer': layer, 'qtype': qtype, 'set': set_id or 'any',
        'asks': len(ask_list),
        'first_tries': first,
        'results': dict(sorted(results.items())),
        'rounds': len(rounds),
        'replay_rounds': replay_rounds,
        'asks_per_day': dict(sorted(per_day.items())),
        'days_played': len(days),
        'longest_streak_days': best,
        'first_try_rate_by_mode': {m: [mode_asks[m], mode_first[m],
                                       round(mode_first[m] / mode_asks[m], 4)] for m in sorted(mode_asks)},
        'top_mixups': [[a, b, n] for (a, b), n in top],
        'play_minutes': round(play_ms / 60000, 3),
        'play_minutes_if_undone_lines_counted': round(play_ms_alt / 60000, 3),
    }
    print(json.dumps(out, indent=1))


if __name__ == '__main__':
    args = sys.argv[1:]
    opt = lambda name, default: args[args.index(name) + 1] if name in args else default
    main(args[0], qtype=opt('--qtype', 'locate'), set_id=opt('--set', None), layer=opt('--layer', 'location'))
