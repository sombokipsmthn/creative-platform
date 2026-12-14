import { AwsClient } from "aws4fetch";
import { randomUUID } from "node:crypto";
import { reserveR2Operation, reserveR2Storage, releaseR2Storage } from "./r2-budget";
import { del, list, put } from "@vercel/blob";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export type StorageBody = Buffer;
export type StorageObject = { path: string; url: string; size: number; contentType: string };
export type RetrievedStorageObject = { body: Buffer; contentType: string };

export interface GalleryStorage {
  putObject(input: { path: string; body: Buffer | Uint8Array; contentType: string }): Promise<StorageObject>;
  deleteObject(pathOrUrl: string): Promise<void>;
  getObject(path: string): Promise<RetrievedStorageObject | null>;
}

function getProvider() {
  const configured = process.env.STORAGE_PROVIDER?.trim().toLowerCase();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") return "local";
  if (process.env.BLOB_READ_WRITE_TOKEN) return "vercel-blob";
  throw new Error("Gallery storage is not configured. Set STORAGE_PROVIDER=vercel-blob with BLOB_READ_WRITE_TOKEN, or set STORAGE_PROVIDER=r2 with bucket-scoped R2 credentials.");
}

function safeObjectPath(objectPath: string) {
  const normalized = objectPath.replaceAll("\\", "/");
  if (!normalized || normalized.startsWith("/") || normalized.includes("?") || normalized.includes("#") || /[\u0000-\u001f]/.test(normalized) || normalized.split("/").some((part) => !part || part === "." || part === "..")) {
    throw new Error("Invalid storage path.");
  }
  return normalized;
}

function pathFromPathOrUrl(pathOrUrl: string) {
  if (pathOrUrl.includes("?key=")) {
    return new URL(pathOrUrl, "http://localhost").searchParams.get("key") || "";
  }
  return pathOrUrl;
}

function localRoot() {
  return path.join(process.cwd(), ".local-storage");
}

function localObjectPath(objectPath: string) {
  const root = localRoot();
  const resolved = path.resolve(root, safeObjectPath(objectPath));
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) throw new Error("Invalid storage path.");
  return resolved;
}

class LocalStorage implements GalleryStorage {
  async putObject(input: { path: string; body: Buffer | Uint8Array; contentType: string }) {
    const objectPath = safeObjectPath(input.path);
    const filePath = localObjectPath(objectPath);
    await mkdir(path.dirname(filePath), { recursive: true });
    const body = Buffer.isBuffer(input.body) ? input.body : Buffer.from(input.body);
    await writeFile(filePath, body, { flag: "wx" }).catch(async (error: NodeJS.ErrnoException) => {
      if (error.code !== "EEXIST") throw error;
      await writeFile(filePath, body);
    });
    return { path: objectPath, url: `/api/public/galleries/media?key=${encodeURIComponent(objectPath)}`, size: body.byteLength, contentType: input.contentType };
  }

  async deleteObject(pathOrUrl: string) {
    const objectPath = pathFromPathOrUrl(pathOrUrl);
    try { await unlink(localObjectPath(objectPath)); } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  async getObject(objectPath: string) {
    const normalizedPath = pathFromPathOrUrl(objectPath);
    const filePath = localObjectPath(normalizedPath);
    try {
      const body = await readFile(filePath);
      const extension = path.extname(filePath).toLowerCase();
      const contentTypes: Record<string, string> = {
        ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
        ".heic": "image/heic", ".heif": "image/heif", ".mp4": "video/mp4", ".mov": "video/quicktime",
        ".avi": "video/x-msvideo", ".mkv": "video/x-matroska", ".webm": "video/webm", ".flv": "video/x-flv", ".wmv": "video/x-ms-wmv",
      };
      return { body, contentType: contentTypes[extension] || "application/octet-stream" };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }
}

export function isR2StorageReference(pathOrUrl: string) {
  return pathFromPathOrUrl(pathOrUrl).replaceAll("\\", "/").startsWith("r2/");
}

class VercelBlobStorage implements GalleryStorage {
  private async resolveUrl(pathOrUrl: string): Promise<string | null> {
    const normalizedPath = pathFromPathOrUrl(pathOrUrl);
    if (/^https?:\/\//i.test(normalizedPath)) return normalizedPath;

    const objectPath = safeObjectPath(normalizedPath);
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) throw new Error("Vercel Blob storage is not configured. Set BLOB_READ_WRITE_TOKEN.");

    // @vercel/blob head() requires a Blob URL, not the pathname stored in
    // gallery_photos. Resolve the pathname to its URL through Blob listing.
    const result = await list({ prefix: objectPath, limit: 1000, token });
    const blob = result.blobs.find((item) => item.pathname === objectPath);
    return blob?.url ?? null;
  }

  async putObject(input: { path: string; body: Buffer | Uint8Array; contentType: string }) {
    const body = Buffer.isBuffer(input.body) ? input.body : Buffer.from(input.body);
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) throw new Error("Vercel Blob storage is not configured.");
    const blob = await put(input.path, body, { access: "public", addRandomSuffix: false, contentType: input.contentType, token });
    const objectPath = safeObjectPath(blob.pathname);
    return { path: objectPath, url: `/api/public/galleries/media?key=${encodeURIComponent(objectPath)}`, size: body.byteLength, contentType: input.contentType };
  }

  async deleteObject(pathOrUrl: string): Promise<void> {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) throw new Error("Vercel Blob storage is not configured. Set BLOB_READ_WRITE_TOKEN.");
    const url = await this.resolveUrl(pathOrUrl);
    if (url) await del(url, { token });
  }

