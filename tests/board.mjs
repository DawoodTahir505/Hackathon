import { test } from "node:test"
import assert from "node:assert/strict"
import { boardsFor, network, defaults, prices } from "../core/engine.ts"
import data from "../core/guide.json" with { type: "json" }
import extended from "../core/network.json" with { type: "json" }
const g = network(data),
  prefs = { ...defaults, local: true }
test("One destination returns services calling at that exact stop and separates neighbouring stops", () => {
  const groups = boardsFor(g, g.stops["ry-tower"], prefs)
  assert.equal(groups[0].stop.name, "Tower")
  assert.ok(groups[0].exact)
  assert.ok(groups[0].routes.some((r) => r.code === "DD01"))
  assert.ok(groups.length > 1 && groups.slice(1).every((group) => !group.exact && group.distance > 0))
  for (const group of groups) assert.ok(group.routes.every((r) => r.stops.includes(group.stop.id)))
})
test("Landmark searches show actual nearby stops within the selected radius", () => {
  const s = { id: "@24.834877,67.036547", p: [24.834877, 67.036547] }
  const groups = boardsFor(g, s, prefs)
  assert.ok(groups.length > 0)
  assert.ok(groups.some((v) => v.stop.name === "Teen Talwar" && v.routes.some((r) => r.code === "R-10")))
  assert.ok(groups.every((v) => !v.exact && v.distance <= 1000))
  assert.deepEqual(boardsFor(g, s, { ...prefs, walk: 0 }), [])
})
test("Single-endpoint results honor eligibility, budget, and missing positions", () => {
  const local = boardsFor(g, g.stops["ry-teen-talwar"], prefs)
  assert.ok(local[0].routes.some((r) => r.status === "unverified"))
  const filtered = boardsFor(g, g.stops["ry-teen-talwar"], { ...defaults, pink: false, walk: 0 })
  assert.deepEqual(
    filtered[0].routes.map((r) => r.code),
    ["R-10"],
  )
  assert.ok(
    boardsFor(g, g.stops["ry-teen-talwar"], { ...defaults, walk: 0, pink: true })[0].routes.some(
      (r) => r.cat === "pink",
    ),
  )
  assert.ok(
    boardsFor(g, g.stops["ry-tower"], { ...prefs, budget: 80 }).every((stop) =>
      stop.routes.every((r) => prices(r)[1] <= 80),
    ),
  )
  const noMap = data.stops.find((s) => !s.p && g.serves[s.id]?.some((r) => r.status === "unverified"))
  const matches = boardsFor(g, noMap, prefs)
  assert.equal(matches.length, 1)
  assert.equal(matches[0].distance, null)
  assert.equal(matches[0].stop.id, noMap.id)
})
test("Both sources exclude suspended services and never invent service for distant pins", () => {
  for (const graph of [g, network(extended)]) {
    const sample = Object.values(graph.stops).filter((_, i) => i % 9 === 0)
    for (const stop of sample) {
      for (const grp of boardsFor(graph, stop, prefs))
        assert.ok(grp.routes.every((r) => r.status !== "suspended" && r.cat !== "pink"))
    }
    assert.equal(boardsFor(graph, { id: "@25.50,67.80", p: [25.5, 67.8] }, prefs).length, 0)
  }
})
