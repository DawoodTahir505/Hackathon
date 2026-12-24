import type { Coord, Stop, Graph, Route, Trip, Leg } from "./engine"
import type { Path, WalkCache } from "./onfoot"
export const legColors = ["#007e60", "#365dd6", "#9837b7"]
export const metres = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1) + " km" : n + " m")
export type Stage = {
  kind: "walk" | "ride" | "change" | "arrive"
  from: Stop
  to: Stop
  ordinal: number
  tint: string
  title: string
  sub: string
  path?: Path
  walk?: number
  leg?: Leg
  route?: Route
  direction?: string
  stops?: Stop[]
  previous?: string
  next?: string
  note?: string
}
export function travelSteps(g: Graph, from: Stop, to: Stop, j: Trip, paths: WalkCache, ur = false) {
  const t = (a: string, b: string) => (ur ? b : a)
  const text = (s: Stop) => (ur && s.ur ? s.ur : s.name)
  const result: Stage[] = []
  let prev = from
  j.legs.forEach((l, index) => {
    const r = g.routes[l.route],
      sign = l.j > l.i ? 1 : -1
    function at(i: number): Stop {
      const item = g.stops[r.stops[i]]
      return { ...item, name: r.labels?.[i] || item.name }
    }
    const board = at(l.i),
      exit = at(l.j),
      end = at(sign > 0 ? r.stops.length - 1 : 0)
    const via = Array.from({ length: Math.abs(l.j - l.i) - 1 }, (_, n) => at(l.i + sign * (n + 1)))
    const ordinal = index + 1,
      tint = legColors[index]
    const direction = text(end),
      line = r.cat === "pink" ? "Pink " + r.code : r.code
    if (!index && l.walk)
      result.push({
        kind: "walk",
        ordinal,
        tint: "#475c77",
        walk: l.walk,
        from: prev,
        to: board,
        path: paths.get(prev.id + "|" + board.id) ?? undefined,
        title: t("Walk to ", "پیدل جائیں · ") + text(board),
        sub: t("Start at ", "روانگی · ") + text(prev),
      })
    if (index) {
      const prior = j.legs[index - 1],
        priorRoute = g.routes[prior.route]
      const previous = priorRoute.cat === "pink" ? "Pink " + priorRoute.code : priorRoute.code
      const same = prev.id === board.id
      result.push({
        kind: "change",
        ordinal,
        tint: "#b85a15",
        from: prev,
        to: board,
        walk: l.walk,
        path: paths.get(prev.id + "|" + board.id) ?? undefined,
        previous,
        next: line,
        direction,
        title: t("Change at ", "بس تبدیل کریں · ") + text(prev),
        sub: same
          ? t(
              "Get off " +
                previous +
                ". Look for " +
                line +
                " towards " +
                direction +
                " at " +
                text(board) +
                ".",
              previous +
                " سے اتریں۔ " +
                text(board) +
                " پر " +
                direction +
                " جانے والی " +
                line +
                " لیں۔",
            )
          : t(
              "Leave " +
                previous +
                " at " +
                text(prev) +
                ". " +
                (l.walk ? "Walk to " : "Find ") +
                text(board) +
                " for " +
                line +
                ".",
              previous + " سے اتریں، " + line + " کے لیے " + text(board) + " جائیں۔",
            ),
        note: t("Confirm the boarding side with the conductor.", "چڑھنے کی جگہ کنڈکٹر سے پوچھیں۔"),
      })
    }
    result.push({
      kind: "ride",
      ordinal,
      tint,
      leg: l,
      route: r,
      from: board,
      to: exit,
      direction,
      stops: via,
      title: t("Board ", "سوار ہوں · ") + line + t(" at ", " · ") + text(board),
      sub: t("Towards ", "سمت · ") + direction,
      next: text(at(l.i + sign)),
      previous: via.length ? text(via[via.length - 1]) : undefined,
    })
    prev = exit
  })
  if (j.endWalk)
    result.push({
      kind: "walk",
      ordinal: 0,
      tint: "#475c77",
      walk: j.endWalk,
      from: prev,
      to,
      path: paths.get(prev.id + "|" + to.id) ?? undefined,
      title: t("Walk to ", "پیدل جائیں · ") + text(to),
      sub: t("From ", "یہاں سے · ") + text(prev),
    })
  result.push({
    kind: "arrive",
    ordinal: 0,
    from: to,
    to,
    tint: "#e36d2c",
    title: text(to),
    sub: t("Destination", "منزل"),
  })
  return result
}
export function walkURL(a: Coord, b: Coord) {
  return (
    "https://www.google.com/maps/dir/?api=1&travelmode=walking&origin=" +
    a.join(",") +
    "&destination=" +
    b.join(",")
  )
}
export function pin(p: Coord, name: string, ur = "", landmark?: string): Stop {
  return { id: "@" + p[0].toFixed(6) + "," + p[1].toFixed(6), name, ur, p, approx: !!landmark, landmark }
}
export type Place = [string, number, number, string, string]
