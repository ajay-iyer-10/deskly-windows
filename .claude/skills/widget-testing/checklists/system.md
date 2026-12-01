# System

Run [common.md](common.md) first.

## Layouts
1. Standard: CPU card (usage %, cleaned model name, core count, history graph), RAM card (used/total GB, free, history graph), temperature cards.
2. Compact: the same numbers without graphs. The graphs toggle only shows for Standard.

## Numbers
3. CPU % roughly matches Task Manager (the first reading may be off for a second or two).
4. RAM used/total matches Task Manager's memory page.
5. Start something heavy (e.g. a build): usage turns amber at 85% and red at 95%.
6. Graphs fill from the right and keep about 40 samples.

## Temperatures
7. Without LibreHardwareMonitor: after a few seconds the widget explains that it's showing Windows sensor data or found no sensors. It never labels the generic sensor as "CPU".
8. With LibreHardwareMonitor running as admin with the web server on: CPU and GPU cards appear within a few seconds.
9. °C / °F switch. Warn threshold: setting it below the current temperature turns the number amber, 10° above that turns it red.
10. Changing the LibreHardwareMonitor port to a wrong value falls back to Windows data; setting it back recovers without a restart. An invalid port (e.g. 80, "abc") goes back to 8085.
11. Show temperatures off hides the cards and the sensor settings.

## Behavior
12. Refresh every 1 s and 10 s: the update speed changes without reopening the widget.
13. Closing the widget stops sampling (Deskly's CPU use in Task Manager drops back).
