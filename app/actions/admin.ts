"use server";

import { revalidatePath } from "next/cache";
import { getLabels } from "@/lib/i18n";
import { isLang } from "@/lib/labels";
import { logAudit } from "@/lib/audit";
import {
  getAdminPinHash,
  getStaffPinHash,
  getLoginLockRemainingMs,
  getStaffLockRemainingMs,
  getMasterLockRemainingMs,
  hasMasterPin,
  hashPin,
  verifyPin,
  verifyMasterPin,
  createAdminSession,
  destroyAdminSession,
  createStaffSession,
  destroyStaffSession,
  requireAdmin,
  recordLoginFailure,
  recordStaffFailure,
  recordMasterFailure,
  clearLoginFailures,
  clearStaffFailures,
  clearMasterFailures,
} from "@/lib/auth";
import { getSetting, setSetting } from "@/lib/settings";
import { mapActionError, normalizePin } from "@/lib/action-helpers";
import type { ActionResult } from "@/lib/types";

export async function adminLogin(pin: string): Promise<ActionResult> {
  try {
    const L = await getLabels();
    if (getLoginLockRemainingMs() > 0) {
      return { ok: false, error: "LOCKED", message: L.errTooManyAttempts };
    }

    const clean = normalizePin(pin);
    const stored = await getAdminPinHash();
    if (!stored) {
      return { ok: false, error: "NO_PIN", message: L.errPinWrong };
    }

    if (!verifyPin(clean, stored)) {
      const fails = recordLoginFailure();
      await logAudit({
        actor: "Admin",
        action: "admin.login_failed",
        summary: `Sayop nga PIN (try #${fails})`,
        details: { attempts: fails },
      });
      if (getLoginLockRemainingMs() > 0) {
        return { ok: false, error: "LOCKED", message: L.errTooManyAttempts };
      }
      return { ok: false, error: "WRONG_PIN", message: L.errPinWrong };
    }

    clearLoginFailures();
    await createAdminSession();
    await logAudit({
      actor: "Admin",
      action: "admin.login",
      summary: "Misulod ang Admin",
    });
    return { ok: true };
  } catch (e) {
    return mapActionError("adminLogin", e);
  }
}

export async function adminLogout(): Promise<ActionResult> {
  try {
    await destroyAdminSession();
    return { ok: true };
  } catch (e) {
    return mapActionError("adminLogout", e);
  }
}

/**
 * Master lock (env `MASTER_PIN`): opens both the Admin panel and the POS, and
 * — when `newPin` is given — replaces a forgotten Admin PIN in the same step.
 * It is the only way back in when the Admin PIN is lost, so it runs on its own
 * 5-tries → 15s throttle and is never blocked by an admin lockout.
 */
