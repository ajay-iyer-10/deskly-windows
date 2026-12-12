# Wiring snippets for a new widget

## `src-tauri/src/main.rs` → `WIDGETS`

```rust
    WidgetDef {
        id: "example",
        title: "Deskly Example",
        url: "widgets/example.html",
        size: (300.0, 220.0),
        position: (1100.0, 100.0), // pick a spot that doesn't overlap the other widgets
        top_center: false, // true only for a widget docked to the top of the screen
    },
```

## `dist/shared/widget-registry.js`

```js
  const Ex = root.ExampleShared;   // next to the other aliases at the top

  const example = {
    id: "example",
    name: "Example",
    description: "One line, shown in the manager",
    merge: Ex.merge,
    // preserve: ["items"],        // keys holding user-created content that Reset must keep
    schema: [
      { title: "Layout", fields: [
        { type: "seg", key: "layout", label: "Style", options: [opt("compact", "Compact"), opt("standard", "Standard")] },
        { type: "toggle", key: "showLabel", label: "Show label", showIf: S => S.layout === "standard" }
      ] },
      { title: "Options", fields: [
        { type: "range", key: "count", label: "Count", min: 1, max: 10, step: 1, unit: "" }
      ] },
      appearance
    ]
  };

  // append to the existing list, don't replace it
  root.WidgetRegistry = [/* ...existing widgets, */ example];
```

## `dist/index.html`

```html
<script src="shared/example-shared.js"></script>   <!-- before shared/widget-registry.js -->

<!-- preview, next to the other p-<id> templates. Class "x" hides a part in compact layouts -->
<template id="p-example"><div class="w mid"><b class="big">42</b><span class="x dim">Sample</span></div></template>
```

## `dist/shared/manager-shared.js` and `dist/manager/core.js`

```js
"example": { group: "Info", hue: 180, color: "#7fd8d0" }   // META in manager-shared.js
"example": "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16",         // PATHS (24x24 icon) in core.js
```

## `tests/example.test.js`

```js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

load("common.js");
const X = load("example-shared.js");

test("merge clamps and repairs settings", () => {
  assert.equal(X.merge({ count: 99 }).count, 10);
  assert.equal(X.merge({ layout: "huge" }).layout, "standard");
});
```
