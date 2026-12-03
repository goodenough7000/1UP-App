"""Compare staff Watch rules using opening-time forecasts and separate gauge outcomes."""
import csv
import json
import math
import tempfile
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path
from statistics import mean, median

HERE = Path(__file__).resolve().parent
CACHE = Path(tempfile.gettempdir()) / "oneup-0730-v1"
P = json.loads((CACHE / "predictions.json").read_text())
R = json.loads((CACHE.parent / "flood-eval" / "rain-2026-12-01.json").read_text())
W = json.loads((HERE.parent / "model.json").read_text())["weather"]
CUTOFF = 78.09
NAMES = ("baseline", "blend", "newRun", "wettest", "gauge")

def shift(d, n):
    return (date.fromisoformat(d) + timedelta(days=n)).isoformat()

def write_rows(filename, rows):
    with (HERE/filename).open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)

levels = defaultdict(dict)
for file in sorted(CACHE.glob("river-*.csv")):
    with file.open() as f:
        for row in csv.DictReader(f):
            if row["station_id"] != "HY019" or row["sensor_name"] != "WL":
                continue
            stamp = row["datetime_of_measurement"]
            try:
                v = float(row["measured_value"])
            except ValueError:
                continue
            if math.isfinite(v) and v > 70:
                levels[stamp[:10]][stamp[11:19]] = v

strict, broad = {}, {}
for d, readings in levels.items():
    if d > "2026-11-30":
        continue
    hours = defaultdict(list)
    for t, v in readings.items():
        hours[t[:2]].append(v)
    if len(hours) >= 18:
        broad[d] = mean(mean(values) for values in hours.values())
    # Toronto advances and falls back on Sundays in March/November.
    dt = date.fromisoformat(d)
    transition = dt.weekday()==6 and ((dt.month==3 and 8<=dt.day<=14) or (dt.month==11 and dt.day<=7))
    if len(readings)==288 and len(hours)==24 and all(len(entries)==12 for entries in hours.values()) and not transition:
        strict[d] = mean(readings.values())

# Experimental score. Only use gauge readings at least an hour before the replay.
for d, row in P.items():
    if row["status"] != "scored":
        continue
    readings=[v for t,v in levels.get(d,{}).items() if "06:00:00"<=t<="06:30:00"]
    row["gauge_inputs"]=len(readings)
    row["gauge"]=row["baseline"]
    if len(readings)>=4:
        exponent=min(3,max(0,(median(readings)-77.60)/.25))
        odds=row["baseline"]/(1-row["baseline"])*2**exponent
        row["gauge"]=odds/(1+odds)

def verified_days(labels, start, end):
    return [d for d,row in P.items() if start<=d<=end and row["status"]=="scored"
            and d in labels and shift(d,1) in labels]

def score_rule(labels, days, model, threshold):
    leads = [d for d in days if labels[d]<CUTOFF<=labels[shift(d,1)]]
    hits = sum(P[d][model]>=threshold for d in leads)
    false = sum(P[d][model]>=threshold and max(labels[d],labels[shift(d,1)])<CUTOFF for d in days)
    return dict(model=model, threshold=round(threshold,4), days=len(days), caught=hits, events=len(leads),
                false_days=false, false_per_year=round(false*365.25/len(days),2) if days else None)

def choose(dev_days, extra_per_year):
    benchmark=score_rule(strict,dev_days,"baseline",.15)
    limit=len(dev_days) if extra_per_year is None else benchmark["false_days"] + int(extra_per_year*len(dev_days)/365.25)
    eligible=[]
    for model in NAMES:
        for step in range(1,81):
            candidate=score_rule(strict,dev_days,model,step/200)
            if candidate["false_days"]<=limit:
                eligible.append(candidate)
    return min(eligible,key=lambda c:(-c["caught"],c["false_days"],NAMES.index(c["model"]),abs(c["threshold"]-.15)))

periods={"development":("2024-01-01","2025-12-30"),"test":("2026-01-01","2026-11-29"),"all":("2024-01-01","2026-11-29")}
dev=verified_days(strict,*periods["development"])
selected={key:choose(dev,extra) for key,extra in (("0",0),("12",12),("recall",None))}
policies={"current":("baseline",.15),"ten_percent":("baseline",.10),"five_percent":("baseline",.05)}
for model in NAMES[1:]:
    policies[model+"_15pct"]=(model,.15)
