"""Fetch Toronto forecast runs and independent river observations. Raw responses are cached."""
import argparse
import csv
import json
import os
import shutil
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, timedelta
from pathlib import Path
from threading import Lock
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import urlopen

START = date(2024, 1, 1)
RUN_START = date(2024, 3, 14)
END = date(2026, 12, 1)
DAY = timedelta(days=1)
CACHE = Path(tempfile.gettempdir()) / "oneup-0730-v1"
MODELS = ["gem_seamless", "gfs_seamless", "ecmwf_ifs025", "icon_seamless"]
FIELDS = ["temperature_2m", "relative_humidity_2m", "precipitation", "surface_pressure", "snow_depth"]
SITE = dict(latitude=43.75, longitude=-79.37, timezone="GMT")
BASE = "https://single-runs-api.open-meteo.com/v1/forecast"
lock = Lock()
next_slot = 0
def dates(first, last):
    for i in range((last-first).days+1):
        yield first+i*DAY

def fetch(path, url, query, weather=False):
    global next_slot
    if path.exists():
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(4):
        if weather:
            with lock:
                slot = max(time.monotonic(), next_slot)
                next_slot = slot + .33
            time.sleep(max(0, slot-time.monotonic()))
        try:
            with urlopen(url + "?" + urlencode(query), timeout=60) as response:
                payload = response.read()
            if path.suffix == ".json":
                parsed = json.loads(payload)
                if not parsed.get("hourly", {}).get("time"):
                    raise ValueError("Missing hourly response")
            elif not payload.startswith(b"station_id,"):
                raise ValueError("Missing gauge header")
            tmp = path.with_suffix(".part")
            tmp.write_bytes(payload)
            tmp.replace(path)
            return
        except HTTPError as err:
            msg = err.read().decode(errors="replace")[:240]
            if err.code in (400,404):
                raise RuntimeError(f"{err.code} {msg}") from err
            if err.code == 429:
                retry = err.headers.get("Retry-After", "")
                wait = float(retry) if retry.isdigit() else 65
                if "Daily" in msg or "Hourly" in msg or wait > 120:
                    raise RuntimeError(f"provider quota: {msg}") from err
                with lock:
                    next_slot = max(next_slot,time.monotonic()+wait)
            if attempt == 3:
                raise
        except (OSError, ValueError):
            if attempt == 3:
                raise
        time.sleep(2**attempt)

def get_run(d):
    fetch(CACHE/"runs"/f"{d}.json",BASE,dict(**SITE,run=f"{d}T00:00",
          models="ecmwf_ifs",hourly=",".join(FIELDS)),True)

def other():
    for model in MODELS:
        fetch(CACHE/f"rain-{model}.json","https://previous-runs-api.open-meteo.com/v1/forecast",
              dict(**SITE,models=model,start_date=START,end_date=END+2*DAY,
                   hourly="precipitation_previous_day1,precipitation_previous_day2"),True)
    prior=Path(tempfile.gettempdir())/"oneup-model-audit-0c84f216"/"trca-downloads"
    for y in (2024,2025,2026):
        for month in (1,7):
            start=date(y,month,1)
            end=min(END+DAY,date(y,7,1) if month==1 else date(y+1,1,1))
            out=CACHE/f"river-{start}.csv"
            existing=prior/f"{start}.csv"
            if existing.is_file() and end<END and not out.exists():
                shutil.copyfile(existing,out)
            fetch(out,"https://api.trcagauging.ca/api/web/export/time_series_data.csv",
                  dict(format="csv",gauge_ids=41,datetime_of_measurement_range_after=f"{start} 00:00:00",
                       datetime_of_measurement_range_before=f"{end} 00:00:00"))
    print("Rain and gauge downloads complete",flush=True)

if __name__=="__main__":
    import sys
    CACHE.mkdir(parents=True,exist_ok=True)
    if len(sys.argv)>1 and sys.argv[1]=="other":
        other()
    else:
        days=list(dates(RUN_START,END))
        with ThreadPoolExecutor(max_workers=4) as pool:
            futures={pool.submit(get_run,d):d for d in days}
            failures=[]
            for i,f in enumerate(as_completed(futures),1):
                try:
                    f.result()
                except Exception as err:
                    failures.append((str(futures[f]),str(err)))
                    if len(failures)<=4:
                        print("Fetch issue",failures[-1],flush=True)
                    if "provider quota" in str(err):
                        for job in futures: job.cancel()
                        break
                if i%100==0:
                    print(i,"/",len(days),"complete;",len(failures),"fetch issues",flush=True)
        (CACHE/"run-errors.json").write_text(json.dumps(failures))
        print("Cached runs:",len(list((CACHE/"runs").glob("*.json"))),flush=True)
