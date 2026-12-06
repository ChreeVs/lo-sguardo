/* ==========================================================================
   LO SGUARDO — Collegamento alla classifica online (Supabase)
   Incolla qui i due valori da Supabase > Project Settings > API:
   - url: "Project URL"           (es. https://abcdefgh.supabase.co)
   - key: chiave pubblica "anon"   (pensata per stare nel browser: le regole
          di sicurezza del database permettono solo di leggere e aggiungere)
   Se restano vuoti, il gioco usa una classifica locale nel browser.
   ========================================================================== */
window.SGUARDO_CLASSIFICA = {
  url: '',
  key: ''
};