  async getObject(objectPath: string) {
    const url = await this.resolveUrl(objectPath);
    if (!url) return null;
    const response = await fetch(url, { cache: "no-store" });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Vercel Blob read failed (${response.status}).`);
    return { body: Buffer.from(await response.arrayBuffer()), contentType: response.headers.get("content-type") || "application/octet-stream" };
  }
}

class R2Storage implements GalleryStorage {
  private readonly client: AwsClient;
  private readonly endpoint: string;
  private readonly bucketId: string;

  constructor() {
    const { R2_ACCOUNT_ID: accountId, R2_BUCKET: bucket, R2_ACCESS_KEY_ID: accessKeyId, R2_SECRET_ACCESS_KEY: secretAccessKey } = process.env;
    const configuredEndpoint = process.env.R2_ENDPOINT?.trim();
    if (!accountId || !/^[a-f0-9]{32}$/.test(accountId) || !bucket || !/^[a-z0-9-]{3,63}$/.test(bucket) || !accessKeyId || !secretAccessKey) {
      throw new Error("Configure R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY for the private R2 bucket.");
    }
    this.bucketId = `${accountId}/${bucket}`;
    const endpointUrl = configuredEndpoint || `https://${accountId}.r2.cloudflarestorage.com`;
    let parsedEndpoint: URL;
    try {
      parsedEndpoint = new URL(endpointUrl);
    } catch {
      throw new Error("R2_ENDPOINT must be an HTTPS Cloudflare R2 endpoint URL.");
    }
    if (parsedEndpoint.protocol !== "https:" || parsedEndpoint.username || parsedEndpoint.password || !parsedEndpoint.hostname.endsWith(".r2.cloudflarestorage.com") || parsedEndpoint.pathname !== "/" || parsedEndpoint.search || parsedEndpoint.hash) {
      throw new Error("R2_ENDPOINT must be an HTTPS Cloudflare R2 endpoint URL without credentials, a path, query or fragment.");
    }
    this.endpoint = `${parsedEndpoint.origin}/${bucket}`;
    this.client = new AwsClient({ accessKeyId, secretAccessKey, region: "auto", service: "s3", retries: 0 });
  }

  private async request(method: "PUT" | "GET" | "DELETE", key: string, init?: RequestInit) {
    const encodedKey = key.split("/").map(encodeURIComponent).join("/");
    return this.client.fetch(`${this.endpoint}/${encodedKey}`, {
      ...init,
      method,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  }

  async putObject(input: { path: string; body: Buffer | Uint8Array; contentType: string }) {
    const objectPath = safeObjectPath(input.path);
    const directory = path.posix.dirname(objectPath);
    // Never reuse object keys. A late or retried delete cannot release a new upload's reservation.
    const key = `r2/${directory}/${randomUUID()}/${path.posix.basename(objectPath)}`;
    await reserveR2Operation(this.bucketId, "put");
    await reserveR2Storage(this.bucketId, key, input.body.byteLength);
    // Keep the reservation if the write outcome is unknown. R2 may have committed it.
    const response = await this.request("PUT", key, {
      headers: { "Content-Type": input.contentType, "x-amz-storage-class": "STANDARD" },
      body: input.body as BodyInit,
    });
    if (!response.ok) throw new Error(`R2 upload failed (${response.status}).`);
    return { path: key, url: `/api/public/galleries/media?key=${encodeURIComponent(key)}`, size: input.body.byteLength, contentType: input.contentType };
  }

  async deleteObject(objectPath: string) {
    const key = safeObjectPath(pathFromPathOrUrl(objectPath));
    const response = await this.request("DELETE", key);
    if (!response.ok) throw new Error(`R2 delete failed (${response.status}).`);
    await releaseR2Storage(this.bucketId, key);
  }

  async getObject(objectPath: string) {
    const key = safeObjectPath(pathFromPathOrUrl(objectPath));
    await reserveR2Operation(this.bucketId, "get");
    const response = await this.request("GET", key);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`R2 read failed (${response.status}).`);
    return { body: Buffer.from(await response.arrayBuffer()), contentType: response.headers.get("content-type") || "application/octet-stream" };
  }
}

export function getGalleryStorage(): GalleryStorage {
  const provider = getProvider();
  if (!["local", "r2", "vercel-blob"].includes(provider)) {
    throw new Error(`Unsupported storage provider: ${provider}`);
  }
  const legacy = provider === "local" || (provider === "r2" && process.env.NODE_ENV !== "production")
    ? new LocalStorage()
    : new VercelBlobStorage();
  const storageForPath = (objectPath: string) => isR2StorageReference(objectPath) ? new R2Storage() : legacy;
  return {
    putObject: async (input) => provider === "r2" ? new R2Storage().putObject(input) : legacy.putObject(input),
    getObject: async (objectPath) => storageForPath(objectPath).getObject(objectPath),
    deleteObject: async (objectPath) => storageForPath(objectPath).deleteObject(objectPath),
  };
}

export function getGalleryStorageProvider() { return getProvider(); }

export function isR2WriteEnabled() {
  return process.env.STORAGE_PROVIDER?.trim().toLowerCase() === "r2";
}
