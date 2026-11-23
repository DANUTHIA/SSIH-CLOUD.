"use client";

/**
 * Motion System for SSIH Platform
 * Provides consistent animations with reduced-motion support
 * Respects user's prefers-reduced-motion preference
 */

import { useEffect, useState } from 'react';

// Motion duration constants (in milliseconds)
export const MOTION_DURATION = {
  instant: 0,
  fast: 150,
  normal: 200,
  slow: 300,
  slower: 500,
} as const;

// Easing functions
export const EASING = {
  easeOut: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  easeIn: 'cubic-bezier(0.55, 0.055, 0.675, 0.19)',
  easeInOut: 'cubic-bezier(0.645, 0.045, 0.355, 1)',
  spring: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  linear: 'linear',
} as const;

// Animation property constants
export const ANIMATION_PROPERTIES = {
  // Safe to animate (GPU accelerated)
  transform: 'transform',
  opacity: 'opacity',
  filter: 'filter',
  
  // Avoid animating (triggers layout/paint)
  // width, height, top, left, margin, padding, border, etc.
} as const;

// Reduced motion detection hook
export function useReducedMotion(): boolean {
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReduced(mediaQuery.matches);
    
    const handler = (event: MediaQueryListEvent) => {
      setPrefersReduced(event.matches);
    };
    
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  return prefersReduced;
}

// Get duration based on reduced motion preference
export function getDuration(duration: keyof typeof MOTION_DURATION | number, prefersReduced: boolean): number {
  if (prefersReduced) return 0;
  return typeof duration === 'number' ? duration : MOTION_DURATION[duration];
}

// Get transition string based on reduced motion
export function getTransition(
  property: string,
  duration: keyof typeof MOTION_DURATION | number,
  easing: keyof typeof EASING = 'easeOut',
  prefersReduced: boolean
): string {
  if (prefersReduced) return 'none';
  
  const durationMs = typeof duration === 'number' ? duration : MOTION_DURATION[duration];
  return `${property} ${durationMs}ms ${EASING[easing]}`;
}

// Motion variants for Framer Motion style animations
export const motionVariants = {
  // Fade animations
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
  
  // Slide animations
  slideUp: {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -20 },
    transition: { duration: MOTION_DURATION.normal / 1000, ease: EASING.easeOut },
  },
  slideDown: {
    initial: { opacity: 0, y: -20 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: 20 },
    transition: { duration: MOTION_DURATION.normal / 1000, ease: EASING.easeOut },
  },
  slideLeft: {
    initial: { opacity: 0, x: 20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -20 },
    transition: { duration: MOTION_DURATION.normal / 1000, ease: EASING.easeOut },
  },
  slideRight: {
    initial: { opacity: 0, x: -20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 20 },
    transition: { duration: MOTION_DURATION.normal / 1000, ease: EASING.easeOut },
  },
  
  // Scale animations
  scaleIn: {
    initial: { opacity: 0, scale: 0.95 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.95 },
    transition: { duration: MOTION_DURATION.fast / 1000, ease: EASING.easeOut },
  },
  scaleOut: {
    initial: { opacity: 1, scale: 1 },
    animate: { opacity: 0, scale: 0.95 },
    exit: { opacity: 0, scale: 0.95 },
    transition: { duration: MOTION_DURATION.fast / 1000, ease: EASING.easeIn },
  },
  
  // Stagger container
  staggerContainer: {
    initial: {},
    animate: {
      transition: {
        staggerChildren: 0.05,
      },
    },
  },
  
  staggerItem: {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: MOTION_DURATION.normal / 1000 },
  },
} as const;

// Helper function to build animation strings
function buildAnimation(name: string, duration: number, easing: string, delay: number = 0): string {
  if (delay > 0) {
    return name + ' ' + duration + 'ms ' + easing + ' ' + delay + 'ms forwards';
  }
  return name + ' ' + duration + 'ms ' + easing + ' forwards';
}

