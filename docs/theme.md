# Theme and appearance

Theme supplies visual defaults and sets a scope for controls and popups. The examples show how those defaults work in different hosts.

Contents

- [Themes](#themes)
- [Theme contract](#theme-contract)
- [Themes in examples](#themes-in-examples)

## Themes

Theme owns shared styles, decoration, and popup placement for a subtree.

### Import

Import `Theme` from `@wfe/components`. Load `@wfe/components/styles.css` once.

### Example

```tsx
import { Theme, Button, Input } from '@wfe/components'
import '@wfe/components/styles.css'

export function App() {
  return (
    <Theme>
      <Input aria-label="Name" />
      <Button>Save</Button>
    </Theme>
  )
}
```

### Behavior and options

The presets are Sketchy (`default`), Vanilla (`vanilla`), Vanilla Alt (`vanilla-alt`), Laser (`laser`), Clean (`clean`), Clean Alt (`clean-alt`), and Clean UI (`clean-ui`).
The appearance picker also offers Clean Alt (`clean-alt`) for a temporary comparison.
Omit the preset to select Sketchy. Laser starts in dark mode. The other presets start in light mode.

#### Application configuration

Pass `mode="dark"` or `mode="monochrome"` to change the surface scheme.
Pass `primary="violet"` or another `ThemePrimary` value to change the primary color.
Pass `secondary="yellow"` to set the secondary color and `accent="violet"` to set the accent color.
Each choice uses the existing palette and changes with the mode and preset.
Neutral uses the preset's text, border, and surface colors.

Primary supplies the default color for links, selection, checked controls, and filled buttons.
Secondary remains available for decoration dots and borders, field decoration, and drag feedback.
Accent marks keyboard focus on shared actions. Sketchy also uses accent for hover rings. Disclosure triangles use accent on hover and keyboard focus.
The application owns these values, persistence, and any system preference detection.
Use the same initial values on the server and client for hydration.

`layers`, `dividers`, and `decorations` accept partial overrides.
Pass values from the exported TypeScript types. Opacity percentages use the range 0 to 100.
Omitted values use the chosen preset defaults.
Button faces are opaque by default, including during hover and selection.
The dotted decoration remains visible outside their borders.
Set `decorations={{ inside: 100 }}` to show all decoration dots through the faces.
Layer numbers are zero-based: `0` selects surface 1.
Sketchy defaults to `{ canvas: 0, pane: 2, content: 1 }`.
The `style` prop overrides individual CSS variables last.

#### Page patterns

Use `pagePattern` to add `dots`, `grid`, `rotated-grid`, `horizontal`, `diagonal`, or `triangles` to a dashboard or entry page. The pattern stays in place while the page content scrolls. Light mode uses black on the page background color. Dark mode uses the theme text color on the page background color. Panels, dialogs, popups, table headers, rows and footers keep their solid backgrounds. Unused table space shows the page background and pattern.

`pagePatternSpacing` sets the spacing from 0.5 to 2 rem in steps of 0.125 rem. The default is 0.625 rem. `pagePatternWidth` sets the line width or dot diameter from 1 to 3 px in steps of 1 px. The default is 1 px. `pagePatternDarkness` sets how dark the pattern is, from 10 to 100 percent in steps of 2. The default is 30 percent. Theme rounds values to these steps and keeps them within range.

Clean Alt uses `dots` by default. Other presets have no page pattern by default. Sketchy keeps its usual page dots when the choice is omitted. Use `pagePattern="none"` to turn those page dots off.

#### Color roles

Each palette role has `--ui-<role>`, `--ui-<role>-light`, and `--ui-<role>-dark`. Its foreground uses `--ui-on-<role>` and the corresponding light and dark forms. Primary supplies the default action color. Secondary and accent configure additional roles.

#### Token base

`styles/tokens.css` holds the generated theme defaults and choice blocks.
`scripts/theme-tokens.mjs` generates it from `theme/tokens.ts`, and the integrity gate checks it.
The first block holds the Sketchy light defaults. Later blocks change token values for one mode, density, preset, or application choice.
Later blocks win, and every block has zero specificity.
Theme writes the choices as data attributes on its root: `data-ui-preset`, `data-ui-mode`, `data-ui-density`, `data-ui-primary`, `data-ui-secondary`, and `data-ui-accent`. Theme also writes the layer, divider, and decoration choices.
It writes only the decoration percentages inline.
A consumer class or inline style on the root therefore overrides any token.
`themeTokens(options)` returns the declared token values that the style sheet applies for those options.
`resolveThemeTokens(options)` also replaces `var()` references, which helps samples and tests.
`themeAttributes(options)` returns the root attributes for a scope without Theme.
Use `Theme` to include decoration behavior and popup ownership.

`decoration` turns the dotted decoration layer on or off. Sketchy turns it on by default and the other presets turn it off.
Theme then writes `data-ui-decoration` on its root, `styles/decoration.css` applies, and the randomized geometry controller starts.
`glow` enables the preset's glow effects. Laser turns it on by default.
Themes without decoration use `styles/plain.css` for the resting appearance of embedded actions.
Preset names select token blocks and default choices. The component styles read shared roles and the decoration or glow choice.
Components that draw decorative SVG read the same choice. Decorated surfaces share a dot pattern and select their dot color.

Nested themes can use different presets, modes, and palettes.
Each scope owns its CSS and automatic popup portals. Ancestor preset rules stop at nested Theme boundaries.
DashboardShell inherits theme sizing unless you pass an explicit density.

`Theme.density` accepts `"default"`, `"compact"`, and `"comfortable"`.
Omitting it preserves the approved Sketchy profile, including its 32px controls
and compact table rows. This profile now reports `data-ui-density="default"`.
Previously it reported compact despite applying different control sizes.
Update selectors that used that old metadata to identify the Sketchy theme.
Explicit densities use the same sizing records as `uiScope` and `uiDensity`,
including controls inside table cells. Supply the matching `uiDensity` row height
to fixed-row virtual tables. `themeTokens` accepts the same density option.
An omitted DashboardShell density inherits its parent without declaring a new profile.
Nested Theme instances start with their own default profile.

A bare `uiScope()` defaults to compact.
`uiScope(density, mode)` with a mode makes the scope a token root: it writes
`data-ui-tokens` and `data-ui-mode`, so the scope receives the Sketchy token base
in that mode without decoration behavior. A scope without a mode inherits tokens
from its nearest root. Outside any root, the CSS fallbacks use Sketchy light values. Use Theme for new interfaces.
Application CSS owns page height and available table space.
Use solid content panels over the dotted main canvas to keep text readable.

The package includes the Fira Code OFL license and Open Props attribution beside the shipped styles.
See [the public consumer example](../examples/shared/appearance/ThemeConsumer.tsx) for nested layouts, popups, and live mode changes.

#### Shared control states

Buttons, tabs, calendar event chips, and diagram nodes use the same ring.
Sketchy draws the ring outside the control with its dotted, tilted border.
Vanilla, Vanilla Alt and the Clean presets draw no ring.
The resting ring color is neutral. Primary marks selection and pressing. Keyboard focus uses accent, even on a selected control.
Vanilla, Vanilla Alt and the Clean presets use fill and text cues for hover, keyboard focus, pressing and selection. Sketchy shows its accent decoration on hover.

Choice rows include list options, menu items, Tree items, and sidebar links.
Sketchy draws the ring around the row.
Vanilla, Vanilla Alt and the Clean presets fill the whole row for selection, hover, and keyboard highlight.
Each row accepts clicks across its width and supports keyboard navigation.
When keyboard navigation focuses a disabled row, the row shows its focus indicator.
If a choice has no label hook, the row draws the ring around its custom content.
Diagram nodes draw the ring around the entire node, including nodes with custom content.

Disclosure buttons paint only their triangle. A choice field keeps its field frame.
The triangle is neutral when collapsed and uses primary when expanded.
It rotates when it expands. Hover and keyboard focus enlarge it and use accent.
Sketchy fills the active triangle with dots.

In the event calendar, a date with events opens the day's event popup.
The ring fits the date number. A date without events is plain text.
Arrow keys move through both kinds of dates via the day cells.
The event text and time share one chip face.

#### Input decoration

Decorated inputs use the same tilted ring as buttons. Keyboard focus shows the ring. Sketchy also shows it on pointer hover.
Radios are square, and switches are rectangular.
The ring adds no focus stops and leaves native validation and form submission unchanged.
Disabled and read-only controls omit the ring. Forced-color mode retains the standard focus outline.

Set `Theme.inputDecoration` to `false`, `"neutral"`, `"primary"`, `"secondary"`, or `"accent"`.
The ring is primary unless `Theme.inputDecoration` or a Field `decoration` names another role. A nested Theme starts with its own default.
Set `decoration` on a `Field` to change its controls, or on an individual control to override that field.
Use this prop on `Input`, `Textarea`, `NumberInput`, `InputGroup`, `NativeSelect`, `SelectField`, `DatePicker`, `TimePicker`, `DateTimePicker`, and `FileInput`.
For compound APIs, use `Checkbox`, `Switch`, `RadioGroup`, `Select.Trigger`, or `Combobox.Control`.
A date picker or combobox draws one backing around its complete control.

Native text inputs, textareas, and selects have a presentation wrapper.
Their `ref`, `id`, `name`, event handlers, and validation attributes still target the native element.
The wrapper follows the shared field width limit and adds no tab stop.
Use `frameStyle` or `frameClass` to set a standalone native control's outer width.
The native control fills that wrapper. Keep text and native attributes on `style` and `class`.
In a compound control, set outer sizing on the compound control instead.
`Input`, `Textarea`, `NumberInput`, and `NativeSelect` accept these wrapper props.

#### Form section decoration

`FieldGroup` is a native fieldset. Its decoration is off by default.
Set `decoration={true}` for primary decoration, or choose `"neutral"`, `"primary"`, `"secondary"`, or `"accent"`.
Set `decoration={false}` to remove it.

`decorationHover` and `decorationFocusWithin` default to `true`.
Set either to `false` to disable that trigger.
Clean Alt and Clean UI skip the hover trigger even when section decoration is enabled.
Focus within means that a control inside the section holds keyboard focus.
The section adds no focus stop and keeps native fieldset behavior.
Disabled sections and forced-color mode suppress the decoration.

Enabled sections use primary decoration by default, while inputs keep their neutral default.
Section colors do not change input colors. Both remain independently configurable.

#### Decoration geometry

`Theme.decorationGeometry` controls rotation and perspective taper for buttons, navigation links, entry panels, and form sections.
`rotation`, `taperX`, and `taperY` set the base angle limits in degrees before randomization and size reduction.
Base rotation defaults to 4.75 degrees. Both taper axes default to 1.75 degrees.
Each accepts 0 through 8. Set one to 0 to disable only that axis.
The playground exposes these as Base rotation, Base taper X, and Base taper Y.

`rotationReduction` and `taperReduction` control reduction, not effect strength. Both accept values from 0 through 8.
The defaults are taper reduction 0.3 and rotation reduction 0.2.
Zero reduction keeps the selected base angle range at every size.
Higher values reduce the corresponding effect more as size grows. Values below 1 apply gentler reduction than 1.
The playground adjusts all numeric controls in steps of 0.05.

Rotation uses the longest side. Taper uses height for X-axis tilt and width for Y-axis tilt.
After the reduction, the rotation moves a side of the ring by at most 1px and an end by at most 3px. A tall section or a wide band then fits a small gap. Buttons and one-line fields stay under both limits.
Each angle keeps its own independent random sample.
Linear mode multiplies the default angle by `1 / (1 + reduction × size / 100)`.
For a 100-pixel side, reduction 0 keeps the full effect, reduction 1 keeps half, and reduction 3 keeps one-quarter.

`scale` defaults to `"power"`, which raises that multiplier to `exponent`. Set `scale="linear"` to use the multiplier directly.
`exponent` defaults to 2.75 and accepts 0.1 through 4. The playground adjusts it in steps of 0.05.
At exponent 1, both modes match. A higher exponent increases reduction. A lower exponent softens it.
Linear mode ignores the exponent. Zero reduction always keeps the full selected base effect in both modes.

`randomizeOnHover` defaults to `true`. Set it to `false` to hold the random samples while comparing geometry.

Decorated themes share one resize observer per document. Size and configuration changes reuse the current samples. Each theme releases its observations and pointer listener on disposal.
Without ResizeObserver, the theme measures nodes on attachment and pointer entry.
`themeAttributes` alone does not install measurement or randomization.

#### Vanilla preset

Vanilla uses system sans-serif text, ordinary borders, rounded controls, round radios, and pill switches.
Its default primary color is neutral. Set `primary` to choose a different color.
Light, dark, and black/white modes use the same component structure and behavior.
Black/white uses black neutral text and borders over white content surfaces.
Subtle state fills retain visible hover and selection feedback.
Vanilla defaults to decoration and glow off. Set `decoration` to enable decoration for the theme. Per-field choices apply when their owning theme enables decoration.
Switching presets preserves input values, focus, selection, and open overlays.

Mode, palette, density, class, and style remain independent of preset selection.
All presets support the four color roles and surface layers.
Vanilla defaults to Surface 2 for the canvas and Surface 1 for panes and content.
All presets accept divider levels and decoration choices.
Use semantic CSS variables to customize vanilla borders and shadows.
System labels use uppercase in every preset.
Vanilla navigation uses flat groups, indented child links, and a neutral selected-row fill.

Vanilla marks each state with a neutral gray fill. Hover is the lightest fill, keyboard focus is darker, and selection is the darkest.
To change the fills, set `--ui-action-hover-overlay`, `--ui-action-focus-overlay`, `--ui-action-pressed-overlay`, `--ui-table-row-interaction-fill` and `--ui-choice-selected-row-surface`.
Checkboxes, radios, switches, slider thumbs, color and crop areas, and scroll regions use a thin gray outline for keyboard focus, because a fill does not show there.
Opening a group does not paint the whole group as selected. Keyboard focus keeps a separate visible outline.
Presets own these presentation choices. Shared palette and surface controls do not require identical navigation borders or group backgrounds.
The other presets use 12px body text and 14px headings by default. Vanilla Alt uses 0.75rem body text, labels and captions, and 1.25rem standalone page titles at the default density. Breadcrumbs all use the body size.
Vanilla, Sketchy, and Laser use 32px controls by default.
Vanilla uses a 6px control gap and a 12px layout inset. The main field gap uses that inset.
Attached input buttons share one outer shape, with square internal corners.
Explicit density profiles still use shared geometry records.
Caller-supplied virtual row heights remain authoritative.

#### Vanilla Alt preset

Vanilla Alt uses a plain dashboard style with the system UI font, uppercase system labels and rounded controls.
The header and sidebar share the light gray page canvas. Cards and fields have thin neutral borders. Panel frames use the shared 0.5rem panel radius. Dark mode uses a near-black canvas and lighter panels.
At default density, controls are 2.25rem tall, small table controls are 2rem, and table rows are 2.75rem. The sidebar is 16.25rem wide with indented links and a thin guide.
Padded dashboard pages use a 75rem content maximum, 2rem page insets, and 1.75rem panel gaps. Narrow screens use a 1rem inset.
Hover, keyboard focus and selection use neutral gray fills. Floating menus and dialogs have a soft shadow.
Filled primary buttons use near-black surfaces and white text. Links, checked controls and the first chart series use blue by default.
Search fields show the shared search icon. Badges use 0.75rem text and thin neutral pill borders. Set `data-appearance="dashed"` on a badge for a dashed border.
Vanilla Alt also supports monochrome mode.

#### Clean preset

Clean uses square corners and fills for fields and docked surfaces. Floating surfaces use a 1 px border.
A Clean field mixes its tint into the surface of its own layer, such as the content, a pane, a popup or a Sheet. The fill is opaque, and the field keeps the same contrast on every layer.
In light mode, the main background is a light gray (`#eeeeed`). Panes, content and popups are white.
Table row hover, selected table rows, and the selected sidebar link can use surface 4 (`#f4f4f3`). This fill is darker than white and lighter than the main background.
Menus, dialogs, and sheets also use a soft shadow.
Unchecked checkboxes, radios, and switches keep a visible edge.
Badges and tags are an exception to the borderless rule and use a 1 px neutral or tone border.
Clean uses system sans-serif text and 34px controls at the default density.
Clean starts in light mode. Blue is the default primary color in light and dark modes.
Set `primary` to `neutral` to use the text color as the primary color.
In monochrome mode, the default primary uses black with white text on fills.
An explicit `primary="blue"` keeps the Blue palette in monochrome mode.
Clean leaves decoration and glow off by default.

#### Clean Alt preset

Clean Alt uses Clean's typography, control sizes, and corner shapes. Light and dark modes use the same seven neutral roles.
Light mirrors dark: each role has about the same contrast against the panel in both modes.

| Role                                    | Light     | Dark      |
| --------------------------------------- | --------- | --------- |
| Panel                                   | `#ffffff` | `#171717` |
| Page background                         | `#fafbfc` | `#1a1a1a` |
| Card, table footer, highlight and popup | `#f5f5f5` | `#242424` |
| Muted fill                              | `#dddddd` | `#303030` |
| Disabled text and small arrows          | `#a1a1a1` | `#5c5c5c` |
| Muted text and focus                    | `#5c5c5c` | `#a1a1a1` |
| Text                                    | `#242424` | `#ededed` |

Panels, dividers, fields and default buttons have a 1px outline in one color. The color mixes 55 percent muted text with 45 percent of the panel color. Task board columns and cards, workflow canvases and nodes, spreadsheet frames, framed action bars, Gantt and calendar panels and their event faces use the same outline color.
Filled buttons use the preset's primary color. Compare the presets in the gallery or inventory appearance picker.
The [UI SDK home page](https://ui-sdk.dev/) shows the reference panels and fields.

#### Clean UI preset

Clean UI uses the shared Clean Alt outlines, sizes, and state styles with the neutral palette from ui-sdk's `apps/docs/app/global.css`.
Clean Alt and Clean UI use `--ui-panel-shadow` for page sections, schedule panels, popups, floating row buttons, and footer buttons on the page background. Both layers use 2% opacity in light mode. In dark mode the near layer uses 30% and the far layer uses 20%.
The primary, secondary, and accent choices and monochrome mode follow the other Clean presets. Clean UI starts in light mode with no page pattern.
The light and dark roles use the source colors directly.

| ui-sdk role                    | WFE role                                        | Light                       | Dark                        |
| ------------------------------ | ----------------------------------------------- | --------------------------- | --------------------------- |
| `canvas`                       | Surface 1, page canvas                          | `oklch(0.98 0 0)`           | `oklch(0.175 0 0)`          |
| `background`                   | Surface 2, pane and resting field fill          | `oklch(1 0 0)`              | `oklch(0.145 0 0)`          |
| `card`, `popover`              | Surface 3, content, card, table and popup       | `oklch(1 0 0)`              | `oklch(0.205 0 0)`          |
| `secondary`, `muted`, `accent` | Surface 4, muted fill and row highlight         | `oklch(0.97 0 0)`           | `oklch(0.269 0 0)`          |
| `foreground`                   | `--ui-text`                                     | `oklch(0.145 0 0)`          | `oklch(0.985 0 0)`          |
| `muted-foreground`             | `--ui-muted-text`                               | `oklch(0.54 0 0)`           | `oklch(0.708 0 0)`          |
| `subtle`                       | `--ui-disabled-text`                            | `oklch(0.48 0 0)`           | `oklch(0.72 0 0)`           |
| `border`                       | `--ui-border`, panel and column borders         | `oklch(0.922 0 0)`          | `oklch(1 0 0 / 10%)`        |
| `input`                        | `--ui-control-border`, field and button borders | `oklch(0.922 0 0)`          | `oklch(1 0 0 / 15%)`        |
| `ring`                         | `--ui-focus-ring`                               | `oklch(0.708 0 0)`          | `oklch(0.556 0 0)`          |
| `hairline`                     | `--ui-table-row-divider`                        | `oklch(0.94 0 0)`           | `oklch(0.22 0 0)`           |
| `frame`                        | `--ui-popup-border`                             | `oklch(0.833 0 0)`          | `oklch(0.31 0 0)`           |
| `selection`                    | `--ui-selection`, text selection background     | `#cce1ff`                   | `#0b3d91`                   |
| `selection-foreground`         | `--ui-on-selection`, text selection foreground  | `oklch(0.145 0 0)`          | `oklch(0.985 0 0)`          |
| `destructive`                  | `--ui-error`, danger and validation             | `oklch(0.577 0.245 27.325)` | `oklch(0.704 0.191 22.216)` |

#### Custom appearance

Start with a preset and set CSS variables through the Theme style prop or an application stylesheet.
Generated theme choices use zero-specificity selectors. A class or inline style can override their tokens. Decoration percentages set by props use inline values.
Use the style prop for variable overrides. Use scoped application classes for component rules and state treatments.
Keep application rules after the WFE stylesheet, and stop them at nested Theme boundaries.

Shared roles include `--ui-border-width`, `--ui-control-border-width`, `--ui-divider-width`, and `--ui-radius`.
Specific shape roles include `--ui-control-radius`, `--ui-panel-radius`, `--ui-popup-radius`, `--ui-radio-radius`, and `--ui-switch-radius`.
Existing color, spacing, typography, focus, icon, and surface variables remain available.
Use `--ui-system-text-transform` for labels and headings. Record values and prose retain their original casing.
Set both the background and its foreground when replacing a primary or selected color.

Component classes and public data/ARIA states provide styling hooks without copying behavior.
Use hover, focus-visible, checked, selected, expanded, readonly, and invalid states where the component supports them.
Keep visible keyboard focus, disabled behavior, and readable contrast in each state.
See [the theme contract](#theme-contract) for ownership and compatibility rules.

The CSS uses `@scope` to isolate nested themes. Consumers need a browser with CSS scope support.
If you supply a portal mount, place it inside the intended theme scope.
The shared stylesheet includes all presets. Decoration code runs when the owning theme enables it.

#### Laser

In light and dark modes, a resting Laser frame is a plain line in the shared border color, with no glow. Hover, selection, open and keyboard focus draw a full-color stroke with a tight bright halo and a wider soft halo. Keyboard focus gives the strongest glow. Text links, navigation items and icon actions never get a frame. Their text or glyph takes the state color and glows.
Neutral frames and controls rest in primary. Hover and keyboard focus use accent, and selection uses primary. Primary, secondary, and accent buttons keep their own tone. Invalid controls use error.
Compound fields put the stroke and both halos on the outer frame. Scroll containers, docked panels, and sheets reserve clearance for the outward paint.
Icon-only actions are frameless and rest in the normal text color. Hover tints and lights the glyph in accent. Pressed, selected, and open actions use primary. Explicitly toned icon actions use their own color.
Sidebar links, group headings, and context navigation keep transparent faces in expanded, collapsed, and flyout views. Hover lights the label and icon in accent. Current items keep their primary glow, and keyboard focus makes it stronger.
Laser defaults to decoration off.

Use `<Theme preset="laser">` for the dark first-pass presentation.
Pass `mode="light"` to use the light surface palette and its role colors.
Laser uses the same palette choices as the other presets.
Use `layers` to choose the canvas, pane, and content surfaces from the Laser scale.
Laser defaults to `{ canvas: 0, pane: 1, content: 1 }`.

Laser resolves its glow at each control so a local role color also colors the glow.
`--ui-laser-glow`, `--ui-laser-text-glow`, and `--ui-laser-icon-shadow` accept complete effect overrides.
Their default is CSS `initial`, which selects the stylesheet fallback.
The stylesheet computes that effect from its inputs.
The shared radius variables control pills, panels, and popups independently.
Forced colors and monochrome mode retain the native focus outline.

The `--ui-surface-1` through `--ui-surface-4` variables expose the active surface palette.
The canvas, pane, and content roles reference that palette.
Override palette variables on the `Theme` element through its `style` prop to update the linked roles.
An explicit role override, such as `--ui-control-border`, takes precedence over its default link.

#### Shared roles and component overrides

All presets define success, warning, error, and overlay colors.
Warning uses `--ui-warning-surface`, `--ui-warning-text`, and `--ui-warning-border`.
Success uses `--ui-success`. Error uses `--ui-error`. Modal backdrops use `--ui-overlay`.
Gantt dependencies and baselines use `--ui-muted-text`.
Clean uses `--ui-focus-ring` for Gantt resize handles with any primary color.
Charts use the shared popup surface, border, text, radius and shadow roles. Chart typography uses `--ui-event-calendar-time-font`, `--ui-event-calendar-time-font-size` and `--ui-event-calendar-time-heading-weight` with tabular numbers. The chart palette and paint roles apply across all seven presets.

| Chart tokens                                                                                                             | Use                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `--ui-chart-series-1` through `--ui-chart-series-8`                                                                      | The eight categorical colors. Slot one follows the primary color. A matching primary hue replaces the conflicting slot with blue. |
| `--ui-chart-on-series-1` through `--ui-chart-on-series-8`                                                                | Contrast ink inside filled marks.                                                                                                 |
| `--ui-chart-sequential-1` through `--ui-chart-sequential-5`                                                              | Magnitudes from the panel surface toward the primary.                                                                             |
| `--ui-chart-diverging-1` through `--ui-chart-diverging-5`                                                                | Values from red through neutral gray to blue.                                                                                     |
| `--ui-chart-grid`, `--ui-chart-axis`, `--ui-chart-label`, `--ui-chart-reference`                                         | Grid, muted axis text, label ink and reference rules.                                                                             |
| `--ui-chart-focus-band`                                                                                                  | Neutral focus and selection shading.                                                                                              |
| `--ui-chart-swatch-size`, `--ui-chart-swatch-line-size`, `--ui-chart-swatch-line-width`, `--ui-chart-color-legend-width` | Shared legend and popup swatch geometry.                                                                                          |
| `--ui-chart-tooltip-gap`, `--ui-chart-tooltip-padding`, `--ui-chart-tooltip-title-weight`                                | Optional popup spacing and title weight.                                                                                          |

Slot two is orange, three teal, four yellow, five pink, six green, seven violet and eight red. The blue substitute applies to slot two for Orange, Brown and Choco, slot three for Teal, slot five for Pink, slot six for Green and slot seven for Violet. It is `#257de0` in light and `#338ced` in dark. Monochrome uses gray categorical steps and dash patterns. Use `chartColors` and `chartTheme` from `@wfe/components/chart` for the paint roles. Use `chartShape` for renderer-neutral mark geometry. See [Charts](charts.md#colors-and-tokens).

Selection and default button colors follow `--ui-primary` on the theme owner.
When you supply a custom primary color, also supply a suitable `--ui-on-primary` foreground.
Use a nested `Theme` for a complete local theme. A local accent alone does not replace every inherited semantic role.
`--ui-divider-1` through `--ui-divider-4` define the selectable divider scale.
Sketchy retains its separate divider palette. Vanilla, Vanilla Alt, Laser, and Clean link the scale to their surface palettes.
The `dividers` prop selects a level for rows and columns in every preset.
Without that prop, Vanilla and Laser use their shared border color.
Clean uses a thin rule between rows. Set a column divider level to show vertical rules.
Disabled controls keep opaque surfaces. Shared disabled tokens dim the text, accent, and border toward the surface.

Shared headings use `--ui-heading-font-size` and `--ui-heading-weight`.
Optional `--ui-dialog-title-font-size`, `--ui-dialog-title-weight`, `--ui-popup-title-font-size`, and `--ui-popup-title-weight` distinguish popup titles.
`--ui-chart-tooltip-title-weight`, `--ui-toast-title-weight`, and `--ui-kanban-heading-weight` override their respective headings.
Status tiles expose `--ui-status-tile-label-weight`, `--ui-status-tile-value-font-size`, `--ui-status-tile-value-weight`, and `--ui-status-tile-value-line-height`.

`--ui-sidebar-control-height` changes sidebar row geometry without changing form controls.
`--ui-sidebar-heading-weight`, `--ui-sidebar-group-padding-y`, `--ui-sidebar-content-margin-y`, and `--ui-navigation-gap` control sidebar presentation.
In the plain presets, sidebar links keep 4px from the section edges and 4px between links, and the link text lines up with the section title. Decorated presets keep more space for the link rings.
In the plain presets, the frame border of a framed field is part of the control height, so the field is as tall as a select or a value display.
All presets set sidebar and Kanban headings to weight 500.
`--ui-subtable-toggle-size` and `--ui-subtable-heading-font-size` distinguish compact child tables.
`--ui-checkbox-radius` controls checkbox corners. Checkboxes have square corners in Laser and Clean.
`--ui-menu-padding`, `--ui-menu-separator-margin-y`, and `--ui-badge-padding-x` expose compact component spacing.

`--ui-laser-glow-width` sets the stroke width. `--ui-laser-glow-spread` and `--ui-laser-glow-ring-opacity` control the light immediately outside it.
The tight and soft halos use `--ui-laser-glow-blur`, `--ui-laser-glow-opacity`, `--ui-laser-glow-outer-blur`, and `--ui-laser-glow-outer-opacity`.
Text and icon glows have their own core blur, outer blur, and outer opacity tokens under `--ui-laser-text-glow-*` and `--ui-laser-icon-glow-*`.
`--ui-laser-active-glow-strength` raises the frame halo for hover and selection. `--ui-laser-focus-glow-strength` raises frame, text, and icon glow for keyboard focus.
`--ui-laser-glow-clearance` derives the scroll clearance from the stroke and blur geometry. Update it with any complete effect override that extends farther outward.
`--ui-input-min-padding-x` controls Laser's minimum input padding.
Explicit `--ui-popup-shadow` or complete Laser effect overrides replace these computed defaults.

Select, Combobox, Command, menus, Tree, and sidebar links share the choice-row states in `states.css`.
In Sketchy, Clean Alt, and Clean UI, selected tabs and choice rows invert their colors. Pointer hover and keyboard highlight use the table row hover fill.
In the other presets, `--ui-choice-selection-surface` and `--ui-choice-selection-text` style the selected label.
The primary and accent colors mark selection and highlight. Sketchy draws these cues in `decoration.css`.
The native picker uses the theme's primary palette.

Sketchy, Clean Alt, and Clean UI use the same vertical spacing for Select and ReferenceSelect. In Sketchy, the option rings can paint over the popup frame.

`--ui-tree-row-min-height`, `--ui-tree-toggle-size`, `--ui-tree-symbol-size`, and `--ui-tree-indent` control Tree geometry.
The default profile preserves the compact Tree presentation. Explicit compact and comfortable densities derive these defaults from shared row and control dimensions.
Diagram surfaces and nodes use `--ui-border-width`, headers use `--ui-divider-width`, and keyboard edge focus uses `--ui-focus-ring` with the usual focus-color fallback. Edge hit areas remain independent of these visual widths.

`--ui-laser-glow-strength` scales the outline, text, and icon glows.
`--ui-laser-text-glow-strength` and `--ui-laser-icon-glow-strength` optionally override that scale for text and icons.
Complete effect overrides replace the computed effect. Keep a visible focus cue when customizing the text or icon glow.

Choice paint and Laser overrides belong to the nearest Theme.
Apply a class or inline style to a nested Theme to customize it.
Its controls and portals inherit those values.

### Application ownership

Choose the preset, colors, density, and mode. Own preference detection, persistence, application CSS, and page height. Supply the same initial theme values on the server and client.

### Gallery

Open `?gallery=themes` for nested themes, `?gallery=input-decoration` for field and section decoration, or `?gallery=decoration-geometry` for size and angle controls.

## Theme contract

Theme owns visual defaults for shared controls.

### Behavior and options

#### Scope and inheritance

`Theme` defines the nearest owner for styles and automatic popup placement. Nested themes choose their own tokens and decoration. Popup placement also respects a containing top-layer dialog or popover. If you supply a portal mount, place it within the intended theme.

Use the same initial preset and mode on the server and client. Preset updates retain the component tree and its accepted values. Read the [theme guide](#themes) for options and overrides.

#### Token and style ownership

A token is a named CSS value. The theme supplies token values for color, spacing, typography, borders, radii, shadows, and motion. Component CSS handles sizing rules, hit areas, and overflow. Use the same row measurements for a table and its virtual renderer.

The generated `tokens.css` owns preset selectors. Component styles use shared roles and state attributes. The additive decoration, plain, and glow rules follow theme choices. The strict theme script checks preset scope and token fallbacks.
It also checks that `states.css` and `decoration.css` own choice-row paint.
The script checks that `decoration.css` owns action ring geometry and that `disclosure.css` owns triangle state colors.
Preserve documented class hooks and token aliases when you change the cascade.

Disabled controls retain opaque surfaces and use shared disabled colors.
Each control uses the [shared state styles](#shared-control-states) for its type.

#### Decoration lifecycle

Sketchy enables decoration by default. Vanilla, Vanilla Alt, Laser, and Clean leave it off by default. An explicit `decoration` choice controls it in every preset. Decorated themes share one resize observer per document and release their own listeners and observations on disposal.

The Sketchy action ring sits outside the face and rises above nearby controls.
The theme cuts a hole in the ring for the control face.
Sticky headers, bands, and popups stay above the ring. Pointer input goes to the control.

The theme measures each tilted ring that the view shows. It tests points on the ring border, 0.5px inside the outer ring edge, so a tilted corner stays inside a clipping edge. A point that a clipping edge would cut pulls that side of the ring inward. Clipping edges include cells, rows, bands, scroll areas and drawers. A layer above the ring blocks a point only where that layer paints a background or an image. A transparent neighbor does not block it. The other sides keep their full size and the tilt stays the same.
The theme writes the result as `--_ui-decoration-fit-top`, `--_ui-decoration-fit-right`, `--_ui-decoration-fit-bottom` and `--_ui-decoration-fit-left` on the decorated element. It writes the face cut-out as `--_ui-decoration-face`. These properties do not inherit, so a nested ring starts whole.
The theme measures again after a resize, a scroll, a content or layout change, a geometry change, and on hover and focus. It measures the rings nearest the middle of the view first and spreads large pages over several frames. Where another layer covers the control itself, such as content under a modal backdrop, the ring keeps its last fit. A side whose control face is out of the view keeps its full size.
A fieldset places its ring in an anonymous content box that is only as tall as the content. The theme sets the ring height from the fieldset height, and measures the bottom edge from the ring top and height.
Decorated presets keep room for rings where a ring would otherwise fit against its face. Table header cells add top padding below the band. Header buttons clip their labels only past the ring. Frameless board columns keep side padding. An entry panel of content size keeps 8px around its surface. The sidebar context switcher keeps padding above and below.
Table header command buttons follow the same accent and primary colors, whatever the decoration border and dot color choices are.

#### Validation

Test behavior, focus, scope, retained state, and cleanup. Review cosmetic details in the gallery. Use the [qualification guide](qualification.md) for test commands.

### Application ownership

Components own semantics, focus, geometry, and interaction. Applications own data, permissions, routing, requests, and persistence.

## Themes in examples

Normal example hosts use the public Theme component.

### Behavior and options

DefaultAppearance delegates to that component. The gallery supplies one owner for its embedded examples. Standalone examples supply their own owners.

Theme controls typography, color, decoration, and default sizing. Example CSS owns the page frame and application-specific regions. Popups inherit the nearest owning theme.

#### Deliberate exceptions

The raw interoperability and shared-styles fixtures cover scopes without Theme. ThemeConsumer covers nested owners. The accessor, editing overhead, virtualization, and heap diagnostics retain the scopes that their workloads measure.

### Application ownership

Applications own appearance controls and saved preferences.

### Gallery

#### Browser checks

Host runners cover theme scope, retained interaction, focus, and cleanup. Inspect cosmetic details in the [gallery](../examples/README.md#components) or [theme explorer](../examples/README.md#theme-explorer). The [qualification guide](qualification.md) lists run commands.
