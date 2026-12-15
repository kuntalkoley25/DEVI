import jwt, { JwtHeader } from "jsonwebtoken";
import { config } from "../config";

const FIREBASE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

export interface VerifiedFirebaseUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
  phoneNumber: string | null;
  signInProvider: string;
}

interface CertCacheEntry {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCacheEntry | null = null;

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 3600;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3600;
}

async function getFirebasePublicCerts(
  forceRefresh = false
): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }

  const res = await fetch(FIREBASE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${res.status}).`);
  }

  const certs = (await res.json()) as Record<string, string>;
  const maxAge = parseMaxAgeSeconds(res.headers.get("cache-control"));
  certCache = {
    certs,
    expiresAt: now + maxAge * 1000,
  };
  return certs;
}

function getActiveProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID ||
    config.firebaseProjectId ||
    "devi-jewellery-auth"
  );
}

/**
 * Cryptographically verifies a Firebase Auth ID token (RS256) against Google's
 * rotating public X.509 certificates, enforcing Firebase's required issuer,
 * audience, subject, and timestamp claims. Compatible with Node.js and Cloudflare Workers.
 */
export async function verifyFirebaseIdToken(
  idToken: string
): Promise<VerifiedFirebaseUser> {
  const trimmed = idToken.trim();
  if (!trimmed) {
    throw new Error("Missing Firebase ID token.");
  }

  const decodedComplete = jwt.decode(trimmed, { complete: true });
  if (!decodedComplete || typeof decodedComplete === "string") {
    throw new Error("Malformed Firebase ID token.");
  }

  const header = decodedComplete.header as JwtHeader;
  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Invalid Firebase token header.");
  }

  let certs = await getFirebasePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getFirebasePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error("Unable to find signing certificate for Firebase token.");
  }

  const projectId = getActiveProjectId();
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  const payload = jwt.verify(trimmed, certPem, {
    algorithms: ["RS256"],
    audience: projectId,
    issuer: expectedIssuer,
    clockTolerance: 60,
  }) as jwt.JwtPayload & {
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
    phone_number?: string;
    auth_time?: number;
    firebase?: {
      sign_in_provider?: string;
    };
  };

  if (
    typeof payload.sub !== "string" ||
    !payload.sub ||
    payload.sub.length > 128
  ) {
    throw new Error("Invalid Firebase subject claim.");
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (
    typeof payload.auth_time === "number" &&
    payload.auth_time > nowSeconds + 300
  ) {
    throw new Error("Invalid Firebase authentication timestamp.");
  }

  return {
    uid: payload.sub,
    email:
      typeof payload.email === "string" && payload.email.trim()
        ? payload.email.trim().toLowerCase()
        : null,
    emailVerified: Boolean(payload.email_verified),
    name:
      typeof payload.name === "string" && payload.name.trim()
        ? payload.name.trim()
        : null,
    picture:
      typeof payload.picture === "string" && payload.picture.trim()
        ? payload.picture.trim()
        : null,
    phoneNumber:
      typeof payload.phone_number === "string" && payload.phone_number.trim()
        ? payload.phone_number.trim()
        : null,
    signInProvider: payload.firebase?.sign_in_provider || "password",
  };
}
