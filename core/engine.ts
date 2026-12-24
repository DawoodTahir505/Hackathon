export type Coord = [number, number]
export type Stop = {
  id: string
  name: string
  ur: string
  p: Coord | null
  approx: boolean
  area?: boolean
  aliases?: string[]
  base?: string
  landmark?: string
}
export type Fare = [number, number] | null
export type Route = {
  id: string
  code: string
  cat: string
  status: string
  stops: string[]
  m: number[]
  gaps: number[]
  checked: string
  hours: string
  sources: string[]
  confidence: string
  labels?: string[]
  base?: string
  rule: {
    type: string
    slabs?: { up_to_km: number | null; fare: number }[]
    min?: number
    max?: number
    as_of?: string
    source_url?: string
  }
}
export type Network = { source?: string; revision: string; stops: Stop[]; routes: Route[] }
export type Leg = { route: string; i: number; j: number; walk: number; distance: number; fare: Fare }
export type Trip = {
  legs: Leg[]
  fare: Fare
  walk: number
  endWalk: number
  ride: number
  minutes: number | null
}
export type Preferences = { budget: number; walk: number; pink: boolean; local: boolean }
export const defaults: Preferences = { budget: 0, walk: 1000, pink: false, local: false }
export const names: Record<string, string> = {
  red: "People’s Bus",
  green: "Green Line",
  orange: "Orange Line",
  pink: "Pink Bus",
  ev: "Electric Bus",
  double: "Double Decker",
  minibus: "Minibus",
  coach: "Coach",
  chinchi: "Qingqi",
  named: "Named fleet",
  other: "Other bus",
  brt: "BRT",
}
export const colors: Record<string, string> = {
  red: "#e0454c",
  green: "#00945e",
  orange: "#f58a18",
  pink: "#dc408c",
  ev: "#296fe8",
  double: "#843ecc",
  minibus: "#007f87",
  coach: "#555db0",
  chinchi: "#aa6504",
  named: "#9e5732",
  other: "#7051b8",
  brt: "#00945e",
}
export function code(r: Route) {
  return r.cat === "green" || r.cat === "orange"
    ? names[r.cat]
    : r.cat === "pink"
      ? "Pink " + r.code
      : r.code
}
export function fare(r: Route, meters: number): Fare {
  const f = r.rule
  if (["range", "choice", "flat"].includes(f.type) && f.min && f.max) return [f.min, f.max]
  const s = f.slabs?.find((t) => t.up_to_km == null || meters <= 1000 * t.up_to_km)
  return s?.fare ? [s.fare, s.fare] : null
}
export function prices(r: Route): Fare {
  const a = fare(r, 1),
    b = fare(r, r.m[r.m.length - 1])
  return a && b
    ? [a[0], r.m.some((v, i) => i > 0 && r.m[i - 1] === v) ? (r.rule.slabs?.at(-1)?.fare ?? b[1]) : b[1]]
    : null
}
export function money(f: Fare, ur = false) {
  return f
    ? (ur ? "روپے \u2066" : "Rs ") + f[0] + (f[1] !== f[0] ? "–" + f[1] : "") + (ur ? "\u2069" : "")
    : ur
      ? "کرایہ نامعلوم"
      : "Fare unknown"
}
export function dist(a: Coord, b: Coord) {
  const x = (a[0] - b[0]) * 111195,
    y = (a[1] - b[1]) * 100870
  return Math.round(Math.sqrt(x * x + y * y) * 1.25)
}
export function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/[ً-ٟ]/g, "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[^a-z0-9\u0600-\u06FF]/gu, "")
    .replace(/chow?rangi|chorangi|chourangi|chawrangi/g, "chorangi")
    .replace(/sadd?ar/g, "sadar")
    .replace(/numaish|namayesh|numayesh|numaesh|namaish/g, "numaish")
    .replace(/jauhar|johar/g, "johar")
    .replace(/shahrae?/g, "shahra")
    .replace(/more$/, "mor")
    .replace(/qayyum|qayum/g, "qayum")
}
const aliases: Record<string, string> = {
  nipa: "nipa chowrangi نیپا",
  "ned-university": "ned uet ned university این ای ڈی",
  "cbm-university": "iobm cbm institute of business management",
  "karachi-university": "ku university of karachi uok جامعہ کراچی",
  sadar: "saddar صدر",
  "gulshan-chowrangi": "gulshan iqbal gulshan e iqbal گلشن اقبال",
  "malir-halt": "malir halt ملیر ہالٹ",
  tower: "merewether tower ٹاور",
  "lucky-star-saddar": "saddar sadar صدر",
  numaish: "numaish chowrangi mazar e quaid نمائش",
  "numaish-2": "numaish chowrangi نمائش",
  karsaz: "کارساز",
  "korangi-crossing": "korangi crossing کورنگی کراسنگ",
  "dolmen-mall-clifton": "clifton dolmen mall sea view کلفٹن",
  "nagan-chowrangi": "ناگن چورنگی",
  "teen-talwar": "3 talwar تین تلوار",
  "drigh-road-station": "drig road railway station ڈرگ روڈ",
  "johar-mor": "johar mor gulistan e johar جوہر موڑ",
  keamari: "kemari kiamari کیماڑی",
  "sohrab-goth": "سہراب گوٹھ",
  "safoora-chowrangi": "safora صفورا",
  "power-house-chowrangi": "north karachi نارتھ کراچی",
  "model-colony": "ماڈل کالونی",
  "abdullah-chowk-surjani-town": "surjani town سرجانی ٹاؤن",
}
// Automatically accept unambiguous results. A broad prefix can refer to different areas of Karachi.
export function resolvePlace(input: string, choices: Stop[]): Stop | undefined {
  const key = normalize(input)
  if (!key || !choices.length) return undefined
  const exact = choices.filter((s) =>
    [s.name, s.ur, ...(s.aliases || [])].some((v) => v && normalize(v) === key),
  )
  const stops = exact.filter((s) => !s.landmark)
  if (stops.length === 1) return stops[0]
  if (exact.length) return exact.length === 1 ? exact[0] : undefined
  if (choices.length === 1) return choices[0]
  const starts = choices.filter(
    (s) => !s.landmark && [s.name, s.ur].some((v) => v && normalize(v).startsWith(key)),
  )
  if (starts.length > 1) return undefined
  if (starts.length === 1 && starts[0] === choices[0]) return starts[0]
  const stopHits = choices.filter((s) => !s.landmark)
  if (stopHits.length === 1 && choices[0] === stopHits[0]) return stopHits[0]
  return undefined
}
export function parseQuery(query: string) {
  const q = query
    .trim()
    .replace(/\s+/g, " ")
    .replace(
      /^(?:(?:please|mujh?e|mujh?ay|mujhey|mje|mujhy|i (?:want|need) to (?:go|travel)|from|میں|مجھے)\s+)+/i,
      "",
    )
    .replace(/[.?!۔؟ ]+$/u, "")
    .replace(/\s+please$/i, "")
    .replace(/^(?:main|mein)\s+(?=.+\schaht[ai]\s+(?:hu|hun|hoon)$)/i, "")
    .replace(/\s+(?:jaa?na|jnaa?|janna)(?:\s+(?:hai|ha|he|haii|h|hy|chaht[ai] (?:hu|hun|hoon)))?$/i, "")
    .replace(/\s+(?:جانا ہے|جانا ھے|جانا|تک جانا ہے|جاتی ہے)$/u, "")
    .replace(/\s+(?:tak|tk|تک)$/i, "")
    .trim()
  const parts = q.split(/\s+(?:to|se|say|sey|sy|سے)\s+|\s*(?:->|→|➡️?)\s*/i)
  return parts.length === 2 && parts.every((v) => v.trim())
    ? { from: parts[0].trim(), to: parts[1].trim() }
    : null
}
export function point(value: unknown, stops: Record<string, Stop>): Stop | null {
  if (typeof value !== "string") return null
  if (Object.hasOwn(stops, value)) return stops[value]
  if (!/^@\d{2}\.\d{1,6},\d{2}\.\d{1,6}$/.test(value)) return null
  const p = value.slice(1).split(",").map(Number) as Coord
  return p[0] >= 24.6 && p[0] <= 25.55 && p[1] >= 66.55 && p[1] <= 67.85
    ? {
        id: value,
        name: "Map pin · " + p.map((n) => n.toFixed(4)).join(", "),
        ur: "نقشے پر مقام",
        p,
        approx: false,
      }
    : null
}
export function network(n: Network) {
  const guide = n.source === "rastayaar"
  const incomplete = new Map(
    n.routes.map((r) => [
      r.id,
      r.m.map((v, i) => (i && r.m[i - 1] === v ? i : -1)).filter((i) => i >= 0),
    ]),
  )
  const stops = Object.fromEntries(n.stops.map((s) => [s.id, s])) as Record<string, Stop>
  const routes = Object.fromEntries(n.routes.map((r) => [r.id, r])) as Record<string, Route>
  const serves: Record<string, Route[]> = {}
  for (const r of n.routes) for (const id of new Set(r.stops)) (serves[id] ??= []).push(r)
  const entries = n.stops.map((s) => ({
    s,
    key: normalize(s.name),
    words: [
      s.name,
      s.ur || "",
      aliases[s.base || s.id] || "",
      aliases[s.id.replace(/^ry-/, "")] || "",
      ...(s.aliases || []),
    ].map(normalize),
    active: serves[s.id]?.some((r) => r.status === "operational"),
  }))
  function search(query: string, limit = 8, browse = false) {
    const q = normalize(query)
    if (!q) return []
    const hits: { score: number; s: Stop }[] = []
    for (const { s, key, words, active } of entries) {
      if (!browse && !s.p && !guide) continue
      const score =
        key === q || (guide && words.some((w) => w === q))
          ? 0
          : words.some((w) => w.startsWith(q))
            ? 2
            : words.some((w) => w.includes(q))
              ? 4
              : 100
      if (score < 100)
        hits.push({ s, score: score + (active ? 0 : guide ? 0.5 : s.area ? 2 : 3) + key.length / 100 })
    }
    return hits
      .sort((a, b) => a.score - b.score)
      .slice(0, limit)
      .map((v) => v.s)
  }
  type Board = { r: Route; i: number }
  const caches = new Map<number, { board: Map<string, Board[]>; near: Map<string, [string, number][]> }>()
  function indexes(pref: Preferences) {
    const mask = Number(pref.local) * 2 + Number(pref.pink)
    const cached = caches.get(mask)
    if (cached) return cached
    const board = new Map<string, Board[]>(),
      near = new Map<string, [string, number][]>()
    for (const r of n.routes) {
      if (!serviceAllowed(r, pref)) continue
      r.stops.forEach((id, i) => {
        if (guide || stops[id]?.p) {
          if (!board.has(id)) board.set(id, [])
          board.get(id)!.push({ r, i })
        }
      })
    }
    for (const id of board.keys()) {
      const links: [string, number][] = []
      for (const other of board.keys()) {
        const d =
          id === other
            ? 0
            : stops[id].p && stops[other].p
              ? dist(stops[id].p!, stops[other].p!)
              : Infinity
        if (d <= 220) links.push([other, d])
      }
      near.set(id, links)
    }
    caches.set(mask, { board, near })
    return { board, near }
  }
  function plan(
    from: Stop,
    to: Stop,
    pref: Preferences = guide ? { ...defaults, local: true } : defaults,
    overrideWalk?: (a: Stop, b: Stop) => number | undefined,
  ) {
    if (
      (!guide && (!from.p || !to.p)) ||
      from.id === to.id ||
      (from.p && to.p && dist(from.p, to.p) < 15)
    )
      throw new Error("Choose two distinct mapped locations")
    const { board, near } = indexes(pref)
    type State = { at: string; legs: Leg[]; fare: Fare; walk: number; ride: number; extra: number }
    let frontier: State[] = []
    const ends = new Map<string, number>(),
      found = new Map<string, Trip>()
    for (const at of board.keys()) {
      const a =
          from.p && stops[at].p
            ? (overrideWalk?.(from, stops[at]) ?? dist(from.p, stops[at].p!))
            : from.id === at
              ? 0
              : Infinity,
        b =
          to.p && stops[at].p
            ? (overrideWalk?.(stops[at], to) ?? dist(to.p, stops[at].p!))
            : to.id === at
              ? 0
              : Infinity
      if (a <= pref.walk) frontier.push({ at, walk: 0, extra: a, legs: [], fare: [0, 0], ride: 0 })
      if (b <= pref.walk) ends.set(at, b)
    }
    function compare(a: Trip, b: Trip) {
      return (
        (a.fare?.[1] ?? 1e6) - (b.fare?.[1] ?? 1e6) ||
        a.legs.length - b.legs.length ||
        (guide ? a.walk - b.walk : 0) ||
        (a.minutes ?? 1e6) - (b.minutes ?? 1e6) ||
        a.legs.reduce((v, l) => v + Math.abs(l.i - l.j), 0) -
          b.legs.reduce((v, l) => v + Math.abs(l.i - l.j), 0) ||
        a.walk - b.walk
      )
    }
    const possibleEnd = new Map<string, number[]>()
    for (const id of ends.keys())
      for (const { r, i } of board.get(id) ?? []) {
        if (!possibleEnd.has(r.id)) possibleEnd.set(r.id, [])
        possibleEnd.get(r.id)!.push(i)
      }
    const nearest = (s: Stop) =>
      [...board.keys()]
        .filter((id) => s.p && stops[id].p)
        .map((id) => ({ id, meters: dist(s.p!, stops[id].p!) }))
        .sort((a, b) => a.meters - b.meters)[0]
    const startCovered = frontier.length > 0,
      endCovered = ends.size > 0
    for (let round = 0; round < 3 && ends.size && frontier.length; round++) {
      const next = new Map<string, State[]>()
      for (const state of frontier) {
        const walk = state.walk + state.extra
        for (const { i, r } of board.get(state.at) ?? []) {
          if ((round === 2 && !possibleEnd.has(r.id)) || state.legs.some((l) => l.route === r.id))
            continue
          for (const j of round === 2 ? possibleEnd.get(r.id)! : r.stops.keys()) {
            const at = r.stops[j]
            if (
              i === j ||
              (!guide && !stops[at]?.p) ||
              state.legs.some((l) => routes[l.route].stops[l.i] === at)
            )
              continue
            const missing = incomplete.get(r.id)?.some((k) => k > Math.min(i, j) && k <= Math.max(i, j))
            const distance = missing ? 0 : Math.abs(r.m[i] - r.m[j])
            if (!distance && !guide) continue
            const f = fare(r, distance),
              total: Fare = f && state.fare ? [f[0] + state.fare[0], f[1] + state.fare[1]] : null
            const ride = state.ride + distance
            const endWalk = ends.get(at)
            if (round === 2 && (endWalk == null || walk + endWalk > pref.walk)) continue
            const legs = [...state.legs, { route: r.id, i, j, walk: state.extra, distance, fare: f }]
            if (endWalk != null && walk + endWalk <= pref.walk) {
              const trip: Trip = {
                legs,
                ride,
                walk: walk + endWalk,
                endWalk,
                fare: total,
                minutes: legs.some((l) => !l.distance)
                  ? null
                  : Math.ceil(ride / 300 + (walk + endWalk) / 75 + round * 5),
              }
              const key = legs.map((l) => l.route).join("|"),
                prev = found.get(key)
              if (!prev || compare(trip, prev) < 0) found.set(key, trip)
            }
            if (round === 2 || ends.get(at) === 0) continue
            const key =
              at + "|" + legs.map((l) => l.route).join(",") + "|" + (total ? "priced" : "unknown")
            const group = next.get(key) ?? []
            const cheaper = (a: Fare, b: Fare) => (a?.[1] ?? 1e6) <= (b?.[1] ?? 1e6)
            if (
              group.some(
                (s) =>
                  cheaper(s.fare, total) &&
                  s.walk <= walk &&
                  s.ride <= ride &&
                  (!s.legs.some((l) => !l.distance) || legs.some((l) => !l.distance)),
              )
            )
              continue
            const kept = group.filter(
              (s) =>
                !(
                  cheaper(total, s.fare) &&
                  walk <= s.walk &&
                  ride <= s.ride &&
                  (!legs.some((l) => !l.distance) || s.legs.some((l) => !l.distance))
                ),
            )
            kept.push({ at, walk, ride, legs, fare: total, extra: 0 })
            next.set(key, kept)
          }
        }
      }
      frontier = []
      for (const group of next.values())
        for (const state of group)
          for (const [at, raw] of near.get(state.at) ?? []) {
            const extra = overrideWalk?.(stops[state.at], stops[at]) ?? raw
            if (extra <= 220 && state.walk + extra <= pref.walk) frontier.push({ ...state, at, extra })
          }
    }
    const all = [...found.values()].sort(compare)
    const priced = all.filter((t) => t.fare && (!pref.budget || t.fare[1] <= pref.budget))
    const picks: { type: string; trip: Trip }[] = []
    const add = (type: string, t?: Trip) => {
      if (t && !picks.some((p) => p.trip === t)) picks.push({ type, trip: t })
    }
    add("cheapest", priced[0])
    if (guide && priced.length)
      add(
        "possible",
        priced
          .filter((t) => t.fare![0] < priced[0].fare![0] && t.legs.length <= priced[0].legs.length)
          .sort((a, b) => a.fare![0] - b.fare![0] || compare(a, b))[0],
      )
    add("fewest", [...priced].sort((a, b) => a.legs.length - b.legs.length || compare(a, b))[0])
    add(
      "quickest",
      priced
        .filter((t) => t.minutes !== null)
        .sort(
          (a, b) =>
            (a.minutes ?? 1e6) - (b.minutes ?? 1e6) ||
            a.legs.reduce((v, l) => v + Math.abs(l.i - l.j), 0) -
              b.legs.reduce((v, l) => v + Math.abs(l.i - l.j), 0) ||
            compare(a, b),
        )[0],
    )
    for (const t of priced)
      if (
        picks.length < 3 &&
        t.legs.length <= (priced[0]?.legs.length ?? 0) &&
        (t.minutes == null || priced[0].minutes == null || t.minutes < priced[0].minutes * 1.6)
      )
        add("alternative", t)
    if (!pref.budget)
      add(
        "unknown",
        all.find(
          (t) =>
            !t.fare &&
            (!priced.length ||
              t.legs.length < priced[0].legs.length ||
              (t.minutes ?? Infinity) < (priced[0].minutes ?? Infinity)),
        ),
      )
    return {
      picks,
      tied: priced.length > 1 && priced[0].fare![1] === priced[1].fare![1],
      withinRange:
        !!pref.budget && all.some((t) => t.fare && t.fare[0] <= pref.budget && t.fare[1] > pref.budget),
      over: !priced.length && pref.budget ? (all.find((t) => t.fare)?.fare ?? null) : null,
      unknown: all.some((t) => !t.fare),
      startCovered,
      endCovered,
      nearestStart: startCovered ? undefined : nearest(from),
      nearestEnd: endCovered ? undefined : nearest(to),
    }
  }
  return { stops, routes, serves, search, plan, guide }
}
export type Graph = ReturnType<typeof network>
export type Results = ReturnType<Graph["plan"]>

