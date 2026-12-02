declare global {
  interface Window {
    umami?: {
      track: (eventName: string, eventData?: Record<string, any>) => void;
    };
  }
}

export const isUmamiEnabled = Boolean(
  process.env.NEXT_PUBLIC_UMAMI_SITE_ID || process.env.UMAMI_SITE_ID
);

export function trackEvent(name: string, data?: Record<string, any>) {
  if (typeof window !== "undefined" && window.umami) {
    window.umami.track(name, data);
  } else if (process.env.NODE_ENV === "development") {
    // Helpful debug logging in dev
    console.debug(`[Umami Analytics] ${name}`, data);
  }
}
