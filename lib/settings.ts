import { getDb } from "./db";

export type SettingsMap = Record<string, string>;

export async function getSettings(): Promise<SettingsMap> {
  const supabase = await getDb();
  const { data, error } = await supabase.from("settings").select("key, value");
  if (error) throw new Error(error.message);
  const map: SettingsMap = {};
  for (const row of (data ?? []) as { key: string; value: string }[]) {
    map[row.key] = row.value;
  }
  return map;
}

export async function getSetting(key: string): Promise<string | null> {
  const supabase = await getDb();
  const { data, error } = await supabase
    .from("settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as { value: string } | null)?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const supabase = await getDb();
  const { error } = await supabase
    .from("settings")
    .upsert({ key, value }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}
