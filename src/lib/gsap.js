import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Media queries for gsap.matchMedia — reduced-motion users get static, final-state content. */
export const MOTION = '(prefers-reduced-motion: no-preference)';
export const DESKTOP = '(min-width: 901px)';

export { gsap, ScrollTrigger, useGSAP };
