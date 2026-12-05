# Feed examples (generated)

Real output from the live API on the committed dataset. Regenerate with `npm run examples` (server running), then `git diff docs/feed-examples/` to see the effect of any change. Every event and date traces to a quoted source in `data/export/records.json`; nothing here is invented.

## Data quality

```json
{
  "events": 10,
  "decisionReady": 3,
  "eventsWithOpenConflicts": 0,
  "onIn2027": 9,
  "confidenceIn2027": {
    "verified": 5,
    "provisional": 0,
    "uncertain": 4
  },
  "knownButNoDates": 0
}
```

## A. Family, 4–13 September 2027
`trip_feed { location: "Hermanus", stay: "4 September 2027 to 13 September 2027", interests: [wildlife, whale watching, markets, festival, outdoors], audience: "family" }`

**4 recommended for Hermanus, 2027-09-04 to 2027-09-13 (3 verified, 0 provisional, 1 uncertain); 0 also on; 0 need attention; 0 known events lack dates.**

| # | Event | When | Relevance | Confidence | Next step |
|---|---|---|---|---|---|
| 1 | Hermanus Country Market | Every Saturday, 09:00–14:00 (local time, Africa/Johannesburg) | **High: on during the stay, matches market, tagged family-friendly.** When: Happens every saturday: 2 date(s) fall within your dates (2027-09-04, 2027-09-11) Matches interests: market (you asked "markets"). Tagged family-friendly. | **verified**: Dates from a tier 1 source (https://hermanuscountrymarket.co.za/). Reviewed by an independent agent; no open conflicts. | Check details on the official site: https://hermanuscountrymarket.co.za |
| 2 | Hermanus parkrun | Every Saturday, 08:00 (local time, Africa/Johannesburg) | **High: on during the stay, matches outdoors, tagged family-friendly.** When: Happens every saturday: 2 date(s) fall within your dates (2027-09-04, 2027-09-11) Matches interests: outdoors. Tagged family-friendly. | **verified**: Dates from a tier 2 source (https://hermanus-tourism.co.za/things-to-do/festivals-and-markets/). Reviewed by an independent agent; no open conflicts. | Check details on the official site: http://www.parkrun.co.za/hermanus |
| 3 | Southern Right Whale Season in Hermanus | June to November each year (6 months) (local time, Africa/Johannesburg) | **Medium, not high, because it is not tagged family-friendly (unknown, not unsuitable).** When: In season every year in September, which overlaps your dates. This is a season: the record gives months, not specific days or times. Matches interests: wildlife, whale-watching. Not tagged family-friendly; suitability unknown, not ruled out. | **uncertain**: Dates from a tier 3 source (https://www.whalehermanus.com/). Dates not yet checked by an independent reviewer. Dates come only from a listing or unknown site, not the organiser or tourism body. | No official site on record. Confirm with the organiser before telling the client (source: https://www.whalehermanus.com/). |
| 4 | Hermanuspietersfontein Food and Wine Market (Boeremark) | Every Saturday, 09:00–13:00 (local time, Africa/Johannesburg) | **Medium, not high, because it is not tagged family-friendly (unknown, not unsuitable).** When: Happens every saturday: 2 date(s) fall within your dates (2027-09-04, 2027-09-11) Matches interests: market (you asked "markets"). Not tagged family-friendly; suitability unknown, not ruled out. | **verified**: Dates from a tier 2 source (https://hermanus-tourism.co.za/things-to-do/festivals-and-markets/). Reviewed by an independent agent; no open conflicts. | No official site on record. Confirm with the organiser before telling the client (source: https://hermanus-tourism.co.za/things-to-do/festivals-and-markets/). |


## B. Revisiting the September trip (changes since 2026-12-03T19:53:06.143Z)
`check_saved_events { eventIds: <events saved from A>, since, stay }`

**4 saved event(s): 3 unchanged, 0 changed, 1 to check, 0 to remove.**

| Event | Verdict | Values changed | New sources | Review decisions | Alerts | Confidence now |
|---|---|---|---|---|---|---|
| Hermanus Country Market | **unchanged** | — | — | — | — | verified |
| Hermanus parkrun | **unchanged** | — | — | — | — | verified |
| Southern Right Whale Season in Hermanus | **check** | temporal, whatToExpect | — | — | Dates changed: check the itinerary still fits. | uncertain |
| Hermanuspietersfontein Food and Wine Market (Boeremark) | **unchanged** | — | — | — | — | verified |

## C. Couple: food, wine, arts and live music, 22–29 June 2027
`trip_feed { location: "Hermanus", stay: "22 June 2027 to 29 June 2027", interests: [food, wine, arts, live music] }`

**3 recommended for Hermanus, 2027-06-22 to 2027-06-29 (3 verified, 0 provisional, 0 uncertain); 2 also on; 0 need attention; 0 known events lack dates.**

| # | Event | When | Relevance | Confidence | Next step |
|---|---|---|---|---|---|
| 1 | Hermanus FynArts Festival 2027 | Thursday, 24 June 2027 to Sunday, 4 July 2027 (local time, Africa/Johannesburg) | **High: on during the stay, matches culinary, arts, music.** When: Overlaps your dates only on 2027-06-24 to 2027-06-29 (it runs 2027-06-24 to 2027-07-04) Matches interests: culinary (you asked "food"), arts, music (you asked "live music"). | **verified**: Dates from a tier 1 source (https://www.hermanusfynarts.co.za/). Reviewed by an independent agent; no open conflicts. | Check details on the official site: https://www.hermanusfynarts.co.za |
| 2 | Hermanus Country Market | Every Saturday, 09:00–14:00 (local time, Africa/Johannesburg) | **High: on during the stay, matches culinary, music.** When: Happens every saturday: 1 date(s) fall within your dates (2027-06-26) Matches interests: culinary (you asked "food"), music (you asked "live music"). | **verified**: Dates from a tier 1 source (https://hermanuscountrymarket.co.za/). Reviewed by an independent agent; no open conflicts. | Check details on the official site: https://hermanuscountrymarket.co.za |
| 3 | Hermanuspietersfontein Food and Wine Market (Boeremark) | Every Saturday, 09:00–13:00 (local time, Africa/Johannesburg) | **High: on during the stay, matches culinary, wine.** When: Happens every saturday: 1 date(s) fall within your dates (2027-06-26) Matches interests: culinary (you asked "food"), wine. | **verified**: Dates from a tier 2 source (https://hermanus-tourism.co.za/things-to-do/festivals-and-markets/). Reviewed by an independent agent; no open conflicts. | No official site on record. Confirm with the organiser before telling the client (source: https://hermanus-tourism.co.za/things-to-do/festivals-and-markets/). |

Also on (no interest match): Hermanus parkrun; Southern Right Whale Season in Hermanus

