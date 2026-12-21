# Marine data and accuracy

Hadaq shows hourly estimates for ten offshore points. Check [Kuwait Met warnings, marine forecasts and port tables](https://www.met.gov.kw/forecasts/marine.php) before you leave. The model can miss local squalls, reefs, shallow banks and harbor entrances. It does not mark closed areas. Never use forecast points or tide heights for navigation.

## Providers checked on 21 December 2026

| Service | Coverage and limits |
| --- | --- |
| [Open-Meteo Marine](https://open-meteo.com/en/docs/marine-weather-api) and [Weather](https://open-meteo.com/en/docs/ecmwf-api) | ECMWF WAM supplies waves. ECMWF IFS supplies gusts and wind at 10 meters. Both use roughly 9 km grids. Météo-France supplies sea temperature and sea level through Copernicus Marine at about 8 km. Open-Meteo interpolates some hourly values, including six-hourly sea temperatures. The default wave model placed Doha and Khiran 15 to 17 km away and assigned other areas the same cell. WAM gave closer, distinct cells. |
| [EOT20 ocean tides](https://doi.org/10.17882/79489) | Hadaq computes tides offline using the 0.125° harmonic grid under CC BY 4.0. No key is required. |
| [Kuwait Met](https://www.met.gov.kw/forecasts/marine.php#M_TIDAL) and [Kuwait Coastal Information System](https://www.hceatkuwait.net/web_pas/CIS.aspx) | Hadaq links to Kuwait Met's five-day tables for Shuwaikh and Shuaiba. We found no documented free API for all ten points. |
| [Open Waters](https://openwaters.io/api/tides/) | A search within 150 km of 29.4° N, 48° E found no prediction stations. Free non-commercial use allows 100 requests per minute and 10,000 per day per IP address. |
| [Stormglass](https://stormglass.io/faq/), [WorldTides](https://www.worldtides.info/developer) and [MET Norway Oceanforecast](https://api.met.no/weatherapi/oceanforecast/2.0/documentation) | Stormglass requires a key and allows 10 non-commercial requests per day. WorldTides offers introductory credits with usage restrictions. MET Norway covers northwestern Europe. |

[Open-Meteo's free hosted service](https://open-meteo.com/en/terms) allows non-commercial use only. Limits are 600 calls per minute, 5,000 per hour and 10,000 per day. The [Pricing](https://open-meteo.com/en/pricing) page also lists 300,000 per month and explains request weights. Hadaq uses free APIs without an uptime guarantee. The data license permits reuse with attribution. Check hosting terms before commercial or high-volume use.

Hadaq adapts hourly data for charts under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Sources include [Open-Meteo](https://open-meteo.com/en/licence), ECMWF and Météo-France. The charts contain products generated using E.U. Copernicus Marine Service Information for [waves](https://doi.org/10.48670/moi-00017) and [ocean physics](https://doi.org/10.48670/moi-00016). Older records also use Copernicus Climate Change Service [ERA5](https://doi.org/10.24381/cds.adbb2d47).

## How to read the forecast

- Hadaq uses Kuwait time, UTC+3. The update time records when Hadaq fetched the forecast. Bearings show where wind and waves come from. Individual waves can exceed the significant wave height. SunCalc estimates sunrise, sunset and the nearest eighth of the lunar cycle at local noon.
- Negative heights indicate tides below mean sea level. Never use them for depth or clearance. The next high or low tide determines the trend. Open-Meteo estimates sea level separately against global mean sea level. This field includes weather and other non-tidal effects. Hadaq excludes it from tide predictions.
- My log uses wind, waves and sea temperature at the start of the recorded hour. Home and My log use the latest five-minute tide sample. Tide times can still differ by over an hour.

## History, privacy and caching

On GitHub Pages, the browser sends the date range and predefined coordinates directly to Open-Meteo. This exposes the device IP address to the provider. Tide calculations run in the browser. The server request and cache details below apply to the Next.js server build.

- For earlier days, the browser sends a private POST with the area ID and date. It omits account IDs, spots, notes and exact catch times. Providers receive only the predefined coordinates and date for a full day. The browser excludes these requests from its public cache.
- Past wind data comes from the [Open-Meteo archive](https://open-meteo.com/en/docs/historical-weather-api). Hadaq uses Météo-France MFWAM for waves before December 2025 and the coarser ERA5 Ocean grid of about 50 km before November 2021. Missing fields stay null. Dates before 1940 return no data.
- Hadaq caches forecasts for 30 minutes and retries partial results after two minutes. Saved forecasts retain the original retrieval time and date range. The server limits cache size, combines duplicate requests and retries transient errors once. Each instance limits requests and respects provider rate limits. Monitor total use and enforce a shared quota across instances before scaling.

## Coordinates and verification

The [forecast points](../src/marine/model.ts) lie offshore. Reference coordinates come from [KISR sampling positions](https://www.kisr.edu.kw/media/filer_public/93/d7/93d788ba-f89b-4603-8418-0f1219ad8c94/illustrated_atlas_on_the_zoobenthos_of_kuwait.pdf), the [Kuwait coastal and island survey](https://zenodo.org/records/15157509), [EPA reef coordinates](https://epa.gov.kw/Portals/0/PDF/qarar3-2017.pdf), [Doha Port](https://en.wikipedia.org/wiki/Doha_Port_%28Kuwait%29) and [Kuwait Met marine stations](https://www.met.gov.kw/climate/climate.php?lang=eng#All_Stations).

Run `node --import tsx scripts/verify-marine.ts --ports` to check seven days at all ten points, three historical days and the Kuwait Met port tables. Omit `--ports` if the site changes or goes offline. Only the test reads the port page.

On 21 December 2026, all 1,680 hourly records were complete. ECMWF grid cells lay 0.4 to 5.5 km from the ten points. At 14:42 Kuwait time, the [Kuwait Met station map](https://www.met.gov.kw/index.php?lang=eng) showed wind speeds about 5 to 7 km/h above the 14:00 forecasts at South Dolphin, Qaruh and Umm Al-Maradim. The times and positions differed. One check cannot establish bias, error bounds or future accuracy. Wave and temperature estimates lack matching observations.

The port comparison covered 21 to 25 December 2026. Each difference measures the time between a predicted high or low tide and the corresponding port entry.

| Port and forecast area | Tide events | Mean absolute difference | Largest difference |
| --- | ---: | ---: | ---: |
| Shuwaikh and Kuwait Bay | 19 | 26 minutes | 53 minutes |
| Shuaiba and Fahaheel | 20 | 31 minutes | 85 minutes |

Locations and height references differ. Tide gauge heights remain unverified.

## Reproduce the tide calculations

[Hart-Davis, Piccioni, Dettmering, Schwatke, Passaro and Seitz, 2021](https://doi.org/10.5194/essd-13-3869-2021) published the DGFI-TUM [EOT20 data](https://www.seanoe.org/data/00683/79489/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This repository includes a derived subset for ten points. Extract `ocean_tides.zip` from the final `85762.zip` download. Run the script with Python and h5py.

```sh
python3 scripts/extract-eot20.py /path/to/ocean_tides.zip
```

The script interpolates complex amplitudes across valid water cells and converts centimeters to meters. It keeps 14 constituents and omits Sa, Ssa and S1 to reduce seasonal and weather effects. The MIT-licensed [Neaps predictor](https://www.npmjs.com/package/@neaps/tide-predictor) calculates heights and locates high and low tides.

An independent UTide calculation used the same constants for 21 to 27 December 2026. All 1,680 unrounded values agreed within 1 cm. This verifies the calculation only.
