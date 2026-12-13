import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Lido antes de criar o cliente, que apaga o "#..." da URL ao processar o link do e-mail.
const parametrosDoLink = new URLSearchParams(typeof window === "undefined" ? "" : window.location.hash.replace(/^#/, ""));

/** A pessoa chegou pelo link de "esqueci a chave" do e-mail. */
export const abriuLinkDeRecuperacao = parametrosDoLink.get("type") === "recovery";

/** O link do e-mail veio com erro (expirado, já usado...). */
export const linkDoEmailFalhou = parametrosDoLink.has("error") || parametrosDoLink.has("error_code");

export const supabase = createClient(supabaseUrl, supabaseKey);