import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { network, defaults } from "../core/engine.ts"
import { travelSteps, walkURL, pin } from "../core/stages.ts"
import { planOnFoot, walkingPath } from "../core/onfoot.ts"
import guide from "../core/guide.json" with { type: "json" }
const start = pin([24.936696, 67.15496], "Gulistan-e-Johar Block 7", "", "neighbourhood")
const end = pin([24.834877, 67.036547], "Diamond Super Market", "", "supermarket")

const g = network(guide)
const prefs = { ...defaults, local: true, walk: 1000 }
const read = async (key) => {
  const file = "public/walk/" + key + ".json"
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : [[], [], []]
}
test("Johar to Clifton uses two mapped walks and a named interchange with a fare per boarding", async () => {
  const { data, paths } = await planOnFoot(g, start, end, prefs, () => true, read)
  const trip = data.picks[0].trip
  const steps = travelSteps(g, start, end, trip, paths)
  assert.deepEqual(
    steps.map((s) => s.kind),
    ["walk", "ride", "change", "ride", "walk", "arrive"],
  )
  assert.deepEqual(trip.fare, [160, 200])
  assert.deepEqual(
    steps.filter((s) => s.leg).map((s) => s.leg.fare),
    [
      [80, 80],
      [80, 120],
    ],
  )
  assert.equal(trip.walk, 862)
  assert.equal(steps[0].walk, 305)
  assert.equal(steps[4].walk, 557)
  for (const s of [steps[0], steps[4]]) {
    assert.equal(s.walk, s.path.meters)
    assert.ok(s.path.points.length >= 3)
    assert.match(walkURL(s.from.p, s.to.p), /travelmode=walking/)
  }
  assert.equal(steps[1].from.name, "Safoora Chorangi")
  assert.equal(steps[1].previous, "People Secretariat Chorangi")
  assert.equal(steps[1].stops.length, 16)
  assert.equal(steps[2].from.name, "Numaish")
  assert.equal(steps[2].to.name, "Numaish Chorangi")
  assert.equal(steps[2].next, "R-10")
  assert.equal(steps[3].direction, "Ibrahim Hyderi")
  assert.equal(steps[3].previous, "Frere Hall")
  assert.equal(steps[3].to.name, "Teen Talwar")
  assert.equal(steps[5].to.id, end.id)
})
test("Returning gives the opposite termini and reverses the alighting prompts", async () => {
  const trip = g.plan(end, start, prefs).picks[0].trip
  const s = travelSteps(g, end, start, trip, new Map())
  assert.equal(s[1].direction, "Numaish Chorangi")
  assert.equal(s[1].previous, "Mobile Market")
  assert.equal(s[3].direction, "Malir Cantt Check Post 5")
  assert.equal(s[3].previous, "Mausamiyat Chorangi")
  assert.equal(s[3].to.name, "Safoora Chorangi")
  assert.match(travelSteps(g, end, start, trip, new Map(), true)[0].title, /پیدل/)
})
test("Recheck the walking cap when the road distance is longer", async () => {
  const p = { ...prefs, walk: 800 }
  assert.ok(g.plan(start, end, p).picks.length)
  const { data } = await planOnFoot(g, start, end, p, () => true, read)
  assert.ok(
    data.picks.every(
      ({ trip: j }) =>
        j.walk <= 800 &&
        !j.legs.some((l) => l.route === "ry-ev-3" && l.walk === 305 && j.endWalk === 557),
    ),
  )
})
test("Tile outage keeps estimates separate from mapped walks", async () => {
  const { data, paths } = await planOnFoot(
    g,
    start,
    end,
    prefs,
    () => true,
    async () => {
      throw Error("offline")
    },
  )
  const steps = travelSteps(g, start, end, data.picks[0].trip, paths)
  assert.ok(steps.some((s) => s.kind === "walk" && s.walk > 0 && !s.path))
  assert.ok(steps.filter((s) => s.walk).every((s) => !s.path))
})
test("Disconnected streets do not create a walking link", async () => {
  const tile = [
    [10, 2000, 2000, 11, 4000, 4000, 12, 4000, 2000, 13, 2000, 4000],
    [0, 1, 0, 2, 3, 0],
    ["street"],
  ]
  assert.equal(
    await walkingPath([25.002, 67.002], [25.002, 67.004], async (key) =>
      key === "1000-2680" ? tile : [[], [], []],
    ),
    null,
  )
})
test("A change that requires walking lists both bus stops and carries its own path", () => {
  const trip = structuredClone(g.plan(start, end, prefs).picks[0].trip)
  const second = trip.legs[1]
  second.i += Math.sign(second.j - second.i)
  second.walk = 120
  const from = g.routes[trip.legs[0].route].stops[trip.legs[0].j],
    to = g.routes[second.route].stops[second.i]
  const paths = new Map([[from + "|" + to, { meters: 120 }]])
  const s = travelSteps(g, start, end, trip, paths)[2]
  assert.equal(s.kind, "change")
  assert.notEqual(s.from.id, s.to.id)
  assert.ok(s.sub.includes(s.from.name) && s.sub.includes(s.to.name))
  assert.equal(s.path.meters, 120)
})
