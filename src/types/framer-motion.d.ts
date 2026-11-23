declare module 'framer-motion' {
  import type { ComponentType, HTMLProps, ReactNode } from 'react';
  
  export interface MotionProps extends HTMLProps<HTMLElement> {
    initial?: any;
    animate?: any;
    exit?: any;
    transition?: any;
    variants?: any;
    initialLayout?: any;
    animateLayout?: any;
    layout?: any;
    layoutId?: string;
    onAnimationStart?: () => void;
    onAnimationComplete?: () => void;
    onUpdate?: (latest: any) => void;
    drag?: boolean | 'x' | 'y';
    dragConstraints?: any;
    dragElastic?: number;
    dragMomentum?: boolean;
    dragPropagation?: boolean;
    whileHover?: any;
    whileTap?: any;
    whileFocus?: any;
    whileDrag?: any;
    onDragStart?: () => void;
    onDragEnd?: () => void;
    onDirectionLock?: (axis: 'x' | 'y') => void;
    dragControls?: any;
  }
  
  export interface MotionProps extends HTMLProps<HTMLElement> {
    initial?: any;
    animate?: any;
    exit?: any;
    transition?: any;
    variants?: any;
    initialLayout?: any;
    animateLayout?: any;
    layout?: any;
    layoutId?: string;
    onAnimationStart?: () => void;
    onAnimationComplete?: () => void;
    onUpdate?: (latest: any) => void;
    drag?: boolean | 'x' | 'y';
    dragConstraints?: any;
    dragElastic?: number;
    dragMomentum?: boolean;
    dragPropagation?: boolean;
    whileHover?: any;
    whileTap?: any;
    whileFocus?: any;
    whileDrag?: any;
    onDragStart?: () => void;
    onDragEnd?: () => void;
    onDirectionLock?: (axis: 'x' | 'y') => void;
    dragControls?: any;
  }
  
  export type MotionComponent = ComponentType<MotionProps>;
  
  export const motion: {
    [K in keyof HTMLElementTagNameMap]: ComponentType<MotionProps & HTMLProps<HTMLElementTagNameMap[K]>>;
  } & {
    div: ComponentType<MotionProps & HTMLProps<HTMLDivElement>>;
    span: ComponentType<MotionProps & HTMLProps<HTMLSpanElement>>;
    button: ComponentType<MotionProps & HTMLProps<HTMLButtonElement>>;
    svg: ComponentType<MotionProps & HTMLProps<SVGSVGElement>>;
    g: ComponentType<MotionProps & HTMLProps<SVGGElement>>;
    path: ComponentType<MotionProps & HTMLProps<SVGPathElement>>;
    circle: ComponentType<MotionProps & HTMLProps<SVGCircleElement>>;
    line: ComponentType<MotionProps & HTMLProps<SVGLineElement>>;
    text: ComponentType<MotionProps & HTMLProps<SVGTextElement>>;
  };
  
  export interface Variants {
    [key: string]: any;
  }
  
  export interface Transition {
    duration?: number;
    delay?: number;
    ease?: string | number[];
    type?: 'spring' | 'tween' | 'inertia' | 'keyframes';
    stiffness?: number;
    damping?: number;
    mass?: number;
    repeat?: number;
    repeatDelay?: number;
    repeatType?: 'loop' | 'reverse' | 'mirror';
    delayChildren?: number;
    staggerChildren?: number;
    staggerDirection?: number;
  }
  
  export interface AnimatePresenceProps {
    children: ReactNode;
    mode?: 'wait' | 'popLayout';
    onExitComplete?: () => void;
    custom?: any;
  }
  
  export const AnimatePresence: ComponentType<AnimatePresenceProps>;
  
  export interface LayoutGroupProps {
    children: ReactNode;
  }
  
  export const LayoutGroup: ComponentType<LayoutGroupProps>;
  
  export interface MotionConfigProps {
    children: ReactNode;
    transition?: any;
  }
  
  export const MotionConfig: ComponentType<MotionConfigProps>;
  
  export interface LazyMotionProps {
    children: ReactNode;
    features?: any;
    strict?: boolean;
  }
  
  export const LazyMotion: ComponentType<LazyMotionProps>;
  
  export interface ReorderProps {
    children: ReactNode;
    axis?: 'x' | 'y';
    onReorder?: (newOrder: any[]) => void;
    values?: any[];
    dragElastic?: number;
  }
  
  export const Reorder: ComponentType<ReorderProps>;
  
  export interface MotionValue {
    get: () => any;
    set: (v: any) => void;
    onChange: (callback: (v: any) => void) => () => void;
    on: (event: string, callback: (v: any) => void) => () => void;
  }
  
  export function useMotionValue(initial: any): MotionValue;
  export function useTransform(input: any, inputRange: number[], outputRange: any[]): MotionValue;
  export function useSpring(value: MotionValue, config?: { stiffness?: number; damping?: number; mass?: number }): MotionValue;
  export function useInertia(value: MotionValue, config?: { stiffness?: number; damping?: number; mass?: number }): MotionValue;
  export function useScroll(): { scrollX: MotionValue; scrollY: MotionValue; scrollXProgress: MotionValue; scrollYProgress: MotionValue };
  export function useTime(): MotionValue;
  export function useReducedMotion(): boolean;
  export function useWillChange(): MotionValue;
  export function useAnimationControls(): any;
  export function useCycle(): any;
  export function useInView(): any;
  export function useDragControls(): any;
  export function useDrag(): any;
  export function useHover(): any;
  export function useTap(): any;
  export function useFocus(): any;
  export function usePan(): any;
  export function useScroll(): any;
  export function useTransform(): any;
  export function useVelocity(): any;
  export function useMotionValue(): any;
  export function useMotionValueEvent(): any;
  export function useMotionTemplate(): any;
  export function useUnmountEffect(): any;
  export function useIsPresent(): boolean;
  export function useInstantLayoutTransition(): any;
  export function useInstantTransition(): any;
  export function useReducedMotion(): boolean;
}