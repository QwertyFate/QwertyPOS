import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getSetting, getSettings } from "./settings";

/**
 * Auth is PIN-only (there is no Supabase Auth in this app):
 *  - PINs are stored as scrypt hashes in the settings table.
 *  - A successful login sets an HMAC-signed, httpOnly session cookie:
 *    `ssp_admin` for the Admin panel (8h) and `ssp_staff` for the POS (12h,
 *    only checked while the optional POS PIN is switched on).
 *  - The **master PIN** (`MASTER_PIN` env var, digits only) is a break-glass
 *    key that opens both gates and can replace a forgotten Admin PIN. It is
 *    never stored in the database, so losing the Admin PIN, wiping the
 *    settings row or resetting the project can never lock the owner out.
 */

const ADMIN_COOKIE = "ssp_admin";
const STAFF_COOKIE = "ssp_staff";
const SESSION_HOURS = 8;
/** A staff shift on the till is longer than an admin session. */
const STAFF_SESSION_HOURS = 12;

const MAX_FAILS = 5;
const LOCK_MS = 15_000;

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (value) return value;
  // Local dev convenience: a fixed fallback lets `npm run dev` work without
  // .env.local. Production (Vercel) MUST set AUTH_SECRET — see README.
  if (process.env.NODE_ENV !== "production") return "dev-only-insecure-secret";
  throw new Error("Missing env var: AUTH_SECRET");
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(pin, salt, 32).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hash] = parts;
  try {
    const expected = Buffer.from(hash, "hex");
    const actual = crypto.scryptSync(pin, salt, 32);
    return (
      expected.length === actual.length &&
      crypto.timingSafeEqual(expected, actual)
    );
  } catch {
    return false;
  }
}

/**
 * Master PIN (env `MASTER_PIN`): digits only, at least 4. Unset/blank means
 * the master lock is switched off and the recovery screens stay hidden.
 */
function masterPin(): string | null {
  const digits = String(process.env.MASTER_PIN ?? "").replace(/\D/g, "");
  return digits.length >= 4 ? digits : null;
}

export function hasMasterPin(): boolean {
  return masterPin() !== null;
}

/** Constant-time check against the env master PIN (hash first: equal length). */
export function verifyMasterPin(pin: string): boolean {
  const expected = masterPin();
  if (!expected || !pin) return false;
  const a = crypto.createHash("sha256").update(pin).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

/** Domain-separated signature so an admin cookie can't pass as a staff one. */
function sign(scope: string, value: string): string {
  return crypto
    .createHmac("sha256", secret())
    .update(`${scope}:${value}`)
    .digest("hex");
}

type SessionScope = "admin" | "staff";

async function createSession(
  scope: SessionScope,
  cookieName: string,
  hours: number,
): Promise<void> {
  const exp = Date.now() + hours * 3600_000;
  const value = `${exp}.${sign(scope, String(exp))}`;
  const jar = await cookies();
  jar.set(cookieName, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: hours * 3600,
  });
}

async function destroySession(cookieName: string): Promise<void> {
  const jar = await cookies();
  jar.delete(cookieName);
}

async function hasSession(
  scope: SessionScope,
  cookieName: string,
): Promise<boolean> {
  try {
    const jar = await cookies();
    const raw = jar.get(cookieName)?.value;
    if (!raw) return false;
    const [expStr, sig] = raw.split(".");
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || Date.now() > exp) return false;
    return sig === sign(scope, expStr);
  } catch {
    return false;
  }
}

export async function createAdminSession(): Promise<void> {
  await createSession("admin", ADMIN_COOKIE, SESSION_HOURS);
}

export async function destroyAdminSession(): Promise<void> {
  await destroySession(ADMIN_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  return hasSession("admin", ADMIN_COOKIE);
}

/** Throws "UNAUTHORIZED" when the admin session is missing/expired. */
export async function requireAdmin(): Promise<void> {
  const ok = await isAdmin();
  if (!ok) throw new Error("UNAUTHORIZED");
}

export async function getAdminPinHash(): Promise<string | null> {
  return getSetting("admin_pin_hash");
}

export async function getStaffPinHash(): Promise<string | null> {
  return getSetting("staff_pin_hash");
}

/**
 * The POS only asks for a PIN when the switch is on AND a PIN has been saved.
 * That way an enabled-but-unset state (or a deleted setting) can never lock
 * the store out of its own till.
 */
export async function isStaffPinRequired(): Promise<boolean> {
  const settings = await getSettings();
  return (
    settings.staff_pin_enabled === "true" && Boolean(settings.staff_pin_hash)
  );
}

export async function isStaff(): Promise<boolean> {
  return hasSession("staff", STAFF_COOKIE);
}

/** Throws "UNAUTHORIZED_STAFF" when the POS PIN is on and not yet entered. */
export async function requireStaff(): Promise<void> {
  if (!(await isStaffPinRequired())) return;
  if (!(await isStaff())) throw new Error("UNAUTHORIZED_STAFF");
}

export async function createStaffSession(): Promise<void> {
  await createSession("staff", STAFF_COOKIE, STAFF_SESSION_HOURS);
}

export async function destroyStaffSession(): Promise<void> {
  await destroySession(STAFF_COOKIE);
}

/**
 * Simple in-memory login throttle (per server process).
 * Locks for 15s after 5 wrong PINs. Good enough for a single-store tablet.
 */
function makeThrottle() {
  const state = { fails: 0, lockedUntil: 0 };
  return {
    remainingMs: () => Math.max(0, state.lockedUntil - Date.now()),
    fail: () => {
      state.fails += 1;
      const count = state.fails;
      if (state.fails >= MAX_FAILS) {
        state.lockedUntil = Date.now() + LOCK_MS;
        state.fails = 0;
      }
      return count;
    },
    clear: () => {
      state.fails = 0;
      state.lockedUntil = 0;
    },
  };
}

const adminThrottle = makeThrottle();
const staffThrottle = makeThrottle();
/** Separate bucket: the master lock must stay usable during an admin lockout. */
const masterThrottle = makeThrottle();

export function getLoginLockRemainingMs(): number {
  return adminThrottle.remainingMs();
}

export function recordLoginFailure(): number {
  return adminThrottle.fail();
}

export function clearLoginFailures(): void {
  adminThrottle.clear();
}

export function getStaffLockRemainingMs(): number {
  return staffThrottle.remainingMs();
}

export function recordStaffFailure(): number {
  return staffThrottle.fail();
}

export function clearStaffFailures(): void {
  staffThrottle.clear();
}

export function getMasterLockRemainingMs(): number {
  return masterThrottle.remainingMs();
}

export function recordMasterFailure(): number {
  return masterThrottle.fail();
}

export function clearMasterFailures(): void {
  masterThrottle.clear();
}
