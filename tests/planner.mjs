import { test } from "node:test"
import assert from "node:assert/strict"
import { network, defaults, fare, point, parseQuery, resolvePlace, prices, dist } from "../core/engine.ts"
import db from "../public/data/network.json" with { type: "json" }
import server from "../core/network.json" with { type: "json" }
import lines from "../public/data/lines.json" with { type: "json" }
const g = network(db)
const plan = (a, b, p) => g.plan(g.stops[a], g.stops[b], { ...defaults, ...p })
test("Client and API share one complete, ordered catalogue", () => {
  assert.deepEqual(server, db)
  assert.equal(Object.keys(g.routes).length, db.routes.length)
  assert.equal(Object.keys(g.stops).length, db.stops.length)
  for (const r of db.routes) {
    assert.equal(r.stops.length, r.m.length)
    assert.equal(lines[r.id].length, r.stops.length - 1)
    r.stops.forEach((id, i) => {
      assert.ok(g.stops[id])
      if (i > 0) assert.ok(r.m[i] >= r.m[i - 1])
      if (r.status === "operational") assert.ok(g.stops[id].p)
    })
  }
})
test("Slab boundary and fare range", () => {
  assert.deepEqual(fare(g.routes["red-r1"], 15000), [80, 80])
  assert.deepEqual(fare(g.routes["red-r1"], 15001), [120, 120])
  assert.deepEqual(prices(g.routes["green-green"]), [15, 55])
  assert.equal(prices(g.routes["orange-orange"]), null)
})
test("Green Line is ranked using the upper bound", () => {
  const p = plan("nagan-chowrangi", "numaish")
  assert.deepEqual(p.picks[0].trip.fare, [15, 55])
  assert.equal(p.picks[0].trip.legs[0].route, "green-green")
  assert.deepEqual(plan("nagan-chowrangi", "numaish", { budget: 54 }).over, [15, 55])
  assert.equal(plan("nagan-chowrangi", "numaish", { budget: 54 }).picks.length, 0)
})
test("Direct route, reverse and daily budget", () => {
  for (const [a, b] of [
    ["malir-halt", "tower"],
    ["tower", "malir-halt"],
  ]) {
    const p = plan(a, b, { walk: 0 })
    assert.equal(p.picks[0].trip.legs.length, 1)
    assert.equal(p.picks[0].trip.walk, 0)
    assert.deepEqual(p.picks[0].trip.fare, [120, 120])
    assert.equal(plan(a, b, { budget: 100 }).picks.length, 0)
  }
})
test("A transfer is charged per bus and never per stop", () => {
  const p = plan("nipa", "tower")
  const first = p.picks[0].trip
  assert.equal(first.legs.length, 2)
  assert.deepEqual(first.fare, [200, 200])
  for (const { trip } of p.picks) {
    assert.ok(trip.legs.length <= 3)
    assert.ok(trip.walk <= 1000)
    if (trip.fare)
      assert.equal(
        trip.legs.reduce((v, x) => v + x.fare[1], 0),
        trip.fare[1],
      )
  }
})
test("Unpriced direct service never wins a fare comparison", () => {
  const p = plan("tmo-office-orangi-town", "nagan-chowrangi", { walk: 0 })
  assert.ok(p.unknown)
  assert.equal(p.picks.find((x) => x.type === "unknown").trip.fare, null)
  assert.equal(
    plan("tmo-office-orangi-town", "nagan-chowrangi", { walk: 0, budget: 120 }).picks.length,
    0,
  )
})
test("Women-only and unverified services require opt in", () => {
  assert.ok(
    plan("nipa", "korangi-crossing", { pink: true }).picks.some((p) =>
      p.trip.legs.some((l) => l.route === "pink-r2"),
    ),
  )
  assert.ok(
    plan("nipa", "korangi-crossing").picks.every((p) =>
      p.trip.legs.every((l) => !["pink", "minibus", "coach", "chinchi"].includes(g.routes[l.route].cat)),
    ),
  )
  const alt = plan("nipa", "korangi-crossing", { local: true })
  assert.ok(alt.picks.some((p) => p.trip.legs.some((l) => g.routes[l.route].status === "unverified")))
})
test("English, Urdu and Roman Urdu search", () => {
  assert.equal(g.search("نیپا")[0].id, "nipa")
  assert.equal(g.search("Sadar")[0].id, "lucky-star-saddar")
  assert.equal(g.search("Nagan Chorangi")[0].id, "nagan-chowrangi")
  assert.deepEqual(parseQuery("mujhe NIPA se Tower jana hai"), { from: "NIPA", to: "Tower" })
  assert.deepEqual(parseQuery("نیپا سے ٹاور تک"), { from: "نیپا", to: "ٹاور" })
  assert.equal(parseQuery("Karachi"), null)
})
test("No service near pin and unsupported locations", () => {
  assert.equal(point("__proto__", g.stops), null)
  assert.equal(point("@51.5067,00.121", g.stops), null)
  const pin = point("@25.350000,67.545000", g.stops)
  const p = g.plan(pin, g.stops.tower)
  assert.equal(p.startCovered, false)
  assert.ok(p.nearestStart.meters > 1000)
  assert.throws(() => g.plan(pin, pin))
})
test("Walking cap applies to the whole journey", () => {
  const a = g.stops.nipa,
    b = g.stops["korangi-crossing"]
  const x = { ...a, p: [a.p[0] + 0.001, a.p[1]] },
    y = { ...b, p: [b.p[0] + 0.001, b.p[1]] }
  const steps = dist(a.p, x.p) + dist(b.p, y.p)
  assert.equal(g.plan(x, y, { ...defaults, walk: steps }).picks[0].trip.walk, steps)
  assert.equal(g.plan(x, y, { ...defaults, walk: steps - 1 }).picks.length, 0)
})

test("Origin field supports one-sentence questions in Roman Urdu, English and Urdu", () => {
  for (const phrase of [
    "Mujhe Malir Halt se Tower jana hai",
    "Malir Halt sey Tower tak jaana ha!",
    "malir halt sy tower jna hy",
    "I want to go from Malir Halt to Tower",
    "Main Malir Halt se Tower jana chahta hun",
    "Malir Halt → Tower",
  ]) {
    const q = parseQuery(phrase)
    assert.equal(q.from.toLowerCase(), "malir halt")
    assert.equal(q.to.toLowerCase(), "tower")
  }
  assert.deepEqual(parseQuery("مجھے نمائش سے ٹاور تک جانا ہے"), { from: "نمائش", to: "ٹاور" })
  assert.equal(parseQuery("Malir Halt se"), null)
  assert.equal(parseQuery("Nipa se Tower se Saddar"), null)
})
test("Picking two endpoints requires disambiguating multiple stop prefixes", () => {
  const choices = [{ name: "Gulshan-e-Hadeed" }, { name: "Gulshan Chorangi" }]
  assert.equal(resolvePlace("Gulshan", choices), undefined)
  assert.equal(resolvePlace("Gulshan Chowrangi", choices), choices[1])
  assert.equal(resolvePlace("Tower", g.search("Tower")), undefined)
  assert.equal(resolvePlace("Tower", [g.stops.tower]).id, "tower")
  assert.equal(resolvePlace("missing", []), undefined)
})
