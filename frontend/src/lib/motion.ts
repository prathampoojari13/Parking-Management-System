import type { Transition, Variants } from "framer-motion";

export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const TRANSITION_FAST: Transition = {
  duration: 0.16,
  ease: EASE_OUT,
};

export const TRANSITION_BASE: Transition = {
  duration: 0.24,
  ease: EASE_OUT,
};

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
};

export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.045,
    },
  },
};

export const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: TRANSITION_BASE,
  },
};

export const slideInItem: Variants = {
  hidden: { opacity: 0, x: -8 },
  visible: {
    opacity: 1,
    x: 0,
    transition: TRANSITION_FAST,
  },
};

export const scalePop: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 6 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: TRANSITION_BASE,
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: -4,
    transition: TRANSITION_FAST,
  },
};
