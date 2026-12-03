// Batch equivalent of the single-day replay. Observation files are not read here.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {buildFeatures, dailyFromHourly, score} from "../flood-model.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const cache = path.join(os.tmpdir(),"oneup-0730-v1");
const read = filename => JSON.parse(fs.readFileSync(filename,"utf8"));
const weights = read(path.join(here,"../model.json")).weather;
const models = ["gem_seamless","ecmwf_ifs025","gfs_seamless","icon_seamless"];
const fields = ["temperature_2m","relative_humidity_2m","precipitation","surface_pressure","snow_depth"];
const add = (d,n) => new Date(Date.parse(d+"T12:00Z")+n*86400000).toISOString().slice(0,10);
const dayFmt = new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Toronto",year:"numeric",month:"2-digit",day:"2-digit"});
const timeFmt = new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Toronto",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
const calendar = new Map(), source = new Map();
for(let ms=Date.parse("2023-12-30T00:00Z");ms<Date.parse("2026-12-04T00:00Z");ms+=3600000){
  const stamp=new Date(ms), d=dayFmt.format(stamp), utc=stamp.toISOString().slice(0,16);
  if(!calendar.has(d)) calendar.set(d,[]);
  calendar.get(d).push({utc, local:d+"T"+timeFmt.format(stamp)});
}
for(const model of models){
  const h=read(path.join(cache,"rain-"+model+".json")).hourly;
  for(let i=0;i<h.time.length;i++){
    const utc=h.time[i];
    if(!source.has(utc)) source.set(utc,[[],[]]);
    for(let k=0;k<2;k++){
      const value=h["precipitation_previous_day"+(k+1)][i];
      if(Number.isFinite(value)) source.get(utc)[k].push({model,value});
    }
  }
}
const average=arr=>arr.reduce((a,b)=>a+b,0)/arr.length;
const rainDay=new Map();
for(const [date,hours] of calendar){
  const lead=[0,1].map(k=>{
    const values=hours.map(({utc})=>source.get(utc)?.[k]??[]);
    if(values.some(v=>v.length<2)) return null;
    const hourly=values.map(entries=>average(entries.map(v=>v.value)));
    const totalsByModel=models.map(model=>values.map(entries=>entries.find(v=>v.model===model)?.value))
      .filter(series=>series.every(Number.isFinite));
    const sum=series=>series.reduce((a,b)=>a+b,0);
    const wettest=totalsByModel.length>=2?totalsByModel.sort((a,b)=>sum(b)-sum(a))[0]:hourly;
    return {hourly,wettest,total:sum(hourly)};
  });
  rainDay.set(date,lead);
}
const runCache=new Map();
function readRun(date){
  if(!runCache.has(date)){
    const filename=path.join(cache,"runs",date+".json"), run=new Map();
    if(fs.existsSync(filename)){
      const h=read(filename).hourly;
      h.time.forEach((u,i)=>run.set(u,fields.map(f=>h[f]?.[i])));
    }
    runCache.set(date,run);
    runCache.delete(add(date,-4));
  }
  return runCache.get(date);
}
function forecast(date){
  const prior=add(date,-1), tomorrow=add(date,1), hist=[];
  for(let d=add(date,-43);d<=tomorrow;d=add(d,1)){
    const r=rainDay.get(d)?.[d===tomorrow?1:0];
    if(!r) return {status:"incomplete four-model precipitation window"};
    hist.push({date:d,p:r.total});
  }
  const yesterday=readRun(prior), current=readRun(date);
  if(!yesterday.size||!current.size) return {status:"fixed forecast run unavailable"};
  const frames=[];
  for(const d of [prior,date,tomorrow]){
    const hours=calendar.get(d), values=hours.map(({utc})=>(d===prior?yesterday:current).get(utc));
    if(values.some(row=>!row||row.some((v,i)=>i!==2&&!Number.isFinite(v)))) return {status:"fixed-run weather fields incomplete"};
    const ensemble=rainDay.get(d)[d===tomorrow?1:0].hourly;
    frames.push({d,hours,values,ensemble});
  }
  function estimate(blend, useWettest=false){
    const h={time:[],...Object.fromEntries(fields.map(f=>[f,[]]))};
    for(const {d,hours,values,ensemble} of frames){
      for(let n=0;n<hours.length;n++){
        h.time.push(hours[n].local);
        fields.forEach((f,i)=>{
          if(i!==2){h[f].push(values[n][i]);return}
          const weight=d===prior?0:blend;
          const value=useWettest && d!==prior ? rainDay.get(d)[d===tomorrow?1:0].wettest[n] :
            weight===0?ensemble[n]:(1-weight)*ensemble[n]+weight*values[n][2];
          h[f].push(value);
        });
      }
    }
    const daily=dailyFromHourly(h), tail=new Map(daily.map(v=>[v.date,v]));
    const days=hist.map(row=>tail.get(row.date)??row);
    const features=buildFeatures(days).find(r=>r.date===date);
    return {p:score(weights,features),rain:tail.get(date).p,nextRain:tail.get(tomorrow).p,
      snow:tail.get(date).snd,priorSnow:tail.get(prior).snd,temperature:tail.get(date).t};
  }
  const a=estimate(0);
  const fullRain=frames.slice(1).every(f=>f.values.every(row=>Number.isFinite(row[2])));
  const b=fullRain?estimate(.5):a, c=fullRain?estimate(1):a;
  return {status:"scored",baseline:a.p,blend:b.p,newRun:c.p,wettest:estimate(0,true).p,hasNewRain:fullRain,
    baseRain:a.rain,baseNextRain:a.nextRain,priorRain:rainDay.get(prior)[0].total,newRain:c.rain,newNextRain:c.nextRain,
    snow:a.snow,priorSnow:a.priorSnow,temperature:a.temperature};
}
const result={};
for(let date="2024-01-01";date<="2026-12-01";date=add(date,1)) result[date]=forecast(date);
fs.writeFileSync(path.join(cache,"predictions.json"),JSON.stringify(result));
console.log(Object.entries(result).reduce((acc,[,row])=>{acc[row.status]=(acc[row.status]??0)+1;return acc},{}));
console.log("July 24 cross-check",result["2025-07-24"]);
