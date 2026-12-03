# Flood Desk model check

The handoff includes 15 trained weights, the feature-building code and an evaluation script. This check uses commit `94ac08d` from PR 12. The model estimates high daily average river flow at Todmorden today or tomorrow. Whether water reaches the Garden Market is a separate observation. [Team model and evaluation](https://github.com/ethan-gobi/1UP-App/tree/94ac08dab5576d5f5a6ad682363ff66f284fe6a0/model)

## Run a blind day

With Node.js 18 or later and an internet connection, run these commands from this folder. The first reproduces the example. The second selects a different day from 2025 using the supplied text as a random seed. Keep the first draw even if it is an ordinary day.

```sh
node replay.mjs
node replay.mjs "market morning 2"
```

The program selects the date before retrieving the gauge result. At a simulated 7:30 a.m. Toronto opening it scores the shipped weights. It uses older precipitation forecasts from the four weather models for today, tomorrow and the preceding weeks. Hourly precipitation is averaged where at least two models are available. For the other weather fields it uses archived 00:00 UTC ECMWF forecast runs. All target-day predictors are forecast values. These lead times allow for the usual forecast-publication delay, although the archive cannot establish when a specific device received a particular forecast. This reconstructs an opening-time scenario using issued inputs. It is not a recording of the original app screen. [Open-Meteo Single Runs API](https://open-meteo.com/en/docs/single-runs-api) and [Previous Runs API](https://open-meteo.com/en/docs/previous-runs-api)

On July 24, 2025, the score was 0.199% against the 15% Watch threshold. All four rain forecasts were available throughout both target days. Rain estimates were about 2.25 mm and 2.32 mm. Only after scoring did the program fetch the observed river readings. The mean levels were 77.560 m on July 24 and 77.634 m on July 25, with 288 five-minute readings per day. Both were below the team's 78.09 m proxy. This was one correct quiet-day result. The day uses Toronto local time. The simulator refuses a gauge verdict on incomplete or daylight-saving-transition days. [TRCA gauge export for this replay](https://api.trcagauging.ca/api/web/export/time_series_data.csv?format=csv&gauge_ids=41&datetime_of_measurement_range_after=2025-07-23+00:00:00&datetime_of_measurement_range_before=2025-07-27+00:00:00)

## Coverage and performance

| Period and inputs | What the check found |
| --- | --- |
| 2000–2019 development data | All 7,305 days had a Todmorden flow reading and at least one Toronto-area station precipitation value. At least two entries were available on 7,301 days. All five hourly weather fields in the gridded archive were populated. |
| 2020–2023 historical test | All 1,461 days had flow readings and at least one station rain value. Four days had only one station entry. All five gridded weather fields were populated for all 35,064 hours. With the team's historical inputs, the model flagged 17 of 20 high-flow events the previous day and raised 11.0 false alarms per year. This test includes the rain that actually fell. |
| 2024–November 2026 forecast-rain comparison | The team reports 15 of 22 events flagged a day ahead, 20 by the event day and 14.8 false-alarm days per year. An independent rebuild of the TRCA gauge input produced 15 of 21 ahead, 20 by the day and 15.5 false-alarm days per year. An exact match requires the team's dated gauge snapshot, eligible dates and hourly aggregation rules. |

The federal daily-mean flow series retrieved for gauge 02HC024 ended on December 31, 2023. The recent comparison therefore uses TRCA water level as a proxy. The original team's level cutoff was 78.09 m. Rebuilding it from the public exports produced about 78.07–78.08 m depending on the day boundary. The team's evaluation also removes missing dates before counting consecutive high-flow days. Compare calendar dates explicitly when reconstructing event starts so a gap cannot masquerade as the preceding day. [Federal gauge collection](https://api.weather.gc.ca/collections/hydrometric-daily-mean) and [team evaluation code](https://github.com/ethan-gobi/1UP-App/blob/94ac08dab5576d5f5a6ad682363ff66f284fe6a0/model/honest-eval.mjs)

## Improvement tested

We tried one extra input that combines prior wetness with the three-day rain total. In 2000–2019, each year was held out in turn, days were matched by calendar date, and training excluded any target spilling into the held-out year. At the same 264 false-alarm days across those years (13.2 per year), the existing model caught 103 of 131 events a day ahead and the candidate caught 102. At the fixed 15% Watch threshold the counts were 104 and 103. Keep the existing weights.

The strongest improvement to the evidence is to freeze the exact input set at 7:30 a.m. The recent evaluation replaces rain inputs with forecasts but retains full-day weather summaries such as humidity, temperature and pressure from the historical archive. It also combines hourly rain forecasts with different issue times. Some inputs therefore describe hours after opening. Use archived runs available by the cutoff for every weather field, retain unavailable mornings in a coverage count, and test on fresh dates. Keep later gauge or radar updates in a separate same-day test. Count next-day detections, misses, false-alarm days and usable mornings separately. A correct random day cannot establish a perfect flood detection rate.

