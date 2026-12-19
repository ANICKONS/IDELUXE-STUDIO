import "server-only";
import { createHash, createHmac } from "node:crypto";
import { serverEnv } from "@/config/env.server";

/*
 * Files in an S3-compatible object storage (Yandex Object Storage, Selectel, Cloudflare R2, MinIO…),
 * handed out as presigned links that expire in minutes: a link copied from the browser soon stops
 * working. A download link written as `s3://<bucket>/<key>` goes out through storageLink(); any
 * other https link goes out as it is (app/api/resources/download). The signature is AWS
 * Signature V4 in the query string (docs.aws.amazon.com → «Authenticating Requests: Using Query
 * Parameters»), path-style addresses: <STORAGE_ENDPOINT>/<bucket>/<key>.
 */

/** How long a handed-out link works. */
const LINK_TTL_S = 15 * 60;

export const storageEnabled = () => Boolean(serverEnv.storageEndpoint && serverEnv.storageAccessKey && serverEnv.storageSecretKey);

/** `s3://bucket/path/to/file.zip` → its bucket and key; null for anything else. */
export function parseStorageLink(link: string): { bucket: string; key: string } | null {
  const m = /^s3:\/\/([a-z0-9][a-z0-9.-]{1,61}[a-z0-9])\/([^?#]+)$/i.exec(link.trim());
  return m ? { bucket: m[1], key: m[2] } : null;
}

/** RFC 3986, as Signature V4 wants it. */
const encode = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const encodePath = (path: string) => path.split("/").map(encode).join("/");

const hmac = (key: Buffer | string, data: string) => createHmac("sha256", key).update(data).digest();
const sha256 = (data: string) => createHash("sha256").update(data).digest("hex");

/**
 * A presigned GET link. Pure (every input given): with AWS's own example (examplebucket/test.txt,
 * AKIAIOSFODNN7EXAMPLE, 2013-05-24, 86400 s) it gives AWS's signature aeeed9bb…f604d404.
 */
function presignUrl({
  host,
  path,
  region,
  accessKey,
  secretKey,
  expires,
  now,
  protocol = "https:",
  query = {},
}: {
  host: string;
  /** Starts with "/", not encoded. */
  path: string;
  region: string;
  accessKey: string;
  secretKey: string;
  expires: number;
  now: Date;
  protocol?: string;
  /** Extra signed parameters (response-content-disposition…). */
  query?: Record<string, string>;
}): string {
  const amzDate = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${region}/s3/aws4_request`;
  const params: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${accessKey}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expires),
    "X-Amz-SignedHeaders": "host",
    ...query,
  };
  const canonicalQuery = Object.keys(params)
    .sort()
    .map((k) => `${encode(k)}=${encode(params[k])}`)
    .join("&");
  const canonicalPath = encodePath(path);
  const canonicalRequest = ["GET", canonicalPath, canonicalQuery, `host:${host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${secretKey}`, day), region), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");
  return `${protocol}//${host}${canonicalPath}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/** A link to hand out for `s3://bucket/key`: presigned for 15 minutes, the file keeping its name. Null when storage isn't set up or it isn't such a link. */
export function storageLink(link: string): string | null {
  const ref = parseStorageLink(link);
  if (!ref || !storageEnabled()) return null;
  const endpoint = new URL(serverEnv.storageEndpoint);
  const fileName = ref.key.split("/").pop() ?? "file";
  return presignUrl({
    host: endpoint.host,
    protocol: endpoint.protocol,
    path: `${endpoint.pathname.replace(/\/+$/, "")}/${ref.bucket}/${ref.key}`,
    region: serverEnv.storageRegion || "us-east-1",
    accessKey: serverEnv.storageAccessKey,
    secretKey: serverEnv.storageSecretKey,
    expires: LINK_TTL_S,
    now: new Date(),
    query: { "response-content-disposition": `attachment; filename*=UTF-8''${encode(fileName)}` },
  });
}