// CSS-in-JS motion utilities for non-Framer Motion usage
export const cssMotion = {
  // Fade
  fadeIn: (prefersReduced: boolean) => prefersReduced
    ? { animation: 'none', opacity: 0 }
    : { animation: buildAnimation('fadeIn', MOTION_DURATION.fast, EASING.easeOut), opacity: 0 },
  fadeOut: (prefersReduced: boolean) => prefersReduced
    ? { animation: 'none' }
    : { animation: buildAnimation('fadeOut', MOTION_DURATION.fast, EASING.easeIn) },
  
  // Slide
  slideUp: (prefersReduced: boolean) => prefersReduced
    ? { animation: 'none', transform: 'translateY(20px)', opacity: 0 }
    : { animation: buildAnimation('slideUp', MOTION_DURATION.normal, EASING.easeOut), transform: 'translateY(20px)', opacity: 0 },
  slideDown: (prefersReduced: boolean) => prefersReduced
    ? { animation: 'none', transform: 'translateY(-20px)', opacity: 0 }
    : { animation: buildAnimation('slideDown', MOTION_DURATION.normal, EASING.easeOut), transform: 'translateY(-20px)', opacity: 0 },
  slideLeft: (prefersReduced: boolean) => prefersReduced
    ? { animation: 'none', transform: 'translateX(20px)', opacity: 0 }
    : { animation: buildAnimation('slideLeft', MOTION_DURATION.normal, EASING.easeOut), transform: 'translateX(20px)', opacity: 0 },
  slideRight: (prefersReduced: boolean) => prefersReduced
    ? { animation: 'none', transform: 'translateX(-20px)', opacity: 0 }
    : { animation: buildAnimation('slideRight', MOTION_DURATION.normal, EASING.easeOut), transform: 'translateX(-20px)', opacity: 0 },
  
  // Scale
  scaleIn: (prefersReduced: boolean) => prefersReduced
    ? { animation: 'none', transform: 'scale(0.95)', opacity: 0 }
    : { animation: buildAnimation('scaleIn', MOTION_DURATION.fast, EASING.easeOut), transform: 'scale(0.95)', opacity: 0 },
  
  // Stagger
  staggerItem: (index: number, prefersReduced: boolean) => prefersReduced
    ? { animation: 'none', opacity: 0, transform: 'translateY(10px)' }
    : { animation: buildAnimation('slideUp', MOTION_DURATION.normal, EASING.easeOut, index * 50), opacity: 0, transform: 'translateY(10px)' },
};

// Reduced motion media query
export const reducedMotionMediaQuery = '@media (prefers-reduced-motion: reduce)';

// Utility to apply reduced motion styles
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

// Motion-safe class names
export const motionClasses = {
  // Apply to elements that should respect reduced motion
  respectReducedMotion: 'respect-reduced-motion',
  
  // Animation classes
  animateFadeIn: 'animate-fade-in',
  animateFadeOut: 'animate-fade-out',
  animateSlideUp: 'animate-slide-up',
  animateSlideDown: 'animate-slide-down',
  animateSlideLeft: 'animate-slide-left',
  animateSlideRight: 'animate-slide-right',
  animateScaleIn: 'animate-scale-in',
  animateScaleOut: 'animate-scale-out',
  
  // Stagger
  staggerContainer: 'stagger-container',
  staggerItem: 'stagger-item',
  
  // States
  isLoading: 'is-loading',
  isVisible: 'is-visible',
  isHidden: 'is-hidden',
  
  // Reduced motion
  noMotion: 'no-motion',
  reducedMotion: 'reduced-motion',
};

// Export all motion utilities
export const motion = {
  duration: MOTION_DURATION,
  easing: EASING,
  properties: ANIMATION_PROPERTIES,
  variants: motionVariants,
  css: cssMotion,
  useReducedMotion,
  getDuration,
  getTransition,
  classes: motionClasses,
  applyReducedMotionStyles,
  reducedMotionMediaQuery,
};

export default motion;