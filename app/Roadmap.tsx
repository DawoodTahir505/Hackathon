"use client"
import { useState, type CSSProperties } from "react"
import {
  MapPinned,
  MapPin,
  BusFront,
  Footprints,
  ChevronDown,
  ChevronRight,
  Repeat2,
  ExternalLink,
  Check,
  Clock3,
  Flag,
  LocateFixed,
  Navigation,
  Route as RouteIcon,
} from "lucide-react"
import { type Stage, metres, walkURL, legColors } from "../core/stages"
import {
  type Graph,
  type Stop,
  type Trip,
  type Results,
  code,
  money,
  names as serviceNames,
} from "../core/engine"
type Props = {
  ur: boolean
  g: Graph
  data: Results
  selected: number
  onSelect: (i: number) => void
  steps: Stage[]
  highlight: number
  onFocus: (i: number) => void
  onOpen: (id: string) => void
  onStop: (stop: Stop) => void
  compareLink: string | null
  onInfo: () => void
}
const stopsIn = (j: Trip) => j.legs.reduce((a, l) => a + Math.abs(l.j - l.i), 0)
export function Roadmap({
  ur,
  g,
  data,
  selected,
  onSelect,
  steps,
  highlight,
  onFocus,
  onStop,
  onOpen,
  compareLink,
  onInfo,
}: Props) {
  const [show, setShow] = useState(false)
  const t = (a: string, b: string) => (ur ? b : a)
  const label = (s: Stop) => (ur && s.ur ? s.ur : s.name)
  const trip = data.picks[selected].trip
  const cost = (j: Trip) =>
    j.legs.length === 1 && g.routes[j.legs[0].route].rule.type === "choice"
      ? t("Rs 80 or 120", "۸۰ یا ۱۲۰ روپے")
      : money(j.fare, ur)
  const changeCount = (j: Trip) =>
    j.legs.length === 1
      ? t("Direct", "براہ راست")
      : j.legs.length === 2
        ? t("1 change", "۱ تبدیلی")
        : t("2 changes", "۲ تبدیلیاں")
  const tag: Record<string, string> = {
    cheapest: data.tied
      ? t("Tied for lowest estimate", "برابر تخمینہ")
      : t("Lowest fare estimate", "کم ترین بالائی کرایہ"),
    quickest: t("Shortest estimate", "کم وقت"),
    fewest: t("Fewest changes", "کم تبدیلیاں"),
    possible: t("May cost less", "ممکنہ طور پر سستا"),
    alternative: t("Alternative", "متبادل"),
    unknown: t("Fare unknown", "کرایہ نامعلوم"),
  }
  function lineList(j: Trip) {
    return (
      <span dir="ltr" className="seq">
        {j.legs.map((l, i) => (
          <span key={i}>
            {i > 0 && <ChevronRight size={14} />}
            <b style={{ background: legColors[i] }}>
              <BusFront size={14} />
              {code(g.routes[l.route])}
            </b>
          </span>
        ))}
      </span>
    )
  }
  return (
    <div className="roadmap">
      <div className="tripBrief">
        <div className="briefTop">
          <div>
            <span>{t("Estimated fare", "تخمینی کرایہ")}</span>
            <strong>{cost(trip)}</strong>
          </div>
          <span className="changePill">
            <Repeat2 size={15} />
            {changeCount(trip)}
          </span>
        </div>
        <div className="rideSummary">
          {steps.map((s, i) => {
            const r = s.route,
              l = s.leg
            if (s.kind === "change")
              return (
                <button key={i} className="quickTransfer" onClick={() => onFocus(i)}>
                  <Repeat2 size={14} />
                  <span>
                    {s.title}
                    {s.walk ? " · " + metres(s.walk) + t(" walk", " پیدل") : ""}
                  </span>
                </button>
              )
            if (!r || !l) return null
            const name = serviceNames[r.cat]
            const service =
              name === code(r)
                ? "BRT"
                : r.cat === "named" || r.cat === "other"
                  ? t("Local bus", "مقامی بس")
                  : name
            return (
              <div key={i} className="busLeg">
                <button className="rideTicket" onClick={() => onFocus(i)} aria-pressed={i === highlight}>
                  <span className="ticketHeader">
                    <b className="busNumber" dir="ltr" style={{ background: s.tint }}>
                      <BusFront size={15} />
                      {code(r)}
                    </b>
                    <strong>{service}</strong>
                    {trip.legs.length > 1 && (
                      <b className="perFare">
                        {r.rule.type === "choice"
                          ? t("Rs 80 or 120", "۸۰ یا ۱۲۰ روپے")
                          : money(l.fare, ur)}
                      </b>
                    )}
                  </span>
                  <span className="boardAt">
                    <span>{t("Board at", "یہاں چڑھیں")}</span>
                    <b>{label(s.from)}</b>
                  </span>
                  <span className="boardAt alightAt">
                    <span>{t("Get off at", "یہاں اتریں")}</span>
                    <b>{label(s.to)}</b>
                  </span>
                  <small>
                    {t("Towards ", "سمت · ")}
                    {s.direction}
                    {s.stops &&
                      " · " + (s.stops.length + 1) + t(s.stops.length ? " stops" : " stop", " اسٹاپ")}
                  </small>
                  {r.status !== "operational" && (
                    <small className="warning">
                      {t("Confirm local service before boarding", "پہلے مقامی سروس چیک کریں")}
                    </small>
                  )}
                  {r.cat === "pink" && <small className="warning">{t("Women only", "صرف خواتین")}</small>}
                </button>
                <div className="boardingActions">
                  {s.from.p ? (
                    <button
                      onClick={() =>
                        onStop({
                          ...s.from,
                          name: code(r) + " · " + s.from.name,
                          ur: code(r) + " · " + (s.from.ur || s.from.name),
                        })
                      }
                    >
                      <MapPin size={15} />
                      {t("Show pickup", "اسٹاپ دیکھیں")}
                    </button>
                  ) : (
                    <small>{t("Stop not mapped", "مقام دستیاب نہیں")}</small>
                  )}
                  {steps[i - 1]?.walk && steps[i - 1]?.from.p && s.from.p ? (
                    <a href={walkURL(steps[i - 1].from.p!, s.from.p)} rel="noreferrer" target="_blank">
                      <Navigation size={14} />
                      {t("Walk to stop", "پیدل راستہ")}
                    </a>
                  ) : (
                    <button onClick={() => onFocus(i)}>
                      <MapPinned size={14} />
                      {t("View ride", "روٹ دیکھیں")}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <div className="briefStats">
          {trip.minutes !== null && (
            <span title={t("Excludes traffic and waiting", "انتظار اور ٹریفک کے بغیر")}>
              <Clock3 size={15} />
              {t("~", "تقریباً ")}
              {trip.minutes} {t("min", "منٹ")}
            </span>
          )}
          <span>
            <BusFront size={15} />
            {trip.legs.length} {t(trip.legs.length === 1 ? "bus" : "buses", "بس")}
          </span>
          <span>
            <Footprints size={15} />
            {trip.walk ? metres(trip.walk) + t(" walk", " پیدل") : t("No walk", "بغیر پیدل")}
          </span>
        </div>
        <div className="briefBottom">
          <span>
            {data.picks.length === 1
              ? g.guide
                ? "RastaYaar"
                : t("Extended network", "مزید روٹس")
              : tag[data.picks[selected].type]}
          </span>
          {data.picks.length > 1 && (
            <button aria-expanded={show} onClick={() => setShow((v) => !v)}>
              {t("Compare routes", "موازنہ کریں")} ({data.picks.length})
              <ChevronDown className={show ? "turn" : ""} size={15} />
            </button>
          )}
        </div>
      </div>
      {show && (
        <div className="alternates">
          {data.picks.map(({ type, trip: j }, i) => (
            <button
              key={type + i}
              aria-pressed={selected === i}
              onClick={() => {
                onSelect(i)
                setShow(false)
              }}
            >
              <span>
                {lineList(j)}
                <b>{cost(j)}</b>
              </span>
              <small>
                {selected === i && <Check size={14} />} {tag[type]} ·{" "}
                {j.minutes !== null
                  ? "~" + j.minutes + t(" min", " منٹ")
                  : stopsIn(j) + t(" stops", " اسٹاپ")}{" "}
                · {changeCount(j)} · {metres(j.walk)}
              </small>
              {j.legs.some((l) => g.routes[l.route].status !== "operational") && (
                <small className="warning">
                  {t("Local service unverified", "مقامی سروس کی تصدیق نہیں ہوئی")}
                </small>
              )}
            </button>
          ))}
        </div>
      )}
      <div className="howRow">
        <h2>{t("Step-by-step directions", "سفر کی مکمل تفصیل")}</h2>
        <button onClick={() => onFocus(highlight < 0 ? 0 : -1)}>
          <MapPinned size={15} />
          {highlight < 0 ? t("Follow", "شروع") : t("Overview", "مکمل نقشہ")}
        </button>
      </div>
      <div className="journeySteps">
        {steps.map((s, i) => {
          const r = s.route,
            l = s.leg,
            active = i === highlight
          const Icon =
            s.kind === "ride"
              ? BusFront
              : s.kind === "change"
                ? Repeat2
                : s.kind === "walk"
                  ? Footprints
                  : Flag
          const isRide = !!r && !!l
          const names = [...new Set(s.path?.streetNames || [])]
            .filter((n) => !["Footpath", "Steps"].includes(n))
            .slice(0, 4)
          return (
            <div
              key={i}
              id={"step-" + i}
              className={"stopStep step-" + s.kind + (active ? " active" : "")}
              style={{ "--tint": s.tint } as CSSProperties}
            >
              <button
                className="focusStep"
                aria-pressed={active}
                onClick={() => onFocus(active ? -1 : i)}
              >
                <span className="stepDot">{i + 1}</span>
                <span className="stepLabel">
                  <Icon size={16} />
                  {isRide
                    ? t("Bus ", "بس ") + s.ordinal
                    : s.kind === "change"
                      ? t("Transfer", "تبدیلی")
                      : s.kind === "arrive"
                        ? t("Destination", "منزل")
                        : t("Walk", "پیدل")}
                </span>
                {isRide && (
                  <b className="rideFare">
                    {r.rule.type === "choice" ? t("Rs 80 or 120", "۸۰ یا ۱۲۰ روپے") : money(l.fare, ur)}
                  </b>
                )}
                {!!s.walk && (
                  <b className="rideFare">
                    ~{Math.max(1, Math.ceil(s.walk / 75))} {t("min", "منٹ")} · {metres(s.walk)}
                  </b>
                )}
                <LocateFixed size={16} className="zoomStage" />
                <strong>{s.title}</strong>
                {s.kind !== "arrive" && <span className="stageSub">{s.sub}</span>}
              </button>
              {s.kind === "change" && (
                <div className="changeBody">
                  <small>{s.note}</small>
                </div>
              )}
              {isRide && (
                <div className="rideBody">
                  {r.status !== "operational" && (
                    <div className="warning">
                      {t("Unverified service · Confirm it is running.", "غیر تصدیق شدہ سروس")}
                    </div>
                  )}
                  {r.cat === "pink" && <div className="warning">{t("Women only", "صرف خواتین")}</div>}
                  {(!s.from.p || !s.to.p) && (
                    <div className="warning">
                      {t(
                        "Stop location missing. Follow the stop list.",
                        "مقام درج نہیں۔ اسٹاپ کی فہرست دیکھیں۔",
                      )}
                    </div>
                  )}
                  {!!s.stops?.length && (
                    <div className="firstAfter">
                      {t("Next stop", "اگلا اسٹاپ")} · <b>{s.next}</b>
                    </div>
                  )}
                  {s.stops?.length ? (
                    <details>
                      <summary>
                        <ChevronDown size={16} />
                        {Math.abs(l.j - l.i)} {t("stops", "اسٹاپ")}
                        {!!l.distance && " · " + metres(l.distance)}
                        {l.distance > 0 && " · ~" + Math.ceil(l.distance / 300) + t(" min", " منٹ")}
                      </summary>
                      <ol>
                        {s.stops.map((st, z) => (
                          <li key={z}>
                            {label(st)}
                            {!st.p && <small> · {t("Unmapped", "نامعلوم مقام")}</small>}
                          </li>
                        ))}
                        <li>
                          <b>{label(s.to)}</b> · {t("Get off", "اتریں")}
                        </li>
                      </ol>
                    </details>
                  ) : (
                    <small>{t("Get off at the next stop", "اگلے اسٹاپ پر اتریں")}</small>
                  )}
                  {s.previous && (
                    <div className="before">
                      {t("Get ready after ", "اترنے کی تیاری کریں · ")}
                      <b>{s.previous}</b>
                    </div>
                  )}
                  <div className="alight">
                    <MapPin size={16} />
                    <span>
                      {t("Get off at ", "یہاں اتریں · ")}
                      <b>{label(s.to)}</b>
                    </span>
                  </div>
                  <button className="detailLink" onClick={() => onOpen(r.id)}>
                    {t("See full ", "مکمل ")}
                    {code(r)} {t("route", "روٹ")}
                  </button>
                </div>
              )}
              {!!s.walk && (
                <div className="walkBody">
                  {names.length > 0 && (
                    <small>
                      {t("Via ", "براستہ ")}
                      {names.join(" · ")}
                    </small>
                  )}
                  <small>
                    {s.path
                      ? t(
                          "Estimated walk on mapped streets. Check crossings.",
                          "نقشے کا راستہ۔ پیدل گزرگاہ دیکھ کر چلیں۔",
                        )
                      : t(
                          "Approximate distance only. Check the walking route first.",
                          "صرف اندازاً فاصلہ۔ پیدل راستے کی تصدیق کریں۔",
                        )}
                  </small>
                  {s.from.p && s.to.p && (
                    <a href={walkURL(s.from.p, s.to.p)} target="_blank" rel="noreferrer">
                      <Navigation size={14} />
                      {t("Walking directions", "پیدل راستہ")} <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="sumrow">
        <b>{t("Estimated total", "کل تخمینہ")}</b>
        <strong>{cost(trip)}</strong>
      </div>
      <div className="noteBox">
        <b>{g.guide ? "RastaYaar" : "Extended network"}</b> ·{" "}
        {t(
          "We add the highest listed fare for each bus to compare routes. Time excludes traffic and waiting. Stop locations and bus lines are approximate. Dashed sections show gaps or estimated connections. Confirm the fare and boarding side before leaving.",
          "بس اسٹاپ کے مقامات اندازاً ہیں۔ ہر بس کا علیحدہ کرایہ ہے۔ موازنہ زیادہ سے زیادہ کرایے کا ہے۔ وقت میں ٹریفک اور انتظار شامل نہیں۔ کرایہ اور سمت کی تصدیق کریں۔",
        )}
        {compareLink && (
          <a className="crossLink" href={compareLink}>
            {t("Compare distance-based fares", "فاصلے کے حساب سے کرایہ دیکھیں")}
          </a>
        )}
        <button onClick={onInfo}>
          <RouteIcon size={15} />
          {t("Sources and estimates", "ذرائع اور تخمینے")}
        </button>
      </div>
    </div>
  )
}
