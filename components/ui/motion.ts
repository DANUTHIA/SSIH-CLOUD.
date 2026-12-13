"use client";

import { useEffect, useRef, useState, useCallback } from "react";

export const MOTION_DURATION = {
  instant: 0,
  fast: 100,
  normal: 200,
  slow: 300,
} as const;

export const EASING = {
  easeInOut: "cubic-bezier(0.4, 0, 0.2, 1)",
  easeOut: "cubic-bezier(0.25, 0.46, 0.45, 0.94)",
  easeIn: "cubic-bezier(0.55, 0.055, 0.675, 0.19)",
  linear: "linear",
} as const;

export function useReducedMotion(): boolean {
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReduced(mediaQuery.matches);
    
    const handler = (event: MediaQueryListEvent) => {
      setPrefersReduced(event.matches);
    };
    
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  return prefersReduced;
}

export function getDuration(duration: keyof typeof MOTION_DURATION | number, prefersReduced: boolean): number {
  if (prefersReduced) return 0;
  return typeof duration === "number" ? duration : MOTION_DURATION[duration];
}

export function getTransition(
  property: string,
  duration: keyof typeof MOTION_DURATION | number,
  easing: keyof typeof EASING = "easeOut",
  prefersReduced: boolean
): string {
  if (prefersReduced) return "none";
  
  const durationMs = typeof duration === "number" ? duration : MOTION_DURATION[duration];
  return `${property} ${durationMs}ms ${EASING[easing]}`;
}

export const motionVariants = {
  fadeIn: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: MOTION_DURATION.fast / 1000 },
  },
  fadeOut: {
    initial: { opacity: 1 },
    animate: { opacity: 0 },
    exit: { opacity: 0 },
    transition: { duration: MOTION_DURATION.fast / 1000 },
  },
  slideUp: {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -8 },
    transition: { duration: MOTION_DURATION.normal / 1000, ease: EASING.easeOut },
  },
  slideDown: {
    initial: { opacity: 0, y: -8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: 8 },
    transition: { duration: MOTION_DURATION.normal / 1000, ease: EASING.easeOut },
  },
  slideLeft: {
    initial: { opacity: 0, x: 8 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -8 },
    transition: { duration: MOTION_DURATION.normal / 1000, ease: EASING.easeOut },
  },
  slideRight: {
    initial: { opacity: 0, x: -8 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 8 },
    transition: { duration: MOTION_DURATION.normal / 1000, ease: EASING.easeOut },
  },
  scaleIn: {
    initial: { opacity: 0, scale: 0.97 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.97 },
    transition: { duration: MOTION_DURATION.fast / 1000, ease: EASING.easeOut },
  },
  scaleOut: {
    initial: { opacity: 1, scale: 1 },
    animate: { opacity: 0, scale: 0.97 },
    exit: { opacity: 0, scale: 0.97 },
    transition: { duration: MOTION_DURATION.fast / 1000, ease: EASING.easeIn },
  },
  staggerContainer: {
    initial: {},
    animate: {
      transition: {
        staggerChildren: 0.04,
      },
    },
  },
  staggerItem: {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: MOTION_DURATION.normal / 1000 },
  },
} as const;

export function useReveal(options: IntersectionObserverInit = {}): [React.RefObject<HTMLElement | null>, boolean] {
  const ref = useRef<HTMLElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (prefersReduced) {
      setIsVisible(true);
      return;
    }

    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(element);
        }
      },
      {
        threshold: 0.1,
        rootMargin: "0px 0px -50px 0px",
        ...options,
      }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [prefersReduced, options.threshold, options.rootMargin]);

  return [ref, isVisible];
}

export function usePauseOffScreen(): [React.RefObject<HTMLElement | null>, boolean] {
  const ref = useRef<HTMLElement | null>(null);
  const [isOnScreen, setIsOnScreen] = useState(true);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (prefersReduced) return;

    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsOnScreen(entry.isIntersecting);
      },
      {
        threshold: 0.1,
      }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [prefersReduced]);

  return [ref, isOnScreen];
}

export function usePressFeedback(): {
  onMouseDown: () => void;
  onMouseUp: () => void;
  onMouseLeave: () => void;
  onTouchStart: () => void;
  onTouchEnd: () => void;
  style: React.CSSProperties;
} {
  const [isPressed, setIsPressed] = useState(false);
  const prefersReduced = useReducedMotion();

  const handlePressStart = useCallback(() => {
    if (!prefersReduced) setIsPressed(true);
  }, [prefersReduced]);

  const handlePressEnd = useCallback(() => {
    setIsPressed(false);
  }, []);

  return {
    onMouseDown: handlePressStart,
    onMouseUp: handlePressEnd,
    onMouseLeave: handlePressEnd,
    onTouchStart: handlePressStart,
    onTouchEnd: handlePressEnd,
    style: {
      transform: isPressed ? "scale(0.98)" : "scale(1)",
      transition: prefersReduced ? "none" : "transform 50ms cubic-bezier(0.25, 0.46, 0.45, 0.94)",
    },
  };
}

