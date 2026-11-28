# Hourly weather for one outfit

Angela accepted the local comparison of a dry Chicago day and a rainy evening and authorized a working live integration for one US city per outfit. The accepted phone timeline, primary fit, alternatives and wear diary are the design baseline. Angela will review the working local version before merge or deployment.

The lead owns timeline matching and closet recommendations. The provider engineer owns US place resolution and hourly data. Independent QA owns the live city walkthrough, controlled comparisons, and confirmation that weather checks leave actual wear untouched. Angela retains acceptance and release authority.

For a saved city, check weather explicitly. A temporary city selection applies only to the outfit. In device mode, enter a city or skip. Off performs no provider lookup. Match activities to today in the city's time zone, name uncovered hours and use ordinary closet suggestions if the forecast fails. Timing, outfit and profile details stay in Fits. Only a public place coordinate and the resulting forecast-grid request go to the National Weather Service.

The thresholds are implementation choices for review. At 40% precipitation, a wet-weather description, below 55°F, or winds of at least 18 mph, consider an owned layer for exposed activities. Continue honoring explicit cold or rain cues. Rain-labeled outerwear gets priority for wet periods. Keep distinct outfit options and ask the wearer to confirm the final pieces in the diary.

Set FITS_WEATHER_DISABLED=1 when starting the app to disable forecast requests and leave closet selection available. The live endpoint and the fictional sign-in service are separate in the local review environment.
