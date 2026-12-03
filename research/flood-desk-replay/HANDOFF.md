# Flood Desk handoff for Ethan’s Claude

Hogan wants to catch more high-water events, even if that means more mornings when staff check the forecast and the river stays below the threshold. The proposed action is a quiet staff Watch. Maya checks official information before opening, decides whether to prepare a guide and a step-free exit, and records her decision. The Garden Market display is another example of a decision staff could change. Evergreen controls closures and the evacuation alarm.

## What we found

We replayed 7:30 a.m. in Toronto on 1,066 dates from January 2024 through December 1, 2026. Archived weather supported 990 forecasts. On 794 mornings we could evaluate both that day and the next against complete five-minute river readings. The outcome is high water at Todmorden. Evergreen would need site records to establish which events flooded the Yellow Zone.

| Staff rule | 2024–25 development, 628 mornings | 2026 test, 165 mornings |
| --- | --- | --- |
| Existing 15% Watch | 8 of 10 events caught the day before, 29 false Watch days | 4 of 6 caught, 10 false Watch days |
| Experimental 4.5% Watch | 10 of 10 caught, 66 false Watch days | 6 of 6 caught, 29 false Watch days |

The experimental rule blends the original four-model rain average equally with the newer overnight ECMWF rain forecast, then applies the 4.5% cutoff to the resulting score. Both inputs matter. We selected the combination on 2024–25 before testing this comparison on 2026. With the broader gauge check that accepts 18 hours of readings, the 2026 counts were 6 of 9 with 19 false Watches for the existing rule and 9 of 9 with 47 false Watches for the experimental rule. The earlier 20-event test used measured rain, including rain that fell after opening. Keep that test separate from the morning replay.

The existing rule missed May 27 and July 10, 2024, and March 31 and April 17, 2026 on complete readings. Replacing the two forecast rain totals with measured totals would have triggered a Watch for the first three. That change still missed April 17. The event table also covers August 31, 2026, which qualified under the broader gauge rule.

Evergreen says staff sounded the evacuation alarm at 11:30 a.m. on July 16, 2024 and water rushed in around noon. The existing model scored 30.3% the previous morning and 10.9% on the flood morning. On the September 2, 2026 site flood it scored 34.1% the morning before and 4.4% that morning. A falling model score alone would have been a poor reason to stand down. [Evergreen’s July flood account](https://www.evergreen.ca/news/flooding-at-evergreen-brick-works-shows-a-need-for-more-climate-ready-spaces/) · [Vendor handbook, p. 12](https://www.evergreen.ca/wp-content/uploads/2025/04/Outdoor-Eats-2025-Vendor-Handbook.pdf#page=12) · [September flood account](https://www.evergreen.ca/stories/38442/)

## What to review

1. Run the offline comparison and check the 165-morning and 331-morning 2026 results. Look at both misses and false staff Watches. The replay establishes when a score crossed a threshold. It cannot establish when staff actually saw a warning or whether someone got to safety sooner.
2. For a prospective staff trial, record the official-only decision at 7:30 before revealing the model. Record what changes, when the guide is ready, whether the step-free exit was checked, and how many staff minutes a quiet day cost. Count both missed events and mornings without a usable score. A Watch must never delay an official instruction.
3. Reply on issue 13 with the rule you would test, the evidence for it and one finding that would make you abandon it. The submitted presentation and live app stay with the team.

## Files and sources

- [Full results and methods](full/results.md), [every morning](full/daily.csv), [individual high-water events](full/events.csv) and [all policies and verification rules](full/replay-summary.json).
- [Earlier 20 events](full/legacy-events.csv), [their threshold comparison](full/legacy-summary.json) and [earlier model audit](README.md).
- [Model weights](model.json), [feature calculations](flood-model.mjs), [opening-time forecast scorer](full/score.mjs) and [event evaluation](full/evaluate.py). [Team model revision used for this replay](https://github.com/ethan-gobi/1UP-App/tree/94ac08dab5576d5f5a6ad682363ff66f284fe6a0/model).
- [Frozen source inputs](source-data.zip) include 993 archived overnight runs, the four previous-run precipitation series, six TRCA river exports and the historical weather, flow and station-rain inputs. [Source downloader](full/download.py) · [Open-Meteo previous runs](https://open-meteo.com/en/docs/previous-runs-api) · [Open-Meteo single runs](https://open-meteo.com/en/docs/single-runs-api) · [TRCA monitoring](https://trcagauging.ca/) · [Federal daily flow collection](https://api.weather.gc.ca/collections/hydrometric-daily-mean).
- [Forecast-first team plan](https://github.com/ethan-gobi/1UP-App/blob/56ff592a1e8d405fc3d14fc9bf43ee73b2dec95b/docs/FLOOD-DESK-TEAM-HANDOFF.md) · [Unified research and budget](https://github.com/ethan-gobi/1UP-App/blob/claude/budget-100k/docs/UNIFIED-RESEARCH.md) · [Team discussion](https://github.com/ethan-gobi/1UP-App/issues/13).

## Reproduce the results offline

From this folder run `python reproduce.py` with Python 3.9 or later and Node.js 18 or later available on PATH. The script works in a temporary directory, runs both evaluations and compares the resulting CSVs, summary tables and report with the included versions. The fixed weather runs existed before opening under normal publication times. The archive does not record their delivery time to a particular device.
