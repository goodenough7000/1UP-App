// Reconstruct the 20 old high-flow events with the 2000–19 fit and revised measured data.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {fileURLToPath} from "node:url";
import {dailyFromHourly,buildFeatures,fitLogistic,FEATURES_WEATHER,score} from "../flood-model.mjs";
const cache=path.join(os.tmpdir(),"flood-eval");
const read=n=>JSON.parse(fs.readFileSync(path.join(cache,n)));
const rows=dailyFromHourly(read("archive-1990-2023.json"),read("flow.json"),read("rain-2026-12-01.json"));
const F=buildFeatures(rows), by=new Map(F.map(f=>[f.date,f]));
const shift=(d,n)=>new Date(Date.parse(d+"T12:00Z")+n*86400000).toISOString().slice(0,10);
const train=F.filter(f=>f.date>="2000"&&f.date<"2020"&&f.q!=null&&f.q1!=null&&by.get(shift(f.date,1))?.q!=null);
const M={...fitLogistic(train.map(f=>FEATURES_WEATHER.map(k=>f[k])),train.map(f=>+(f.q>=20||by.get(shift(f.date,1)).q>=20))),features:FEATURES_WEATHER};
const lines=["onset,discharge_cubic_metres_per_second,opening_day_before,score_previous_day,watch_previous_day,score_event_day,observed_rain_day_before_mm,observed_rain_onset_mm"];
for(const f of F.filter(f=>f.date>="2020"&&f.date<"2024"&&f.q>=20)){
  const p=by.get(shift(f.date,-1));
  if(p?.q==null||p.q>=20) continue;
  const risk=score(M,p);
  lines.push([f.date,f.q,p.date,risk.toFixed(6),risk>=.15,score(M,f).toFixed(6),Math.expm1(p.lp).toFixed(2),Math.expm1(f.lp).toFixed(2)].join(","));
}
const dest=fileURLToPath(new URL("./legacy-events.csv",import.meta.url));
fs.writeFileSync(dest,lines.join("\n")+"\n");console.log(lines.filter(l=>l.includes("false")).join("\n"));
const summaries=[];
for(const threshold of [.15,.10,.05]){
 const days=F.filter(f=>f.date>="2020"&&f.date<"2024"&&f.q!=null&&by.get(shift(f.date,1))?.q!=null);
 const falseDays=days.filter(f=>score(M,f)>=threshold && f.q<20 && by.get(shift(f.date,1)).q<20).length;
 const ahead=lines.slice(1).filter(l=>Number(l.split(",")[3])>=threshold).length;
 summaries.push({threshold,ahead,events:lines.length-1,days:days.length,falseDays,falseDaysPerYear:falseDays*365.25/days.length});
}
fs.writeFileSync(fileURLToPath(new URL("./legacy-summary.json",import.meta.url)),JSON.stringify(summaries,null,2)+"\n");
