# Screen parts every screen and module builds from

| | |
|---|---|
| **Status** | In build, web-framework 1.64.0 |
| **Card** | CA-620, under epic CA-618 (HR suite structure and UI standard) |
| **Asked by** | Boris, 2026-12-15: an application growing into a suite of modules needs "uniform rules and looks across the app"; its newer screens "kind of try to follow it, but they diverge and do not reuse the standard components" |
| **Approved** | 2026-12-15, with the application's proposal of 18 decisions (decision 14: the shared parts belong in the framework) |

## 1. What was wrong

An application measured on 40 screens drew only 13 to 41% of its classes from this framework. The rest was the
application's own, and much of it was the same part built again per screen: a toolbar on 13 screens, a person's row on
13, five page heads, seven tab lists, four ways to save, a list of language tabs per text field, a list editor per
configuration screen. A module screen built later had no framework part to reach for, so it borrowed the classes of
another screen (an editor's error panel, a consent card's rows, a calendar's toolbar), and every borrowing tied two
screens together that nothing tested together.

The framework had the primitives (page head, panel head, data grid, card, buttons, inputs, segmented control, chips,
action bar, empty state) but not the composite parts a screen is made of. Each missing part is the reason for a
borrowing.

## 2. What is added

Eleven parts, in the shared section at the end of `ti-framework.css`, each with its markup in the comment above its rules,
and two toolbox helpers. They are taken from the application's own best version of each, measured there in Chromium,
and put on the framework's tokens.

| Part | Classes | Notes |
|---|---|---|
| Page head with actions | `.ti-page-head-text`, `.ti-page-head-actions`, `.ti-page-help` | A head holding `.ti-page-head-actions` turns into a row: the text left, the screen's one primary action and its help link right, level with the subtitle; under the text when the row runs out |
| Toolbar | `.ti-toolbar` (`.ruled`), `-group`, `-label`, `-search`, `-end`, `-count` | The view switch, filters and search for what is below, one row that wraps; controls held to the segmented control's 32px |
| Tabs | `.ti-tabs` (`.flush`), `.ti-tab`, `.ti-tab-count` | The WAI-ARIA tabs pattern; `aria-selected` draws the open tab |
| Setting rows | `.ti-settings`, `.ti-setting` (`.stacked`), `-text`, `-label`, `-desc`, `-control` | Label and description left, the control right; stacked in a container under 640px |
| List-editor rows | `.ti-list-editor`, `.ti-list-entry`, `-name`, `.ti-list-actions`, `.ti-list-toggle`, `.ti-list-edit` | One grid for the head and every row (subgrid), Edit opens the fields under the row; states `is-editing`, `is-new`, `is-changed`, `is-removed`; a container query stacks a row under 620px and keeps only the actions' icons under 480px |
| Form issues | `.ti-form-issues`, `-head`, `.ti-form-issue`, `-tag`, `-text` | What stopped a save, one panel above the fields, `role="alert"` |
| Language tabs | `.ti-lang-field` (`.tabs-end`), `.ti-lang-tabs`, `.ti-lang-tab`, `-dot`, `.ti-lang-panel`, `.ti-lang-warning` | A text's languages as tabs on the field they switch: the tab shown joins the field (28px, one pixel into it), the others stand behind (27px, ending on its top edge) |
| Period and week grid | `.ti-period`, `-step`, `-label`, `-title`, `-sub`; `.ti-week-scroll`, `.ti-week`, `-col-person`, `-col-count`, `-day`, `-day-name`, `-day-date`, `-row`, `-count`; `.ti-day-state`, `-label` | A period between its arrows; a week as a fixed table, every day column equal and every day's state one width, filling it |
| Day cards | `.ti-day-cards`, `.ti-day-card`, `-head`, `-name`, `-date`, `-body` | A week as columns of one card, each a two-row subgrid so the heads line up; the list is its own container, and under 720px wide each day takes a row |
| Person chip | `.ti-person`, `-text`, `-name`, `-sub`; `.ti-faces`, `.ti-faces-more` | An avatar beside a name and one line under it; overlapping faces with a count |
| Request row | `.ti-requests`, `.ti-request`, `-who`, `-what`, `-note`, `-meta`, `-actions` | One row a request: who, what it asks, a note, the decision buttons at the end |

And:

- **The action bar's unsaved state**, `.ti-action-bar.is-dirty`: its status in the warning tone with a dot. One bar at
  the foot is where a screen saves; the state is how a reader sees there is something to save.
- **`tiToolbox.onTabListKey( event, keys, current, choose )`**: the keys a tab list answers. The arrows move to the
  next or previous tab, wrapping, Home and End to the first and last; each opens the tab it reaches and takes the focus
  with it (the tab marked `aria-selected="true"` once the list has redrawn, found from the tab the key was pressed on).
  Any other key, and any key held with Alt, Ctrl, Cmd or Shift, is left to the browser: Alt with an arrow is Back or
  Forward. So is a key pressed outside the tab list: a handler bound on a field that holds the tabs and the text box
  hears the box's keys, and must leave its arrows to the caret.
- **`tiToolbox.languageTabs( { languages, shown, stateOf, panelId, codeOf } )`**: one tab a language, each with its
  `id`, `aria-controls`, `aria-selected`, `tabindex` and classes, so a screen draws the language tabs from one
  definition.

### 2.1 Field tokens

The language tab shown wears the field's own border and ground, and an application may draw fields in other colours
than this file does. So the part reads four tokens the shared section defines from the framework's own field colours,
and an application that restyles `.ti-input` sets them beside it:

| Token | Default |
|---|---|
| `--ti-field-bg` | `var(--bg-surface)` |
| `--ti-field-border` | `var(--border)` |
| `--ti-field-border-hover` | `var(--border-strong)` |
| `--ti-field-border-focus` | `var(--accent)` |

### 2.2 Tokens only

Every font size, gap, padding, margin and radius in the new parts is a token (`--fs-*`, `--s-*`, `--r-*`), or derived
from one with `calc()`. The one literal is 1 or 2px: a hairline, a one-pixel overlap (the tab shown runs 1px into its
field), or the gap between two lines of one text (a name and the line under it), which the spacing scale, starting at
4px, has no step for. The guard allows those sizes in any spacing property. Heights and widths of controls (a tab's 27/28px, a
step button's 34px, a column's 230px) stay lengths, as `.ti-btn` and `.ti-input` have them.

The shared section's existing font sizes move onto the type scale in the same release: the stat's figure (21 to
22px), the drawer's title (23 to 22) and sub-line (12.5 to 12), the banner's title (14 to 15), the sidebar counter
(10.5 to 10) and the What's new heading (20 to 22). Each moves by at most two pixels. Their spacing stays as it is: a
shift on every screen that uses them is not worth one release, and the application's guard test keeps a shrinking
allowlist of them.

## 3. Rules kept

- **The framework names no application.** No class, comment or test here carries a consumer's name or wording; the
  parts were measured in one application and described by what they do.
- **The shared section stays the last `/* ====` section**, so each part extends the base rules above it as the cascade
  had it (`test/shared-components.test.js`).
- **Every token read is defined, has a fallback, or is a component's input** (`--ti-grid-cols`, `--ti-list-edit-cols`,
  `--ti-days`, `--tone`).
