import { hasMasterPin, isAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getLabels } from "@/lib/i18n";
import { DEFAULT_LANG, isLang } from "@/lib/labels";
import PinGate from "../pin-gate";
import SettingsClient from "./settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const admin = await isAdmin();
  if (!admin) return <PinGate masterEnabled={hasMasterPin()} />;

  const [settings, L] = await Promise.all([getSettings(), getLabels()]);
  const storeName = settings.store_name ?? L.storeDefault;
  const staffPinIsSet = Boolean(settings.staff_pin_hash);
  // An enabled switch with no saved PIN is treated as off (same rule as the POS).
  const staffPinEnabled =
    settings.staff_pin_enabled === "true" && staffPinIsSet;
  const lang = isLang(settings.language) ? settings.language : DEFAULT_LANG;

  return (
    <SettingsClient
      storeName={storeName}
      lang={lang}
      staffPinEnabled={staffPinEnabled}
      staffPinIsSet={staffPinIsSet}
      masterEnabled={hasMasterPin()}
    />
  );
}