export async function masterLogin(input: {
  masterPin: string;
  newPin?: string;
  confirmPin?: string;
}): Promise<ActionResult> {
  try {
    const L = await getLabels();
    if (!hasMasterPin()) {
      return {
        ok: false,
        error: "MASTER_DISABLED",
        message: L.errMasterDisabled,
      };
    }
    if (getMasterLockRemainingMs() > 0) {
      return { ok: false, error: "LOCKED", message: L.errTooManyAttempts };
    }

    const master = normalizePin(input?.masterPin);
    if (!verifyMasterPin(master)) {
      const fails = recordMasterFailure();
      await logAudit({
        actor: "Admin",
        action: "admin.login_master_failed",
        summary: `Sayop nga Master PIN (try #${fails})`,
        details: { attempts: fails },
      });
      if (getMasterLockRemainingMs() > 0) {
        return { ok: false, error: "LOCKED", message: L.errTooManyAttempts };
      }
      return { ok: false, error: "WRONG_PIN", message: L.errPinWrong };
    }

    // Optional: a new Admin PIN (replaces a forgotten one).
    const nw = normalizePin(input?.newPin);
    const cf = normalizePin(input?.confirmPin);
    let resetPin = false;
    if (nw || cf) {
      if (nw.length < 4 || nw.length > 8) {
        return { ok: false, error: "PIN_LENGTH", message: L.errPinLength };
      }
      if (nw !== cf) {
        return { ok: false, error: "PIN_MISMATCH", message: L.errPinMatch };
      }
      await setSetting("admin_pin_hash", hashPin(nw));
      await setSetting("admin_pin_is_default", "false");
      await logAudit({
        actor: "Admin",
        action: "pin.reset",
        entity: "settings",
        entity_id: "admin_pin",
        summary: "Gi-reset ang PIN sa Admin (Master PIN)",
      });
      resetPin = true;
    }

    clearMasterFailures();
    clearLoginFailures();
    // "Opens everything": the Admin panel and the POS gate together.
    await createAdminSession();
    await createStaffSession();
    await logAudit({
      actor: "Admin",
      action: "admin.login_master",
      summary: resetPin
        ? "Misulod gamit ang Master PIN (nailisan ang PIN sa Admin)"
        : "Misulod gamit ang Master PIN",
      details: resetPin ? { admin_pin_reset: true } : undefined,
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return mapActionError("masterLogin", e);
  }
}

/**
 * Unlocks the staff POS when the optional POS PIN is switched on
 * (Admin → Setting → PIN sa POS). Sets the `ssp_staff` cookie (12h).
 */
export async function staffLogin(pin: string): Promise<ActionResult> {
  try {
    const L = await getLabels();
    if (getStaffLockRemainingMs() > 0) {
      return { ok: false, error: "LOCKED", message: L.errTooManyAttempts };
    }

    const clean = normalizePin(pin);
    const stored = await getStaffPinHash();
    if (!stored) {
      return { ok: false, error: "NO_PIN", message: L.errStaffPinMissing };
    }

    if (!verifyPin(clean, stored)) {
      const fails = recordStaffFailure();
      await logAudit({
        actor: "Staff",
        action: "staff.login_failed",
        summary: `Sayop nga PIN sa POS (try #${fails})`,
        details: { attempts: fails },
      });
      if (getStaffLockRemainingMs() > 0) {
        return { ok: false, error: "LOCKED", message: L.errTooManyAttempts };
      }
      return { ok: false, error: "WRONG_PIN", message: L.errPinWrong };
    }

    clearStaffFailures();
    await createStaffSession();
    await logAudit({
      actor: "Staff",
      action: "staff.login",
      summary: "Misulod ang Staff sa POS",
    });
    return { ok: true };
  } catch (e) {
    return mapActionError("staffLogin", e);
  }
}

/** Locks the POS again (clears the staff session cookie). */
export async function staffLogout(): Promise<ActionResult> {
  try {
    await destroyStaffSession();
    return { ok: true };
  } catch (e) {
    return mapActionError("staffLogout", e);
  }
}

export async function changePin(input: {
  currentPin: string;
  newPin: string;
  confirmPin: string;
}): Promise<ActionResult> {
  try {
    await requireAdmin();
    const L = await getLabels();
    const cur = normalizePin(input?.currentPin);
    const nw = normalizePin(input?.newPin);
    const cf = normalizePin(input?.confirmPin);

    if (nw.length < 4 || nw.length > 8) {
      return { ok: false, error: "PIN_LENGTH", message: L.errPinLength };
    }
    if (nw !== cf) {
      return { ok: false, error: "PIN_MISMATCH", message: L.errPinMatch };
    }

    const stored = await getAdminPinHash();
    if (!stored || !verifyPin(cur, stored)) {
      return { ok: false, error: "WRONG_PIN", message: L.errPinWrong };
    }

    await setSetting("admin_pin_hash", hashPin(nw));
    await setSetting("admin_pin_is_default", "false");
    await logAudit({
      actor: "Admin",
      action: "pin.changed",
      entity: "settings",
      summary: "Usab PIN sa Admin",
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return mapActionError("changePin", e);
  }
}

/**
 * Sets (or replaces) the POS PIN and switches the gate on. The admin session
 * is the authorization here — only an unlocked Admin can reach Setting.
 */
export async function saveStaffPin(input: {
  newPin: string;
  confirmPin: string;
}): Promise<ActionResult> {
  try {
    await requireAdmin();
    const L = await getLabels();
    const nw = normalizePin(input?.newPin);
    const cf = normalizePin(input?.confirmPin);

    if (nw.length < 4 || nw.length > 8) {
      return { ok: false, error: "PIN_LENGTH", message: L.errPinLength };
    }
    if (nw !== cf) {
      return { ok: false, error: "PIN_MISMATCH", message: L.errPinMatch };
    }

    await setSetting("staff_pin_hash", hashPin(nw));
    await setSetting("staff_pin_enabled", "true");
    await logAudit({
      actor: "Admin",
      action: "pin.staff_changed",
      entity: "settings",
      entity_id: "staff_pin",
      summary: "Usab PIN sa POS (naka-on)",
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return mapActionError("saveStaffPin", e);
  }
}

/** Turns the POS PIN requirement on or off without discarding the PIN. */
export async function setStaffPinEnabled(
  enabled: boolean,
): Promise<ActionResult> {
  try {
    await requireAdmin();
    const L = await getLabels();
    const on = Boolean(enabled);

    if (on && !(await getStaffPinHash())) {
      return {
        ok: false,
        error: "STAFF_PIN_MISSING",
        message: L.errStaffPinMissing,
      };
    }

    const old = (await getSetting("staff_pin_enabled")) === "true";
    if (old === on) return { ok: true };

    await setSetting("staff_pin_enabled", on ? "true" : "false");
    await logAudit({
      actor: "Admin",
      action: "setting.updated",
      entity: "settings",
      entity_id: "staff_pin_enabled",
      summary: `Usab PIN sa POS: ${on ? "naka-on" : "naka-off"}`,
      details: {
        key: "staff_pin_enabled",
        old: old ? "true" : "false",
        new: on ? "true" : "false",
      },
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return mapActionError("setStaffPinEnabled", e);
  }
}

/** Switches the UI language (Cebuano / English) for the whole app. */
export async function updateLanguage(lang: string): Promise<ActionResult> {
  try {
    await requireAdmin();
    const L = await getLabels();
    if (!isLang(lang)) {
      return { ok: false, error: "BAD_LANGUAGE", message: L.errGeneric };
    }

    const old = (await getSetting("language")) ?? "ceb";
    if (old === lang) return { ok: true };

    await setSetting("language", lang);
    await logAudit({
      actor: "Admin",
      action: "setting.updated",
      entity: "settings",
      entity_id: "language",
      summary: `Usab pinulongan: ${old} → ${lang}`,
      details: { key: "language", old, new: lang },
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return mapActionError("updateLanguage", e);
  }
}

export async function updateStoreName(name: string): Promise<ActionResult> {
  try {
    await requireAdmin();
    const L = await getLabels();
    const clean = String(name ?? "").trim();
    if (!clean || clean.length > 60) {
      return { ok: false, error: "NAME_REQUIRED", message: L.errStoreName };
    }

    const old = (await getSetting("store_name")) ?? "";
    if (old === clean) return { ok: true };

    await setSetting("store_name", clean);
    await logAudit({
      actor: "Admin",
      action: "setting.updated",
      entity: "settings",
      entity_id: "store_name",
      summary: `Usab ngalan sa tindahan: ${old} → ${clean}`,
      details: { key: "store_name", old, new: clean },
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    return mapActionError("updateStoreName", e);
  }
}
