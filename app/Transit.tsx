"use client"
import { useEffect, useState, useRef, useMemo, type CSSProperties } from "react"
import {
  MapPin,
  Bookmark,
  BusFront,
  ArrowDownUp,
  Search,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  House,
  Navigation,
  LocateFixed,
  Route as RouteIcon,
  MapPinned,
  X,
  Clock3,
  Share2,
  ArrowLeft,
  ArrowUpDown,
  Trash2,
  CircleHelp,
  LoaderCircle,
  ExternalLink,
  Wallet,
  History,
} from "lucide-react"
import {
  type Network,
  network,
  boardsFor,
  point,
  normalize,
  parseQuery,
  resolvePlace,
  names,
  colors,
  prices,
  code,
  money,
  defaults,
  type Route,
  type Preferences,
  type Stop,
  type Graph,
  type Results,
  type Coord,
} from "../core/engine"
import CityMap from "./Map"
import { Roadmap } from "./Roadmap"
import { travelSteps, pin, type Place } from "../core/stages"
import { planOnFoot, type WalkCache } from "../core/onfoot"
import Art from "./Art"
import { StationList } from "./StopBoard"
type Page = "plan" | "routes" | "saved"
type Saved = { path: string; name: string; sub: string }
const lengthText = (m: number) =>
  m >= 1000 ? Number((m / 1000).toFixed(1)) + " km" : Math.ceil(m) + " m"
const save = (key: string, v: unknown) => {
  try {
    localStorage.setItem("ss." + key, JSON.stringify(v))
  } catch {}
}
const load = (key: string, d: any) => {
  try {
    return JSON.parse(localStorage.getItem("ss." + key) || "null") ?? d
  } catch {
    return d
  }
}
const journeyURL = (a: Stop, b: Stop, p: Preferences, guide: boolean) =>
  "/plan?" +
  new URLSearchParams({
    source: guide ? "rastayaar" : "network",
    from: a.id,
    to: b.id,
    ...(p.budget ? { budget: String(p.budget) } : {}),
    ...(p.walk !== 1000 ? { walk: String(p.walk) } : {}),
    ...(p.pink ? { pink: "1" } : {}),
    ...(p.local ? { local: "1" } : {}),
  }).toString()
