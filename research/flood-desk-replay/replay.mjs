// Node 18+. Run from any folder with: node replay.mjs [seed]
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { buildFeatures, dailyFromHourly, score } from "./flood-model.mjs";

const seed = process.argv.slice(2).join(" ") || "Flood Desk independent blind replay v1 94ac08d";
const index = createHash("sha256").update(seed).digest().readUInt32BE(0) % 365;
const chosen = new Date(Date.UTC(2025, 0, 1 + index)).toISOString().slice(0, 10);
const shift = (day, amount) => new Date(Date.parse(day + "T12:00Z") + amount * 86400000).toISOString().slice(0, 10);
const yesterday = shift(chosen, -1), tomorrow = shift(chosen, 1), start = shift(chosen, -43);
const localDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" });
const localTime = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Toronto", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function localStamp(utc) {
  const instant = new Date(utc + "Z");
  return localDate.format(instant) + "T" + localTime.format(instant);
}
const hourlyFields = ["temperature_2m", "relative_humidity_2m", "precipitation", "surface_pressure", "snow_depth"];
const models = ["gem_seamless", "gfs_seamless", "ecmwf_ifs025", "icon_seamless"];
async function get(url, query, json = true) {
  const response = await fetch(url + "?" + new URLSearchParams(query), { signal: AbortSignal.timeout(65000) });
  if (!response.ok) throw Error("Data request returned " + response.status + " from " + url);
  return json ? response.json() : response.text();
}
async function weather(path, query) {
  const payload = await get(path, { latitude: 43.75, longitude: -79.37, timezone: "GMT", ...query });
  if (!payload.hourly?.time?.length) throw Error("No forecast hours for " + chosen);
  return payload.hourly;
}
const mean = values => values.reduce((sum, v) => sum + v, 0) / values.length;
const model = JSON.parse(await readFile(new URL("./model.json", import.meta.url), "utf8")).weather;
console.log("Date selected before reading outcomes:", chosen, "at 07:30 Toronto time. Seed:", seed);

// For a historical opening, use forecasts already available even for the LAST hour of tomorrow.
// A day-1 forecast for today's hours and a day-2 forecast for tomorrow's hours were initialized
// at least 24 and 48 hours before their valid times respectively. This is conservative at opening.
const rainByUTC = new Map();
for (const source of models) {
  const h = await weather("https://previous-runs-api.open-meteo.com/v1/forecast", {
    start_date: shift(start, -1), end_date: shift(chosen, 2),
    hourly: "precipitation_previous_day1,precipitation_previous_day2", models: source
  });
  h.time.forEach((utc, i) => {
    const date = localStamp(utc).slice(0,10);
    if (date < start || date > tomorrow) return;
    const value = h[date === tomorrow ? "precipitation_previous_day2" : "precipitation_previous_day1"][i];
    if (!rainByUTC.has(utc)) rainByUTC.set(utc, []);
    if (Number.isFinite(value)) rainByUTC.get(utc).push(value);
  });
}
// Two fixed 00:00 UTC ECMWF runs provide other fields. Even the later run normally had
// 11.5 to 12.5 hours to arrive by 07:30 in Toronto. No observations for the target day enter.
const byUTC = new Map();
for (const runDate of [yesterday, chosen]) {
  const h = await weather("https://single-runs-api.open-meteo.com/v1/forecast", {
    run: runDate + "T00:00", models: "ecmwf_ifs", hourly: hourlyFields.join(",")
  });
  h.time.forEach((utc, i) => {
    const date = localStamp(utc).slice(0,10);
    if (runDate === yesterday ? date !== yesterday : date !== chosen && date !== tomorrow) return;
    byUTC.set(utc, Object.fromEntries(hourlyFields.map(field => [field, h[field][i]])));
  });
}
const dailyRain = new Map();
let minimumModels = models.length;
const startUTC = Date.parse(start + "T00:00Z"), endUTC = Date.parse(shift(tomorrow, 2) + "T00:00Z");
for (let ms = startUTC; ms < endUTC; ms += 3600000) {
  const utc = new Date(ms).toISOString().slice(0,16), date = localStamp(utc).slice(0,10);
  if (date < start || date > tomorrow) continue;
  const rain = rainByUTC.get(utc);
  if (!rain || rain.length < 2) throw Error("No score: fewer than two precipitation forecasts for " + utc);
  if (date >= chosen) minimumModels = Math.min(minimumModels, rain.length);
  const average = mean(rain);
  dailyRain.set(date, (dailyRain.get(date) || 0) + average);
  if (date >= yesterday) {
    const hour = byUTC.get(utc);
    if (!hour) throw Error("Fixed-run hour unavailable: " + utc);
    hour.precipitation = average;
    if (hourlyFields.some(field => !Number.isFinite(hour[field]))) throw Error("Missing weather input: " + utc);
  }
}
const data = { time: [], ...Object.fromEntries(hourlyFields.map(field => [field, []])) };
for (const utc of [...byUTC.keys()].sort()) {
  data.time.push(localStamp(utc));
  for (const field of hourlyFields) data[field].push(byUTC.get(utc)[field]);
}
const finalDays = new Map(dailyFromHourly(data).map(row => [row.date,row]));
const history = [...dailyRain].map(([date,p]) => ({ ...finalDays.get(date), date, p }));
const features = buildFeatures(history).find(row => row.date === chosen);
const risk = score(model, features);
console.log("FORECAST", JSON.stringify({riskPercent: +(100*risk).toFixed(3), watch: risk >= .15, watchThresholdPercent:15,
  rainTodayMm:+dailyRain.get(chosen).toFixed(2), rainTomorrowMm:+dailyRain.get(tomorrow).toFixed(2), minimumRainModels:minimumModels}));
// Only now fetch the separate river-gauge answer; it cannot affect the forecast.
const csv = await get("https://api.trcagauging.ca/api/web/export/time_series_data.csv", {
  format:"csv",gauge_ids:"41",datetime_of_measurement_range_after:yesterday+" 00:00:00",
  datetime_of_measurement_range_before:shift(chosen,3)+" 00:00:00"
},false);
if (!csv.startsWith("station_id,")) throw Error("Gauge export missing or changed format");
for (const date of [chosen,tomorrow]) {
  const hours=new Map(), seen=new Set();
  for (const line of csv.trim().split(/\r?\n/).slice(1)) {
    const [id,,sensor,raw,time]=line.split(",");
    if (id!=="HY019" || sensor!=="WL" || !time?.startsWith(date) || seen.has(time) || !raw?.trim()) continue;
    const v=Number(raw);
    if (!Number.isFinite(v) || v<=70) continue;
    seen.add(time);
    const key=time.slice(0,13);
    if(!hours.has(key)) hours.set(key,[]);
    hours.get(key).push(v);
  }
  // Require full, ordinary 24-hour days with complete 5-minute readings for this example.
  // Refuse a verdict on daylight-saving change dates or incomplete gauge days.
  const dayHours=data.time.filter(t=>t.startsWith(date)).length;
  if (dayHours!==24 || hours.size!==24 || [...hours.values()].some(a=>a.length!==12)) {
    console.log("GAUGE",date,"Insufficient observations or daylight-saving transition. Unscored."); continue;
  }
  const level=mean([...hours.values()].map(mean));
  console.log("GAUGE",date,JSON.stringify({readings:seen.size,meanMetres:+level.toFixed(3),
    thresholdMetres:78.09,highWaterProxy:level>=78.09}));
}

