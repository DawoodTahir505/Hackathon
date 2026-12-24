"use client"
import { useEffect, useState, useRef } from "react"
import type { StopBoard } from "../core/engine"
import { type Stage, type Place, metres } from "../core/stages"
import {
  ChevronLeft,
  ChevronRight,
  Map as MapIcon,
  Plus,
  Minus,
  LocateFixed,
  Layers3,
  Maximize,
  MapPin,
  Check,
  X,
} from "lucide-react"
import { code, colors, type Graph, type Stop, type Route, type Trip, type Coord } from "../core/engine"
type Paths = Record<string, Coord[][]>
type Leaf = any
const districts: [number, number, string][] = [
  [24.862, 67.009, "Karachi"],
  [24.984, 67.039, "North Karachi"],
  [24.945, 67.075, "Federal B Area"],
  [24.92, 67.084, "Gulshan-e-Iqbal"],
  [24.944, 67.013, "Orangi Town"],
  [24.905, 67.025, "Nazimabad"],
  [24.873, 66.986, "Lyari"],
  [24.853, 67.044, "Saddar"],
  [24.822, 67.017, "Clifton"],
  [24.805, 67.06, "DHA"],
  [24.82, 67.154, "Korangi"],
  [24.914, 67.142, "Gulistan-e-Johar"],
  [24.893, 67.205, "Malir"],
  [24.852, 67.193, "Landhi"],
  [24.946, 67.207, "Malir Cantt"],
  [24.905, 67.168, "Jinnah Intl. Airport"],
  [24.871, 67.081, "PECHS"],
  [24.847, 66.954, "Keamari"],
  [24.928, 66.965, "Baldia Town"],
  [24.966, 67.11, "Sohrab Goth"],
  [25.016, 67.118, "Gadap Town"],
  [24.856, 67.124, "Shah Faisal"],
  [24.96, 66.959, "Mominabad"],
  [25.005, 67.063, "Surjani Town"],
  [24.906, 67.048, "Liaquatabad"],
  [24.803, 66.973, "Arabian Sea"],
  [24.88, 67.257, "Quaidabad"],
  [24.968, 67.16, "Scheme 33"],
  [24.847, 67.072, "Defence"],
  [24.959, 67.04, "North Nazimabad"],
]
const sample = ["orange-orange", "red-r2", "red-r10", "ev-ev3", "red-r1", "green-green"]
const palette: Record<string, string> = { "red-r2": "#8054d7", "red-r10": "#df424a" }
const tint = (r: Route) =>
  palette[r.base || r.id] || (r.id === "ry-orange-line" ? "#f58a18" : colors[r.cat])
