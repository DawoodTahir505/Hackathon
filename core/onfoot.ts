import type { Coord, Stop, Graph, Trip, Preferences, Results } from "./engine"
export type Path = { points: Coord[]; meters: number; streetNames: string[]; access: number }
type Tile = [number[], number[], string[]]
type Load = (key: string) => Promise<Tile>
type Node = { p: Coord; links: [number, number, string][] }
const meters = (a: Coord, b: Coord) => Math.hypot((a[0] - b[0]) * 111195, (a[1] - b[1]) * 100870)
const pending = new Map<string, Promise<Tile>>()
let catalogue: Promise<Set<string>> | undefined
function fetchTile(key: string) {
  if (!pending.has(key)) {
    const promise = fetch("/walk/" + key + ".json", { signal: AbortSignal.timeout(6500) }).then((r) => {
      if (!r.ok) throw Error("Missing map")
      return r.json() as Promise<Tile>
    })
    pending.set(key, promise)
    promise.catch(() => pending.delete(key))
    if (pending.size > 36) pending.delete(pending.keys().next().value!)
  }
  return pending.get(key)!
}
export function tilesNear(a: Coord, b: Coord) {
  const margin = Math.min(0.007, Math.max(0.0017, meters(a, b) / 280000))
  const keys = []
  for (
    let y = Math.floor((Math.min(a[0], b[0]) - margin) * 40);
    y <= Math.floor((Math.max(a[0], b[0]) + margin) * 40);
    y++
  )
    for (
      let x = Math.floor((Math.min(a[1], b[1]) - margin) * 40);
      x <= Math.floor((Math.max(a[1], b[1]) + margin) * 40);
      x++
    )
      keys.push(y + "-" + x)
  return keys
}
// Follow actual shared OSM nodes. A crossing of two unconnected road drawings is not a junction.
export async function walkingPath(a: Coord, b: Coord, read: Load = fetchTile): Promise<Path | null> {
  if (meters(a, b) < 35 || meters(a, b) > 3500) return null
  const keys = tilesNear(a, b)
  const all =
    read === fetchTile
      ? await (catalogue ??= fetch("/walk/index.json", { signal: AbortSignal.timeout(5500) })
          .then(async (r) => new Set((await r.json()) as string[]))
          .catch((e) => {
            catalogue = undefined
            throw e
          }))
      : new Set(keys)
  const nodes = new Map<number, Node>()
  const tileList = await Promise.all(
    keys.filter((k) => all.has(k)).map(async (k) => ({ key: k, tile: await read(k) })),
  )
  for (const {
    key,
    tile: [ns, es, labels],
  } of tileList) {
    const [y, x] = key.split("-").map(Number)
    for (let i = 0; i < ns.length; i += 3) {
      if (!nodes.has(ns[i]))
        nodes.set(ns[i], { p: [(ns[i + 1] + y * 25000) / 1e6, (ns[i + 2] + x * 25000) / 1e6], links: [] })
    }
    for (let i = 0; i < es.length; i += 3) {
      const u = ns[es[i] * 3],
        v = ns[es[i + 1] * 3],
        f = nodes.get(u)!,
        t = nodes.get(v)!,
        length = meters(f.p, t.p)
      if (!length) continue
      f.links.push([v, length, labels[es[i + 2]]])
      t.links.push([u, length, labels[es[i + 2]]])
    }
  }
  function closest(p: Coord) {
    let id = -1,
      d = 65
    for (const [n, u] of nodes) {
      if (!u.links.length || Math.abs(u.p[0] - p[0]) > 0.0006 || Math.abs(u.p[1] - p[1]) > 0.00066)
        continue
      const m = meters(u.p, p)
      if (m < d) {
        d = m
        id = n
      }
    }
    return { id, d }
  }
  const first = closest(a),
    last = closest(b)
  if (first.id === -1 || last.id === -1 || first.id === last.id || first.d + last.d > meters(a, b) * 0.55)
    return null
  type Pair = [number, number]
  const heap: Pair[] = []
  function add(pair: Pair) {
    let i = heap.length
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (heap[parent][0] <= pair[0]) break
      heap[i] = heap[parent]
      i = parent
    }
    heap[i] = pair
  }
  function pop() {
    const min = heap[0],
      end = heap.pop()!
    if (heap.length) {
      let i = 0
      while (2 * i + 1 < heap.length) {
        let child = 2 * i + 1
        if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++
        if (heap[child][0] >= end[0]) break
        heap[i] = heap[child]
        i = child
      }
      heap[i] = end
    }
    return min
  }
  const costs = new Map<number, number>([[first.id, 0]])
  const prev = new Map<number, [number, string]>()
  add([0, first.id])
  while (heap.length) {
    const [score, id] = pop()
    if (score !== costs.get(id)) continue
    if (score > 5500) break
    if (id === last.id) {
      const path: Coord[] = [nodes.get(id)!.p],
        names: string[] = []
      let cur = id
      while (cur !== first.id) {
        const [n, label] = prev.get(cur)!
        path.push(nodes.get(n)!.p)
        if (label && label !== names.at(-1)) names.push(label)
        cur = n
      }
      return {
        points: path.reverse(),
        streetNames: names.reverse(),
        access: Math.round(first.d + last.d),
        meters: Math.round(score + first.d + last.d),
      }
    }
    for (const [n, d, label] of nodes.get(id)!.links) {
      if ((costs.get(n) ?? Infinity) <= score + d) continue
      prev.set(n, [id, label])
      costs.set(n, score + d)
      add([score + d, n])
    }
  }
  return null
}
export type WalkCache = Map<string, Path | null>
export function walkKey(a: Stop, b: Stop) {
  return a.id + "|" + b.id
}
export function walks(g: Graph, from: Stop, to: Stop, j: Trip) {
  let prev = from
  const result: { a: Stop; b: Stop; m: number }[] = []
  for (const l of j.legs) {
    const route = g.routes[l.route],
      board = g.stops[route.stops[l.i]]
    if (l.walk > 0) result.push({ a: prev, b: board, m: l.walk })
    prev = g.stops[route.stops[l.j]]
  }
  if (j.endWalk) result.push({ a: prev, b: to, m: j.endWalk })
  return result
}
// Check selected walks against local street data and repeat the fare search when they change the result.
export async function planOnFoot(
  g: Graph,
  from: Stop,
  to: Stop,
  p: Preferences,
  live: () => boolean,
  read?: Load,
) {
  const paths: WalkCache = new Map()
  const known = (a: Stop, b: Stop) => paths.get(walkKey(a, b))?.meters
  let data: Results = g.plan(from, to, p)
  for (let pass = 0; pass < 4 && live(); pass++) {
    const todo = new Map<string, { a: Stop; b: Stop; m: number }>()
    for (const { trip } of data.picks)
      for (const edge of walks(g, from, to, trip)) {
        const key = walkKey(edge.a, edge.b)
        if (!paths.has(key) && edge.a.p && edge.b.p) todo.set(key, edge)
      }
    if (!todo.size) break
    let changed = false
    await Promise.all(
      [...todo].map(async ([key, e]) => {
        const path = await walkingPath(e.a.p!, e.b.p!, read).catch(() => null)
        paths.set(key, path)
        if (path && path.meters !== e.m) changed = true
      }),
    )
    if (!changed || !live()) break
    data = g.plan(from, to, p, known)
  }
  return { data, paths }
}
