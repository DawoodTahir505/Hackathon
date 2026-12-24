import { test } from "node:test"
import assert from "node:assert/strict"
import ts from "typescript"
import fs from "node:fs"
import { createRequire } from "node:module"
import { pathToFileURL } from "node:url"
import os from "node:os"
import path from "node:path"
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "safar-api-"))
const file = "app/api/[...path]/route.ts"
for (const name of ["core/engine.ts", file]) {
  const out = path.join(dir, name.replace(".ts", ".js"))
  fs.mkdirSync(path.dirname(out), { recursive: true })
  const js = ts.transpileModule(fs.readFileSync(name, "utf8"), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  }).outputText
  fs.writeFileSync(out, js)
}
fs.copyFileSync("core/network.json", path.join(dir, "core/network.json"))
fs.copyFileSync("core/guide.json", path.join(dir, "core/guide.json"))
const { GET, POST } = createRequire(pathToFileURL(dir + "/index.js"))("./app/api/[...path]/route.js")
fs.rmSync(dir, { recursive: true, force: true })
const get = async (p) => GET(new Request("https://example.org/api/" + p))
const post = async (p, b) =>
  POST(
    new Request("https://example.org/api/" + p, {
      method: "POST",
      body: JSON.stringify(b),
    }),
  )
test("Lookup API, 404 and stop detail", async () => {
  assert.equal((await (await get("routes/red-r1")).json()).code, "R1")
  assert.ok((await (await get("stops/tower")).json()).routes.includes("red-r1"))
  assert.equal((await (await get("locations/search?q=NIPA")).json())[0].id, "nipa")
  assert.equal((await get("routes/__proto__")).status, 404)
  assert.ok((await (await get("routes?type=ev")).json()).every((r) => r.cat === "ev"))
})
test("Planning API and input validation", async () => {
  const query = { from: "nagan-chowrangi", to: "numaish" }
  const res = await (await post("journey/plan", query)).json()
  assert.deepEqual(res.picks[0].trip.fare, [15, 55])
  assert.equal((await post("journey/plan", { ...query, budget: -5 })).status, 400)
  assert.equal((await post("journey/plan", { ...query, walk: 50000 })).status, 400)
  assert.equal((await post("journey/plan", { from: "missing" })).status, 400)
})
test("Parsing works without any external API", async () => {
  const res = await (await post("journey/parse", { query: "Malir Halt se Tower" })).json()
  assert.equal(res.destinations[0].id, "tower")
  assert.equal(res.origins[0].id, "malir-halt")
  assert.equal((await post("journey/parse", { query: "xyz" })).status, 422)
})
test("Guide API, stop aliases, route detail and catalogue prices", async () => {
  assert.equal((await (await get("routes?source=rastayaar")).json()).length, 82)
  assert.equal((await (await get("fares?source=rastayaar")).json()).length, 82)
  assert.equal((await (await get("routes/ry-dd01")).json()).stations.length, 17)
  assert.equal((await (await get("stops/ry-nipa")).json()).routes.length, 17)
  const parsed = await (
    await post("journey/parse", { source: "rastayaar", query: "Hakeem Glass se Labour Zone" })
  ).json()
  const p = await (
    await post("journey/plan", { from: parsed.origins[0].id, to: parsed.destinations[0].id })
  ).json()
  assert.equal(p.picks[0].trip.legs[0].route, "ry-metro-bus")
})
