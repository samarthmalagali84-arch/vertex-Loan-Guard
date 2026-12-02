import Lenis from "lenis";

export interface LenisOptions {
  duration?: number;
  easing?: (t: number) => number;
  orientation?: "vertical" | "horizontal";
  gestureOrientation?: "vertical" | "horizontal";
  smoothWheel?: boolean;
  wheelMultiplier?: number;
  touchMultiplier?: number;
  infinite?: boolean;
}

export const defaultLenisOptions: LenisOptions = {
  duration: 1.2,
  easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  orientation: "vertical",
  gestureOrientation: "vertical",
  smoothWheel: true,
  wheelMultiplier: 1.0,
  touchMultiplier: 1.5,
  infinite: false,
};

let activeLenis: Lenis | null = null;

export function initLenis(options: LenisOptions = defaultLenisOptions): Lenis {
  if (typeof window === "undefined") {
    return null as unknown as Lenis;
  }
  if (!activeLenis) {
    activeLenis = new Lenis(options);
  }
  return activeLenis;
}

export function destroyLenis() {
  if (activeLenis) {
    activeLenis.destroy();
    activeLenis = null;
  }
}

export function setLenisInstance(instance: Lenis | null) {
  activeLenis = instance;
}

export function getLenisInstance(): Lenis | null {
  return activeLenis;
}

export function scrollToTarget(target: string | HTMLElement, offset = 0) {
  if (activeLenis) {
    activeLenis.scrollTo(target, { offset });
  } else if (typeof window !== "undefined") {
    if (typeof target === "string") {
      const elem = document.querySelector(target);
      elem?.scrollIntoView({ behavior: "smooth" });
    } else {
      target.scrollIntoView({ behavior: "smooth" });
    }
  }
}
