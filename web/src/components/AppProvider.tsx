"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { DICTS, isLang, type Dict, type Lang } from "@/lib/i18n";
import { supabaseBrowser } from "@/lib/supabase/client";

export type Profile = { id: string; full_name: string | null; phone: string | null; age: number | null; preferred_language: Lang; role: "user" | "admin"; avatar_url: string | null; email_reports: boolean };

type Ctx = {
  lang: Lang;
  t: Dict;
  setLang: (l: Lang) => void;
  user: User | null;
  profile: Profile | null;
  ready: boolean;
  refreshProfile: () => Promise<void>;
};

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ initialLang, children }: { initialLang: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const supabase = supabaseBrowser();

  const loadProfile = useCallback(async (u: User | null) => {
    if (!u) return setProfile(null);
    const { data } = await supabase.from("profiles").select("id, full_name, phone, age, preferred_language, role, avatar_url, email_reports").eq("id", u.id).maybeSingle();
    setProfile((data as Profile) ?? null);
  }, [supabase]);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      setUser(data.user);
      await loadProfile(data.user);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
      loadProfile(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, [supabase, loadProfile]);

  const setLang = useCallback((l: Lang) => {
    if (!isLang(l)) return;
    setLangState(l);
    document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = l;
    if (user) supabase.from("profiles").update({ preferred_language: l }).eq("id", user.id).then(() => {});
  }, [user, supabase]);

  const value = useMemo<Ctx>(() => ({
    lang, t: DICTS[lang], setLang, user, profile, ready, refreshProfile: () => loadProfile(user),
  }), [lang, setLang, user, profile, ready, loadProfile]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const v = useContext(AppCtx);
  if (!v) throw new Error("useApp outside provider");
  return v;
}
