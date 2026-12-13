import { NextRequest } from "next/server";
import path from "path";
import { EventEmitter } from "events";
import { IncomingMessage } from "http";
import { PassThrough } from "stream";

// Static external references so Next.js / @vercel/nft traces all backend runtime packages
import "dotenv";
import "express";
import "cors";
import "pg";
import gplayModule from "google-play-scraper";
import { GoogleGenAI } from "@google/genai";
import * as vercelBlobModule from "@vercel/blob";
import * as cheerioModule from "cheerio";
import * as mammothModule from "mammoth";
import PDFDocument from "pdfkit";

function ensurePdfDomPolyfills() {
  const g = globalThis as Record<string, unknown>;
  if (!g.DOMMatrix) {
    class MinimalDOMMatrix {
      a: number;
      b: number;
      c: number;
      d: number;
      e: number;
      f: number;
      constructor(init?: number[]) {
        const arr = Array.isArray(init) ? init : [1, 0, 0, 1, 0, 0];
        this.a = arr[0] ?? 1;
        this.b = arr[1] ?? 0;
        this.c = arr[2] ?? 0;
        this.d = arr[3] ?? 1;
        this.e = arr[4] ?? 0;
        this.f = arr[5] ?? 0;
      }
      multiply() {
        return new MinimalDOMMatrix();
      }
      translate(tx = 0, ty = 0) {
        return new MinimalDOMMatrix([this.a, this.b, this.c, this.d, this.e + tx, this.f + ty]);
      }
      scale(sx = 1, sy = sx) {
        return new MinimalDOMMatrix([this.a * sx, this.b, this.c, this.d * sy, this.e, this.f]);
      }
    }
    g.DOMMatrix = MinimalDOMMatrix;
  }
  if (!g.ImageData) {
    g.ImageData = class MinimalImageData {
      width: number;
      height: number;
      data: Uint8ClampedArray;
      constructor(width = 0, height = 0) {
        this.width = width;
        this.height = height;
        this.data = new Uint8ClampedArray(Math.max(0, width * height * 4));
      }
    };
  }
  if (!g.Path2D) {
    g.Path2D = class MinimalPath2D {};
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type ExpressHandler = ((req: unknown, res: unknown) => void) & {
  ready?: Promise<void>;
};

let cachedApp: ExpressHandler | null = null;

function getExpressApp(): ExpressHandler {
  if (!cachedApp) {
    // Keep @google/genai external import non-tree-shakeable for @vercel/nft tracing
    // and expose it for CommonJS backend routes without tracing dist/node/index.cjs inside a pnpm symlink
    if (typeof GoogleGenAI !== "function") {
      throw new Error("Missing @google/genai runtime dependency");
    }
    (globalThis as {
      __VERTEX_GOOGLE_GENAI__?: { GoogleGenAI: typeof GoogleGenAI };
      __VERTEX_GOOGLE_PLAY_SCRAPER__?: unknown;
      __BORROWBEACON_NODE_PACKAGES__?: {
        vercelBlob: typeof vercelBlobModule;
        cheerio: typeof cheerioModule;
        loadPdfParse: () => Promise<typeof import("pdf-parse")>;
        mammoth: typeof mammothModule;
        PDFDocument: typeof PDFDocument;
      };
    }).__VERTEX_GOOGLE_GENAI__ = {
      GoogleGenAI,
    };
    (globalThis as {
      __BORROWBEACON_NODE_PACKAGES__?: {
        vercelBlob: typeof vercelBlobModule;
        cheerio: typeof cheerioModule;
        loadPdfParse: () => Promise<typeof import("pdf-parse")>;
        mammoth: typeof mammothModule;
        PDFDocument: typeof PDFDocument;
      };
    }).__BORROWBEACON_NODE_PACKAGES__ = {
      vercelBlob: vercelBlobModule,
      cheerio: cheerioModule,
      loadPdfParse: async () => {
        ensurePdfDomPolyfills();
        return await import("pdf-parse");
      },
      mammoth: mammothModule,
      PDFDocument,
    };
    const gplayNamespace = gplayModule as unknown as { default?: unknown };
    (globalThis as { __VERTEX_GOOGLE_PLAY_SCRAPER__?: unknown }).__VERTEX_GOOGLE_PLAY_SCRAPER__ =
      gplayNamespace && gplayNamespace.default ? gplayNamespace.default : gplayModule;
    const runtimeRequire = eval("require") as NodeRequire;
    const serverEntry = path.join(process.cwd(), "backend", "server.js");
    cachedApp = runtimeRequire(serverEntry) as ExpressHandler;
  }
  return cachedApp;
}

/**
 * Builds an Express-compatible response object whose methods are own properties
 * so Express 5's `Object.setPrototypeOf(res, app.response)` never strips them.
 */
function createServerlessResponse(
  onComplete: (payload: { status: number; headers: Headers; body: Buffer }) => void
) {
  const res = new EventEmitter() as EventEmitter & {
    statusCode: number;
    statusMessage: string;
    headersSent: boolean;
    finished: boolean;
    writableEnded: boolean;
    locals: Record<string, unknown>;
    setHeader: (name: string, value: string | string[] | number) => unknown;
    getHeader: (name: string) => string | string[] | undefined;
    getHeaderNames: () => string[];
    getHeaders: () => Record<string, string | string[]>;
    hasHeader: (name: string) => boolean;
    removeHeader: (name: string) => void;
    writeHead: (
      statusCode: number,
      reasonOrHeaders?: string | Record<string, string | string[] | number>,
      maybeHeaders?: Record<string, string | string[] | number>
    ) => unknown;
    write: (chunk: unknown, encoding?: BufferEncoding) => boolean;
    end: (chunk?: unknown, encoding?: BufferEncoding | (() => void), cb?: () => void) => unknown;
    flushHeaders: () => void;
    cork: () => void;
    uncork: () => void;
  };

  const headersMap: Record<string, string | string[]> = {};
  const chunks: Buffer[] = [];

  res.statusCode = 200;
  res.statusMessage = "OK";
  res.headersSent = false;
  res.finished = false;
  res.writableEnded = false;
  res.locals = Object.create(null);

  res.setHeader = (name, value) => {
    const key = name.toLowerCase();
    headersMap[key] = Array.isArray(value) ? value.map(String) : String(value);
    return res;
  };

  res.getHeader = (name) => headersMap[name.toLowerCase()];
  res.getHeaderNames = () => Object.keys(headersMap);
  res.getHeaders = () => ({ ...headersMap });
  res.hasHeader = (name) => Object.prototype.hasOwnProperty.call(headersMap, name.toLowerCase());
  res.removeHeader = (name) => {
    delete headersMap[name.toLowerCase()];
  };

  res.writeHead = (statusCode, reasonOrHeaders, maybeHeaders) => {
    res.statusCode = statusCode;
    const hdrs =
      typeof reasonOrHeaders === "object" && reasonOrHeaders !== null
        ? reasonOrHeaders
        : maybeHeaders;
    if (hdrs) {
      for (const [k, v] of Object.entries(hdrs)) {
        res.setHeader(k, v);
      }
    }
    res.headersSent = true;
    return res;
  };

  res.write = (chunk, encoding) => {
    if (chunk !== undefined && chunk !== null) {
      const buf = Buffer.isBuffer(chunk)
        ? chunk
        : Buffer.from(String(chunk), typeof encoding === "string" ? encoding : "utf8");
      chunks.push(buf);
    }
    res.headersSent = true;
    return true;
  };

  res.end = (chunk, encoding, cb) => {
    if (res.finished) return res;
    if (typeof chunk === "function") {
      chunk();
    } else if (chunk !== undefined && chunk !== null) {
      res.write(chunk, typeof encoding === "string" ? encoding : "utf8");
    }
    res.headersSent = true;
    res.finished = true;
    res.writableEnded = true;

    const outHeaders = new Headers();
    for (const [key, val] of Object.entries(headersMap)) {
      if (Array.isArray(val)) {
        for (const item of val) outHeaders.append(key, String(item));
      } else if (val !== undefined) {
        outHeaders.set(key, String(val));
      }
    }

    onComplete({
      status: res.statusCode,
      headers: outHeaders,
      body: Buffer.concat(chunks),
    });
    res.emit("finish");
    if (typeof encoding === "function") encoding();
    if (typeof cb === "function") cb();
    return res;
  };

  res.flushHeaders = () => {
    res.headersSent = true;
  };
  res.cork = () => {};
  res.uncork = () => {};

  return res;
}

async function handleProxy(req: NextRequest): Promise<Response> {
  let app: ExpressHandler;
  try {
    app = getExpressApp();
    if (app.ready) {
      await app.ready;
    }
  } catch (initErr) {
    return Response.json(
      {
        status: "error",
        error: "DATABASE_CONFIGURATION_ERROR",
        database: "disconnected",
        message:
          initErr instanceof Error
            ? initErr.message
            : "Backend initialization failed",
      },
      { status: 503 }
    );
  }

  const rawBody =
    req.method === "GET" || req.method === "HEAD"
      ? Buffer.alloc(0)
      : Buffer.from(await req.arrayBuffer());

  const url = new URL(req.url);
  const pathAndQuery = `${url.pathname}${url.search}`;
  const headersObj: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    headersObj[key.toLowerCase()] = value;
  });
  if (rawBody.length > 0 && !headersObj["content-length"]) {
    headersObj["content-length"] = String(rawBody.length);
  }

  const forwardedIp =
    headersObj["x-forwarded-for"]?.split(",")[0]?.trim() || "127.0.0.1";

  const mockSocket = Object.assign(new PassThrough(), {
    remoteAddress: forwardedIp,
    encrypted: url.protocol === "https:",
  });

  const incoming = new IncomingMessage(mockSocket as never) as IncomingMessage & {
    originalUrl: string;
    ip: string;
  };
  incoming.method = req.method;
  incoming.url = pathAndQuery;
  incoming.originalUrl = pathAndQuery;
  incoming.headers = headersObj;
  incoming.ip = forwardedIp;

  return new Promise<Response>((resolve, reject) => {
    const res = createServerlessResponse(({ status, headers, body }) => {
      const responseBody =
        status === 204 || status === 304 ? null : new Uint8Array(body);
      resolve(
        new Response(responseBody, {
          status,
          headers,
        })
      );
    });

    res.on("error", reject);

    try {
      app(incoming, res);
      // Feed buffered body via IncomingMessage.push() on nextTick after Express body-parser hooks stream
      process.nextTick(() => {
        if (rawBody.length > 0) {
          incoming.push(rawBody);
        }
        incoming.push(null);
      });
    } catch (err) {
      reject(err);
    }
  });
}

export async function GET(req: NextRequest) {
  return handleProxy(req);
}

export async function POST(req: NextRequest) {
  return handleProxy(req);
}

export async function PUT(req: NextRequest) {
  return handleProxy(req);
}

export async function PATCH(req: NextRequest) {
  return handleProxy(req);
}

export async function DELETE(req: NextRequest) {
  return handleProxy(req);
}

export async function OPTIONS(req: NextRequest) {
  return handleProxy(req);
}