- **No rule is repeated.**
- **Alpine CSP**: the helpers return plain values a template binds (`x-bind:class="tab.classes"`), nothing a template
  would have to compute with `?.` or `Array`.

## 4. Verification

- `test/shared-components.test.js` names every new part, holds the new parts to tokens only and the whole section's
  font sizes to the type scale.
- `test/ti-framework.screen-parts.test.js` runs both helpers in the sandbox: the keys, the wrap, the focus after the
  redraw, keys left alone; the tabs' ids, `aria-*`, tab stops and classes.
- A catalogue page drawing every part, both themes, measured in Chromium at 1440 and 390px: the language tab's
  geometry (27 and 28px, the field's top edge in its own colour under a tab behind), the setting rows stacking under
  640px, a list-editor row stacking under 620px, every day state one width.

## 5. Not done

- No application screen moves onto the parts here: that is the application's waves, one screen type each.
- No variant a screen has not yet asked for (a toolbar inside a card head, an action bar inside a card): a wave that
  needs one adds it in a later release, never a copy in the application.
- The shared section's existing spacing (2.2).

## 6. Implementation log

- 2026-12-15: record written; parts, helpers and tests in one PR.
- 2026-12-15, review pass (8 findings): fixed: modified keys left to the browser, the list found from the tab, the
  joined tab in the error colour, day cards on a container query, the counts in the skill and the part count; declined:
  the data grid's `--ti-grid-cols` default (pre-existing, documented on the part instead), and limiting the 1-2px
  allowance to borders (2.2).
- 2026-12-15, CodeRabbit on PR #233 (2 findings, both fixed, each with a test that fails without it): the page head's
  action group ran past a narrow head (two 190px controls made it 392px wide in a 350px head, measured in Chromium; now
  `max-width: 100%`, so they wrap inside it: 350px, one under the other); and `onTabListKey`, bound on a field holding
  the tabs and its text box, took the box's arrows from the caret (now it answers only a key pressed inside the tab
  list).