const detail = (r: Route) => "/routes/" + encodeURIComponent(r.id)
const empty: [Stop | undefined, Stop | undefined] = [undefined, undefined]
function Badge({ r }: { r: Route }) {
  return (
    <span
      dir="ltr"
      className="badge"
      style={
        {
          "--c":
            (r.base || r.id) === "red-r2"
              ? "#8054d7"
              : r.id === "ry-orange-line"
                ? "#ed8222"
                : colors[r.cat],
        } as CSSProperties
      }
    >
      <BusFront size={15} />
      {code(r)}
    </span>
  )
}
function guidePath(path: string) {
  const u = new URL(path, location.origin)
  if (u.pathname.startsWith("/routes/") && u.pathname.split("/")[2])
    return u.pathname.split("/")[2].startsWith("ry-")
  return (
    u.searchParams.get("source") !== "network" &&
    (!u.searchParams.has("from") ||
      u.searchParams.get("source") === "rastayaar" ||
      u.searchParams.get("from")?.startsWith("ry-") === true)
  )
}
export default function Transit() {
  const [places, setPlaces] = useState<Place[]>([])
  const [db, setDb] = useState<Network>(),
    [failed, setFailed] = useState(false)
  useEffect(() => {
    fetch("/data/landmarks.json")
      .then((r) => r.json())
      .then((v) => setPlaces(v as Place[]))
      .catch(() => {})
    fetch(guidePath(location.href) ? "/data/guide.json" : "/data/network.json")
      .then((r) => r.json())
      .then((d) => setDb(d as Network))
      .catch(() => setFailed(true))
  }, [])
  const g = useMemo(() => (db ? network(db) : null), [db])
  if (!db || !g)
    return (
      <div className="loading">
        <img width={48} height={48} src="/favicon.svg" alt="" />
        Safar Saathi
        {failed ? (
          <button onClick={() => location.reload()}>Retry loading</button>
        ) : (
          <LoaderCircle className="spin" />
        )}
      </div>
    )
  return <App db={db} g={g} places={places} />
}
function App({ db, g, places }: { db: Network; g: Graph; places: Place[] }) {
  const guide = g.guide
  const [homeStop, setHomeStop] = useState<Stop>()
  const [paths, setPaths] = useState<WalkCache>(new Map())
  const [highlighted, setHighlighted] = useState(-1)
  const placesIndex = useMemo(
    () =>
      places.map(([name, y, x, kind, ur]) => ({
        name: normalize(name),
        urdu: normalize(ur),
        stop: pin([y, x], name, ur, kind.replaceAll("_", " ")),
      })),
    [places],
  )
  const byID = useMemo(() => new Map(placesIndex.map((i) => [i.stop.id, i.stop])), [placesIndex])
  const [tripReturn, setTripReturn] = useState("")
  function queryPlace(q: string) {
    if (homeStop && ["home", "ghar", "گھر"].includes(q.trim().toLowerCase())) return [homeStop]
    const term = normalize(q)
    if (!term) return []
    const dbHits = g.search(q, 8)
    if (term.length < 3) return dbHits
    const matches = placesIndex
      .filter((e) => e.name.includes(term) || e.urdu.includes(term))
      .sort(
        (a, b) =>
          (a.name === term || a.urdu === term
            ? 0
            : a.name.startsWith(term) || a.urdu.startsWith(term)
              ? 1
              : 2) -
            (b.name === term || b.urdu === term
              ? 0
              : b.name.startsWith(term) || b.urdu.startsWith(term)
                ? 1
                : 2) || a.name.length - b.name.length,
      )
    const hits: Stop[] = []
    for (const { stop } of matches) {
      if (
        ![...dbHits, ...hits].some(
          (u) =>
            u.id === stop.id ||
            (normalize(u.name) === normalize(stop.name) &&
              u.p &&
              Math.abs(u.p[0] - stop.p![0]) < 0.003 &&
              Math.abs(u.p[1] - stop.p![1]) < 0.003),
        )
      )
        hits.push(stop)
      if (hits.length >= 5) break
    }
    const count =
      hits.length &&
      normalize(hits[0].name) === term &&
      dbHits.length &&
      normalize(dbHits[0].name) !== term
        ? 0
        : 4
    return [...dbHits.slice(0, count), ...hits, ...dbHits.slice(count)].slice(0, 9)
  }
  const basePrefs = guide ? { ...defaults, local: true } : defaults
  const home = guide ? "/routes" : "/routes?source=network"
  const planner = guide ? "/plan" : "/plan?source=network"
  const pathFor = (a: Stop, b: Stop, p: Preferences) => journeyURL(a, b, p, guide)
  const [view, setView] = useState<"routes" | "areas" | "fares">("routes")
  const [area, setArea] = useState<Stop>()
  const [ur, setUr] = useState(false),
    [page, setPage] = useState<Page>("plan"),
    [route, setRoute] = useState<Route>(),
    [reverse, setReverse] = useState(false)
  const [fields, setFields] = useState(empty),
    [texts, setTexts] = useState(["", ""]),
    [active, setActive] = useState(-1),
    [highlight, setHighlight] = useState(0),
    [mode, setMode] = useState(-1)
  const [prefs, setPrefs] = useState<Preferences>(basePrefs),
    [options, setOptions] = useState(false),
    [results, setResults] = useState<Results>(),
    [selected, setSelected] = useState(0),
    [busy, setBusy] = useState(false)
  const [info, setInfo] = useState(false),
    [message, setMessage] = useState(""),
    [query, setQuery] = useState(""),
    [cat, setCat] = useState(""),
    [cap, setCap] = useState(0),
    [focus, setFocus] = useState<Stop>()
  const [saved, setSaved] = useState<Saved[]>([]),
    [recent, setRecent] = useState<Saved[]>([]),
    [copy, setCopy] = useState("")
  const pane = useRef<HTMLDivElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    seq = useRef(0)
  const input = useRef<(HTMLInputElement | null)[]>([])
  const t = (a: string, b: string) => (ur ? b : a)
  const label = (s?: Stop) =>
    s ? (homeStop?.id === s.id ? t("Home", "گھر") : (ur && s.ur) || s.name) : ""
  const nameStop = (s: Stop) =>
    homeStop?.id === s.id
      ? { ...s, name: "Home", ur: "گھر" }
      : s.name.startsWith("Map pin")
        ? (byID.get(s.id) ?? s)
        : s
  const [a, b] = fields
  const [stationId, setStationId] = useState("")
  const planning = page === "plan" && !results && !busy
  const place = planning && !!a !== !!b ? a || b : undefined
  const boards = useMemo(() => (place ? boardsFor(g, place, prefs) : []), [place, g, prefs])
  const stationIndex = Math.max(
    0,
    boards.findIndex((group) => group.stop.id === stationId),
  )
  const board = boards[stationIndex]
  function boardPath(x: Stop | undefined, y: Stop | undefined, p: Preferences, station = "") {
    const params = new URLSearchParams({
      source: guide ? "rastayaar" : "network",
      walk: String(p.walk),
      budget: String(p.budget),
      local: p.local ? "1" : "0",
      pink: p.pink ? "1" : "0",
    })
    if (x) params.set("from", x.id)
    if (y) params.set("to", y.id)
    if (station) params.set("station", station)
    return "/plan?" + params.toString()
  }
  function selectStation(index: number) {
    const group = boards[index]
    if (!group) return
    setStationId(group.stop.id)
    setFocus(undefined)
    if (matchMedia("(max-width:860px)").matches)
      document.querySelector(".stopBoard")?.scrollIntoView({ block: "start", behavior: "smooth" })
    else
      pane.current?.scrollTo({
        top: document.querySelector<HTMLElement>(".stopBoard")?.offsetTop || 0,
        behavior: "smooth",
      })
  }
  function locateStop(s: Stop) {
    if (!s.p) return
    setHighlighted(-1)
    setFocus({ ...s })
    if (matchMedia("(max-width:860px)").matches)
      requestAnimationFrame(() =>
        document.getElementById("city-map")?.scrollIntoView({ block: "start", behavior: "smooth" }),
      )
  }

  const trip = results?.picks[selected]?.trip
  const stages = useMemo(
    () => (trip && a && b ? travelSteps(g, nameStop(a), nameStop(b), trip, paths, ur) : []),
    [g, a, b, trip, paths, ur, homeStop, byID],
  )
  function setStage(i: number) {
    setFocus(undefined)
    setHighlighted(i)
    requestAnimationFrame(() => {
      const mobile = window.matchMedia("(max-width:860px)").matches
      if (i < 0) {
        top()
        return
      }
      const el = document.getElementById("step-" + i)
      if (!el) return
      const panel = pane.current
      if (mobile) {
        const height = window.matchMedia("(max-height:580px)").matches
          ? 0
          : document.getElementById("city-map")?.getBoundingClientRect().height || 275
        window.scrollBy({ top: el.getBoundingClientRect().top - height - 128, behavior: "smooth" })
      } else if (panel)
        panel.scrollTo({
          top: el.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - 40,
          behavior: "smooth",
        })
    })
  }
  function mapPick(i: number) {
    setFocus(undefined)
    setMode(i)
    setActive(-1)
    document.getElementById("city-map")?.scrollIntoView({ behavior: "smooth", block: "center" })
  }
  function setHouse(stop?: Stop) {
    if (stop && !stop.p) {
      toast(t("Choose a map pin or a mapped stop for home.", "گھر کا مقام نقشے پر منتخب کریں۔"))
      return
    }
    if (stop) {
      try {
        localStorage.setItem("ss.house", JSON.stringify(stop))
      } catch {
        toast(t("Storage unavailable", "محفوظ نہیں ہوا"))
        return
      }
    } else {
      try {
        localStorage.removeItem("ss.house")
      } catch {}
    }
    setHomeStop(stop)
    toast(
      stop
        ? t("Home saved on this device", "گھر محفوظ ہو گیا")
        : t("Home removed", "گھر کا مقام ہٹا دیا"),
    )
  }
  const showLocal = (r: Route) => r.status === "unverified"
  const top = () => {
    pane.current?.scrollTo(0, 0)
    window.scrollTo(0, 0)
  }
  const toast = (msg: string) => {
    setMessage(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMessage(""), 4800)
  }
  function move(path: string, push = true) {
    if (guidePath(path) !== guide) {
      if (push) location.assign(path)
      else location.reload()
      return
    }
    seq.current++
    setBusy(false)
    setActive(-1)
    setMode(-1)
    setOptions(false)
    setResults(undefined)
    setSelected(0)
    setHighlighted(-1)
    setFocus(undefined)
    setReverse(false)
    setStationId("")
    setCopy("")
    const u = new URL(path, location.origin)
    if (!u.pathname.startsWith("/routes/")) setTripReturn("")
    if (push && location.pathname + location.search !== path) window.history.pushState(null, "", path)
    const key = u.pathname.split("/")[2] || "",
      r = Object.hasOwn(g.routes, key) ? g.routes[key] : undefined
    const pg = u.pathname.startsWith("/routes")
      ? "routes"
      : u.pathname.startsWith("/saved")
        ? "saved"
        : "plan"
    setPage(pg)
    if (pg === "routes" && !r)
      setView(
        u.searchParams.get("view") === "fares"
          ? "fares"
          : u.searchParams.get("view") === "areas"
            ? "areas"
            : "routes",
      )
    setRoute(pg === "routes" ? r : undefined)
    if (pg === "routes" && key && !r) toast(t("Route not found", "روٹ نہیں ملا"))
    if (pg === "plan") {
      const q = u.searchParams
      const x = point(q.get("from"), g.stops),
        y = point(q.get("to"), g.stops)
      if ((x || y) && (guide || ((!x || x.p) && (!y || y.p)))) {
        const p = {
          walk: [0, 500, 1000, 1500, 2000, 3000].includes(Number(q.get("walk") ?? 1000))
            ? Number(q.get("walk") ?? 1000)
            : 1000,
          budget: Math.min(9999, Math.max(0, parseInt(q.get("budget") || "0") || 0)),
          local: q.has("local") ? q.get("local") === "1" : basePrefs.local,
          pink: q.get("pink") === "1",
        }
        if (x && y) run(x, y, p, false, q.get("via") || "")
        else {
          setFields([x ?? undefined, y ?? undefined])
          setTexts([x?.name || "", y?.name || ""])
          setPrefs(p)
          setStationId(q.get("station") || "")
        }
      } else {
        setFields(empty)
        setTexts(["", ""])
        setPrefs(basePrefs)
      }
    }
    top()
  }
  useEffect(() => {
    setUr(load("ur", false))
    const savedHome = load("house", null)
    if (typeof savedHome?.id === "string") {
      const valid = point(savedHome.id, g.stops)
      if (valid) setHomeStop(valid.id.startsWith("@") ? { ...valid, name: "Home", ur: "گھر" } : valid)
      else if (
        Array.isArray(savedHome.p) &&
        savedHome.p.length === 2 &&
        savedHome.p.every(Number.isFinite)
      ) {
        const mapped = pin(savedHome.p, "Home", "گھر")
        if (point(mapped.id, g.stops)) setHomeStop(mapped)
      }
    }
    setSaved(load("saved", []))
    setRecent(load("recent", []))
    const read = () => move(location.pathname + location.search, false)
    read()
    window.addEventListener("popstate", read)
    return () => {
      window.removeEventListener("popstate", read)
      clearTimeout(timer.current)
    }
  }, [])
  useEffect(() => {
    document.documentElement.lang = ur ? "ur" : "en"
  }, [ur])
  function edit() {
    seq.current++
    setBusy(false)
    setResults(undefined)
    setSelected(0)
    setHighlighted(-1)
    setPage("plan")
    setRoute(undefined)
    setFocus(undefined)
    setActive(-1)
    setMode(-1)
    setCopy("")
    if (location.pathname + location.search !== planner) history.pushState(null, "", planner)
  }
  function choose(s: Stop, k: number) {
    // A bus opened from a destination board can supply the missing endpoint.
    // The independent route directory starts a new search.
    const resume = page === "plan" || (!!tripReturn && !!a !== !!b)
    const other = resume ? fields[1 - k] || match(texts[1 - k]) : undefined
    const x = k === 0 ? s : other,
      y = k === 1 ? s : other
    if (x && y) {
      run(x, y, prefs)
      return
    }
    edit()
    setStationId("")
    setOptions(false)
    setFields([x, y])
    setTexts([x?.name || (resume ? texts[0] : ""), y?.name || (resume ? texts[1] : "")])
    setMessage("")
    input.current.forEach((el) => el?.blur())
    top()
    if (!s.id.startsWith("@")) history.replaceState(null, "", boardPath(x, y, prefs))
  }
  function pick(p: Coord, k: number) {
    const s = point("@" + p[0].toFixed(6) + "," + p[1].toFixed(6), g.stops)
    if (s) choose(s, k)
    else toast(t("Select a location in Karachi.", "کراچی میں مقام منتخب کریں"))
  }
  function gps(k = 0) {
    setActive(-1)
    if (!navigator.geolocation) return toast(t("Use a map pin instead.", "نقشے سے مقام چنیں"))
    const request = ++seq.current
    toast(t("Finding your location…", "مقام تلاش کر رہے ہیں"))
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (request !== seq.current) return
        setMessage("")
        const current = point(
          "@" + p.coords.latitude.toFixed(6) + "," + p.coords.longitude.toFixed(6),
          g.stops,
        )
        if (current) choose({ ...current, name: "My location", ur: "میرا مقام" }, k)
        else toast(t("Your location is outside the Karachi map.", "آپ کراچی سے باہر ہیں۔"))
      },
      () => {
        if (request !== seq.current) return
        toast(
          t(
            "Location unavailable. Choose a stop or use a map pin.",
            "مقام دستیاب نہیں۔ اسٹاپ منتخب کریں",
          ),
        )
      },
      { timeout: 9000, maximumAge: 30000 },
    )
  }
  function run(x: Stop, y: Stop, p: Preferences, push = true, via = "") {
    if (x.id === y.id) return toast(t("Choose two different locations.", "دو مختلف مقامات منتخب کریں"))
    const id = ++seq.current
    setPage("plan")
    setRoute(undefined)
    setFields([x, y])
    setTexts([x.name, y.name])
    setPrefs(p)
    setMode(-1)
    setActive(-1)
    setOptions(false)
    setSelected(0)
    setHighlighted(-1)
    setFocus(undefined)
    setBusy(true)
    setResults(undefined)
    const path = pathFor(x, y, p)
    if (push && location.pathname + location.search !== path) history.pushState(null, "", path)
    input.current.forEach((el) => el?.blur())
    setMessage("")
    top()
    setTimeout(async () => {
      if (id !== seq.current) return
      try {
        const { data, paths } = await planOnFoot(g, x, y, p, () => id === seq.current)
        if (id !== seq.current) return
        setPaths(paths)
        if (via)
          setSelected(
            Math.max(
              0,
              data.picks.findIndex((v) => v.trip.legs.map((l) => l.route).join(",") === via),
            ),
          )
        setResults(data)
        if (data.picks.length && push && !x.id.startsWith("@") && !y.id.startsWith("@")) {
          const best = data.picks[0].trip
          const item = {
            path,
            name: x.name + " → " + y.name,
            sub: best.legs.map((leg) => code(g.routes[leg.route])).join(" → ") + " · " + money(best.fare),
          }
          setRecent((prev) => {
            const next = [item, ...prev.filter((r) => r.path !== path)].slice(0, 4)
            save("recent", next)
            return next
          })
        }
      } catch {
        if (id !== seq.current) return
        edit()
        toast(t("Select different mapped stops.", "مختلف اسٹاپ منتخب کریں"))
      } finally {
        if (id === seq.current) setBusy(false)
      }
    }, 30)
  }
  const phraseIndex = !b && parseQuery(texts[1]) ? 1 : !a && parseQuery(texts[0]) ? 0 : -1
  const sentence = phraseIndex >= 0 ? parseQuery(texts[phraseIndex]) : null
  const match = (q: string) => resolvePlace(q, queryPlace(q))
  const choiceKey = useRef(-1)
  function requestStop(i: number) {
    setHighlight(0)
    setActive(i)
    choiceKey.current = -1
    requestAnimationFrame(() => input.current[i]?.focus())
    toast(
      t(
        i
          ? "Choose a destination from the list or map."
          : "Choose a starting point from the list or map.",
        i ? "منزل منتخب کریں۔" : "روانگی کا مقام منتخب کریں۔",
      ),
    )
  }
  function submit() {
    const x = sentence ? match(sentence.from) : a || match(texts[0])
    const y = sentence ? match(sentence.to) : b || match(texts[1])
    if (!x || !y) {
      if (!sentence) {
        if (y && !texts[0].trim()) {
          choose(y, 1)
          return
        }
        if (x && !texts[1].trim()) {
          choose(x, 0)
          return
        }
      }
      setFields([x, y])
      setTexts([x?.name || sentence?.from || texts[0], y?.name || sentence?.to || texts[1]])
      return requestStop(!y ? 1 : 0)
    }
    run(x, y, prefs)
  }
  function selectPlace(v: Stop, i: number) {
    choose(v, i)
  }
  function directory(tab: "routes" | "fares") {
    setView(tab)
    setArea(undefined)
    setQuery("")
    setCat("")
    setCap(0)
    move(home + (tab === "fares" ? (guide ? "?" : "&") + "view=fares" : ""))
  }
  function toggleSaved(item: Saved) {
    const present = saved.some((f) => f.path === item.path)
    const next = present ? saved.filter((f) => f.path !== item.path) : [item, ...saved]
    setSaved(next)
    save("saved", next)
    toast(
      present
        ? t("Removed from saved", "محفوظ فہرست سے ہٹا دیا")
        : t("Saved on this device", "اس ڈیوائس پر محفوظ ہو گیا"),
    )
  }
  function actions(item: Saved) {
    const yes = saved.some((f) => f.path === item.path)
    return (
      <div className="actions">
        <button
          aria-label={t("Save", "محفوظ")}
          aria-pressed={yes}
          className={yes ? "marked" : ""}
          onClick={() => toggleSaved(item)}
        >
          <Bookmark size={20} fill={yes ? "currentColor" : "none"} />
        </button>
        <button
          aria-label="Share"
          onClick={async () => {
            if (
              item.path.includes("%40") &&
              !window.confirm(
                t(
                  "This link includes precise map coordinates. Copy it?",
                  "اس لنک میں مقام شامل ہے۔ لنک کاپی کریں؟",
                ),
              )
            )
              return
            const url = location.origin + item.path
            try {
              await navigator.clipboard.writeText(url)
              toast(t("Link copied", "لنک کاپی ہوگیا"))
            } catch {
              setCopy(url)
            }
          }}
        >
          <Share2 size={19} />
        </button>
      </div>
    )
  }
  const visits = (list: Saved[], remove = false) =>
    list.map((item) => (
      <div key={item.path} className="recent">
        <button onClick={() => move(item.path)}>
          <span className="mini">{remove ? <Bookmark /> : <History />}</span>
          <span>
            <b>{item.name}</b>
            <small>{item.sub}</small>
          </span>
        </button>
        {remove && (
          <button aria-label="Remove" className="icon" onClick={() => toggleSaved(item)}>
            <Trash2 size={17} />
          </button>
        )}
      </div>
    ))
  function field(i: number) {
    const value = fields[i] ? label(nameStop(fields[i]!)) : texts[i],
      pair = i === phraseIndex ? sentence : null
    const list = pair
      ? []
      : value
        ? queryPlace(value)
        : (guide
            ? ["ry-nagan-chorangi", "ry-malir-halt", "ry-numaish", "ry-nipa", "ry-tower"]
            : ["nagan-chowrangi", "malir-halt", "numaish", "nipa", "tower"]
          ).map((k) => g.stops[k])
    const key = t(i ? "Destination" : "From", i ? "منزل" : "روانگی")
    function change(v: string) {
      const f: [Stop | undefined, Stop | undefined] = [...fields]
      choiceKey.current = -1
      seq.current++
      setStationId("")
      setFocus(undefined)
      setMode(-1)
      setMessage("")
      if (location.search.includes("from=") || location.search.includes("to="))
        history.replaceState(null, "", planner)
      f[i] = undefined
      setFields(f)
      setTexts(texts.map((x, k) => (k === i ? v : x)))
      setActive(i)
      setHighlight(0)
    }
    return (
      <div className={"field " + (active === i ? "active" : "")}>
        {i ? <MapPin className="target" size={22} /> : <span className="startDot" />}
        <label>
          <span>{key}</span>
          <input
            role="combobox"
            aria-expanded={active === i}
            aria-controls={active === i ? "choices" + i : undefined}
            aria-autocomplete="list"
            aria-activedescendant={
              active === i && list[highlight] ? "choice-" + i + "-" + highlight : undefined
            }
            enterKeyHint="search"
            autoComplete="off"
            ref={(e) => {
              input.current[i] = e
            }}
            value={value}
            placeholder={
              i ? t("Kahan jana hai?", "کہاں جانا ہے؟") : t("Add a starting point", "کہاں سے؟")
            }
            onChange={(e) => change(e.target.value)}
            onFocus={(e) => {
              if (sentence && i !== phraseIndex) {
                const start = match(sentence.from),
                  end = match(sentence.to)
                setFields([start, end])
                setTexts([start?.name || sentence.from, end?.name || sentence.to])
              }
              setActive(i)
              setHighlight(0)
              choiceKey.current = -1
              e.currentTarget.select()
            }}
            onBlur={() =>
              setTimeout(() => {
                if (document.activeElement !== input.current[i]) setActive((v) => (v === i ? -1 : v))
              }, 160)
            }
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setActive(-1)
              if (e.key === "Tab" && !e.shiftKey && pair) {
                const start = match(pair.from),
                  end = match(pair.to)
                setFields([start, end])
                setTexts([start?.name || pair.from, end?.name || pair.to])
              }
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault()
                const next = Math.max(
                  0,
                  Math.min(list.length - 1, highlight + (e.key === "ArrowDown" ? 1 : -1)),
                )
                choiceKey.current = next
                setHighlight(next)
                document.getElementById("choice-" + i + "-" + next)?.scrollIntoView({ block: "nearest" })
              }
              if (e.key === "Enter") {
                e.preventDefault()
                if (pair) submit()
                else {
                  const chosen =
                    choiceKey.current >= 0 ? list[highlight] : fields[i] || resolvePlace(value, list)
                  if (chosen) selectPlace(chosen, i)
                  else requestStop(i)
                }
              }
            }}
          />
        </label>
        {value ? (
          <button
            className="clear"
            title={t(i ? "Clear destination" : "Clear starting point", "صاف کریں")}
            onClick={() => {
              change("")
              input.current[i]?.focus()
            }}
          >
            <X size={17} />
          </button>
        ) : null}
        {active === i && (
          <div
            className="suggestions"
            id={"choices" + i}
            role="listbox"
            onMouseDown={(e) => e.preventDefault()}
          >
            <button className="chooseMap" onClick={() => mapPick(i)}>
              <MapPinned size={18} />
              {t("Choose on map", "نقشے سے منتخب کریں")}
            </button>
            {!i && !value && (
              <button className="chooseMap" onClick={() => gps()}>
                <LocateFixed size={18} />
                {t("Use my location", "میرا موجودہ مقام")}
              </button>
            )}
            {!!i && !value && (
              <div className="typeHint">
                {t(
                  "You can also type both places using “se” or “to”.",
                  "دونوں جگہوں کے درمیان «سے» لکھ سکتے ہیں۔",
                )}
              </div>
            )}
            {pair ? (
              <button className="sentenceSearch lit" onClick={() => submit()}>
                <Search size={19} />
                <span>
                  {pair.from} → {pair.to}
                  <small>{t("Find buses and fares", "بس اور کرایہ تلاش کریں")}</small>
                </span>
              </button>
            ) : list.length ? (
              list.map((s, j) => (
                <button
                  key={s.id}
                  role="option"
                  id={"choice-" + i + "-" + j}
                  aria-selected={highlight === j}
                  className={j === highlight ? "lit" : ""}
                  onClick={() => selectPlace(s, i)}
                >
                  <MapPin size={17} />
                  <span>
                    {label(s)}
                    <small>
                      {s.landmark && s.p
                        ? s.landmark + " · " + s.p.map((v) => v.toFixed(3)).join(", ")
                        : s.area
                          ? t("Area centre", "علاقہ")
                          : g.serves[s.id]?.slice(0, 4).map(code).join(" · ")}
                      {!s.p
                        ? t(" · Stop list only", " · صرف فہرست")
                        : s.approx
                          ? t(" · Approx.", " · اندازاً")
                          : ""}
                    </small>
                  </span>
                </button>
              ))
            ) : (
              <p>
                {t("No matching stop. Try a landmark or map pin.", "اسٹاپ نہیں ملا۔ نقشے سے منتخب کریں")}
              </p>
            )}
          </div>
        )}
      </div>
    )
  }
  const optCount =
    Number(prefs.walk !== 1000) +
    Number(!!prefs.budget) +
    Number(prefs.pink) +
    Number(prefs.local !== guide)
  function plan() {
    const gpsReady = !!b && !a && !texts[0].trim() && !sentence
    const needsEnd = !!a && !b && !texts[1].trim() && !sentence
    const matchesSource = (item: Saved) => guidePath(item.path) === guide
    const currentRecent = recent.filter(matchesSource)
    return (
      <>
        <div className="searchIntro">
          <div>
            <h1>{t("Find your bus", "اپنی بس تلاش کریں")}</h1>
            <p>
              {t("Enter a destination to see buses and fares.", "منزل درج کریں، بسیں اور کرایے دیکھیں۔")}
            </p>
          </div>
          <Art />
        </div>
        <div className="pair">
          {field(1)}
          <span className="connector" />
          <button
            className="swap"
            title={t("Swap locations", "مقامات تبدیل کریں")}
            onClick={() => {
              seq.current++
              setMessage("")
              setFocus(undefined)
              setMode(-1)
              if (sentence) {
                const start = match(sentence.to),
                  end = match(sentence.from)
                setFields([start, end])
                setTexts([start?.name || sentence.to, end?.name || sentence.from])
              } else {
                setFields([b, a])
                setTexts([texts[1], texts[0]])
                if (place && !place.id.startsWith("@"))
                  history.replaceState(null, "", boardPath(b, a, prefs, stationId))
              }
              setActive(-1)
            }}
          >
            <ArrowDownUp size={19} />
          </button>
          {field(0)}
        </div>
        <div className="quickTools">
          {!gpsReady && (
            <button onClick={() => gps()}>
              <LocateFixed size={16} />
              {t("My location", "میرا مقام")}
            </button>
          )}
          {homeStop && homeStop.id !== a?.id && (
            <button onClick={() => choose(homeStop, 0)}>
              <House size={16} />
              {t("Home", "گھر")}
            </button>
          )}
          {gpsReady && !homeStop && (
            <button onClick={() => mapPick(0)}>
              <MapPin size={16} />
              {t("Pin my start", "مقام چنیں")}
            </button>
          )}
          <button
            className="optsToggle"
            aria-expanded={options}
            onClick={() => {
              setActive(-1)
              setOptions(!options)
            }}
          >
            <SlidersHorizontal size={16} />
            {t("Options", "ترجیحات")}
            {optCount > 0 && <b>{optCount}</b>}
            <ChevronDown size={14} className={options ? "turn" : ""} />
          </button>
        </div>
        {options && (
          <div className="homeControls">
            <button onClick={() => mapPick(1)}>
              <MapPin size={16} />
              {t("Pin destination", "منزل چنیں")}
            </button>
            <button onClick={() => mapPick(0)}>
              <MapPin size={16} />
              {t("Pin start", "روانگی چنیں")}
            </button>
            <button
              onClick={() => {
                if (homeStop && homeStop.id !== a?.id) choose(homeStop, 0)
                else if (homeStop) setHouse(undefined)
                else if (a) setHouse(a)
                else {
                  mapPick(0)
                  toast(
                    t("Pin your start, then select Save home.", "گھر کا مقام منتخب کریں اور محفوظ کریں۔"),
                  )
                }
              }}
            >
              <House size={16} />
              {homeStop
                ? homeStop.id === a?.id
                  ? t("Remove home", "گھر ہٹائیں")
                  : t("Use home", "گھر")
                : a
                  ? t("Save home", "گھر محفوظ کریں")
                  : t("Set home", "گھر چنیں")}
            </button>
          </div>
        )}
        {options && (
          <div className="prefs">
            {sourceSwitch(true)}
            <div className="two">
              <label>
                {t("Max fare (Rs)", "زیادہ سے زیادہ کرایہ")}
                <input
                  type="number"
                  min={0}
                  max={9999}
                  placeholder={t("Any", "کوئی بھی")}
                  value={prefs.budget || ""}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      budget: Math.min(9999, Math.max(0, parseInt(e.target.value) || 0)),
                    })
                  }
                />
              </label>
              <label>
                {t("Total walking", "کل پیدل فاصلہ")}
                <select
                  value={prefs.walk}
                  onChange={(e) => setPrefs({ ...prefs, walk: Number(e.target.value) })}
                >
                  {[0, 500, 1000, 1500, 2000, 3000].map((w) => (
                    <option value={w} key={w}>
                      {lengthText(w)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              <input
                type="checkbox"
                checked={prefs.pink}
                onChange={(e) => setPrefs({ ...prefs, pink: e.target.checked })}
              />
              {t("Include Pink Bus (women only)", "پنک بس شامل کریں (صرف خواتین)")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={prefs.local}
                onChange={(e) => setPrefs({ ...prefs, local: e.target.checked })}
              />
              {t(
                "Include unverified local buses & coaches",
                "غیر تصدیق شدہ مقامی بسیں اور کوچ شامل کریں",
              )}
            </label>
            {prefs.local && (
              <small>
                {t("Confirm local service before travelling.", "سفر سے پہلے سروس کی تصدیق کریں۔")}
              </small>
            )}
          </div>
        )}
        <button
          className="primary searchGo"
          onClick={() => (gpsReady ? gps() : needsEnd ? input.current[1]?.focus() : submit())}
          disabled={busy}
        >
          {gpsReady ? <Navigation size={19} /> : <Search size={19} />}
          {gpsReady
            ? t("Route from my location", "میرے مقام سے راستہ")
            : needsEnd
              ? t("Choose destination", "منزل منتخب کریں")
              : a && b
                ? t("Show my route", "راستہ دیکھیں")
                : t("Find buses", "بسیں تلاش کریں")}
          <ArrowRight size={18} className="flow" />
        </button>
        {place && (
          <StationList
            key={place.id + "." + stationIndex}
            g={g}
            ur={ur}
            boards={boards}
            index={stationIndex}
            place={nameStop(place)}
            destination={!!b}
            onSwitch={selectStation}
            onLocate={locateStop}
            onSettings={() => {
              top()
              setOptions(true)
            }}
            onOpen={(id) => {
              setTripReturn(boardPath(a, b, prefs, board?.stop.id))
              move("/routes/" + id)
            }}
          />
        )}
        {!place && currentRecent.length > 0 && (
          <div className="section">
            <h2>
              {t("Recent journeys", "حالیہ سفر")}
              <button
                className="textBtn"
                onClick={() => {
                  const keep = recent.filter((item) => !matchesSource(item))
                  save("recent", keep)
                  setRecent(keep)
                }}
              >
                {t("Clear", "صاف کریں")}
              </button>
            </h2>
            {visits(currentRecent.slice(0, 2))}
          </div>
        )}
        {!place && !currentRecent.length && (
          <div className="plannerLinks">
            <button onClick={() => directory("routes")}>
              <BusFront size={16} />
              {db.routes.length} {t("bus routes", "بس روٹس")}
            </button>
            <span />
            <button onClick={() => directory("fares")}>
              <Wallet size={16} />
              {t("Fare guide", "کرایہ نامہ")}
            </button>
          </div>
        )}
      </>
    )
  }

  function journeys() {
    const r = results!
    const crossStart = a?.id.startsWith("@") ? a.id : a?.base,
      crossEnd = b?.id.startsWith("@") ? b.id : b?.base
    const compareLink =
      guide && a && b && crossStart && crossEnd && crossStart !== crossEnd
        ? journeyURL({ ...a, id: crossStart }, { ...b, id: crossEnd }, prefs, false)
        : null
    const selectedPath =
      pathFor(a!, b!, prefs) +
      (selected && trip ? "&via=" + encodeURIComponent(trip.legs.map((l) => l.route).join(",")) : "")
    return (
      <>
        <div className="row">
          <button className="back" onClick={edit}>
            <ArrowLeft size={18} />
            {t("Edit journey", "سفر تبدیل کریں")}
          </button>
          {actions({
            path: selectedPath,
            name: label(nameStop(a!)) + " → " + label(nameStop(b!)),
            sub: money(trip?.fare || null),
          })}
        </div>
        <h1 className="smallTitle">
          {label(nameStop(a!))} <ArrowRight className="flow" size={22} /> {label(nameStop(b!))}
        </h1>
        {!trip && (
          <p className="sub">
            {t("Walking limit", "پیدل حد")} {lengthText(prefs.walk)}
            {prefs.budget ? " · " + t("Budget", "بجٹ") + " Rs " + prefs.budget : ""}
          </p>
        )}
        {!trip && guide && (
          <div className="sourceNote">
            <b>RastaYaar</b> ·{" "}
            {t(
              "We compare the highest listed fare for each ride. A local bus may cost less. Check with the conductor.",
              "ہر بس کے زیادہ سے زیادہ کرایے کا موازنہ کیا ہے۔ کنڈکٹر سے تصدیق کریں۔",
            )}
            {compareLink && (
              <a className="crossLink" href={compareLink}>
                {t("Compare with distance-based fares", "فاصلے کے حساب سے کرایے دیکھیں")}
              </a>
            )}
          </div>
        )}
        {!trip ? (
          <div className="no">
            <MapPinned />
            <h2>
              {r.over
                ? r.withinRange
                  ? t("Fare may exceed your budget", "کرایہ بجٹ سے بڑھ سکتا ہے")
                  : t("Over your budget", "بجٹ سے زیادہ")
                : t("No matching bus journey", "کوئی روٹ نہیں ملا")}
            </h2>
            <p>
              {r.over
                ? t("Lowest priced option in these results is ", "کم ترین تخمینہ ") + money(r.over, ur)
                : !r.startCovered
                  ? t(
                      "No mapped boarding stop near your starting point.",
                      "روانگی کے قریب اسٹاپ نہیں ملا",
                    )
                  : !r.endCovered
                    ? t("No mapped stop near your destination.", "منزل کے قریب اسٹاپ نہیں ملا")
                    : t(
                        "Try a different stop or allow more walking. Coverage is limited to two transfers.",
                        "دوسرا اسٹاپ منتخب کریں یا پیدل فاصلہ بڑھائیں",
                      )}
            </p>
            {[r.nearestStart, r.nearestEnd].map(
              (stop, i) =>
                stop && (
                  <p key={i}>
                    {t(
                      i ? "Nearest stop to destination" : "Nearest starting stop",
                      i ? "منزل کے قریب اسٹاپ" : "روانگی کے قریب اسٹاپ",
                    )}{" "}
                    · {label(g.stops[stop.id])} (~{lengthText(stop.meters)})
                  </p>
                ),
            )}
            {(r.nearestStart || r.nearestEnd) &&
              r.nearestStart?.id !== b!.id &&
              r.nearestEnd?.id !== a!.id &&
              (!r.nearestStart || r.nearestStart.id !== r.nearestEnd?.id) && (
                <button
                  className="textBtn"
                  onClick={() =>
                    run(
                      r.nearestStart ? g.stops[r.nearestStart.id] : a!,
                      r.nearestEnd ? g.stops[r.nearestEnd.id] : b!,
                      prefs,
                    )
                  }
                >
                  {t("Plan between nearest stops only", "صرف قریبی اسٹاپ کے درمیان تلاش کریں")}
                </button>
              )}
            {r.unknown && (
              <p>
                {t(
                  "Unpriced options cannot be compared with a budget.",
                  "نامعلوم کرایے کا بجٹ سے موازنہ ممکن نہیں۔",
                )}
              </p>
            )}
            <button
              className="primary"
              onClick={() => {
                edit()
                setOptions(true)
              }}
            >
              {t("Adjust preferences", "ترجیحات بدلیں")}
            </button>
          </div>
        ) : (
          <Roadmap
            key={a!.id + b!.id}
            ur={ur}
            g={g}
            data={r}
            steps={stages}
            selected={selected}
            highlight={highlighted}
            onFocus={setStage}
            onStop={locateStop}
            onSelect={(i) => {
              setSelected(i)
              setStage(-1)
              const via = r.picks[i].trip.legs.map((l) => l.route).join(",")
              history.replaceState(
                null,
                "",
                pathFor(a!, b!, prefs) + (i ? "&via=" + encodeURIComponent(via) : ""),
              )
            }}
            onInfo={() => setInfo(true)}
            compareLink={compareLink}
            onOpen={(id) => {
              setTripReturn(selectedPath)
              move("/routes/" + id)
            }}
          />
        )}
      </>
    )
  }
  function sourceSwitch(planning = false) {
    const link = planning ? "/plan" : "/routes"
    return (
      <div className={"sourcePick" + (planning ? " planPick" : "")}>
        <span>{t("Data source", "ڈیٹا کا ذریعہ")}</span>
        <select
          value={guide ? "guide" : "network"}
          aria-label="Data source"
          onChange={(e) => {
            location.assign(link + (e.target.value === "guide" ? "" : "?source=network"))
          }}
        >
          <option value="guide">RastaYaar</option>
          <option value="network">{t("Extended network", "مزید روٹس")}</option>
        </select>
      </div>
    )
  }
  function estimate(r: Route) {
    return r.rule.type === "choice" ? t("Rs 80 or 120", "۸۰ یا ۱۲۰ روپے") : money(prices(r), ur)
  }
  const services = useMemo(
    () => Object.entries(names).filter(([key]) => db.routes.some((r) => r.cat === key)),
    [db],
  )
  const filtered = useMemo(() => {
    const match = normalize(query)
    const related = new Set(g.search(query, db.stops.length, true).map((s) => s.id))
    const order = (r: Route) =>
      normalize(r.code) === match
        ? -2
        : r.status === "suspended"
          ? 4
          : r.cat === "pink"
            ? 3
            : r.status === "unverified"
              ? 2
              : 0
    return db.routes
      .filter(
        (r) =>
          (!cat || r.cat === cat) &&
          (!cap || (prices(r)?.[1] ?? Infinity) <= cap) &&
          (!match ||
            normalize(code(r)).includes(match) ||
            normalize(names[r.cat]).includes(match) ||
            r.labels?.some((label) => normalize(label).includes(match)) ||
            r.stops.some((s) => related.has(s))),
      )
      .sort((a, b) => order(a) - order(b))
  }, [query, cat, cap, g, db])
  const areas = useMemo(
    () =>
      view !== "areas"
        ? []
        : (query ? g.search(query, db.stops.length, true) : db.stops)
            .filter((s) => g.serves[s.id]?.length)
            .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })),
    [g, db, view, query],
  )
  function routes() {
    const tabs = [
      ["routes", t("Routes", "روٹس")],
      ["areas", t("Stops & areas", "علاقے")],
      ["fares", t("Fares", "کرایے")],
    ] as const
    function selectTab(key: typeof view) {
      setView(key)
      const tabURL = home + (key === "routes" ? "" : (guide ? "?" : "&") + "view=" + key)
      window.history.replaceState(null, "", tabURL)
      setCat("")
      setQuery("")
      setArea(undefined)
      setCap(0)
      setFocus(undefined)
      top()
    }
    return (
      <>
        <div className="catalogHead">
          <h1>{t("Karachi bus routes", "کراچی بس روٹس")}</h1>
          <p>
            {db.routes.length} {t("routes", "روٹس")} <em /> {db.stops.length}{" "}
            {t("stops & areas", "اسٹاپ اور علاقے")} <em /> {services.length} {t("services", "سروسز")}
          </p>
        </div>
        {sourceSwitch()}
        <button className="primary planNow" onClick={() => move(planner)}>
          <RouteIcon size={21} />
          {t("Find buses & fares", "بس اور کرایہ تلاش کریں")}
        </button>
        <div className="subnav">
          {tabs.map(([k, v]) => (
            <button key={k} aria-pressed={view === k} onClick={() => selectTab(k)}>
              {v}
            </button>
          ))}
        </div>
        {view !== "fares" && (
          <div className="searchBar">
            <Search size={19} />
            <input
              placeholder={
                view === "areas"
                  ? t("Find an area or stop", "اسٹاپ یا علاقہ تلاش کریں")
                  : t("Search route, area or stop", "روٹ یا اسٹاپ تلاش کریں")
              }
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setArea(undefined)
                setFocus(undefined)
              }}
            />
            {query && (
              <button aria-label="Clear" onClick={() => setQuery("")}>
                <X size={16} />
              </button>
            )}
          </div>
        )}
        {view === "routes" && (
          <>
            <div className="two filters">
              <select value={cat} aria-label="Service" onChange={(e) => setCat(e.target.value)}>
                <option value="">{t("All services", "تمام سروسز")}</option>
                {services.map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select aria-label="Maximum fare" value={cap} onChange={(e) => setCap(+e.target.value)}>
                <option value={0}>{t("Any fare", "کوئی بھی کرایہ")}</option>
                {(guide ? [80, 120, 200] : [55, 80, 100, 120, 150]).map((v) => (
                  <option key={v} value={v}>
                    {t("Up to Rs ", "حد ")}
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <p className="catalogMeta">
              <b>
                {filtered.length} {t(filtered.length === 1 ? "route" : "routes", "روٹس")}
              </b>
              <span>{t("Estimated fare per ride", "فی سفر تخمینی کرایہ")}</span>
            </p>
            <div className="route-list">
              {filtered.map((r) => (
                <button className="routeRow" key={r.id} onClick={() => move(detail(r))}>
                  <span className="lineHead">
                    <Badge r={r} />
                    <b>{estimate(r)}</b>
                  </span>
                  <b>
                    {ur ? label(g.stops[r.stops[0]]) : r.labels?.[0] || label(g.stops[r.stops[0]])}{" "}
                    <ArrowRight className="flow" size={15} />{" "}
                    {ur
                      ? label(g.stops[r.stops.at(-1)!])
                      : r.labels?.at(-1) || label(g.stops[r.stops.at(-1)!])}
                  </b>
                  <small>
                    {names[r.cat]} · {r.stops.length} {t("stops", "اسٹاپ")}{" "}
                    {r.status === "suspended" ? (
                      <strong className="warning"> · {t("Inactive", "بند")}</strong>
                    ) : showLocal(r) ? (
                      <strong className="warning"> · {t("Unverified", "غیر تصدیق شدہ")}</strong>
                    ) : r.cat === "pink" ? (
                      t(" · Women only", " · صرف خواتین")
                    ) : (
                      ""
                    )}
                  </small>
                </button>
              ))}
            </div>
          </>
        )}
        {view === "areas" && (
          <>
            <p className="catalogMeta">
              <b>
                {areas.length}{" "}
                {t(areas.length === 1 ? "stop or area" : "stops & areas", "اسٹاپ اور علاقے")}
              </b>
              <span>{t("Select a stop for buses", "اسٹاپ منتخب کریں")}</span>
            </p>
            <div className="route-list">
              {areas.map((s) => (
                <div key={s.id} className="areaRow">
                  <button
                    onClick={() => {
                      const v = area === s ? undefined : s
                      setArea(v)
                      setFocus(v)
                    }}
                  >
                    <MapPin size={17} />
                    <span>{label(s)}</span>
                    <small>
                      {g.serves[s.id].length} <BusFront size={14} />
                    </small>
                    <ChevronDown size={15} className={area === s ? "turn" : ""} />
                  </button>
                  {area === s && (
                    <div className="areaChoice">
                      {s.aliases?.length ? <small>{s.aliases.join(" · ")}</small> : null}
                      {!s.p && (
                        <small>
                          {t("Stop list only · Map position unavailable", "نقشے پر مقام دستیاب نہیں")}
                        </small>
                      )}
                      {(guide || s.p) && (
                        <div className="badges">
                          <button className="textBtn" onClick={() => choose(s, 0)}>
                            {t("Start here", "یہاں سے")}
                          </button>
                          <button className="textBtn" onClick={() => choose(s, 1)}>
                            {t("End here", "یہاں تک")}
                          </button>
                        </div>
                      )}
                      <div className="badges">
                        {g.serves[s.id].map((r) => (
                          <button key={r.id} onClick={() => move(detail(r))}>
                            <Badge r={r} />
                            {r.status === "suspended" && <small> {t("Inactive", "بند")}</small>}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
        {view === "fares" && (
          <>
            <p className="fareInfo">
              {t(
                "Estimates per boarding. Select a service to browse its routes.",
                "فی بس تخمینی کرایہ۔ روٹ دیکھنے کے لیے سروس منتخب کریں۔",
              )}
            </p>
            <div className="route-list">
              {services.map(([k, v]) => {
                const rows = db.routes.filter((r) => r.cat === k)
                const bands = [...new Set(rows.map(estimate))]
                return (
                  <button
                    className="fareRow"
                    key={k}
                    onClick={() => {
                      selectTab("routes")
                      setCat(k)
                    }}
                  >
                    <span className="fareIcon" style={{ "--c": colors[k] } as CSSProperties}>
                      <BusFront size={21} />
                    </span>
                    <span>
                      <b>{v}</b>
                      <small>
                        {rows.length} {t(rows.length === 1 ? "route" : "routes", "روٹس")}
                      </small>
                    </span>
                    <strong>{bands.join(" / ")}</strong>
                    <ChevronRight className="chev" size={16} />
                  </button>
                )
              })}
            </div>
            <p className="notice">
              {guide
                ? t(
                    "Rs 30–200 is a range for local buses. The actual price depends on distance. Rs 80 or 120 means one of two fares may apply. Confirm before boarding.",
                    "مقامی کرایہ فاصلے کے مطابق بدلتا ہے۔ سوار ہونے سے پہلے تصدیق کر لیں۔",
                  )
                : t(
                    "The extended network uses separate distance rules. See each route for its fare source.",
                    "مزید روٹس کے کرایے الگ قواعد سے شمار ہوتے ہیں۔",
                  )}
            </p>
          </>
        )}
        {((view === "routes" && !filtered.length) || (view === "areas" && !areas.length)) && (
          <div className="no">
            <Search />
            <h2>{t("No matches found", "کوئی نتیجہ نہیں")}</h2>
            <button className="textBtn" onClick={() => selectTab(view)}>
              {t("Clear filters", "فلٹر ہٹائیں")}
            </button>
          </div>
        )}
        {guide && (
          <div className="guideLink">
            <a href={"https://www.rastayaar.com/" + view} target="_blank" rel="noreferrer">
              RastaYaar <ExternalLink size={13} />
            </a>{" "}
            · {db.revision}
          </div>
        )}
      </>
    )
  }

  function routeView(r: Route) {
    const list = reverse ? [...r.stops].reverse() : r.stops,
      x = g.stops[list[0]],
      y = g.stops[list.at(-1)!]
    return (
      <>
        <div className="row">
          <button className="back" onClick={() => move(tripReturn || home)}>
            <ArrowLeft size={18} />
            {tripReturn ? t("Back to journey", "سفر پر واپس") : t("All bus routes", "تمام بس روٹس")}
          </button>
          {actions({
            path: detail(r),
            name: code(r) + " · " + names[r.cat],
            sub: x.name + " → " + y.name,
          })}
        </div>
        <div className="badges">
          <Badge r={r} />
          {names[r.cat] !== code(r) && <small>{names[r.cat]}</small>}
        </div>
        <h1 className="smallTitle">
          {ur ? label(x) : r.labels?.[reverse ? r.stops.length - 1 : 0] || label(x)}{" "}
          <ArrowRight size={20} className="flow" />{" "}
          {ur ? label(y) : r.labels?.[reverse ? 0 : r.stops.length - 1] || label(y)}
        </h1>
        <button
          className="textBtn"
          onClick={() => {
            setReverse(!reverse)
            setFocus(undefined)
          }}
        >
          <ArrowUpDown size={15} />
          {t("Reverse direction", "سمت بدلیں")}
        </button>
        {r.status === "suspended" ? (
          <div className="notice inactive">
            {t(
              "Inactive according to SMTA. Excluded from trip planning.",
              "ایس ایم ٹی اے کے مطابق یہ روٹ بند ہے۔",
            )}
          </div>
        ) : !guide && (!x.p || !y.p) ? null : (
          <button
            className="primary compare"
            onClick={() =>
              run(x, y, {
                ...prefs,
                local: showLocal(r) || prefs.local,
                pink: r.cat === "pink" || prefs.pink,
              })
            }
          >
            <Search size={18} />
            {t("Compare fares for this trip", "اس سفر کے کرایے دیکھیں")}
          </button>
        )}
        {(showLocal(r) || r.cat === "pink") && (
          <div className="notice">
            {r.cat === "pink"
              ? t("Women only", "صرف خواتین")
              : t(
                  "Unverified local service. Confirm it is running before travelling.",
                  "غیر تصدیق شدہ سروس۔ سفر سے پہلے تصدیق کریں۔",
                )}
          </div>
        )}
        <div className="routeStats">
          <p>
            <Wallet size={17} /> {estimate(r)} · {t("per boarding", "فی سواری")}
          </p>
          <p>
            <Clock3 size={17} />{" "}
            <bdi dir="ltr">{r.hours || t("Hours unavailable", "اوقات دستیاب نہیں")}</bdi>
          </p>
          {r.rule.slabs?.map((f, i) => (
            <small key={i}>
              {f.up_to_km ? t("Up to ", "تک ") + f.up_to_km + " km" : t("Longer rides", "طویل سفر")} · Rs{" "}
              {f.fare}
            </small>
          ))}
          <small>
            {guide ? t("RastaYaar snapshot", "راستہ یار ڈیٹا") : t("Route checked", "آخری تصدیق")}{" "}
            <bdi dir="ltr">{r.checked}</bdi>{" "}
            {r.rule.as_of ? (
              <>
                {t(" · Fare data ", " · کرایہ ")}
                <bdi dir="ltr">{r.rule.as_of}</bdi>
              </>
            ) : (
              ""
            )}
          </small>
          {guide && r.base && (
            <a href={"/routes/" + r.base} className="crossLink">
              {t("View extended network listing", "مزید روٹس کی فہرست میں دیکھیں")}
            </a>
          )}
          <div className="sources">
            {[...new Set([...r.sources, r.rule.source_url].filter(Boolean))].map((v, i) => (
              <a key={i} href={v} rel="noreferrer" target="_blank">
                {guide
                  ? v?.includes("smta.")
                    ? "SMTA"
                    : i === 0
                      ? "RastaYaar"
                      : t("Fare guide", "کرایے")
                  : t("Source", "ذریعہ") + " " + (i + 1)}{" "}
                <ExternalLink size={12} />
              </a>
            ))}
            <button className="textBtn" onClick={() => setInfo(true)}>
              {t("Data notes", "مزید معلومات")}
            </button>
          </div>
        </div>
        <h2>
          {list.length} {t("stops", "اسٹاپ")}
        </h2>
        <p className="summary">
          {t("Select a stop to see connecting buses.", "مزید بسیں دیکھنے کے لیے اسٹاپ منتخب کریں۔")}
        </p>
        <div
          className="timeline"
          style={
            {
              "--c":
                (r.base || r.id) === "red-r2"
                  ? "#8054d7"
                  : r.id === "ry-orange-line"
                    ? "#ed8222"
                    : colors[r.cat],
            } as CSSProperties
          }
        >
          {list.map((id, i) => {
            const s = g.stops[id],
              near = g.serves[id].filter((v) => v.id !== r.id)
            return (
              <div key={i} className={"station " + (focus === s ? "here" : "")}>
                <button onClick={() => setFocus(focus === s ? undefined : s)}>
                  <i />
                  <span>
                    {ur ? label(s) : r.labels?.[reverse ? r.stops.length - 1 - i : i] || label(s)}
                    {!s.p ? " · " + t("Unmapped", "مقام نامعلوم") : s.approx ? " ≈" : ""}
                  </span>
                  <ChevronDown size={16} />
                </button>
                {focus === s && (
                  <div className="connections">
                    {(s.p || guide) && (
                      <div className="badges">
                        {[t("Start here", "یہاں سے"), t("End here", "یہاں تک")].map((v, k) => (
                          <button key={k} className="textBtn" onClick={() => choose(s, k)}>
                            {v}
                          </button>
                        ))}
                      </div>
                    )}
                    {near.length ? (
                      near.map((v) => (
                        <button key={v.id} onClick={() => move(detail(v))}>
                          <Badge r={v} />
                        </button>
                      ))
                    ) : (
                      <small>{t("No other listed buses here.", "یہاں کوئی دوسری بس درج نہیں۔")}</small>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <div className="notice">
          {t(
            "Reverse service follows the listed stops in reverse. Actual stops may differ. ≈ indicates an approximate position.",
            "واپسی پر اسٹاپ مختلف ہو سکتے ہیں۔ ≈ تخمینی مقام ہے۔",
          )}
        </div>
      </>
    )
  }
  const nav = [
    { id: "plan", icon: RouteIcon, name: t("Plan a trip", "سفر تلاش کریں"), path: planner },
    { id: "routes", icon: BusFront, name: t("Bus routes", "بس روٹس"), path: home },
    {
      id: "saved",
      icon: Bookmark,
      name: t("Saved", "محفوظ"),
      path: guide ? "/saved" : "/saved?source=network",
    },
  ]
  return (
    <main dir={ur ? "rtl" : "ltr"} className={ur ? "urdu" : ""}>
      <header>
        <button dir="ltr" className="brand" onClick={() => move(planner)}>
          <img src="/favicon.svg" alt="" width={43} height={43} />
          <span>
            Safar<span>Saathi</span>
          </span>
        </button>
        <nav>
          {nav.map((v) => (
            <button
              className={page === v.id ? "current" : ""}
              aria-current={page === v.id ? "page" : undefined}
              key={v.id}
              onClick={() => (v.id === "routes" ? directory("routes") : move(v.path))}
            >
              <v.icon size={19} />
              {v.name}
            </button>
          ))}
        </nav>
        <div className="right">
          <span className="city">
            <MapPin size={17} />
            {t("Karachi", "کراچی")}
          </span>
          <div className="lang" dir="ltr">
            {["EN", "اردو"].map((v, i) => (
              <button
                lang={i ? "ur" : "en"}
                key={i}
                className={ur === !!i ? "on" : ""}
                onClick={() => {
                  setUr(!!i)
                  save("ur", !!i)
                }}
              >
                {v}
              </button>
            ))}
          </div>
          <button className="help" aria-label="About Safar Saathi" onClick={() => setInfo(true)}>
            <CircleHelp size={21} />
          </button>
        </div>
      </header>
      <div
        className={
          "workspace" + (trip ? " withTrip" : planning ? " tripSearch" + (place ? " hasPlace" : "") : "")
        }
      >
        <aside ref={pane} className={active >= 0 ? "open" : ""}>
          {page === "plan" ? (
            busy ? (
              <div className="routeBusy" role="status">
                <LoaderCircle className="spin" />
                <h2>{t("Planning your journey", "سفر تلاش کر رہے ہیں")}</h2>
                <p>
                  {t("Checking buses, transfers and walking paths…", "بس اور پیدل راستے دیکھ رہے ہیں")}
                </p>
                <button className="textBtn" onClick={edit}>
                  {t("Edit journey", "سفر تبدیل کریں")}
                </button>
              </div>
            ) : results ? (
              journeys()
            ) : (
              plan()
            )
          ) : page === "routes" ? (
            route ? (
              routeView(route)
            ) : (
              routes()
            )
          ) : (
            <>
              <div className="heading">
                <h1>{t("Saved", "محفوظ")}</h1>
                <p>{t("Journeys and bus routes on this device.", "اس ڈیوائس پر محفوظ سفر اور روٹس۔")}</p>
              </div>
              {saved.length ? (
                visits(saved, true)
              ) : (
                <div className="no">
                  <Bookmark />
                  <h2>{t("No saved journeys yet", "ابھی کوئی سفر محفوظ نہیں")}</h2>
                  <p>
                    {t(
                      "Use the bookmark on a journey or bus route to keep it here.",
                      "سفر محفوظ کرنے کے لیے بک مارک دبائیں۔",
                    )}
                  </p>
                  <button className="primary" onClick={() => move(planner)}>
                    {t("Plan a journey", "سفر تلاش کریں")}
                  </button>
                </div>
              )}
            </>
          )}
        </aside>
        <CityMap
          places={places}
          planning={planning}
          boardList={boards}
          boardIndex={stationIndex}
          onBoard={selectStation}
          onReset={() => setFocus(undefined)}
          graph={g}
          route={route}
          trip={trip}
          stages={stages}
          stage={highlighted}
          onStage={setStage}
          from={page === "plan" ? a : undefined}
          to={page === "plan" ? b : undefined}
          focus={focus}
          ur={ur}
          onRoute={(id) => {
            if (place) setTripReturn(boardPath(a, b, prefs, board?.stop.id))
            move("/routes/" + id)
          }}
          onPick={pick}
          mode={mode}
          setMode={setMode}
          onGPS={() => gps()}
          reverse={reverse}
        />
      </div>
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
      {(info || copy) && (
        <div
          className="overlay"
          onClick={() => {
            setInfo(false)
            setCopy("")
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Information"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close"
              autoFocus
              aria-label="Close"
              onClick={() => {
                setInfo(false)
                setCopy("")
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setInfo(false)
                  setCopy("")
                }
              }}
            >
              <X />
            </button>
            {copy ? (
              <>
                <h2>{t("Share this link", "لنک شیئر کریں")}</h2>
                <input value={copy} readOnly onFocus={(e) => e.target.select()} />
              </>
            ) : (
              <>
                <h2>{t("About Safar Saathi", "سفر ساتھی کے بارے میں")}</h2>
                <p>
                  {t(
                    "Type “NIPA se Tower” in From for a quick search, or select each stop separately.",
                    "روانگی میں نیپا سے ٹاور لکھیں یا الگ الگ اسٹاپ چنیں۔",
                  )}
                </p>
                <p>
                  {t(
                    "The RastaYaar guide includes local buses by default. The extended network is a separate source with different fares and stop lists. Both allow up to two changes and exclude suspended routes. Pink Bus is opt-in. Map pins are approximate.",
                    "راستہ یار میں مقامی بسیں شامل ہیں۔ دونوں ذرائع کے کرایے اور اسٹاپ مختلف ہو سکتے ہیں۔ بند روٹس سفر میں شامل نہیں ہیں۔",
                  )}
                </p>
                <p>
                  {t(
                    "Fare estimates are per boarding, ranked by the upper end of each range. Missing fares are excluded from comparison. Distances follow available route geometry. Dashed segments and area centres are approximate.",
                    "ہر بس کا کرایہ الگ شمار ہوتا ہے۔ موازنے میں زیادہ سے زیادہ تخمینہ استعمال ہوتا ہے۔ نامعلوم کرایے شامل نہیں۔",
                  )}
                </p>
                <p>
                  {t(
                    "Time assumes 18 km/h by bus, 4.5 km/h on foot and 5 minutes per change, excluding traffic and waiting. The browser checks local OpenStreetMap paths for walking legs in shortlisted journeys. Access from each pin to the path is approximate. Where a path is unavailable, the estimate is straight-line distance × 1.25. Transfers allow up to 220 m between stops. Check crossings and service locally. No live tracking.",
                    "وقت کا اندازہ بس کی رفتار 18، پیدل 4.5 کلومیٹر فی گھنٹہ اور ہر تبدیلی کے لیے 5 منٹ ہے۔ انتظار اور ٹریفک شامل نہیں۔ لائیو ٹریکنگ دستیاب نہیں۔",
                  )}
                </p>
                <p>
                  {t(
                    "Home and saved journeys stay in this browser. Journey URLs can contain precise coordinates. Walking directions open Google Maps. Local walking data and landmarks come from OpenStreetMap via Geofabrik.",
                    "محفوظ سفر اسی براؤزر میں رہتے ہیں۔ شیئر کردہ لنک میں مقام ہو سکتا ہے۔",
                  )}
                </p>
                <small>
                  <a href="https://www.rastayaar.com/routes">RastaYaar route guide</a> ·{" "}
                  <a href="https://www.rastayaar.com/fares">Estimated fares</a> ·{" "}
                  <a href="https://smta.gos.pk/routes">SMTA</a>
                  <br />
                  Reference stop coordinates and modified map database under{" "}
                  <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a> ·{" "}
                  <a href="https://github.com/ShahzebSpeaks/pakistan-bus-routes">
                    Pakistan Bus Routes contributors
                  </a>{" "}
                  · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> ·
                  OpenFreeMap · OpenMapTiles · Leaflet
                </small>
                <div className="sources">
                  <a download href={guide ? "/data/guide.json" : "/data/network.json"}>
                    Stops & fares
                  </a>
                  <a download href={guide ? "/data/guide-lines.json" : "/data/lines.json"}>
                    Route geometry
                  </a>
                  <a href="/data/ATTRIBUTION.md">Attribution</a>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  )
}
