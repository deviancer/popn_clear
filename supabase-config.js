window.POPN_SUPABASE = {
  url: "https://ddstapohzedxtjkwuqdk.supabase.co",
  key: "sb_publishable_QeVYpd4USriO6rCTnflV8w_H6Mpb_nb",
};

// Keep the original Supabase project, storage key and browser session.
if (window.supabase?.createClient) {
  const { url, key } = window.POPN_SUPABASE;
  const client = window.supabase.createClient(url, key);
  window.POPN_API = { createClient: () => client };
}