let init: Promise<any> | undefined
function leaflet() {
  if (!init)
    init = new Promise((resolve, reject) => {
      const s = document.createElement("script")
      s.src = "/vendor/leaflet.js"
      s.onload = () => resolve((window as any).L)
      s.onerror = reject
      document.head.appendChild(s)
    })
  return init
}
const cache = new Map<string, Promise<Record<string, Path2D>>>()
let centre: Promise<Record<string, unknown>> | undefined
function getTile(key: string) {
  const [z, x, y] = key.split("-").map(Number)
  if (z === 12 && x >= 2809 && x <= 2812 && y >= 1754 && y <= 1757) {
    centre ??= fetch("/map/central.json").then((r) => r.json() as Promise<Record<string, unknown>>)
    return centre.then((d) => d[key]).catch(() => fetch("/map/" + key + ".json").then((r) => r.json()))
  }
  return fetch("/map/" + key + ".json").then((r) => r.json())
}
function basemap(L: Leaf, map: Leaf) {
  const layer = L.gridLayer({ tileSize: 256, minZoom: 9, maxZoom: 17, keepBuffer: 1, noWrap: true })
  layer.createTile = (c: any, done: any) => {
    const el = document.createElement("canvas")
    el.width = el.height = 512
    const ctx = el.getContext("2d")!
    ctx.fillStyle = "#eef1ef"
    ctx.fillRect(0, 0, 512, 512)
    const z = c.z
    async function paint(level: number, x: number, y: number) {
      const n = 2 ** (z - level),
        ox = (x * n - c.x) * 512,
        oy = (y * n - c.y) * 512
      if (x < 2808 || x > 2814 || y < 1752 || y > 1757) {
        x = Math.floor(x / 4)
        y = Math.floor(y / 4)
        if (x < 701 || x > 704 || y < 437 || y > 439) return
        level = 10
      }
      const key = [level, x, y].join("-")
      if (!cache.has(key))
        cache.set(
          key,
          getTile(key).then((data) =>
            Object.fromEntries(
              Object.entries(data as Record<string, string>).map(([k, v]) => [
                k,
                new Path2D(v as string),
              ]),
            ),
          ),
        )
      const paths = await cache.get(key)!
      const scale = 2 ** (z - level),
        u = (512 * scale) / 4096
      ctx.save()
      ctx.beginPath()
      ctx.rect(ox, oy, n * 512, n * 512)
      ctx.clip()
      ctx.setTransform(u, 0, 0, u, (x * scale - c.x) * 512, (y * scale - c.y) * 512)
      ctx.lineJoin = "round"
      ctx.lineCap = "round"
      function fill(k: string, color: string) {
        if (paths[k]) {
          ctx.fillStyle = color
          ctx.fill(paths[k], "evenodd")
        }
      }
      function line(k: string, color: string, w: number) {
        if (paths[k]) {
          ctx.strokeStyle = color
          ctx.lineWidth = (w * 2) / u
          ctx.stroke(paths[k])
        }
      }
      fill("plot", "#e3e8e7")
      fill("green", "#cce6cb")
      fill("sand", "#f7e9c5")
      fill("water", "#acdbee")
      line("river", "#abd8e8", 1.5)
      line("runway", "#cad1d1", 4)
      const b = Math.max(0.65, 2 ** ((z - 12) * 0.49))
      line("small", "#ffffff", 0.95 * b)
      line("local", "#ffffff", 1.7 * b)
      line("rail", "#c2ccce", 1.1 * b)
      line("second", "#d8dfde", 3.3 * b)
      line("main", "#d6dcda", 4.3 * b)
      line("highway", "#e8d6ac", 5.2 * b)
      line("second", "#ffffff", 2.5 * b)
      line("main", "#fffefd", 3.45 * b)
      line("highway", "#fff2cc", 4 * b)
      ctx.restore()
    }
    const size = 2 ** (12 - z),
      tasks: Promise<void>[] = []
    for (let x = Math.floor(c.x * size); x < Math.ceil((c.x + 1) * size); x++)
      for (let y = Math.floor(c.y * size); y < Math.ceil((c.y + 1) * size); y++)
        tasks.push(paint(12, x, y))
    Promise.all(tasks)
      .then(() => done(null, el))
      .catch(() => done(null, el))
    return el
  }
  layer.addTo(map)
  const labels = L.layerGroup().addTo(map)
  let extra: typeof districts = []
  function redraw() {
    labels.clearLayers()
    const boxes: number[][] = [],
      used = new Set<string>()
    const z = map.getZoom()
    for (const [a, b, name] of z >= 13 ? [...districts, ...extra] : districts) {
      if (used.has(name)) continue
      used.add(name)
      const p = map.latLngToContainerPoint([a, b])
      if (!map.getBounds().pad(0.18).contains([a, b])) continue
      const big = name === "Karachi",
        sea = name === "Arabian Sea"
      if ((big || sea) && z > 13) continue
      const w = name.length * (big ? 8 : 3.6) + 6,
        h = big ? 22 : 13
      if (boxes.some(([x, y, r, t]) => Math.abs(p.x - x) < r + w && Math.abs(p.y - y) < t + h)) continue
      boxes.push([p.x, p.y, w, h])
      const span = document.createElement("span")
      span.textContent = name
      L.marker([a, b], {
        interactive: false,
        keyboard: false,
        pane: "shadowPane",
        icon: L.divIcon({
          className: "district" + (big ? " major" : sea ? " sea" : ""),
          html: span,
          iconSize: [0, 0],
        }),
      }).addTo(labels)
    }
  }
  map.on("moveend zoomend", redraw)
  fetch("/map/places.json")
    .then((r) => r.json())
    .then((p) => {
      extra = p as typeof districts
      if (map._container && map._mapPane) redraw()
    })
    .catch(() => {})
  redraw()
}
type Props = {
  graph: Graph
  planning: boolean
  boardList: StopBoard[]
  boardIndex: number
  onBoard: (n: number) => void
  onReset: () => void
  places: Place[]
  route?: Route
  trip?: Trip
  stages: Stage[]
  stage: number
  onStage: (i: number) => void
  from?: Stop
  to?: Stop
  focus?: Stop
  onRoute: (id: string) => void
  onPick: (p: Coord, k: number) => void
  onGPS: () => void
  ur: boolean
  mode: number
  setMode: (i: number) => void
  reverse: boolean
}
export default function CityMap(props: Props) {
  const { graph: g, route, trip, stages, stage, from, to, focus, ur, mode, setMode, reverse } = props
  const current = stages[stage]
  const { planning, boardList, boardIndex } = props
  const station = boardList[boardIndex]
  const single = planning && !!from !== !!to
  const ref = useRef<HTMLDivElement>(null),
    callbacks = useRef(props)
  callbacks.current = props
  const [ctx, setCtx] = useState<{ map: Leaf; L: Leaf; lines: Paths }>()
  const [pin, setPin] = useState<Coord>(),
    [layer, setLayer] = useState(true),
    [fail, setFail] = useState(false),
    [tick, setTick] = useState(0)
  const t = (a: string, b: string) => (ur ? b : a)
  useEffect(() => {
    let dead = false,
      map: Leaf,
      observer: ResizeObserver
    Promise.all([
      leaflet(),
      fetch(g.guide ? "/data/guide-lines.json" : "/data/lines.json").then((r) => r.json()),
    ])
      .then(([L, lines]) => {
        if (dead || !ref.current) return
        map = L.map(ref.current, {
          zoomControl: false,
          attributionControl: false,
          zoomSnap: 0.25,
          zoomDelta: 0.5,
          minZoom: 10,
          maxZoom: 17,
          maxBounds: [
            [24.48, 66.53],
            [25.58, 67.93],
          ],
          preferCanvas: true,
          zoomAnimation: false,
        }).setView([24.897, 67.081], 11.75)
        basemap(L, map)
        map.on("click", (e: any) => {
          const p: Coord = [e.latlng.lat, e.latlng.lng]
          if (callbacks.current.mode >= 0) callbacks.current.onPick(p, callbacks.current.mode)
          else if (!callbacks.current.trip) setPin(p)
        })
        let width = map.getSize().x,
          height = map.getSize().y
        observer = new ResizeObserver(() => {
          map.invalidateSize()
          const size = map.getSize()
          if (size.x !== width || size.y !== height) {
            width = size.x
            height = size.y
            setTick((prev) => prev + 1)
          }
        })
        observer.observe(ref.current)
        setCtx({ map, L, lines: lines as Paths })
      })
      .catch(() => setFail(true))
    return () => {
      dead = true
      observer?.disconnect()
      map?.remove()
    }
  }, [])
  useEffect(() => {
    setPin(undefined)
  }, [route, trip, from, to, mode])
  useEffect(() => {
    if (!ctx) return
    const { map, L, lines } = ctx
    map.invalidateSize({ pan: false })
    const group = L.layerGroup().addTo(map),
      bounds: Coord[] = []
    const overview = !route && !trip
    const paneWidth =
      planning && window.matchMedia("(min-width:861px)").matches
        ? (document.querySelector("aside")?.getBoundingClientRect().width || 404) + 40
        : 0
    const left = ur ? 0 : paneWidth,
      right = ur ? paneWidth : 0
    const fitPlace = (p: Coord, zoom: number) => {
      const projected = map.project(p, zoom)
      map.setView(map.unproject(projected.subtract([(left - right) / 2, 0]), zoom), zoom, {
        animate: false,
      })
    }
    const mark = (p: Coord, label: string, cl: string, color: string, click?: () => void) => {
      const el = document.createElement("div")
      el.className = cl
      el.style.setProperty("--c", color)
      if (cl === "lineTag")
        el.innerHTML =
          '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1"><rect x="5" y="3" width="14" height="16" rx="3"/><path d="M5 12h14M8 15h1m6 0h1M8 19v3m8-3v3M8 6h8"/></svg>'
      el.appendChild(document.createTextNode(label))
      const m = L.marker(p, {
        icon: L.divIcon({ html: el, className: "mark", iconSize: [0, 0] }),
        title: label,
        interactive: !!click,
        keyboard: !!click,
        zIndexOffset: cl === "lineTag" ? 500 : 900,
      }).addTo(group)
      if (click) m.on("click", click)
    }
    function line(ps: Coord[], color: string, weight: number, dashed = false, onClick?: () => void) {
      L.polyline(ps, { color: "#fff", opacity: 0.93, weight: weight + 3, interactive: false }).addTo(
        group,
      )
      const poly = L.polyline(ps, {
        color,
        weight,
        dashArray: dashed ? "5 7" : undefined,
        interactive: !!onClick,
        bubblingMouseEvents: false,
      }).addTo(group)
      if (onClick) poly.on("click", onClick)
    }
    function draw(r: Route, i = 0, j = r.stops.length - 1, idx = -1) {
      const color = idx < 0 ? tint(r) : stages[idx].tint,
        start = Math.min(i, j),
        end = Math.max(i, j)
      const open = () => (idx < 0 ? callbacks.current.onRoute(r.id) : callbacks.current.onStage(idx))
      const pts: Coord[] = [],
        stations: Stop[] = []
      for (let a = start; a <= end; a++) {
        const p = g.stops[r.stops[a]].p
        if (p) {
          if (g.guide && a > start && !g.stops[r.stops[a - 1]].p && pts.length) {
            line([pts[pts.length - 1], p], color, 3, true, overview || idx >= 0 ? open : undefined)
          }
          pts.push(p)
          stations.push(g.stops[r.stops[a]])
          if (!overview) bounds.push(p)
        }
        if (a === end) continue
        const ps = lines[r.id]?.[a]
        if (ps?.length)
          line(
            ps,
            color,
            overview ? 4.25 : 5,
            r.gaps.includes(a),
            overview || idx >= 0 ? open : undefined,
          )
      }
      pts.forEach((p, k) => {
        if (overview && k % 2 !== 0 && k !== pts.length - 1) return
        const dot = L.circleMarker(p, {
          radius: k === 0 || k === pts.length - 1 ? 5 : overview ? 3.2 : 4.2,
          color,
          weight: 2.2,
          fillColor: "#fff",
          fillOpacity: 1,
          bubblingMouseEvents: false,
        }).addTo(group)
        const s = stations[k]
        if (overview) dot.on("click", open)
        else {
          const label = document.createElement("span")
          label.textContent = (ur && s.ur) || s.name
          dot.bindPopup(label)
        }
      })
      const ratio: Record<string, number> = {
        "green-green": 0.37,
        "orange-orange": 0.15,
        "red-r2": 0.705,
        "ev-ev3": 0.43,
        "red-r1": 0.49,
        "red-r10": 0.52,
      }
      if (pts.length > 2 && (idx < 0 || stage === idx || pts.length >= 7))
        mark(
          pts[Math.round((pts.length - 1) * (ratio[r.base || r.id] ?? 0.5))],
          code(r),
          "lineTag",
          color,
          open,
        )
    }
    if (route) draw(route)
    else if (trip && !focus) {
      const label = (v: Stop) => (ur && v.ur ? v.ur : v.name)
      const markers: {
        p: Coord
        i: number
        name: string
        color: string
        below: boolean
        action: string
      }[] = []
      const add = (v: Stop, i: number, name: string, color: string, below = false, action = "") => {
        if (!v.p) return
        markers.push({ p: v.p, i, name, color, below, action })
      }
      stages.forEach((s, i) => {
        if (stage >= 0 && stage !== i) return
        const a = s.from.p,
          b = s.to.p
        const click = () => callbacks.current.onStage(i)
        const southbound = !(a && b && a[0] < b[0])
        if (a) bounds.push(a)
        if (b) bounds.push(b)
        if (s.kind === "ride" && s.leg && s.route) {
          draw(s.route, s.leg.i, s.leg.j, i)
          if (stage >= 0 || s.ordinal === 1)
            add(s.from, i, label(s.from), s.tint, !southbound, stage >= 0 ? t("Board", "سوار ہوں") : "")
          if (stage >= 0 || s.ordinal === trip.legs.length)
            add(
              s.to,
              i,
              label(s.to),
              stage >= 0 ? "#b14e17" : s.tint,
              southbound,
              stage >= 0 ? t("Get off", "اتریں") : "",
            )
        } else if (s.kind === "arrive") {
          if (stage === i) add(s.to, i, label(s.to), s.tint, false, t("End", "منزل"))
        } else {
          if (a && b && s.walk) {
            const points = s.path?.points
            if (points?.length) {
              line([a, points[0]], s.tint, 3, true, click)
              line(points, s.tint, 4, false, click)
              line([points[points.length - 1], b], s.tint, 3, true, click)
              bounds.push(...points)
            } else line([a, b], s.tint, 3, true, click)
            for (const p of [a, b])
              L.circleMarker(p, {
                radius: 5,
                color: "white",
                weight: 2,
                fillColor: s.tint,
                fillOpacity: 1,
                bubblingMouseEvents: false,
              })
                .addTo(group)
                .on("click", click)
          }
          if (s.kind === "change") {
            add(s.from, i, stage >= 0 && !s.walk ? s.previous + " → " + s.next : label(s.from), s.tint)
            if (s.walk && stage >= 0) add(s.to, i, label(s.to), s.tint, true)
          } else if (stage >= 0) {
            add(s.from, i, label(s.from), s.tint, !southbound, t("From", "سے"))
            add(s.to, i, label(s.to), s.tint, southbound, t("To", "تک"))
          }
        }
      })
      if (!bounds.length)
        for (const step of stages) for (const v of [step.from, step.to]) if (v.p) bounds.push(v.p)
      for (const m of markers) {
        const el = document.createElement("div")
        el.className = "stepTag" + (m.below ? " lower" : "")
        el.style.setProperty("--c", m.color)
        const num = document.createElement("b"),
          name = document.createElement("span")
        num.textContent = m.action || String(m.i + 1)
        if (m.action) el.classList.add("actionTag")
        name.textContent = m.name
        el.appendChild(num)
        el.appendChild(name)
        L.marker(m.p, {
          icon: L.divIcon({ html: el, className: "mark", iconSize: [0, 0] }),
          title: m.name,
          zIndexOffset: 1200,
          keyboard: true,
        })
          .addTo(group)
          .on("click", () => callbacks.current.onStage(m.i))
      }
    } else if (single && station && mode < 0 && !focus) {
      for (const item of boardList) if (item.stop.p) bounds.push(item.stop.p)
      if (station.stop.p) {
        const p = station.stop.p
        const label = (ur && station.stop.ur) || station.stop.name
        L.circleMarker(p, {
          color: "#fff",
          fillColor: "#007b5d",
          fillOpacity: 1,
          weight: 3,
          radius: 8,
          bubblingMouseEvents: false,
        }).addTo(group)
        mark(p, label, "stationName", "#006b51", () => callbacks.current.onBoard(boardIndex))
      }
    } else if (layer && mode < 0 && !single && !trip)
      sample.forEach((id) =>
        draw(g.guide ? Object.values(g.routes).find((r) => r.base === id)! : g.routes[id]),
      )
    const a = route ? g.stops[route.stops[reverse ? route.stops.length - 1 : 0]] : from,
      b = route ? g.stops[route.stops[reverse ? 0 : route.stops.length - 1]] : to
    if (a?.p && !trip) {
      bounds.push(a.p)
      if ((!station || station.distance === null || station.distance > 80 || mode >= 0) && !focus)
        mark(a.p, t("From", "روانگی"), "pinTag", "#00865e")
    }
    if (b?.p && !trip) {
      bounds.push(b.p)
      if ((!station || station.distance === null || station.distance > 80 || mode >= 0) && !focus)
        mark(b.p, t("Destination", "منزل"), "pinTag", "#d85e20")
    }
    if (focus?.p) {
      const title = (ur && focus.ur) || focus.name
      if (planning || trip) {
        L.circleMarker(focus.p, {
          radius: 16,
          fillColor: "#0b9e77",
          color: "#008c6b",
          weight: 1.5,
          fillOpacity: 0.15,
          interactive: false,
        }).addTo(group)
        L.circleMarker(focus.p, {
          radius: 7,
          fillColor: "#008564",
          color: "white",
          weight: 2.5,
          fillOpacity: 1,
          interactive: false,
        }).addTo(group)
        mark(focus.p, title, "stationName", "#006b51")
      } else mark(focus.p, title, "pinTag", "#172a4c")
      fitPlace(focus.p, planning || trip ? 16.5 : 14)
    } else if (trip && bounds.length) {
      const small = map.getSize().y < 410
      map.fitBounds(bounds, {
        paddingTopLeft: small ? [70, 52] : [115, 83],
        paddingBottomRight: small ? [95, 122] : [153, 151],
        maxZoom: 17,
        animate: false,
      })
    } else if (bounds.length > 1)
      map.fitBounds(bounds, {
        paddingTopLeft: [left + 58, 84],
        paddingBottomRight: [right + 72, 110],
        maxZoom: 16,
        animate: false,
      })
    else if (bounds.length) fitPlace(bounds[0], single ? 15.5 : 13)
    else {
      const size = map.getSize(),
        zoom = Math.log2((Math.min((size.x - paneWidth) / 0.276, size.y / 0.308) * 360) / 256)
      fitPlace([24.894, 67.078], Math.round(Math.max(10.5, Math.min(12.5, zoom)) * 4) / 4)
    }
    const otherMarkers = L.layerGroup().addTo(group)
    const redrawStops = () => {
      otherMarkers.clearLayers()
      if (!single || !station || focus || mode >= 0) return
      const busy: { x: number; y: number }[] = []
      if (station.stop.p) {
        const pos = map.latLngToContainerPoint(station.stop.p)
        busy.push(pos, { x: pos.x, y: pos.y - 27 })
      }
      const anchor = from || to
      if (anchor?.p) busy.push(map.latLngToContainerPoint(anchor.p))
      for (const [idx, item] of boardList.entries()) {
        const p = item.stop.p
        if (!p || idx === boardIndex) continue
        const pos = map.latLngToContainerPoint(p)
        if (busy.some((q) => Math.abs(q.x - pos.x) < 55 && Math.abs(q.y - pos.y) < 39)) continue
        busy.push(pos)
        const el = document.createElement("span")
        el.textContent = String.fromCharCode(65 + idx)
        L.marker(p, {
          icon: L.divIcon({ html: el, className: "stopLetter", iconSize: [30, 30] }),
          title: item.stop.name,
          keyboard: true,
          bubblingMouseEvents: false,
        })
          .addTo(otherMarkers)
          .on("click", () => callbacks.current.onBoard(idx))
      }
    }
    redrawStops()
    map.on("moveend", redrawStops)
    // Nearby public landmarks give context at street scale. Avoid covering route pins and controls.
    const localLabels = L.layerGroup().addTo(group)
    const redrawPlaces = () => {
      localLabels.clearLayers()
      if (map.getZoom() < 15.75 || (!trip && mode < 0 && !single)) return
      const size = map.getSize(),
        area = map.getBounds(),
        seen = new Set<string>()
      const busy: { x: number; y: number }[] = []
      if (current)
        for (const v of [current.from, current.to])
          if (v.p) {
            const p = map.latLngToContainerPoint(v.p)
            busy.push({ x: p.x, y: p.y - 27 }, { x: p.x, y: p.y + 27 })
          }
      for (const [name, y, x, kind, local] of props.places) {
        if (!area.contains([y, x]) || seen.has(name) || kind === "neighbourhood" || kind === "suburb")
          continue
        const p = map.latLngToContainerPoint([y, x])
        if (
          p.x < 78 ||
          p.x > size.x - 88 ||
          p.y < 55 ||
          p.y > size.y - 108 ||
          busy.some((a) => Math.abs(p.x - a.x) < 164 && Math.abs(p.y - a.y) < 53)
        )
          continue
        const el = document.createElement("span")
        el.textContent = (ur && local) || name
        L.marker([y, x], {
          interactive: false,
          keyboard: false,
          pane: "shadowPane",
          icon: L.divIcon({ className: "placeLabel", html: el, iconSize: [0, 0] }),
        }).addTo(localLabels)
        busy.push(p)
        seen.add(name)
        if (seen.size >= 12) break
      }
    }
    redrawPlaces()
    map.on("moveend", redrawPlaces)
    return () => {
      map.off("moveend", redrawStops)
      map.off("moveend", redrawPlaces)
      group.remove()
    }
  }, [
    ctx,
    g,
    from,
    to,
    route,
    trip,
    layer,
    ur,
    tick,
    focus,
    reverse,
    stages,
    stage,
    props.places,
    boardList,
    boardIndex,
    station,
    single,
    planning,
    mode,
    current,
  ])
  useEffect(() => {
    if (!pin || !ctx) return
    const m = ctx.L.circleMarker(pin, {
      radius: 8,
      fillColor: "#00865e",
      fillOpacity: 1,
      color: "#fff",
      weight: 3,
    }).addTo(ctx.map)
    return () => {
      m.remove()
    }
  }, [pin, ctx])
  return (
    <div className={"cityMap" + (mode >= 0 ? " picking" : "")} id="city-map">
      <div ref={ref} className="mapBase" dir="ltr" />
      {g.guide && route?.stops.some((i) => !g.stops[i].p) && (
        <div className="partial floating">
          {t("Partial map · See stop list", "نامکمل نقشہ · اسٹاپ دیکھیں")}
        </div>
      )}
      {fail && (
        <div className="mapTip">{t("Map unavailable. Refresh to retry.", "نقشہ دستیاب نہیں ہے")}</div>
      )}
      {!route && !trip && mode < 0 && !single && (
        <button
          className={"mapLayers floating" + (layer ? " on" : "")}
          onClick={() => setLayer(!layer)}
          aria-pressed={layer}
        >
          <Layers3 size={18} />
          {t("Bus lines", "بس روٹس")}
          <i>{layer ? <Check size={13} /> : null}</i>
        </button>
      )}
      <div className="tools">
        <div className="floating">
          <button title={t("Zoom in", "بڑا کریں")} onClick={() => ctx?.map.zoomIn()}>
            <Plus />
          </button>
          <button title={t("Zoom out", "چھوٹا کریں")} onClick={() => ctx?.map.zoomOut()}>
            <Minus />
          </button>
        </div>
        <button
          className="floating"
          title={t("Fit map", "پورا نقشہ")}
          onClick={() => {
            if (focus) props.onReset()
            if (trip && stage >= 0) props.onStage(-1)
            setTick(tick + 1)
            setPin(undefined)
          }}
        >
          <Maximize size={19} />
        </button>
        {!trip && (
          <button className="floating" title={t("My location", "میرا مقام")} onClick={props.onGPS}>
            <LocateFixed size={20} />
          </button>
        )}
      </div>
      {focus && (trip || planning) && (
        <button className="mapOverview floating" onClick={props.onReset}>
          <MapIcon size={16} />
          {t("Overview", "مکمل نقشہ")}
        </button>
      )}
      {trip && !focus && !!stages.length && (
        <>
          {current && (
            <button className="mapOverview floating" onClick={() => props.onStage(-1)}>
              <MapIcon size={16} />
              {t("Overview", "پورا نقشہ")}
            </button>
          )}
          <div className="mapGuide floating">
            {current && (
              <button
                className="prevStep"
                aria-label={t("Previous step", "پچھلا مرحلہ")}
                onClick={() => props.onStage(stage - 1)}
              >
                <ChevronLeft size={19} />
              </button>
            )}
            <div aria-live="polite">
              <small style={{ color: current?.tint || "#00785a" }}>
                {current
                  ? t("Step ", "مرحلہ ") +
                    (stage + 1) +
                    " / " +
                    stages.length +
                    (current.walk ? " · " + metres(current.walk) : "") +
                    (!current.from.p || !current.to.p
                      ? t(" · Partial map", " · نامکمل نقشہ")
                      : current.walk && !current.path
                        ? t(" · Approx.", " · اندازاً")
                        : "")
                  : t("Journey overview", "سفر کا نقشہ")}
              </small>
              <strong>
                {current
                  ? current.kind === "ride" && current.route
                    ? code(current.route) + " → " + ((ur && current.to.ur) || current.to.name)
                    : current.title
                  : trip.minutes === null
                    ? t("Partial map · Check stop list", "نامکمل نقشہ · اسٹاپ دیکھیں")
                    : t(
                        "Follow your route in " + stages.length + " steps",
                        stages.length + " مراحل میں سفر",
                      )}
              </strong>
            </div>
            <button
              className="nextStep"
              onClick={() => props.onStage(stage + 1 >= stages.length ? -1 : stage + 1)}
            >
              {!current
                ? t("Start", "شروع")
                : stage === stages.length - 1
                  ? t("Done", "مکمل")
                  : t("Next", "اگلا")}
              <ChevronRight size={17} />
            </button>
          </div>
        </>
      )}
      {mode >= 0 || pin ? (
        <div className="mapTip floating">
          <MapPin size={18} />
          {pin ? (
            <>
              <button onClick={() => props.onPick(pin, 0)}>{t("Set start", "روانگی")}</button>
              <button onClick={() => props.onPick(pin, 1)}>{t("Set destination", "منزل")}</button>
            </>
          ) : (
            t(
              mode === 0 ? "Pick your starting point" : "Pick your destination",
              mode === 0 ? "روانگی منتخب کریں" : "منزل منتخب کریں",
            )
          )}
          <button
            aria-label="Close"
            onClick={() => {
              setPin(undefined)
              setMode(-1)
            }}
          >
            <X size={17} />
          </button>
        </div>
      ) : focus && (planning || trip) ? (
        <div className="stopCaption floating">
          <MapPin size={18} />
          <div>
            <strong>{(ur && focus.ur) || focus.name}</strong>
            <small>{t("Approximate stop location", "اسٹاپ کا تخمینی مقام")}</small>
          </div>
          {focus.p && (
            <a
              href={"https://www.google.com/maps/search/?api=1&query=" + focus.p.join(",")}
              target="_blank"
              rel="noreferrer"
            >
              {t("Open map", "نقشہ کھولیں")}
            </a>
          )}
        </div>
      ) : single && station?.stop.p ? (
        <button className="stopCaption floating" onClick={() => props.onBoard(boardIndex)}>
          <span className="letter">{String.fromCharCode(65 + boardIndex)}</span>
          <div>
            <strong>{(ur && station.stop.ur) || station.stop.name}</strong>
            <small>
              {station.routes.slice(0, 3).map(code).join(" · ")}
              {station.routes.length > 3 ? " +" + (station.routes.length - 3) : ""}
            </small>
          </div>
          <ChevronRight size={17} />
        </button>
      ) : !route && !trip && !single && layer ? (
        <div className="key floating">
          {[
            ["#00945e", "Green Line", "گرین لائن"],
            ["#f58a18", "Orange Line", "اورنج لائن"],
            ["#e0454c", "People’s Bus", "پیپلز بس"],
            ["#296fe8", "EV Bus", "الیکٹرک"],
          ].map(([c, a, b], i) => (
            <button
              key={c}
              onClick={() =>
                props.onRoute(
                  (g.guide
                    ? ["ry-green-line", "ry-orange-line", "ry-r-1", "ry-ev-3"]
                    : ["green-green", "orange-orange", "red-r1", "ev-ev3"])[i],
                )
              }
            >
              <i style={{ background: i === 2 ? "linear-gradient(90deg,#df424a 50%,#8054d7 50%)" : c }} />
              {t(a, b)}
            </button>
          ))}
        </div>
      ) : null}
      <div className="credit" dir="ltr">
        {g.guide && (
          <>
            <a href="https://www.rastayaar.com/routes" target="_blank" rel="noreferrer">
              RastaYaar
            </a>{" "}
            ·{" "}
          </>
        )}
        <a href="https://github.com/ShahzebSpeaks/pakistan-bus-routes" target="_blank" rel="noreferrer">
          Pakistan Bus Routes
        </a>{" "}
        ·{" "}
        <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
          OpenFreeMap
        </a>{" "}
        ·{" "}
        <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">
          OpenMapTiles
        </a>{" "}
        ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap contributors
        </a>
      </div>
    </div>
  )
}
