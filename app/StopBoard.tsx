"use client"
import { useState } from "react"
import {
  ArrowLeftRight,
  BusFront,
  ChevronDown,
  ChevronRight,
  MapPin,
  MapPinned,
  Navigation,
} from "lucide-react"
import { code, colors, names, prices, money, type Stop, type Graph, type StopBoard } from "../core/engine"
import { metres, walkURL } from "../core/stages"

type Props = {
  g: Graph
  ur: boolean
  boards: StopBoard[]
  place: Stop
  destination: boolean
  index: number
  onSwitch: (index: number) => void
  onLocate: (s: Stop) => void
  onOpen: (id: string) => void
  onSettings: () => void
}

export function StationList({
  g,
  ur,
  boards,
  place,
  destination,
  index,
  onSwitch,
  onLocate,
  onOpen,
  onSettings,
}: Props) {
  const [all, setAll] = useState(false)
  const t = (a: string, b: string) => (ur ? b : a)
  const name = (s: Stop) => (ur && s.ur) || s.name
  const current = boards[index]
  if (!current)
    return (
      <div className="boardEmpty" role="status">
        <BusFront size={22} />
        <b>{t("No matching buses here", "یہاں کوئی بس نہیں ملی")}</b>
        <p>
          {t(
            "Choose a different stop, increase the walking limit or check your fare limit.",
            "دوسرا اسٹاپ چنیں، پیدل فاصلہ یا کرایے کی حد بڑھائیں۔",
          )}
        </p>
        <button onClick={onSettings}>{t("Change options", "ترجیحات بدلیں")}</button>
      </div>
    )
  const { stop, routes, distance, exact } = current
  const cost = (r: (typeof routes)[number]) =>
    r.rule.type === "choice" ? t("Rs 80 or 120", "۸۰ یا ۱۲۰ روپے") : money(prices(r), ur)
  const a = destination ? stop.p : place.p,
    b = destination ? place.p : stop.p
  return (
    <section className="stopBoard" aria-label={t("Buses by stop", "اسٹاپ کی بسیں")}>
      <div className="boardHeading">
        <h2>
          {t("Buses at ", "بسیں · ")}
          {name(stop)}
        </h2>
        <span>{routes.length}</span>
      </div>
      <div className="boardNote">
        {!exact && distance !== null
          ? t(
              "About " + metres(distance) + " from your " + (destination ? "destination." : "start."),
              "تقریباً " + metres(distance) + " دور۔",
            ) + " "
          : null}
        {destination
          ? t(
              "Add your start to see where to board.",
              "سوار ہونے کا اسٹاپ دیکھنے کے لیے روانگی کا مقام ڈالیں۔",
            )
          : t("Add your destination to get directions.", "راستے کے لیے منزل درج کریں۔")}
      </div>
      {(!!stop.p || !exact) && (
        <div className="stopTools">
          {stop.p && (
            <button onClick={() => onLocate(stop)}>
              <MapPinned size={15} />
              {t("Show stop", "اسٹاپ دیکھیں")}
            </button>
          )}
          {!exact && a && b && distance !== null && distance > 0 && (
            <a href={walkURL(a, b)} target="_blank" rel="noreferrer">
              <Navigation size={14} />
              {t("Walking directions", "پیدل راستہ")}
            </a>
          )}
        </div>
      )}
      {!stop.p && (
        <p className="warning">{t("Stop coordinates unavailable", "اسٹاپ کا مقام دستیاب نہیں")}</p>
      )}
      <div className="serviceRows">
        {routes.slice(0, all ? routes.length : 3).map((r) => {
          const label = code(r)
          const first = g.stops[r.stops[0]],
            last = g.stops[r.stops.at(-1)!]
          const tint =
            r.cat === "brt" && label.toLowerCase().includes("orange")
              ? "#c25a05"
              : r.cat === "red"
                ? "#cf3540"
                : r.cat === "ev"
                  ? "#235ec9"
                  : colors[r.cat]
          return (
            <button className="serviceRow" key={r.id} onClick={() => onOpen(r.id)}>
              <span className={label.length > 9 ? "serviceName longCode" : "serviceName"}>
                <b dir="ltr" style={{ backgroundColor: tint }}>
                  <BusFront size={14} />
                  {label}
                </b>
                <span>
                  {r.cat === "named" || r.cat === "other"
                    ? t("Local bus", "مقامی بس")
                    : names[r.cat] === label
                      ? "BRT"
                      : names[r.cat]}
                </span>
                <strong>{cost(r)}</strong>
              </span>
              <span className="serviceEnds">
                {name(first)} <ArrowLeftRight size={12} /> {name(last)}
              </span>
              {r.status !== "operational" && (
                <small>{t("Check that this service is running", "اس سروس کی تصدیق کر لیں")}</small>
              )}
              {r.cat === "pink" && <small>{t("Women only", "صرف خواتین")}</small>}
              <ChevronRight size={16} />
            </button>
          )
        })}
      </div>
      {routes.length > 3 && (
        <button className="boardExpand" aria-expanded={all} onClick={() => setAll(!all)}>
          {all
            ? t("Show fewer", "کم دیکھیں")
            : t("Show all " + routes.length + " buses", "سب " + routes.length + " بسیں دیکھیں")}
          <ChevronDown size={15} className={all ? "turn" : ""} />
        </button>
      )}
      {boards.length > 1 && (
        <div className="otherStops">
          <h3>{t("Nearby stops", "قریبی اسٹاپ")}</h3>
          {boards.map((group, i) =>
            i === index ? null : (
              <button
                key={group.stop.id}
                onClick={() => {
                  setAll(false)
                  onSwitch(i)
                }}
              >
                <span className="letter">{String.fromCharCode(65 + i)}</span>
                <span>
                  <b>{name(group.stop)}</b>
                  <small>
                    {group.routes.slice(0, 3).map(code).join(" · ")}
                    {group.routes.length > 3 ? " +" + (group.routes.length - 3) : ""}
                  </small>
                </span>
                <span>
                  {group.exact
                    ? t("Selected place", "منتخب مقام")
                    : group.distance !== null
                      ? "~" + metres(group.distance)
                      : ""}
                </span>
                <ChevronRight size={15} />
              </button>
            ),
          )}
        </div>
      )}
      <div className="boardFoot">
        <MapPin size={14} />
        <span>
          {t(
            "Estimated fares per ride. Distances are straight-line estimates. Bus locations are not tracked live.",
            "کرایہ اور سیدھا فاصلہ تخمینی ہیں۔ بس کی لائیو لوکیشن دستیاب نہیں۔",
          )}
        </span>
      </div>
    </section>
  )
}