export type StopBoard = { stop: Stop; distance: number | null; routes: Route[]; exact: boolean }

function serviceAllowed(r: Route, p: Preferences) {
  return (
    r.status !== "suspended" &&
    (r.status === "operational" || p.local) &&
    (p.pink || r.cat !== "pink") &&
    r.cat !== "chinchi"
  )
}

// With only one endpoint we can list service at a stop, but can't infer a boarding direction.
export function boardsFor(g: Graph, place: Stop, p: Preferences, limit = 4): StopBoard[] {
  const groups: StopBoard[] = []
  for (const [id, services] of Object.entries(g.serves)) {
    const stop = g.stops[id],
      exact = place.id === id
    if (!stop || (!stop.p && !g.guide)) continue
    const distance =
      place.p && stop.p
        ? Math.round(Math.hypot((place.p[0] - stop.p[0]) * 111195, (place.p[1] - stop.p[1]) * 100870))
        : null
    if (!exact && (distance === null || distance > p.walk || p.walk === 0)) continue
    const routes = services
      .filter((r) => serviceAllowed(r, p) && (!p.budget || (prices(r)?.[1] ?? Infinity) <= p.budget))
      .sort(
        (a, b) =>
          Number(b.status === "operational") - Number(a.status === "operational") ||
          (prices(a)?.[1] ?? 1e6) - (prices(b)?.[1] ?? 1e6) ||
          a.code.localeCompare(b.code, "en", { numeric: true }),
      )
    if (routes.length) groups.push({ stop, distance, routes, exact })
  }
  return groups
    .sort(
      (a, b) =>
        Number(b.exact) - Number(a.exact) ||
        (a.distance ?? 1e9) - (b.distance ?? 1e9) ||
        b.routes.length - a.routes.length,
    )
    .slice(0, limit)
}
