# Safar Saathi | Karachi

A two-part bus planner for Karachi. The journey planner works locally after the network loads. The catalogue shows service-level sources, stops, hours where supplied, direction, connections and fare bands. Use either search field for a query like “NIPA se Tower”, choose named stops, or choose map positions. Select bus lines to open a route. The initial map previews six routes.

## Development

Use Node 22.14 or 24 with npm. Install with npm ci, start with npm run dev, and build with npm run build. Run node --experimental-strip-types --test tests/*.mjs for the router, source parity, data, API and error cases. Run node_modules/.bin/tsc --noEmit to type-check. No API key is necessary.

## Following a trip from home

Open `/` or `/plan`. Select a destination to see buses, fare estimates and nearby stops without giving your location. For a landmark or pin, check the suggested stop and its distance. Nearby stop distances are straight-line estimates. Tap a service to see its stop list, or use **Show stop** to locate a mapped stop.

Enter a start, pin it on the map, or select **Route from my location** to request device location. Either search field accepts both places in one sentence, such as “Mujhe Malir Halt se Tower jana hai”. Select the intended stop when multiple names match. Results show the bus name and number, boarding and exit points, direction, changes, walking and estimated fares. Use **Show pickup** on each mapped leg to locate that boarding stop. **View ride** shows the whole leg. Start and Next move through the directions manually. The map shows approximate stops. There is no real-time bus tracking, platform information or live arrival feed.

Choose a named stop, a landmark, a pin, or My location. Save home is optional and uses this browser's local storage. Select Use home and then Remove home to delete it. Delete any separately saved journeys if you also want to remove those records. The app skips automatic recent history for coordinate trips. A journey URL may include precise coordinates and appear in browser history or request logs. Sharing a link warns about coordinates. Walking directions sends the selected pair of points to Google Maps when opened. Location permission is optional. The app requests local map tiles as needed.

The browser refines up to three rides with two changes. It checks walks for ranked options against shared street junctions, reruns the selection when distances change and limits this process to four rounds. The cap is for the whole walk including transfers. Connections between different stops are limited to 220 m. The browser estimates distances when a route cannot be matched, local tiles are missing or the search limit is reached. Dotted connectors can include the short gap between an entered pin and the mapped street. Check entrances, directions and crossings locally. A matched stop name does not guarantee that the buses use the same curb. The base HTTP planner uses estimated distances. The interactive browser adds the detailed walking and stage calculations in core/onfoot.ts and core/stages.ts.

The pedestrian network is built from the [24 December 2026 Geofabrik Pakistan extract](https://download.geofabrik.de/asia/pakistan.html). To rebuild, install the Python package osmium and run python3 scripts/data/footpaths.py pakistan-latest.osm.pbf from the project root. The snapshot contains 459 tiles, 424,597 nodes and 7,135 named landmarks. Recheck pedestrian restrictions, stop matches and walking tests when refreshing. See public/data/ATTRIBUTION.md for licensing.

## Default RastaYaar view

The landing page opens the trip planner. The catalogue is under Bus routes. Travel options includes the source selector, budget and walking limit. The source selector switches between the RastaYaar snapshot and the original extended network. They remain separate because fare figures, route variants, termini and stop order can conflict. Legacy links still open the original network. The /plan page searches the selected data. The RastaYaar view includes local services by default, labelled unverified. Pink Bus is opt-in. R-5, R-6 and R-7 appear only in the directory because the [SMTA directory](https://smta.gos.pk/routes) marks them inactive.

The 25 December 2026 snapshot checks the [RastaYaar directory](https://www.rastayaar.com/routes), all 82 linked route pages, [738 listed areas and stops](https://www.rastayaar.com/areas) and the [fare guide](https://www.rastayaar.com/fares). Each of the 1,882 ordered stops keeps its published route label alongside a normalized area ID. Matching spelling variants is an interpretation. Individual route pages are linked on the corresponding details. This is an independent, dated import of public transport facts. The app does not copy site artwork, editorial text or code. The separate RastaYaar snapshot is not claimed to be licensed by the ODbL. Check reuse terms with the source before public redistribution.

The origin and destination can be listed stops even when coordinates are missing. Only 602 of 738 places have approximate positions matched to the earlier network. The remaining 136 participate in exact stop matches only. Map lines with gaps are schematic. Trips with missing distances show stop counts in place of travel times. These estimates cannot guarantee accessibility, journey duration or actual boarding prices. If both ends match mapped reference points, the results include a link to rerun the trip against the other dataset. The two searches may use slightly different stops.

RastaYaar shows an estimated Rs 30–200 band for local services, Rs 80 for EV and DD01, and two possible prices of Rs 80 or Rs 120 for Red, BRT and Pink. For each journey the engine adds the upper fares per boarding and ranks the lowest total first. It reports lower and upper estimates together, flags ties, and surfaces lower starting fares separately where available. A budget is a strict upper bound. Source prices are not live and a lower actual fare may exist.

For a refresh, save public directory pages as routes, areas and fares, with each linked route page named after its slug in the same directory. Install beautifulsoup4. Run python3 scripts/data/rastayaar.py /path/to/pages YYYY-MM-DD. Review route counts, aliases, inactive service flags, source pricing, map matches and regression tests before deploying a refreshed snapshot. The normalized database is core/guide.json, with browser files in public/data/guide.json and public/data/guide-lines.json. The previous database is unchanged.

For the guide API append ?source=rastayaar to GET /api/routes, /api/fares, /api/stops or /api/locations/search. Use source set to rastayaar in the POST body for parsing or planning. For instance, try {"source":"rastayaar","from":"ry-malir-halt","to":"ry-tower","budget":80}. IDs starting with ry- automatically select this dataset. Existing endpoints without a source default to the extended network, preserving compatibility.

## Extended network data and limitations

The distributed database and road geometry derive from [Pakistan Bus Routes contributors](https://github.com/ShahzebSpeaks/pakistan-bus-routes/tree/b81ab8da38f5cb6de5c624171d4f01ade983f9c7) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The imported revision is recorded in public/data/network.json. The modified database including the local map is shared under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), with individual contents under the DbCL. See public/data/ATTRIBUTION.md. Local cartography uses OpenFreeMap and OpenMapTiles. Leaflet and font license texts ship beside the assets.

The extended dataset has 174 listed services. 24 are tagged operational by the source, including five women-only services disabled by default. The remaining 150 are unverified. The 76 unverified buses and coaches require explicit opt-in. The 74 Qingqi records are catalogue-only. Route status, stop order, accessibility, fare and hours have not been field-verified. Route checks and fare dates can differ. Some source prices are from 2025. English names are retained if Urdu is unavailable.

The planner compares up to three boardings. Riding costs use the stop-to-stop distance along the imported route and the published slabs, with upper estimates used for ranges. A missing fare disqualifies a journey from the cost comparison. Reverse journeys mirror the stop list. Each traveller and boarding is charged separately. There is no pass discount model, time-of-day filtering, traffic, live arrival feed, bus capacity estimate or guaranteed cheapest trip outside the covered network. Some paths and stops are approximate. Gaps with mapped endpoints use 1.17 times straight-line distance. An unmeasured intervening leg blocks a priced itinerary. Transfers consider mapped stops up to 220 estimated walking metres apart. Walking uses 1.25 times straight-line distance, which cannot establish a safe crossing or accessible path. Check actual walking access via the directions links. Estimates assume 18 km/h by bus, 4.5 km/h walking and five minutes per change, excluding wait times.

Recent named trips and bookmarks use local storage. Coordinates are excluded from automatic recents. Saved links and manual bookmarks may include exact pin coordinates. A shared link only works for recipients who can access the deployment. The map and fonts are served from the app. The optional directions link opens Google Maps.

## Maintenance

Run python3 scripts/data/import.py path/to/archive.zip from the root to regenerate public/data/network.json, public/data/lines.json, attribution and the API copy in core/network.json. Use the codeload ZIP of the above Git revision for reproducibility. Without an argument the importer requests the latest main archive. Inspect changes, especially rate notices and service status, review the category interpretation in the importer, then run tests before release. The separate basemap.py accepts locally available OpenMapTiles vector tiles, requires the Python modules listed in its header and is unnecessary to run or refresh the transit network.

## HTTP routes

- GET /api/routes?q=R1&type=red and GET /api/routes/red-r1
- GET /api/stops?q=Tower and GET /api/stops/tower
- GET /api/locations/search?q=NIPA
- POST /api/journey/plan accepts JSON with from and to IDs, optional walk in metres (0–3000), budget in rupees (0 for no cap), pink and local booleans. Coordinates use the string format @24.917822,67.097137. The result includes ranked picks, coverage and budget information.
- POST /api/journey/parse accepts a query string in the JSON field query. POST /api/parse works too. The UI uses the deterministic parser. The server can optionally send an unparsed request to Gemini only if both GEMINI_API_KEY and GEMINI_MODEL are configured and the caller passes allowAI set to true. The model extracts text only. Keep keys server-side and configure request limits before enabling any paid integration.

## Manual checks

Try Nagan Chowrangi to Numaish, Malir Halt to Tower, and NIPA to Tower. Confirm estimates against the data snapshot, try a cap below the upper fare, toggle the local operator preference, and try an uncovered location. Test a saved journey, route detail, direction change, source link and language toggle. A successful build or test does not validate live operations.

## Vercel edition


This export is a standalone Next.js App Router project. Run npm ci, npm run dev, npm run lint, npm run typecheck, npm test and npm run build from the extracted directory. Use npm start after the production build. For Vercel, import the extracted project as a Next.js application, use the repository root, Node 24 and the supplied build script. The default configuration needs no credentials, hosted database or external map service.

The app and the HTTP handlers use the bundled JSON snapshot. For an optional private reporting mirror, use a clean PostgreSQL database with PostGIS, including a PostGIS-enabled Supabase instance. Apply database/schema.sql once using a database owner role, generate the SQL with npm run seed and then run database/seed.sql via psql with ON_ERROR_STOP enabled. The importer upserts matching route and stop IDs and refreshes the stop sequence for each imported route. It leaves retired IDs in place. Do not treat this mirror as the app's live data source. Refresh the JSON and redeploy when changing fares or stops. No database password belongs in browser code.

The optional SQL mirror includes both sources with independent keys. The ry- prefix indicates a RastaYaar listing. A suspended service is visible in the guide only. The mirror is not used for live routing.
