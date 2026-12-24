import { test } from "node:test"
import assert from "node:assert/strict"
import { network, defaults, prices, fare } from "../core/engine.ts"
import guide from "../core/guide.json" with { type: "json" }
import client from "../public/data/guide.json" with { type: "json" }
import lines from "../public/data/guide-lines.json" with { type: "json" }
const g = network(guide)
const plan = (a, b, p = {}) =>
  g.plan(g.stops["ry-" + a], g.stops["ry-" + b], { ...defaults, local: true, ...p })
test("All 82 RastaYaar lists and 738 places are included once and have working references", () => {
  assert.deepEqual(guide, client)
  assert.equal(Object.keys(g.stops).length, 738)
  assert.equal(Object.keys(g.routes).length, 82)
  assert.equal(Object.keys(g.serves).length, 738)
  assert.equal(
    guide.routes.reduce((a, r) => a + r.stops.length, 0),
    1882,
  )
  assert.equal(new Set(guide.routes.map((r) => r.cat)).size, 9)
  for (const r of guide.routes) {
    assert.ok(r.sources[0].startsWith("https://www.rastayaar.com/routes/"))
    assert.equal(r.labels.length, r.stops.length)
    assert.equal(r.stops.length, r.m.length)
    assert.equal(lines[r.id].length, r.stops.length - 1)
    assert.ok(r.stops.every((s) => g.stops[s]))
    const expected = ["ev", "double"].includes(r.cat)
      ? [80, 80]
      : ["pink", "red", "brt"].includes(r.cat)
        ? [80, 120]
        : [30, 200]
    assert.deepEqual(prices(r), expected)
    assert.deepEqual(fare(r, 500), expected)
  }
})
test("Spelling variants merge and separate numerical area labels stay distinct", () => {
  assert.equal(g.search("NIPA Chowrangi")[0].id, "ry-nipa")
  assert.equal(g.search("Maleer Halt")[0].id, "ry-malir-halt")
  assert.equal(g.search("NED")[0].id, "ry-ned-university")
  assert.equal(g.search("نیپا")[0].id, "ry-nipa")
  assert.equal(g.stops["ry-five-and-half"].name, "5½")
  assert.equal(g.stops["ry-5"].name, "5")
  assert.equal(g.serves["ry-nipa"].length, 17)
})
test("Inactive lines are listed but excluded with all options enabled", () => {
  const disabled = guide.routes.filter((r) => r.status === "suspended")
  assert.deepEqual(
    disabled.map((r) => r.id),
    ["ry-r-5", "ry-r-6", "ry-r-7"],
  )
  const excluded = network({ ...guide, routes: disabled })
  for (const r of disabled)
    assert.equal(
      excluded.plan(g.stops[r.stops[0]], g.stops[r.stops.at(-1)], {
        ...defaults,
        local: true,
        pink: true,
      }).picks.length,
      0,
    )
})
test("The same DD01 fare applies in both directions and price ranking respects ranges", () => {
  for (const [a, b] of [
    ["malir-halt", "tower"],
    ["tower", "malir-halt"],
  ]) {
    const result = plan(a, b, { walk: 0 })
    assert.equal(result.picks[0].trip.legs[0].route, "ry-dd01")
    assert.deepEqual(result.picks[0].trip.fare, [80, 80])
    assert.ok(result.picks.every((p) => p.trip.fare[1] >= 80))
  }
})
test("A published fare band is never silently reduced to its minimum", () => {
  const result = plan("nipa", "ned-university", { budget: 40, walk: 0 })
  assert.equal(result.picks.length, 0)
  assert.equal(result.withinRange, true)
  assert.deepEqual(result.over, [30, 200])
  const p = plan("nipa", "ned-university", { walk: 0 })
  assert.ok(p.picks.some((p) => p.trip.legs[0].route === "ry-g-27-ned-connection"))
})
test("A named but ungeocoded stop works and no ETA is invented", () => {
  const result = plan("hakeem-glass", "labour-zone", { walk: 0 })
  assert.equal(result.picks[0].trip.legs[0].route, "ry-metro-bus")
  assert.equal(result.picks[0].trip.minutes, null)
  assert.equal(plan("hakeem-glass", "labour-zone", { walk: 0, local: false }).picks.length, 0)
})
test("Every listed service outside the suspended set can be routed between its terminals in isolation", () => {
  for (const r of guide.routes.filter((r) => r.status !== "suspended")) {
    const isolated = network({ ...guide, routes: [r] })
    const p = isolated.plan(g.stops[r.stops[0]], g.stops[r.stops.at(-1)], {
      ...defaults,
      pink: true,
      local: true,
      walk: 0,
    })
    assert.equal(p.picks[0]?.trip.legs[0].route, r.id, r.id)
  }
})
test("A full sentence selects the exact guide stops and finds both direct and transfer services", async () => {
  const { parseQuery, resolvePlace } = await import("../core/engine.ts")
  for (const [phrase, codes, price] of [
    ["Mujhe Malir Halt se Tower jana hai", ["DD01"], [80, 80]],
    ["Safoora Chorangi se Teen Talwar", ["EV-3", "R-10"], [160, 200]],
  ]) {
    const q = parseQuery(phrase),
      x = resolvePlace(q.from, g.search(q.from)),
      y = resolvePlace(q.to, g.search(q.to))
    const { trip } = g.plan(x, y).picks[0]
    assert.deepEqual(
      trip.legs.map((l) => g.routes[l.route].code),
      codes,
    )
    assert.deepEqual(trip.fare, price)
  }
  assert.equal(resolvePlace("Gulshan", g.search("Gulshan")), undefined)
})
