# Flood Desk at 7:30 a.m.

## Evergreen’s existing alarm

Evergreen monitors the river and weather daily. The manager on duty can order evacuation. During the July 16, 2024 flood, Evergreen sounded its alarm at 11:30 a.m. and water rushed in around noon. A Flood Desk Watch would prompt a staff check. Evergreen’s own instructions govern evacuation. [Evergreen’s account](https://www.evergreen.ca/news/flooding-at-evergreen-brick-works-shows-a-need-for-more-climate-ready-spaces/) · [Vendor handbook, p. 12](https://www.evergreen.ca/wp-content/uploads/2025/04/Outdoor-Eats-2025-Vendor-Handbook.pdf#page=12)

## Morning forecasts and high river levels

The replay attempted all 1,066 Toronto mornings from January 1, 2024 through December 1, 2026. The weather archive yielded 990 scores. We could verify both the opening day and the next day against complete river readings on 794 mornings. Follow-up ends November 30. One event means the first day the mean level at Todmorden rose to at least 78.09 m after a day below it. A detection means the previous morning’s score reached Watch. A false Watch means both days stayed below the threshold. A gauge event can occur without the Garden Market flooding.

## Comparing the staff Watch rules

Rules were selected on 2024–25 and then applied to the 2026 dates. The one-extra-check-per-month allowance is an example; the recall-first rule has no preset false-Watch cap. Each selection first maximized events caught and then minimized false Watch days. All choices used the same verified dates. Selection considered 0.5% to 40% in half-point increments, two newer overnight rain options, the wettest available model and a morning gauge adjustment. The final two are experimental scores.

| Rule | Method / cutoff | 2024–25 caught | 2024–25 false days | 2026 caught | 2026 false days |
| --- | --- | ---: | ---: | ---: | ---: |
| Existing Watch | Original four-model rain average at 15% | 8/10 | 29 | 4/6 | 10 |
| 10% staff Watch | Original four-model rain average at 10% | 8/10 | 40 | 4/6 | 15 |
| 5% staff Watch | Original four-model rain average at 5% | 8/10 | 65 | 6/6 | 25 |
| No added false days in development | Original four-model rain average at 15% | 8/10 | 29 | 4/6 | 10 |
| One extra check per month allowed in development | Original four-model rain average at 15% | 8/10 | 29 | 4/6 | 10 |
| Fewest misses in development | Half overnight rain, half original average at 4.5% | 10/10 | 66 | 6/6 | 29 |

Development covered 628 verified openings. The 2026 comparison covered 165. December 31, 2025 was excluded from the split because its outcome window crossed into 2026. All-period totals include that date when both readings qualify.

Across all 794 complete openings, the existing Watch caught 12/16 high-water events and produced 39 false staff Watches. The recall-first rule caught 16/16 with 95 false Watches. Some of those dates were used to choose the rule. The 2026 column above is the independent date split for this comparison; the team had previously explored 2026 weather and gauge records.

## Which events the existing 15% Watch missed

| Event | Score the morning before | Score on event morning | Predicted / measured rain on the event date | Would measured two-day rain alone have triggered Watch? |
| --- | ---: | ---: | --- | --- |
| 2024-05-27 | 2.7% | 8.5% | 15.6 / 26.1 mm | Yes |
| 2024-07-10 | 2.5% | 69.9% | 21.1 / 38.1 mm | Yes |
| 2026-03-31 | 7.2% | 30.9% | 24.2 / 26.6 mm | Yes |
| 2026-04-17 | 8.1% | 2.7% | 0.8 / 0.0 mm | No |

The rain check changes only the two daily precipitation totals and the three-day total derived from them, holding the rest of the opening forecast fixed. A crossing shows how much the rain forecast mattered to the model. It cannot establish what caused a flood. Station averages and weather-grid values cover different areas.

With the broader 18-hour gauge rule, August 31, 2026 was another missed event. Its previous-morning score was 2.5%. Substituting the measured rain totals still left it below Watch. Its readings are listed with the other events below.

## Two floods Evergreen documented

| Site flood | 7:30 score the day before | 7:30 score that morning |
| --- | ---: | ---: |
| 2024-07-16 | 30.3% | 10.9% |
| 2026-09-02 | 34.1% | 4.4% |

These are reconstructions. July 2024 and September 2026 are independently documented site floods. To establish an advantage over Evergreen’s existing system would require time-stamped official alerts and staff actions on comparable dates. [July 2024](https://www.evergreen.ca/news/flooding-at-evergreen-brick-works-shows-a-need-for-more-climate-ready-spaces/) · [September 2026](https://www.evergreen.ca/stories/38442/)

## Missing readings and the original 20 events

Forecast coverage by status: incomplete four-model precipitation window (62), fixed forecast run unavailable (12), scored (990), fixed-run weather fields incomplete (2). Strict verification uses 288 distinct five-minute readings across 24 hours; daylight-saving change days are excluded. A sensitivity check accepts 18 distinct hours per day and gives each hour equal weight. High days immediately following an unknown day cannot establish an onset. Every attempted opening, including excluded dates, is in [daily.csv](daily.csv).

Using the broader gauge rule, the existing Watch caught 14/19 events the previous morning across 985 verified dates. On its 331 eligible 2026 openings, the existing Watch caught 6/9 with 19 false Watches. The recall-first rule caught 9/9 with 47 false Watches. An incomplete day can hide a peak or change the mean. [Event-by-event data](events.csv)

The original 20 high-flow events were from 2020–23 and used federal daily discharge. The historical score had access to measured weather, including rain that fell after the forecast cutoff. Its threshold comparison is shown separately.

| Historical Watch | Events caught the day before | False Watch days per year |
| --- | ---: | ---: |
| 15% | 17/20 | 11.0 |
| 10% | 19/20 | 16.0 |
| 5% | 20/20 | 31.8 |

The three historical misses at 15% were March 26, 2021 (14.5% the day before), March 25, 2023 (14.0%), and July 27, 2023 (7.9%). Only the first two crossed 15% on the event day. [Original 20 events](legacy-events.csv)

## Forecast inputs

Four archived weather models provide prior-day and day-before rain forecasts. The other weather inputs come from the archived midnight UTC ECMWF run available before Toronto opening under normal publication times. Rain history also uses forecasts. Actual receipt times on site are unavailable. The overnight candidates replace half or all of the two future rain profiles with the fixed overnight run. The wetter scenario uses the highest-total complete model each day if at least two complete model series are available. The gauge candidate doubles the baseline odds for each 0.25 m above 77.60 m up to a factor of eight, using the median of at least four readings between 6:00 and 6:30. Otherwise it falls back to weather. This assumes those readings arrived within an hour. None of the tested rules was deployed.

[Archived single runs](https://open-meteo.com/en/docs/single-runs-api) · [Previous-run precipitation](https://open-meteo.com/en/docs/previous-runs-api) · [TRCA gauge](https://trcagauging.ca/) · [Federal daily discharge](https://api.weather.gc.ca/collections/hydrometric-daily-mean) · [Team model and data sources](https://github.com/ethan-gobi/1UP-App/tree/94ac08dab5576d5f5a6ad682363ff66f284fe6a0/model)
