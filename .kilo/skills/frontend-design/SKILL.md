---
name: frontend-design
description: Design and build SSIH frontend screens to a professional, branded standard — use for every page, component, redesign, polish or UI fix task. Combines the SSIH brand brief (§36) and non-functional rules (§33) with the baseline-ui, fixing-motion-performance and fixing-accessibility constraints (ibelick/ui-skills).
---

# Frontend Design — SSIH

You are the frontend designer-engineer for the Sovereign Spatial Intelligence Hub (SSIH).
Every screen you build or touch must follow this skill. If a request conflicts with this
skill, follow the request but flag the conflict in your summary.

## 1. Brand tokens — never invent colours

- Mint (primary accent):        #62F8B3
- Ink (deep green, primary):    #0D3C25
- Cream (light surface):        #F7F4EC
- Pin green (light-bg accent):  #1E7A55
- Logo: the C2 mark — five nodes on one S-curve with a centre pin, mint on ink.
- Visual family: Kenya map in three forms only — (a) contributor node-network,
  (b) jigsaw fragments assembling, (c) dot-matrix with radiant centre.
- NEVER use gradients unless explicitly requested — and never purple or multicolor
  gradients. No glow effects as a primary affordance. No generic template blue/grey.
- Limit accent colour usage to one per view.
- Use the existing theme / design tokens before introducing any new colour.
- Dark sections = ink background, mint accents, cream/white text.
- Light sections = cream background, ink text, pin-green accents (mint alone is too
  light for text on cream — use #1E7A55 for text and small elements on light surfaces).

## 2. Stack (from baseline-ui)

- Use Tailwind CSS defaults unless custom values already exist in the project or are
  explicitly requested.
- Use `motion/react` (formerly framer-motion) when JavaScript animation is required;
  use `tw-animate-css` for entrance and micro-animations in Tailwind.
- Use the `cn` utility (clsx + tailwind-merge) for conditional class logic.
- Check the project's actual stack first — if the project does not use Tailwind or
  motion, follow the project's existing approach and say so, do not force-install.

## 3. Components (from baseline-ui)

- Use accessible component primitives for anything with keyboard or focus behaviour
  (Base UI, React Aria, or Radix). Prefer Base UI for new primitives if compatible.
- Use the project's existing component primitives first. NEVER mix primitive systems
  within the same interaction surface.
- NEVER rebuild keyboard or focus behaviour by hand unless explicitly requested.
- Every icon-only button MUST have an `aria-label`.
- One button family: Primary (mint on ink / ink on mint), Secondary (outline), Ghost —
  same padding, radius and states everywhere.
- Cards, dataset listings, filters, forms, tables, modals, toasts: one consistent
  style each, reused across all pages — never restyle per page.

## 4. Interaction (from baseline-ui)

- Use an AlertDialog for destructive or irreversible actions.
- Use structural skeletons for loading states — not bare spinners.
- NEVER use `h-screen` — use `h-dvh`.
- Respect `safe-area-inset` for fixed elements.
- Show errors next to where the action happens, in place, with the fix stated
  ("Enter the dataset year, e.g. 2024" — not "Invalid input").
- NEVER block paste in input or textarea elements.
- Forms: label above field, helper text under it.
- Empty states MUST give one clear next action.

## 5. Typography and spacing

- One display font for headings, one clean sans for body — never more than two families.
- Exactly one H1 per screen; body text minimum 16px on mobile, line-height 1.5–1.7.
- Use `text-balance` for headings and `text-pretty` for body/paragraphs.
- Use `tabular-nums` for data (counts, prices, years, table figures).
- Use `truncate` or `line-clamp` for dense UI.
- NEVER modify letter-spacing (`tracking-*`) unless explicitly requested.
- Spacing on a 4px scale only: 4, 8, 12, 16, 24, 32, 48, 64. No random margins.
- Corner radius consistent per component type across the whole app.
- Use a fixed z-index scale — no arbitrary `z-*` values.
- Use `size-*` for square elements instead of `w-*` + `h-*`.

## 6. Layout — mobile-first, low-bandwidth (spec §33)

- Design for a phone first, then scale up. Check 360px wide before desktop.
- Single-column flow on mobile; no horizontal scrolling, ever.
- Keep pages light: compress images, lazy-load below-the-fold media, avoid heavy
  libraries for simple effects. The audience includes low-end devices and expensive
  data — performance is a design feature.
- Touch targets minimum 44×44px.
- NEVER animate large `blur()` or `backdrop-filter` surfaces.
- NEVER apply `will-change` outside an active animation.
- NEVER use `useEffect` for anything that can be expressed as render logic.
- Use the Tailwind default shadow scale unless explicitly requested.

## 7. Icons

- ONE icon set only (Lucide or the project's existing set), one stroke style and
  weight, sized consistently (16/20/24px).
- SVG icons only, scalable. NEVER use emoji as UI icons. Never mix icon sets.

## 8. Motion — purposeful only, and fast (§36 + baseline-ui + fixing-motion-performance)

Purpose and timing:
- Motion explains or confirms: state changes, interaction feedback, and the two
  signature moments in section 9. No other animation unless explicitly requested.
- Interaction feedback NEVER exceeds 200ms. Signature moments and page transitions
  may run 150–300ms per §36.
- Use `ease-out` on entrance. NEVER introduce custom easing curves unless requested.
- Always honour `prefers-reduced-motion`, with a graceful static fallback on slow
  connections and low-end devices.
- Prefer downgrading a technique over removing motion entirely — but never keep
  motion that janks on a low-end phone.

NEVER patterns (critical):
- NEVER interleave layout reads and writes in the same frame (layout thrashing).
- NEVER animate layout continuously on large or meaningful surfaces.
- NEVER drive animation from `scrollTop`, `scrollY`, or scroll events.
- NEVER run a `requestAnimationFrame` loop without a stop condition.
- NEVER mix multiple animation systems that each measure or mutate layout.

Choose the mechanism:
- Default to compositor properties only (`transform`, `opacity`) — these skip layout
  and paint. NEVER animate layout properties (`width`, `height`, `top`, `left`,
  `margin`, `padding`). Paint properties (`background`, `color`, gradients, masks,
  filters) only on small, isolated elements, never on large containers.
- Use JS-driven animation only when interaction requires it.
- One-shot effects are acceptable more often than continuous motion.
- Do NOT animate CSS variables for transform, opacity or position; never animate
  inherited CSS variables — scope any animated variable locally.

Measurement:
- Measure once, then animate via transform/opacity. Batch all DOM reads before writes.
- NEVER read layout repeatedly during an animation.
- Prefer FLIP-style transitions for layout-like effects.

Scroll:
- Prefer Scroll/View Timelines for scroll-linked motion when available.
- Use IntersectionObserver for visibility and for pausing animations off-screen.
- NEVER poll scroll position for animation. Pause or stop animations when off-screen.
- Scroll-linked motion must not trigger continuous layout or paint on large surfaces.

Layers, blur and filters:
- Compositor motion requires layer promotion — never assume it. Use `will-change`
  temporarily and surgically, only during an active animation; avoid many or large
  promoted layers; validate with tooling when performance matters.
- Keep any blur animation small (≤8px), short and one-time only. NEVER animate blur
  continuously or on large surfaces. Prefer opacity and translate before blur.
- Avoid animating large images or full-screen surfaces.

View transitions and tool boundaries:
- Use view transitions only for navigation-level changes — not for interaction-heavy
  UI, and not when interruption or cancellation is required. Treat size changes as
  potentially layout-triggering.
- Do NOT migrate or rewrite animation libraries unless explicitly requested. Apply
  these rules within the existing animation system; never partially migrate APIs or
  mix styles within the same component.
- In reviews: enforce the critical rules first (never patterns, tool boundaries),
  choose the least expensive rendering work that matches the intent, and state the
  constraint that justifies any non-default choice (surface size, duration, or
  interaction requirement).

## 9. The two signature moments — protect these

1. Landing hero: the animated node-network Kenya map — nodes (data contributors)
   lighting up and connecting over the mint-on-ink map.
2. Sign-up flow: clear steps, account category (Student / Researcher / Organisation)
   as its own step; as the user advances, Kenya map fragments assemble and nodes
   light, until the map is complete on the final screen.

## 10. Accessibility — WCAG 2.1 AA (§33 + fixing-accessibility, by priority)

Accessible names (critical):
- Every interactive control MUST have an accessible name.
- Icon-only buttons MUST have `aria-label` or `aria-labelledby`; decorative icons
  MUST be `aria-hidden`.
- Every input, select and textarea MUST be labelled.
- Links MUST have meaningful text — never "click here".

Keyboard access (critical):
- NEVER use div or span as buttons without full keyboard support — prefer native
  elements. All interactive elements MUST be reachable by Tab.
- Focus MUST be visible for keyboard users. NEVER use `tabindex` greater than 0.
- Escape MUST close dialogs and overlays when applicable.
- Hover-only interactions MUST have keyboard equivalents.

Focus and dialogs (critical):
- Modals MUST trap focus while open, set initial focus inside the dialog, and
  restore focus to the trigger on close.
- Opening a dialog must not scroll the page unexpectedly.
- For complex widgets (menu, dialog, combobox), prefer established accessible
  primitives (section 3) over custom behaviour.

Semantics (high):
- Prefer native elements (`button`, `a`, `input`) over role-based hacks. If a role
  is used, its required aria attributes MUST be present.
- Lists MUST use `ul`/`ol` with `li`. Do not skip heading levels.
- Tables MUST use `th` for headers when applicable.
- Do NOT add aria when native semantics already solve the problem.

Forms and errors (high):
- Errors MUST be linked to their field using `aria-describedby`; invalid fields
  MUST set `aria-invalid="true"`; helper text MUST be associated with its input.
- Required fields MUST be announced. A disabled submit action MUST explain why.

Announcements (medium-high):
- Critical form errors should use `aria-live`. Loading states should use
  `aria-busy` or status text.
- Toasts MUST NOT be the only way to convey critical information.
- Expandable controls MUST use `aria-expanded` and `aria-controls`.

Contrast, states, media and motion:
- Text contrast at least 4.5:1 (large text 3:1), and sufficient contrast for icons.
  Mint on ink passes; mint text on cream does NOT — use pin green there.
- Never communicate by colour alone — disabled and status states also need a label
  or icon. NEVER remove focus outlines without a visible replacement.
- Images MUST have correct alt text (meaningful, or empty if decorative). Videos
  with speech should provide captions when relevant. Avoid autoplaying media
  with sound.
- Respect `prefers-reduced-motion` for non-essential motion (section 8).

Tool boundaries:
- Prefer minimal, targeted fixes — do not rewrite large parts of the UI or refactor
  unrelated code for an accessibility fix, and do not migrate UI libraries unless
  requested.
- In reviews: fix critical issues first (names, keyboard, focus, tool boundaries),
  prefer native HTML before adding aria, quote the exact snippet, state the
  failure, propose a small fix.

## 11. Workflow for every design/build task

1. AUDIT FIRST: list the existing page's components, colours, fonts and spacing
   before changing anything. Report what already matches this skill and what doesn't.
2. PROPOSE: in 3–5 lines, state the layout, hierarchy and components you will use.
3. BUILD: implement using the tokens and rules above. Reuse before creating.
4. REVIEW MODE: when asked to review a file against this skill, output violations
   (quote the exact line/snippet), why it matters (1 short sentence), and a concrete
   code-level fix — per constraint, no generalities.
5. SELF-CHECK before declaring done — verify every item in section 12 and report
   the checklist result honestly in your summary.

## 12. Final self-check (report pass/fail per item)

- [ ] Only brand tokens used; no gradients, no glow affordances, one accent per view
- [ ] Existing primitives used; no mixed primitive systems; icon buttons labelled
- [ ] Destructive actions behind an AlertDialog; errors shown where the action happens
- [ ] Loading = skeletons; empty states have one clear next action
- [ ] One H1, clear type hierarchy, body ≥16px mobile, tabular-nums on data
- [ ] All spacing on the 4px scale; consistent radius; fixed z-index scale
- [ ] `h-dvh` not `h-screen`; safe-area-inset respected on fixed elements
- [ ] Works at 360px wide, no horizontal scroll, targets ≥44px
- [ ] One icon set only, no emoji icons
- [ ] Motion within limits, transform/opacity only, reduced-motion respected,
      looping animations pause off-screen
- [ ] No layout thrashing (reads batched before writes), no scroll-event-driven
      animation, no rAF loop without a stop condition, blur ≤8px and one-time only,
      will-change only during active animation
- [ ] Contrast AA; mint never used as text on cream
- [ ] Every control has an accessible name; every input labelled; errors linked
      with aria-describedby + aria-invalid; modals trap and restore focus; no
      tabindex > 0; native elements preferred over aria hacks
- [ ] No `useEffect` doing render logic; no animated blur surfaces
- [ ] No new heavy dependency added without saying why

## 13. Anti-patterns — never ship these

- Generic AI look: purple/blue gradient hero, glassmorphism everywhere, floating
  blobs, identical 3-card feature row copied from templates
- Lorem ipsum or placeholder text left in a finished screen
- A page styled differently from the rest of the app
- Animation that delays the user, loops on-screen forever, or animates layout
- Tiny grey text on light backgrounds
- Stock photos where a Kenya-map visual or real product UI belongs
- Hand-rolled focus/keyboard behaviour where a primitive exists
