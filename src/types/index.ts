export type DeviceTier = 'high' | 'medium' | 'low';

export interface KeyWearState {
  pressCount: number;
  lastPressed: number;
  heat: number;
}

export interface MousePosition {
  x: number;
  y: number;
  normalizedX: number;
  normalizedY: number;
}

export interface ContactFormData {
  name: string;
  email: string;
  subject: string;
  message: string;
  incidentType?: string;
}

export interface BlogPostMeta {
  slug: string;
  title: string;
  summary: string;
  publishedAt: string;
  tags?: string[];
  readingTime?: string;
}