for key,c in selected.items():
    policies["selected_plus_"+key]=(c["model"],c["threshold"])

metrics={}
for scope, labels in (("strict",strict),("18hours",broad)):
    metrics[scope]={}
    for period,(start,end) in periods.items():
        days=verified_days(labels,start,end)
        metrics[scope][period]={key:score_rule(labels,days,model,thr) for key,(model,thr) in policies.items()}

def corrected(p, obs0, obs1):
    if obs0 is None or obs1 is None:
        return None
    logits=math.log(p["baseline"]/(1-p["baseline"]))
    a,b,c=p["priorRain"],p["baseRain"],p["baseNextRain"]
    differences={"lp":math.log1p(obs0)-math.log1p(b),"lpn":math.log1p(obs1)-math.log1p(c),
                 "sq3":math.sqrt(a+obs0+obs1)-math.sqrt(a+b+c)}
    for k,delta in differences.items():
        i=W["features"].index(k)
        logits += W["w"][i]*delta/W["sd"][i]
    return 1/(1+math.exp(-logits))

def pct(v):
    return round(100*v,3) if v is not None else None

def observed(d):
    values=[v for v in (R.get(d) or []) if isinstance(v,(int,float)) and v>=0]
    return mean(values) if values else None

events=[]
for d in sorted(P):
    prev=shift(d,-1)
    high1 = d in strict and strict[d]>=CUTOFF and prev in strict and strict[prev]<CUTOFF
    high2 = d in broad and broad[d]>=CUTOFF and prev in broad and broad[prev]<CUTOFF
    if not (high1 or high2):
        continue
    prior=P.get(prev,{})
    score=prior.get("baseline")
    x,y=observed(prev),observed(d)
    counter=corrected(prior,x,y) if score is not None else None
    if score is None:
        why="No eligible prior-morning forecast."
    elif score>=.15:
        why="Watch issued the morning before."
    elif counter is not None and counter>=.15:
        why="Using measured rain totals for these two dates would have raised the score above Watch."
    elif counter is not None:
        why="Measured two-day rain totals alone still leave the score below Watch. Other causes unresolved."
    else:
        why="Below Watch. Station rain unavailable for the two-date diagnostic."
    events.append(dict(onset=d,strict_onset=high1,secondary_onset=high2,
                       mean_level_m=round((strict if high1 else broad)[d],3),opening=prev,
                       base_pct=pct(score),event_morning_pct=pct(P[d].get("baseline")),
                       forecast_opening_rain_mm=prior.get("baseRain"),forecast_onset_rain_mm=prior.get("baseNextRain"),
                       measured_opening_rain_mm=x,measured_onset_rain_mm=y,
                       measured_rain_counterfactual_pct=pct(counter),diagnosis=why))

daily=[]
for d,row in sorted(P.items()):
    v,w=strict.get(d),strict.get(shift(d,1))
    daily.append(dict(opening=d,forecast_status=row["status"],base_pct=pct(row.get("baseline")),
                      blended_overnight_pct=pct(row.get("blend")),overnight_only_pct=pct(row.get("newRun")),
                      wetter_model_pct=pct(row.get("wettest")),gauge_adjusted_score_pct=pct(row.get("gauge")),
                      gauge_inputs_by_0630=row.get("gauge_inputs"),base_watch=row["baseline"]>=.15 if "baseline" in row else None,
                      gauge_count=len(levels.get(d,())),complete_mean_level_m=round(v,4) if v is not None else None,
                      secondary_mean_level_m=round(broad[d],4) if d in broad else None,
                      confirmed_next_onset=(v<CUTOFF<=w) if v is not None and w is not None else None))
write_rows("daily.csv",daily)
write_rows("events.csv",events)
archive=Counter(row["status"] for row in P.values())
orphans=[d for d,v in sorted(strict.items()) if d in P and v>=CUTOFF and shift(d,-1) not in strict]
summary=dict(forecast_status=archive,selected_on_dev=selected,metrics=metrics,
             observed_onsets=sum(e["strict_onset"] for e in events),high_days_after_gaps=orphans)
(HERE/"replay-summary.json").write_text(json.dumps(summary,indent=2)+"\n")
print(json.dumps({"coverage":archive,"strict":metrics["strict"],"additional":metrics["18hours"]["test"],
                  "high_after_gap":orphans},indent=1))
