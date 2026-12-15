# Static QA Audit: prefers-reduced-motion Handling

**Scope:** app/, components/, features/, src/ (excluding .agents, .kilo, stitch_*, node_modules)

**Date:** 2026-12-15

---

## 1. globals.css `@media (prefers-reduced-motion: reduce)` block

**Location:** `app/globals.css` lines 199-208

**Status:** ✅ EXISTS and comprehensive

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

**Coverage:** Resets ALL animation-duration and transition-duration on all elements with `!important`. Also overrides `animation-iteration-count` to 1 (preventing infinite animations). The global reset covers all keyframe-based animations (spin, pulse, shimmer, fade, slide, scale) defined in the same file via their `.animate-*` utility classes, because the `!important` flags on `animation-duration` and `animation-iteration-count` override the animation definitions.

**Note:** The `transition-duration: 0.01ms !important` will make any transition fire in 0.01ms rather than being skipped entirely, but this is the standard behavior and is functionally equivalent to "no transition" for user perception.

---

## 2. useReducedMotion Hook Implementation

**Locations:**
- `features/ui/motion.ts` (lines 41-57) — exports `useReducedMotion`, `getDuration`, `getTransition`, `cssMotion`, `applyReducedMotionStyles`, `motionClasses`, `motionVariants`
- `components/ui/motion.ts` (lines 19-35) — same implementation, different constants/easing values

Both hooks use `window.matchMedia('(prefers-reduced-motion: reduce)')` with event listeners to detect preference changes.

**Export:** Both are re-exported from `components/ui/index.ts`.

---

## 3. Components Using `useReducedMotion` (Proper Handling ✅)

| Component | File | Handling |
|---|---|---|
| `Skeleton` | `components/ui/Skeleton.tsx` | Uses `useReducedMotion()`, conditionally applies `animate-none` vs `animate-shimmer` |
| `Toast` | `components/ui/Toast.tsx` | Uses `prefersReduced ? "" : "animate-slide-right"` |
| `Modal` | `components/ui/Modal.tsx` | Uses `prefersReduced ? "" : "animate-scale-in"` |
| `ErrorState` | `components/ui/ErrorState.tsx` | Uses `prefersReduced ? "opacity-100 transform-none" : "animate-scale-in"` |
| `EmptyState` | `features/ui/EmptyState.tsx` | Uses `prefersReduced ? "opacity-100 transform-none" : "animate-slide-up"` |
| `KenyaMapAnimation` | `features/ui/KenyaMapAnimation.tsx` | Uses `prefersReduced` to show static SVG vs animated version; auto-advances at 100ms vs 1500ms intervals |
| `app/dev/page` | `app/dev/components/page.tsx` | Uses `usePauseOffScreen()` hook which returns early if prefersReduced |

---

## 4. GAPS — Components Using JS-Driven CSS Animations WITHOUT reduced-motion handling ❌

| File | Line | Animation | Class | Gap |
|---|---|---|---|---|
| `app/search/page.tsx` | 447 | `pulse` | `animate-pulse` | `<div className="h-2 bg-[var(--color-mint)]/20 animate-pulse" aria-hidden="true" />` — no prefersReduced check |
| `features/map-viewer/MapViewerPage.tsx` | 10 | `pulse` | `animate-pulse` | `<span className="h-6 w-6 animate-pulse rounded-full bg-[#1E7A55]/20" aria-hidden="true" />` — no prefersReduced check |
| `features/georeference/GeoreferenceTool.tsx` | 243 | `spin` | `animate-spin` | `<div className="h-6 w-6 animate-spin rounded-full border-2 border-sky-600 border-t-transparent" />` — no prefersReduced check |
| `features/dashboard/DatasetPreview.tsx` | 229 | `spin` | `animate-spin` | `<div className="h-6 w-6 animate-spin rounded-full border-2 border-sky-500 border-t-transparent" />` — no prefersReduced check |
| `components/ui/Button.tsx` | 66, 92 | `spin` | `animate-spin` | `<svg className="h-4 w-4 animate-spin">` — no prefersReduced check (inline SVG loading spinner) |

**Why these are gaps:** None of these 5 locations import or check `useReducedMotion`. The CSS `!important` overrides in globals.css WOULD technically suppress the animations (by setting `animation-iteration-count: 1 !important`), but:

- The intent of reduced-motion support is to **respect the user's preference proactively**, not rely on CSS overrides
- Users with `prefers-reduced-motion` enabled may still see the animations because the global reset only applies when the media query matches, and if the Tailwind `animate-pulse`/`animate-spin` classes are applied conditionally without JS coordination, the `!important` overrides should still work... 

