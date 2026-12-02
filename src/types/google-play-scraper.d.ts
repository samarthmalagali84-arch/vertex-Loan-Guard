declare module "google-play-scraper" {
  const gplay: {
    app: (opts: Record<string, unknown>) => Promise<Record<string, unknown>>;
    search: (opts: Record<string, unknown>) => Promise<Array<Record<string, unknown>>>;
    reviews: (opts: Record<string, unknown>) => Promise<Record<string, unknown>>;
    sort?: Record<string, number>;
    [key: string]: unknown;
  };
  export default gplay;
}
