-- v24b: profiles.interests arī privāta (drosibas-audits, Nakts 3 cikls 3). TIKAI Supabase.
-- Palaid pēc v24. Atkārtota palaišana ir droša. Citu intereses kods nelasa, savas dod rpc_me.
-- Punkts 9b (intereses kā birkas profilā) tās atvērs kopā ar privātuma iestatījumu.

revoke select (interests) on profiles from authenticated;