**However**, the more important concern is: these animations use `infinite` keyframes (spin, pulse, shimmer) which, even with `animation-iteration-count: 1 !important`, may still render one cycle of animation on first paint before the override takes effect, and the conceptual mismatch between "we have animations but ignore the user's preference" is a UX concern.

**Recommendation:** Add `useReducedMotion` imports and conditional class binding to these 5 components, similar to how `Skeleton.tsx`, `Toast.tsx`, `Modal.tsx`, `ErrorState.tsx`, and `EmptyState.tsx` already handle it.

---

## 5. CSS Animation Classes in globals.css — Override Status

The following `.animate-*` classes defined in `app/globals.css` (lines 295-305) are **overridden** by the `@media (prefers-reduced-motion: reduce)` block:

| Class | Animation | Override |
|---|---|---|
| `.animate-fade-in` | `fadeIn var(--duration-fast) var(--easing-ease-out) forwards` | `animation-duration: 0.01ms !important` |
| `.animate-fade-out` | `fadeOut var(--duration-fast) var(--easing-ease-in) forwards` | `animation-duration: 0.01ms !important` |
| `.animate-slide-up` | `slideUp var(--duration-normal) var(--easing-ease-out) forwards` | `animation-duration: 0.01ms !important` |
| `.animate-slide-down` | `slideDown var(--duration-normal) var(--easing-ease-out) forwards` | `animation-duration: 0.01ms !important` |
| `.animate-slide-left` | `slideLeft var(--duration-normal) var(--easing-ease-out) forwards` | `animation-duration: 0.01ms !important` |
| `.animate-slide-right` | `slideRight var(--duration-normal) var(--easing-ease-out) forwards` | `animation-duration: 0.01ms !important` |
| `.animate-scale-in` | `scaleIn var(--duration-fast) var(--easing-ease-out) forwards` | `animation-duration: 0.01ms !important` |
| `.animate-scale-out` | `scaleOut var(--duration-fast) var(--easing-ease-in) forwards` | `animation-duration: 0.01ms !important` |
| `.animate-spin` | `spin 1s linear infinite` | `animation-duration: 0.01ms !important` + `animation-iteration-count: 1 !important` |
| `.animate-pulse` | `pulse 2s ease-in-out infinite` | `animation-duration: 0.01ms !important` + `animation-iteration-count: 1 !important` |
| `.animate-shimmer` | `shimmer 1.5s infinite linear` + gradient | `animation-duration: 0.01ms !important` + `animation-iteration-count: 1 !important` |
| `.stagger-container > *` | `slideUp var(--duration-normal) var(--easing-ease-out) forwards` | `animation-duration: 0.01ms !important` |
| `.reveal` | `transition: opacity var(--duration-slow) var(--easing-ease-out), transform var(--duration-slow) var(--easing-ease-out)` | `transition-duration: 0.01ms !important` |
| `.press-feedback` | `transition: transform 50ms var(--easing-ease-out)` | `transition-duration: 0.01ms !important` |

All are effectively suppressed by the global reset.

---

## 6. landing-hero.module.css Reduced-Motion Handling

**Location:** `app/landing-hero.module.css` lines 658-681

```css
@media (prefers-reduced-motion: reduce) {
  .heroCopy { animation: none; }
  .networkDot { transform: translate(0, 0) !important; opacity: 1 !important; transition: none; }
  .joinLink, .primaryAction, .secondaryAction, .primaryAction svg { transition: none; }
  .joinLink:hover, .primaryAction:hover, .secondaryAction:hover { transform: none; }
}
```

**Status:** ✅ Properly scoped reduced-motion for hero-specific elements. Overrides `animation`, `transform`, and `transition` with `none` for specific classes rather than the global `*` reset.

---

## Final Summary

- **Global reset in globals.css:** ✅ Comprehensive, covers all animations via `*` selector with `!important`
- **useReducedMotion hook:** ✅ Well-implemented in both `features/ui/motion.ts` and `components/ui/motion.ts`
- **Components with proper handling:** ✅ 7 components import and use the hook correctly
- **Gaps (5 components without reduced-motion):** ❌ `animate-pulse` or `animate-spin` used without `useReducedMotion` check
- **landing-hero.module.css:** ✅ Has its own `@media (prefers-reduced-motion: reduce)` block for hero-specific elements

**Actionable gaps:** Add `useReducedMotion` imports and conditional class binding to the 5 components listed in Section 4.