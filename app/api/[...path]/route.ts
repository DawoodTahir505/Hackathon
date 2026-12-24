import {
  network,
  defaults,
  point,
  parseQuery,
  normalize,
  type Network,
  names,
} from "../../../core/engine"
import raw from "../../../core/network.json"
import data from "../../../core/guide.json"
const legacy = raw as unknown as Network
const ry = data as unknown as Network
const original = network(legacy),
  guide = network(ry)
const err = (message: string, status = 400) => Response.json({ error: message }, { status })
export async function GET(req: Request) {
  const u = new URL(req.url),
    p = u.pathname.split("/api/").pop()!.split("/")
  const useGuide = u.searchParams.get("source") === "rastayaar" || p[1]?.startsWith("ry-")
  const g = useGuide ? guide : original,
    db = useGuide ? ry : legacy
  const q = u.searchParams.get("q")?.slice(0, 100) || ""
  if (p[0] === "fares")
    return Response.json(
      db.routes.map((r) => ({ id: r.id, code: r.code, status: r.status, rule: r.rule })),
    )
  if (p[0] === "locations" && p[1] === "search") return Response.json(g.search(q, 12))
  if (p[0] === "routes") {
    if (p[1])
      return Object.hasOwn(g.routes, p[1])
        ? Response.json({ ...g.routes[p[1]], stations: g.routes[p[1]].stops.map((i) => g.stops[i]) })
        : err("No route", 404)
    const type = u.searchParams.get("type")
    return Response.json(
      db.routes.filter(
        (r) =>
          (!type || type === r.cat) &&
          normalize(
            [r.code, names[r.cat], ...(r.labels || []), ...r.stops.map((i) => g.stops[i].name)].join(" "),
          ).includes(normalize(q)),
      ),
    )
  }
  if (p[0] === "stops") {
    if (p[1])
      return Object.hasOwn(g.stops, p[1])
        ? Response.json({ ...g.stops[p[1]], routes: (g.serves[p[1]] || []).map((r) => r.id) })
        : err("No stop", 404)
    return Response.json(q ? g.search(q, 40, true) : db.stops)
  }
  return err("No endpoint", 404)
}
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length")) > 4096) return err("Request too large", 413)
  try {
    const body: any = await req.json()
    if (!body || typeof body !== "object") return err("Invalid input")
    const u = new URL(req.url),
      path = u.pathname
    const g =
      body.source === "rastayaar" ||
      u.searchParams.get("source") === "rastayaar" ||
      [body.from, body.to].some((v) => typeof v === "string" && v.startsWith("ry-"))
        ? guide
        : original
    if (path.endsWith("/parse")) {
      if (typeof body.query !== "string" || body.query.length > 240) return err("Invalid query")
      let result = parseQuery(body.query)
      const key = process.env.GEMINI_API_KEY,
        model = process.env.GEMINI_MODEL
      if (!result && key && model && body.allowAI === true) {
        const response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/" +
            encodeURIComponent(model) +
            ":generateContent",
          {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": key },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text:
                        "Extract exactly two literal location strings from a Karachi journey request. Return JSON {from:string,to:string} or {} if not possible. User text = " +
                        JSON.stringify(body.query),
                    },
                  ],
                },
              ],
              generationConfig: { responseMimeType: "application/json", temperature: 0 },
            }),
            signal: AbortSignal.timeout(5000),
          },
        )
        const x = (await response.json()) as any
        const parsed = JSON.parse(x.candidates?.[0]?.content.parts[0].text ?? "{}")
        if (typeof parsed.from === "string" && typeof parsed.to === "string" && parsed.from && parsed.to)
          result = parsed
      }
      return result
        ? Response.json({ ...result, origins: g.search(result.from), destinations: g.search(result.to) })
        : err("Use From A to B or A se B", 422)
    }
    if (!path.endsWith("/journey/plan")) return err("No endpoint", 404)
    const from = point(body.from, g.stops),
      to = point(body.to, g.stops)
    if (!from || !to || (!g.guide && (!from.p || !to.p))) return err("Choose mapped locations")
    const { walk, budget, pink, local } = { ...defaults, local: g.guide, ...body }
    if (
      !Number.isInteger(walk) ||
      walk < 0 ||
      walk > 3000 ||
      !Number.isInteger(budget) ||
      budget < 0 ||
      budget > 9999 ||
      typeof pink !== "boolean" ||
      typeof local !== "boolean"
    )
      return err("Invalid preferences")
    return Response.json(g.plan(from, to, { walk, budget, pink, local }))
  } catch {
    return err("Check the two locations and try again")
  }
}
