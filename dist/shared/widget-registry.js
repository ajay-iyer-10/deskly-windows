/* Manager-side registry: every widget's name, description and settings schema.
   The manager builds the whole settings panel from these schemas, so a new
   widget needs no new UI code (unless it needs a brand-new field type).

   Field types: seg, toggle, select, range, text, color (allowAuto), colorpair, cities, place,
                events-admin, note (text = a paragraph of information), football-favs (keys = favTeams, favLeagues),
                cricket-favs (keys = favTeams, favSeries), datetime
   Common field props: key, label, sub, showIf(S)
   Section props:      title, dimIf(S), fields[]
   Widget props:       preserve[] = settings keys that "Reset to defaults" must keep (user content)
                       docked = true for widgets that cannot be pinned (the notch)                                       */
(function (root) {
  "use strict";
  const C = root.WidgetCommon;
  const Clock = root.ClockShared;
  const Pomo = root.PomodoroShared;
  const Sys = root.SystemShared;
  const Weather = root.WeatherShared;
  const Cal = root.CalendarShared;
  const Notes = root.StickyNotesShared;
  const Todo = root.TodoShared;
  const F1 = root.F1Shared;
  const Football = root.FootballShared;
  const Cricket = root.CricketShared;
  const Notch = root.NotchShared;
  const Countdown = root.CountdownShared;
  const Stopwatch = root.StopwatchShared;
  const Habits = root.HabitsShared;
  const opt = (v, label) => ({ v, label });

  const appearance = {
    title: "Appearance",
    fields: [
      { type: "select", key: "skin", label: "Theme", sub: "Set the theme for all widgets in Deskly's settings",
        options: [opt("all", "Same as all widgets")].concat(C.SKIN_IDS.map(k => opt(k, C.SKINS[k].label))) },
      { type: "seg", key: "theme", label: "Color mode",
        options: [opt("light", "Light"), opt("dark", "Dark"), opt("auto", "Auto"), opt("custom", "Custom")] },
      { type: "colorpair", label: "Custom colors", keys: ["customBg", "customText"], names: ["Background", "Text"],
        showIf: S => S.theme === "custom" },
      { type: "color", key: "accent", label: "Accent", sub: "Highlights and active buttons", allowAuto: true },
      { type: "select", key: "font", label: "Font",
        options: [opt("auto", "Theme default")].concat(Object.keys(C.FONTS).map(k => opt(k, C.FONTS[k].label))) },
      { type: "seg", key: "fontWeight", label: "Digit weight", options: [opt(500, "Medium"), opt(700, "Bold")] },
      { type: "range", key: "scale", label: "Size", min: 50, max: 200, step: 5, unit: "%" },
      { type: "range", key: "opacity", label: "Opacity", min: 20, max: 100, step: 5, unit: "%" },
      { type: "range", key: "radius", label: "Corner radius", min: 0, max: 40, step: 1, unit: "px" }
    ]
  };

  const clock = {
    id: "clock",
    name: "Clock",
    description: "Time, date and world cities",
    merge: Clock.merge,
    schema: [
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", sub: "Dashboard adds a world cities row",
          options: [opt("minimal", "Minimal"), opt("standard", "Standard"), opt("dashboard", "Dashboard")] }
      ] },
      { title: "Time & date", fields: [
        { type: "seg", key: "hour12", label: "Hour format", options: [opt(false, "24h"), opt(true, "12h")] },
        { type: "toggle", key: "showSeconds", label: "Show seconds" },
        { type: "toggle", key: "showToggle", label: "12h/24h switch on widget", sub: "Not shown in the minimal layout" },
        { type: "select", key: "dateFormat", label: "Date format", options: [
          opt("long", "Monday, Mar 24 2025"), opt("short", "Mon, 24 Mar"), opt("numeric", "24/03/2025"), opt("off", "Hidden")] }
      ] },
      appearance,
      { title: "World cities (dashboard)", dimIf: S => S.layout !== "dashboard", fields: [
        { type: "cities", key: "cities", labelKey: "homeLabel" }
      ] }
    ]
  };

  const pomodoro = {
    id: "pomodoro",
    name: "Pomodoro",
    description: "Focus timer with breaks and sessions",
    merge: Pomo.merge,
    schema: [
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", options: [opt("standard", "Standard"), opt("compact", "Compact")] },
        { type: "toggle", key: "showProgress", label: "Progress bar", showIf: S => S.layout === "standard" }
      ] },
      { title: "Timer", fields: [
        { type: "range", key: "focusMin", label: "Focus length", min: 1, max: 90, step: 1, unit: " min" },
        { type: "range", key: "shortMin", label: "Short break", min: 1, max: 30, step: 1, unit: " min" },
        { type: "range", key: "longMin", label: "Long break", min: 1, max: 60, step: 1, unit: " min" },
        { type: "range", key: "sessionsBeforeLong", label: "Sessions before long break", min: 2, max: 8, step: 1, unit: "" }
      ] },
      { title: "Behavior", fields: [
        { type: "toggle", key: "autoStartBreaks", label: "Auto-start breaks" },
        { type: "toggle", key: "autoStartFocus", label: "Auto-start focus sessions" },
        { type: "toggle", key: "sound", label: "Chime when a session ends",
          sub: "If it's silent after a restart, click the widget once" }
      ] },
      appearance
    ]
  };


  const countdown = {
    id: "countdown",
    name: "Countdown",
    description: "Days, hours and minutes left until a date you choose",
    merge: Countdown.merge,
    preserve: ["label", "target"],
    schema: [
      { title: "Countdown", fields: [
        { type: "text", key: "label", label: "Label", placeholder: "e.g. Trip to Goa" },
        { type: "datetime", key: "target", label: "Date and time" }
      ] },
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", sub: "Compact is narrower and drops the date",
          options: [opt("compact", "Compact"), opt("standard", "Standard")] },
        { type: "seg", key: "units", label: "Show",
          options: [opt("days", "Days"), opt("dhm", "Minutes"), opt("dhms", "Seconds")], sub: "The smallest unit counted" },
        { type: "toggle", key: "showDate", label: "Show the date", showIf: S => S.layout === "standard" },
        { type: "seg", key: "hour12", label: "Time format", options: [opt(false, "24h"), opt(true, "12h")] }
      ] },
      { title: "When it ends", fields: [
        { type: "toggle", key: "alert", label: "Alert in the Notch", sub: "Needs the Notch on your desktop" }
      ] },
      appearance
    ]
  };

  const system = {
    id: "system",
    name: "System",
    description: "CPU and RAM usage with temperatures",
    merge: Sys.merge,
    schema: [
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", options: [opt("standard", "Standard"), opt("compact", "Compact")] },
        { type: "toggle", key: "showSparklines", label: "Usage history graphs", showIf: S => S.layout === "standard" }
      ] },
      { title: "Sensors", fields: [
        { type: "range", key: "refreshSec", label: "Refresh every", min: 1, max: 10, step: 1, unit: " s" },
        { type: "toggle", key: "showTemps", label: "Show temperatures" },
        { type: "seg", key: "tempUnit", label: "Temperature unit", options: [opt("C", "°C"), opt("F", "°F")], showIf: S => S.showTemps },
        { type: "range", key: "warnTemp", label: "Warn above", sub: "Turns amber here, red 10° later", min: 60, max: 100, step: 1, unit: "°C", showIf: S => S.showTemps },
        { type: "text", key: "lhmPort", label: "LibreHardwareMonitor port",
          sub: "For real CPU/GPU temps. Default 8085", placeholder: "8085", showIf: S => S.showTemps }
      ] },
      appearance
    ]
  };

  const weather = {
    id: "weather",
    name: "Weather",
    description: "Current conditions, hourly and 5-day forecast",
    merge: Weather.merge,
    schema: [
      { title: "Location", fields: [{ type: "place", key: "location", label: "Location" }] },
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", sub: "Full adds the 5-day forecast",
          options: [opt("compact", "Compact"), opt("standard", "Standard"), opt("full", "Full")] }
      ] },
      { title: "Units & time", fields: [
        { type: "seg", key: "tempUnit", label: "Temperature", options: [opt("C", "°C"), opt("F", "°F")] },
        { type: "seg", key: "windUnit", label: "Wind speed", options: [opt("kmh", "km/h"), opt("mph", "mph")] },
        { type: "seg", key: "hour12", label: "Hour format", options: [opt(false, "24h"), opt(true, "12h")] }
      ] },
      { title: "Updates", fields: [
        { type: "range", key: "refreshMin", label: "Refresh every", sub: "Deskly never checks more often than this",
          min: 10, max: 180, step: 5, unit: " min" }
      ] },
      appearance
    ]
  };

  // the shared appearance section minus controls a widget doesn't use
  const appearanceWithout = (...skip) => Object.assign({}, appearance, { fields: appearance.fields.filter(f => !skip.includes(f.key)) });

  const calendar = {
    id: "calendar",
    name: "Calendar",
    description: "Month view with events you can add on the widget",
    merge: Cal.merge,
    preserve: ["events"],
    schema: [
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", sub: "Agenda lists what's coming up",
          options: [opt("month", "Month"), opt("agenda", "Agenda")] },
        { type: "range", key: "agendaDays", label: "Look ahead", min: 7, max: 60, step: 1, unit: " days", showIf: S => S.layout === "agenda" }
      ] },
      { title: "Display", fields: [
        { type: "seg", key: "weekStart", label: "Week starts on", options: [opt("mon", "Monday"), opt("sun", "Sunday")] },
        { type: "toggle", key: "showWeekNumbers", label: "Week numbers", showIf: S => S.layout === "month" },
        { type: "toggle", key: "showDots", label: "Event dots on days", showIf: S => S.layout === "month" },
        { type: "seg", key: "hour12", label: "Time format", options: [opt(false, "24h"), opt(true, "12h")] }
      ] },
      { title: "Events", fields: [{ type: "events-admin", key: "events" }] },
      appearanceWithout("fontWeight")
    ]
  };

  const stickyNotes = {
    id: "sticky-notes",
    name: "Sticky Notes",
    description: "Quick notes that save as you type",
    merge: Notes.merge,
    preserve: ["notes", "activeId"],
    schema: [
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", sub: "Standard adds note tabs, colors and delete",
          options: [opt("compact", "Compact"), opt("standard", "Standard")] }
      ] },
      { title: "Text", fields: [
        { type: "range", key: "textSize", label: "Text size", min: 80, max: 160, step: 5, unit: "%" },
        { type: "range", key: "rows", label: "Visible lines", sub: "Longer notes scroll", min: 4, max: 20, step: 1, unit: "" }
      ] },
      appearanceWithout("fontWeight")
    ]
  };

  const todo = {
    id: "todo",
    name: "To-Do",
    description: "Checklist with tasks you add, tick off and reorder",
    merge: Todo.merge,
    preserve: ["tasks"],
    schema: [
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", sub: "Standard adds a progress bar, reorder arrows and Clear done",
          options: [opt("compact", "Compact"), opt("standard", "Standard")] },
        { type: "range", key: "rows", label: "Visible tasks", sub: "Longer lists scroll", min: 3, max: 12, step: 1, unit: "" }
      ] },
      { title: "Completed tasks", fields: [
        { type: "toggle", key: "hideCompleted", label: "Hide completed tasks", sub: "They still count towards the total" },
        { type: "select", key: "clearAfter", label: "Remove completed tasks", options: [
          opt("off", "Never"), opt("1h", "After 1 hour"), opt("1d", "After 1 day"), opt("7d", "After 7 days")] }
      ] },
      appearanceWithout("fontWeight")
    ]
  };

  const f1 = {
    id: "f1",
    name: "F1 Next Race",
    description: "Next Formula 1 race with a live countdown and session times",
    merge: F1.merge,
    schema: [
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", sub: "Standard adds session times, Full adds the races after it",
          options: [opt("compact", "Compact"), opt("standard", "Standard"), opt("full", "Full")] }
      ] },
      { title: "Countdown", fields: [
        { type: "seg", key: "countdown", label: "Count down to", sub: "Next session includes practice, qualifying and sprint",
          options: [opt("race", "The race"), opt("next", "Next session")] },
        { type: "seg", key: "hour12", label: "Time format", options: [opt(false, "24h"), opt(true, "12h")] }
      ] },
      { title: "Updates", fields: [
        { type: "range", key: "refreshMin", label: "Refresh every", sub: "The schedule rarely changes. Deskly never checks more often than this",
          min: 60, max: 1440, step: 60, unit: " min" }
      ] },
      appearanceWithout("fontWeight")
    ]
  };

  const football = {
    id: "football",
    name: "Football Scores",
    description: "Live scores, results and the next fixtures for your favourite teams and leagues",
    merge: Football.merge,
    preserve: ["favTeams", "favLeagues"],
    schema: [
      { title: "Favourites", fields: [
        { type: "note", text: "Add the teams and leagues you follow. The widget stays empty until you do, and it only loads data for what you pick. Scores come from ESPN's public data feed. It needs no account or key, but it isn't an official service and can change or stop working without notice." },
        { type: "football-favs", keys: ["favTeams", "favLeagues"] }
      ] },
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", sub: "Compact uses short team names and drops the crests",
          options: [opt("compact", "Compact"), opt("full", "Full")] },
        { type: "seg", key: "hour12", label: "Time format", options: [opt(false, "24h"), opt(true, "12h")] }
      ] },
      { title: "Updates", fields: [
        { type: "range", key: "refreshMin", label: "Check leagues every", sub: "Your teams' results are saved and rechecked every few hours, or when a match ends",
          min: 15, max: 240, step: 15, unit: " min" },
        { type: "toggle", key: "liveUpdates", label: "Live scores", sub: "Checks every minute while one of your matches is on" }
      ] },
      { title: "Notch alerts", fields: [
        { type: "toggle", key: "alerts", label: "Alert in the Notch", sub: "For your favourite teams and leagues. Needs the Notch on your desktop" },
        { type: "toggle", key: "alertGoals", label: "Goals", showIf: S => S.alerts },
        { type: "toggle", key: "alertKickoff", label: "Kick-off", showIf: S => S.alerts },
        { type: "toggle", key: "alertFullTime", label: "Full time", showIf: S => S.alerts }
      ] },
      appearanceWithout("fontWeight")
    ]
  };

  const cricket = {
    id: "cricket",
    name: "Cricket Scores",
    description: "Live scores, results and the next fixtures for your favourite teams and series",
    merge: Cricket.merge,
    preserve: ["favTeams", "favSeries"],
    schema: [
      { title: "Favourites", fields: [
        { type: "note", text: "Add the teams and series you follow. The widget stays empty until you do, and it only loads data for what you pick. Scores come from ESPN's public data feed. It needs no account or key, but it isn't an official service and can change or stop working without notice." },
        { type: "cricket-favs", keys: ["favTeams", "favSeries"] }
      ] },
      { title: "Match formats", fields: [
        { type: "toggle", key: "fmtTest", label: "Test and first-class" },
        { type: "toggle", key: "fmtOdi", label: "One-day" },
        { type: "toggle", key: "fmtT20", label: "T20" }
      ] },
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", sub: "Compact uses short team names and drops the crests and overs",
          options: [opt("compact", "Compact"), opt("full", "Full")] },
        { type: "seg", key: "hour12", label: "Time format", options: [opt(false, "24h"), opt(true, "12h")] }
      ] },
      { title: "Updates", fields: [
        { type: "range", key: "refreshMin", label: "Check matches every", sub: "How often this month's fixtures and results are re-checked",
          min: 15, max: 240, step: 15, unit: " min" },
        { type: "toggle", key: "liveUpdates", label: "Live scores", sub: "Checks every 20 seconds while one of your matches is on, every 2 minutes during breaks" }
      ] },
      { title: "Notch alerts", fields: [
        { type: "toggle", key: "alerts", label: "Alert in the Notch", sub: "For your favourite teams and series. Needs the Notch on your desktop" },
        { type: "toggle", key: "alertWickets", label: "Wickets", showIf: S => S.alerts },
        { type: "toggle", key: "alertMilestones", label: "Fifties and hundreds", showIf: S => S.alerts },
        { type: "toggle", key: "alertStart", label: "Match start", showIf: S => S.alerts },
        { type: "toggle", key: "alertBreak", label: "Innings break", showIf: S => S.alerts },
        { type: "toggle", key: "alertResult", label: "Result", showIf: S => S.alerts }
      ] },
      appearanceWithout("fontWeight")
    ]
  };

  const notch = {
    id: "notch",
    name: "Notch",
    description: "Pill at the top of the screen: music, battery, volume and Deskly notifications",
    docked: true,   // fixed at the top of the screen, so it has no pin button
    merge: Notch.merge,
    schema: [
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Expanded width", sub: "How wide the notch is when you hover over it",
          options: [opt("compact", "Compact"), opt("standard", "Standard")] }
      ] },
      { title: "What it shows", fields: [
        { type: "toggle", key: "showMusic", label: "Music", sub: "Now playing and controls, for Spotify, browsers and other players" },
        { type: "toggle", key: "visualizer", label: "Visualizer", sub: "Moving bars in the pill while music plays", showIf: S => S.showMusic },
        { type: "toggle", key: "showBattery", label: "Battery", sub: "Hidden on PCs without a battery" },
        { type: "range", key: "lowBattery", label: "Low battery at", min: 5, max: 50, step: 5, unit: "%", showIf: S => S.showBattery },
        { type: "toggle", key: "showVolume", label: "Volume", sub: "Pops up when the volume changes" },
        { type: "toggle", key: "showNotifications", label: "Deskly notifications", sub: "Timers and reminders from your other widgets" }
      ] },
      { title: "Hiding", fields: [
        { type: "toggle", key: "autoHide", label: "Hide when idle", sub: "Slides up out of the way. Hover the top edge to bring it back" },
        { type: "range", key: "hideSeconds", label: "Hide after", min: 3, max: 60, step: 1, unit: " s", showIf: S => S.autoHide }
      ] },
      { title: "Pop-ups", fields: [
        { type: "range", key: "popSeconds", label: "Stay on screen for", min: 1, max: 10, step: 1, unit: " s" }
      ] },
      appearanceWithout("fontWeight")
    ]
  };

  const habits = {
    id: "habits",
    name: "Habit Tracker",
    description: "Daily habits with streaks and a progress heatmap",
    merge: Habits.merge,
    preserve: ["habits"],
    schema: [
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", sub: "Full is where you add, rename and delete habits",
          options: [opt("compact", "Compact"), opt("standard", "Standard"), opt("full", "Full")] },
        { type: "seg", key: "history", label: "History", sub: "How far back the heatmap goes", showIf: S => S.layout !== "compact",
          options: [opt(0, "Auto"), opt(13, "3 months"), opt(26, "6 months")] }
      ] },
      appearanceWithout("fontWeight")
    ]
  };

  const stopwatch = {
    id: "stopwatch",
    name: "Stopwatch & Timer",
    description: "Stopwatch with laps and a quick countdown timer",
    merge: Stopwatch.merge,
    schema: [
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", sub: "Standard adds the lap list and the minute buttons",
          options: [opt("standard", "Standard"), opt("compact", "Compact")] }
      ] },
      { title: "Timer", fields: [
        { type: "text", key: "presets", label: "Preset minutes", sub: "Up to 6, separated by commas", placeholder: "1, 3, 5, 10, 25" },
        { type: "toggle", key: "sound", label: "Chime when the timer ends",
          sub: "If it's silent after a restart, click the widget once" }
      ] },
      appearance
    ]
  };

  // order = order in the manager
  root.WidgetRegistry = [clock, pomodoro, stopwatch, countdown, system, weather, calendar, stickyNotes, todo, habits, f1, football, cricket, notch];
  if (typeof module !== "undefined") module.exports = root.WidgetRegistry;
})(typeof window !== "undefined" ? window : globalThis);