export function useStaggeredAnimation(itemCount: number, delay: number = 40): string[] {
  const prefersReduced = useReducedMotion();
  
  if (prefersReduced) {
    return Array(itemCount).fill("none");
  }

  return Array.from({ length: itemCount }, (_, i) => 
    `opacity 0ms 0ms, transform ${MOTION_DURATION.normal}ms ${EASING.easeOut} ${i * delay}ms`
  );
}

export function buildAnimation(
  name: string,
  duration: number,
  easing: string,
  delay: number = 0
): string {
  if (delay > 0) {
    return `${name} ${duration}ms ${easing} ${delay}ms forwards`;
  }
  return `${name} ${duration}ms ${easing} forwards`;
}

export const cssMotion = {
  fadeIn: (prefersReduced: boolean) => prefersReduced
    ? { animation: "none", opacity: 0 }
    : { animation: buildAnimation("fadeIn", MOTION_DURATION.fast, EASING.easeOut), opacity: 0 },
  fadeOut: (prefersReduced: boolean) => prefersReduced
    ? { animation: "none" }
    : { animation: buildAnimation("fadeOut", MOTION_DURATION.fast, EASING.easeIn) },
  slideUp: (prefersReduced: boolean) => prefersReduced
    ? { animation: "none", transform: "translateY(8px)", opacity: 0 }
    : { animation: buildAnimation("slideUp", MOTION_DURATION.normal, EASING.easeOut), transform: "translateY(8px)", opacity: 0 },
  slideDown: (prefersReduced: boolean) => prefersReduced
    ? { animation: "none", transform: "translateY(-8px)", opacity: 0 }
    : { animation: buildAnimation("slideDown", MOTION_DURATION.normal, EASING.easeOut), transform: "translateY(-8px)", opacity: 0 },
  slideLeft: (prefersReduced: boolean) => prefersReduced
    ? { animation: "none", transform: "translateX(8px)", opacity: 0 }
    : { animation: buildAnimation("slideLeft", MOTION_DURATION.normal, EASING.easeOut), transform: "translateX(8px)", opacity: 0 },
  slideRight: (prefersReduced: boolean) => prefersReduced
    ? { animation: "none", transform: "translateX(-8px)", opacity: 0 }
    : { animation: buildAnimation("slideRight", MOTION_DURATION.normal, EASING.easeOut), transform: "translateX(-8px)", opacity: 0 },
  scaleIn: (prefersReduced: boolean) => prefersReduced
    ? { animation: "none", transform: "scale(0.97)", opacity: 0 }
    : { animation: buildAnimation("scaleIn", MOTION_DURATION.fast, EASING.easeOut), transform: "scale(0.97)", opacity: 0 },
  staggerItem: (index: number, prefersReduced: boolean) => prefersReduced
    ? { animation: "none", opacity: 0, transform: "translateY(8px)" }
    : { animation: buildAnimation("slideUp", MOTION_DURATION.normal, EASING.easeOut, index * 40), opacity: 0, transform: "translateY(8px)" },
};

export const reducedMotionMediaQuery = "@media (prefers-reduced-motion: reduce)";

export function applyReducedMotionStyles(): string {
  return `
    ${reducedMotionMediaQuery} {
      *,
      *::before,
      *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
    }
  `;
}

export const motionClasses = {
  respectReducedMotion: "respect-reduced-motion",
  animateFadeIn: "animate-fade-in",
  animateFadeOut: "animate-fade-out",
  animateSlideUp: "animate-slide-up",
  animateSlideDown: "animate-slide-down",
  animateSlideLeft: "animate-slide-left",
  animateSlideRight: "animate-slide-right",
  animateScaleIn: "animate-scale-in",
  animateScaleOut: "animate-scale-out",
  staggerContainer: "stagger-container",
  staggerItem: "stagger-item",
  isLoading: "is-loading",
  isVisible: "is-visible",
  isHidden: "is-hidden",
  noMotion: "no-motion",
  reducedMotion: "reduced-motion",
  pressFeedback: "press-feedback",
  pauseOffScreen: "pause-off-screen",
  reveal: "reveal",
};

export const motion = {
  duration: MOTION_DURATION,
  easing: EASING,
  variants: motionVariants,
  css: cssMotion,
  useReducedMotion,
  getDuration,
  getTransition,
  useReveal,
  usePauseOffScreen,
  usePressFeedback,
  useStaggeredAnimation,
  classes: motionClasses,
  applyReducedMotionStyles,
  reducedMotionMediaQuery,
};

export default motion;