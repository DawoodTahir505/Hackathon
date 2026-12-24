import fs from "node:fs"
import reference from "../../public/data/network.json" with { type: "json" }
import guide from "../../public/data/guide.json" with { type: "json" }
const quote = (v) =>
  v == null ? "NULL" : "'" + String(v).replaceAll("'", "''") + "'"
let sql = "BEGIN;\nSET LOCAL standard_conforming_strings = on;\n"
function insert(t, values, update) {
  sql +=
    "INSERT INTO saathi." +
    t +
    " VALUES " +
    values +
    "\nON CONFLICT (id) DO UPDATE SET " +
    update +
    ";\n"
}
for (const db of [reference, guide]) {
  for (const s of db.stops) {
    const point = s.p
      ? "ST_SetSRID(ST_MakePoint(" +
        Number(s.p[1]) +
        "," +
        Number(s.p[0]) +
        "),4326)::geography"
      : "NULL"
    insert(
      "stops",
      "(" +
        [
          quote(s.id),
          quote(s.name),
          quote(s.ur),
          !!s.area,
          !!s.approx,
          point,
        ].join(",") +
        ")",
      "display_name=EXCLUDED.display_name, urdu=EXCLUDED.urdu, area=EXCLUDED.area, approximate=EXCLUDED.approximate, location=EXCLUDED.location",
    )
  }
  for (const r of db.routes) {
    insert(
      "routes",
      "(" +
        [
          r.id,
          r.code,
          r.cat,
          r.status,
          r.hours,
          r.checked || null,
          r.confidence,
          JSON.stringify(r.rule),
          JSON.stringify(r.sources),
          db.revision,
        ]
          .map(quote)
          .join(",") +
        ")",
      "code=EXCLUDED.code, category=EXCLUDED.category, service_status=EXCLUDED.service_status, hours=EXCLUDED.hours, checked=EXCLUDED.checked, confidence=EXCLUDED.confidence, fare_rule=EXCLUDED.fare_rule, source_urls=EXCLUDED.source_urls, revision=EXCLUDED.revision",
    )
    sql +=
      "DELETE FROM saathi.route_stops WHERE route_id=" + quote(r.id) + ";\n"
    sql +=
      "INSERT INTO saathi.route_stops VALUES " +
      r.stops
        .map(
          (id, i) =>
            "(" +
            [
              quote(r.id),
              i,
              quote(id),
              Number(r.m[i]),
              r.gaps.includes(i),
            ].join(",") +
            ")",
        )
        .join(",") +
      ";\n"
  }
}
fs.writeFileSync("database/seed.sql", sql + "COMMIT;\n")
console.log(
  "Generated database/seed.sql from " +
    reference.revision +
    " and " +
    guide.revision,
)
