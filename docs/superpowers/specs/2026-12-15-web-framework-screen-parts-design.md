# Screen parts every screen and module builds from

| | |
|---|---|
| **Status** | Shipped in web-framework 1.64.0; the slot grid (§7) in 1.65.0 |
| **Card** | CA-620, under epic CA-618 (HR suite structure and UI standard); the slot grid CA-625 |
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
- 2026-12-16: the slot grid added (§7), web-framework 1.65.0, under CA-625.
- 2026-12-16, review pass (2 findings, both fixed, each with a test that fails without it): a badge with no tone class
  took its slot's tone, where the part promised its own; and the phone's layout hid the day actions with the heads, with
  nowhere named to put them (now the day bar, at 44px; the application's one grid with day actions scrolls).
- 2026-12-16: the framework's own screens on the standard (§8), web-framework 1.66.0, under CA-626.

## 7. Slot grid (1.65.0, CA-625)

### 7.1 Why

The week grid of 1.64.0 is a person or a team by a day: one state a cell, a whole day each. The application's third
kind of calendar is a time by a day: a manager marks the half hours they are free or busy, an office marks a room's,
and an interview booked into one shows there. The availability calendar drew that grid in classes of its own, and a
room's calendar borrowed them, so two screens shared a grid that nothing tested together. §5 said a part a wave asks for
is added in a later release, never copied in the application; this is that release.

### 7.2 What is added

| Part | Classes | Notes |
|---|---|---|
| Frame | `.ti-slots-frame` (`.scrolls`) | The size container the grid answers to. With `scrolls` it is no container: the week keeps its columns (640px at least) and scrolls sideways |
| Grid | `.ti-slots`, `-corner`, `-day` (`is-today`, `is-past`), `-day-name`, `-day-date`, `-day-actions`, `-day-action`, `-row`, `-time` | A time column and `--ti-days` day columns (5 by default); a row is `display: contents`, so its cells are the grid's. A day's actions (a whole day's buttons) make the head row 84px instead of 56 |
| Slot | `.ti-slot` (a tone class, `is-hatched`, `is-empty`, `is-past`, `is-shown`) | One of three things inside: its mark (`.ti-slot-mark`, a button the size of the cell), a booking (`.ti-slot-block`, `-text`, `-name`, `-kind`, which takes no click) or the choices of a slot not set (`.ti-slot-choices`, `.ti-slot-choice`, `-text`) |
| Badge | `.ti-slot-badge` | In the slot's corner, over its controls, taking no click |
| Now line | `.ti-slots-now`, `-time` | Placed by `--ti-slots-now-col` (its day, from 0) and `--ti-slots-now-row` (rows down, in fractions) |
| Day bar | `.ti-slots-dayswitch`, `-day` | The phone's one day between two `.ti-period-step` arrows |
| Legend | `.ti-legend-swatch.hatched` | The hatch a legend names |

### 7.3 Rules

- **A tone is the slot's own.** `.ti-slots` resets `--tone` and `--tone-soft`, so a slot reads only the tone class it
  carries, never one set on a card or a panel further up. The choices and a day's actions reset them again: a choice
  is drawn in the tone of what it would set, never in its slot's.
- **The choices show where they can be reached.** On hover and on keyboard focus (`:focus-within`), and always under
  `hover: none`, where a tap brings the hover and the click together and a first tap would only reveal them.
- **A mark and the choices swap with the `hidden` attribute**, which shows one in the same change that hides the
  other. `x-show` shows an element a frame late, so the slot would draw neither for that frame.
- **A badge's tone is its own too.** `:where( .ti-slot-badge )` resets `--tone` at no specificity, so a badge without a
  tone class is the accent, and a tone class on it, declared earlier in the file, still wins. Without it a toneless
  badge took its slot's tone: green on a green cell, measured in Chromium.
- **A day's actions need a place on a phone.** The phone's layout hides the day heads and the actions in them. A grid
  with day actions either `scrolls`, keeping the week and its heads, or repeats the shown day's actions in the day bar,
  inside `.ti-slots-dayswitch-day`, where they are 44px square (33 by 22 before, measured).
- **The focus ring stays inside the cell** (`outline-offset: -2px` on the mark): the card around the grid clips
  anything outside it.
- **Under 900px of frame a choice keeps its icon alone; under 600px the grid shows one day.** The day bar shows, the head
  row goes, only the cells and the now line marked `is-shown` are drawn (the screen marks the day it shows), each row
  56px tall for a thumb, the arrows 44px square, and the choices' words come back, since one day has the room. The
  600px rules come after the 900px ones, because a container query adds no specificity to win by.
- **Tokens only**, as §2.2: type, gaps, padding and radii are `--fs-*`, `--s-*` and `--r-*`, the 1 and 2px hairlines
  aside. Heights of rows and controls are lengths, as the week grid's are.

### 7.4 Verification

- `test/shared-components.test.js` names every class, holds the part to tokens, and checks the narrow layout: the
  600px block after the 900px one, the day bar shown, only `is-shown` cells drawn, the words back, the arrows 44px,
  a scrolling frame no container, and the `hidden` swap.
- The application's three calendars moved onto the part in the same wave, measured in Chromium at 1440 and 390px in
  both languages: a week of marks, a day's actions, bookings, the hatch, the now line, a day at a time on a phone.

### 7.5 Not done

- No script: a screen sets the columns, the now line's place and `is-shown` itself. A helper that computes them waits
  until a second screen would write the same lines.
- No drag to mark several slots at once: no screen has asked for it.

## 8. The framework's own screens on the standard (1.66.0, CA-626)

### 8.1 Why

What's new, Send feedback and Feedback (1.56.0, CA-528) are the framework's, shown by any application that turns them
on. They were drawn from classes of their own, before the parts existed: a panel padded by its own rule, its own label
and remaining-count lines, Send inside the form, the status filters a row of loose buttons, a sender a bold line, the
sender's date pushed right with `margin-right: auto`. The application's screens moved onto the parts one type a wave;
these three were left the only screens of a deployment that read as something else. The application's wave of lists
named Feedback, and a framework screen can move only here.

### 8.2 What changes

| Screen | Type | Built from |
|---|---|---|
| What's new | reading | The page head; a card per release under the bar head (the version and date are the head's subtitle; the release this deployment runs keeps the accent rule along its top); notes in ruled rows, each its kind's tag beside its title, text and link; loading as the empty state in a card |
| Send feedback | form | The page head; a card for what it is (the four kinds) and a card for what it says (the text, a problem's context, the anonymous option, the picture), each under the bar head; the action bar at the foot, its status the characters left and Send its one primary action; the thanks as the empty state in a card |
| Feedback | list | The page head; the toolbar card holding the status filter (`ti-segmented`, named by its `ti-toolbar-label`) and the kind; a card per item, its bar head the sender as a person chip, the kind and the status; under it the text, the picture and a problem's context; loading, nothing sent and nothing matching as the empty state in a card |

Each root names its type in `data-screen-type`, as an application's screens do. What's new and Send feedback read at
880px, centred; Feedback takes the content's width, its text kept to 80 characters a line.

### 8.3 Rules

- **A list item's sender is the person chip.** The avatar's tone is seeded by the sender's name, the one thing the
  inbox's answer says about them (it carries no ID, and this release adds none), so the same name has the same tone on
  every item; it holds their initials. Anonymous feedback, or a sender the server names nobody for, has a plain avatar
  with "?" and no tone, since a tone would hint at a person. A picture sent with feedback blanks the initials as it does
  the name, and keeps the tone, as it keeps every avatar's on every screen: one of seven, which names nobody alone.
- **The screens' own rules come after the parts**, so `test/shared-components.test.js` holds them to tokens. The 1.56.0
  spacing (6, 10, 14, 22 and 24px) moves to the scale.
- **The kinds stay a radio group in a grid of choices**, read from the DOM with `:has( input:checked )`. They are not
  the segmented control: each carries a line of help.
- **No help link.** The framework knows no application's Help, and an application that has a chapter for these screens
  can add the link in its own copy of the fragment.
- **Three parts fixed as these screens found them**: a head with no actions is a column, so the text's 360px basis
  applies only in a head that is a row (it was a height: a 360px head over an empty band); a heading as a card head's
  title has no margins (an h2 kept its user agent's, two lines more); a toolbar's segmented control wraps (five statuses
  ran out of the card at 390px). All three measured in Chromium.
- **A list's first item is the first of its type, not the first child**: the x-for's template stands first in the
  list, so `:first-child` matched no note and the first note's hairline ran beside the head's border.

### 8.4 Verification

- `test/framework-screens.standard.test.js` holds each screen to its type: its root's `data-screen-type`; the page head;
  every head a bar head inside a card and no panel; Send the one primary action, in the action bar, with the characters
  left as its status; the filters on the toolbar card, the segmented control named by its label; the person chip in the
  item's head; the empty states in cards; none of the retired classes in a fragment or a rule; every class of the
  screens' own ruled only after the parts, and no rule left for a class no screen uses; the three part fixes.
- `test/ti-framework.whats-new-feedback.test.js` drives `avatarStyle`, `initialsOf` and `isAnonymous` on the real
  script; `test/picture-keep.fragments.test.js` lists the initials as blanked, with the reason.
- The send and status requests are untouched: `test/ti-framework.feedback-picture.test.js` still matches the picture's
  markup, and the application records the two requests' shapes before and after it takes the release.
- The three screens in Chromium inside an application at 1440 and 390px, both languages and the dark theme, before
  (1.65.0) and after.

### 8.5 Not done

- No framework list part for a card per record: Feedback's items are cards because a text and a picture do not fit a
  data grid row. A second screen of that shape would make it a part.
- What's new has no contents rail: its notes are a release's, read top down, and the earlier releases follow in order.
- The dashboard notice (`ti-whats-new-notice`) keeps its 1.56.0 spacing: it is an application's to place, and moves
  with the screen that places it.
