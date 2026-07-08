import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { getSupabase } from "./src/lib/supabase";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// In-memory database (starts empty)
let fallbackMembers: any[] = [];
let fallbackPayouts: any[] = [];

// Config check (checks if Supabase connection is valid)
app.get("/api/config", async (req, res) => {
  const supabase = getSupabase();
  if (!supabase) {
    return res.json({ dbConnected: false, reason: "Supabase client not initialized" });
  }
  try {
    const { error } = await supabase.from("Member").select("id").limit(1);
    if (error) {
      return res.json({ dbConnected: false, reason: error.message });
    }
    return res.json({ dbConnected: true });
  } catch (err: any) {
    return res.json({ dbConnected: false, reason: err.message });
  }
});

// GET all members
app.get("/api/members", async (req, res) => {
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("Member")
        .select("*")
        .order("createdAt", { ascending: false });
      if (!error && data) {
        return res.json(data);
      }
      console.error("Supabase error fetching members:", error);
    } catch (e) {
      console.error("Exception fetching members from Supabase:", e);
    }
  }
  return res.json(fallbackMembers);
});

// POST a new member
app.post("/api/members", async (req, res) => {
  const { name, phone, promoCode, status, referredBy, role } = req.body;
  const inputPromo = (referredBy || "").trim().toUpperCase();
  const cleanNewPromo = (promoCode || "").toUpperCase().replace(/[^A-Z0-9_]/g, "");

  const supabase = getSupabase();
  if (supabase) {
    try {
      // 1. Check if database is empty to allow bootstrap code
      const { count, error: countErr } = await supabase
        .from("Member")
        .select("id", { count: "exact", head: true });
      
      const isDbEmpty = !countErr && count === 0;
      const isBootstrapCode = inputPromo === "FOUNDER" || inputPromo === "INSAIGHT" || inputPromo === "RIZQO_INS";

      let finalReferredBy = "-";

      if (!inputPromo) {
        return res.status(400).json({ error: "Pendaftaran akun baru WAJIB menggunakan kode promo / referral!" });
      }

      // 2. Check if the referredBy promo code exists
      const { data: referrerData, error: refErr } = await supabase
        .from("Member")
        .select("name")
        .ilike("promoCode", inputPromo)
        .maybeSingle();

      if (refErr) {
        console.error("Supabase error checking referrer:", refErr);
      }

      if (!referrerData) {
        if (isDbEmpty && isBootstrapCode) {
          finalReferredBy = "SYSTEM";
        } else {
          return res.status(400).json({ error: "Kode promo tidak terdaftar!" });
        }
      } else {
        finalReferredBy = referrerData.name;
      }

      // 3. Check if the code has been used
      const { data: existingPromo, error: promoErr } = await supabase
        .from("Member")
        .select("id")
        .eq("promoCode", cleanNewPromo)
        .maybeSingle();

      if (existingPromo) {
        return res.status(400).json({ error: "Kode promo sudah digunakan oleh member lain!" });
      }

      const newMemberObj = {
        id: "m-" + Date.now(),
        name,
        phone,
        promoCode: cleanNewPromo,
        joinedAt: new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
        status: status || "Pending",
        referredBy: finalReferredBy,
        role: role || "member"
      };

      const { data, error } = await supabase
        .from("Member")
        .insert([newMemberObj])
        .select()
        .single();

      if (!error && data) {
        return res.json(data);
      }
      console.error("Supabase error inserting member:", error);
      return res.status(500).json({ error: error?.message || "Gagal menyimpan ke Supabase" });
    } catch (e: any) {
      console.error("Exception inserting member:", e);
      return res.status(500).json({ error: e.message });
    }
  }

  // Fallback in-memory database
  try {
    const isDbEmpty = fallbackMembers.length === 0;
    const isBootstrapCode = inputPromo === "FOUNDER" || inputPromo === "INSAIGHT" || inputPromo === "RIZQO_INS";

    let finalReferredBy = "-";

    if (!inputPromo) {
      return res.status(400).json({ error: "Pendaftaran akun baru WAJIB menggunakan kode promo / referral!" });
    }

    const referrer = fallbackMembers.find(m => m.promoCode.toUpperCase() === inputPromo);

    if (!referrer) {
      if (isDbEmpty && isBootstrapCode) {
        finalReferredBy = "SYSTEM";
      } else {
        return res.status(400).json({ error: "Kode promo tidak terdaftar!" });
      }
    } else {
      finalReferredBy = referrer.name;
    }

    const exists = fallbackMembers.some(m => m.promoCode === cleanNewPromo);
    if (exists) {
      return res.status(400).json({ error: "Kode promo sudah digunakan oleh member lain!" });
    }

    const newMemberObj = {
      id: "m-" + Date.now(),
      name,
      phone,
      promoCode: cleanNewPromo,
      joinedAt: new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
      status: status || "Pending",
      referredBy: finalReferredBy,
      role: role || "member"
    };

    fallbackMembers.unshift(newMemberObj);
    return res.json(newMemberObj);
  } catch (error: any) {
    console.error("Error saving member:", error);
    return res.status(500).json({ error: error.message || "Gagal menyimpan member" });
  }
});

// PUT verify member status
app.put("/api/members/:id/verify", async (req, res) => {
  const { id } = req.params;
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("Member")
        .update({ status: "Aktif" })
        .eq("id", id)
        .select()
        .single();
      if (!error && data) {
        return res.json(data);
      }
      console.error("Supabase error verifying member:", error);
    } catch (e) {
      console.error("Exception verifying member on Supabase:", e);
    }
  }

  try {
    const index = fallbackMembers.findIndex(m => m.id === id);
    if (index !== -1) {
      fallbackMembers[index].status = "Aktif";
      return res.json(fallbackMembers[index]);
    }
    return res.status(404).json({ error: "Member tidak ditemukan" });
  } catch (error: any) {
    console.error("Error verifying member:", error);
    return res.status(500).json({ error: error.message });
  }
});

// GET all payouts
app.get("/api/payouts", async (req, res) => {
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("Payout")
        .select("*")
        .order("createdAt", { ascending: false });
      if (!error && data) {
        return res.json(data);
      }
      console.error("Supabase error fetching payouts:", error);
    } catch (e) {
      console.error("Exception fetching payouts from Supabase:", e);
    }
  }
  return res.json(fallbackPayouts);
});

// POST a new payout
app.post("/api/payouts", async (req, res) => {
  const { memberName, refCode, amount, walletType, walletNumber, walletOwner, referredMemberId } = req.body;
  const newPayoutObj = {
    id: "p-" + Date.now(),
    memberName,
    refCode,
    amount: Number(amount),
    walletType,
    walletNumber,
    walletOwner,
    requestedAt: new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
    status: "Menunggu",
    referredMemberId: referredMemberId || ""
  };

  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("Payout")
        .insert([newPayoutObj])
        .select()
        .single();
      if (!error && data) {
        return res.json(data);
      }
      console.error("Supabase error inserting payout:", error);
    } catch (e) {
      console.error("Exception inserting payout on Supabase:", e);
    }
  }

  try {
    fallbackPayouts.unshift(newPayoutObj);
    return res.json(newPayoutObj);
  } catch (error: any) {
    console.error("Error saving payout:", error);
    return res.status(500).json({ error: error.message });
  }
});

// PUT update payout status (Cair/Selesai or Ditolak)
app.put("/api/payouts/:id", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("Payout")
        .update({ status })
        .eq("id", id)
        .select()
        .single();
      if (!error && data) {
        return res.json(data);
      }
      console.error("Supabase error updating payout status:", error);
    } catch (e) {
      console.error("Exception updating payout status on Supabase:", e);
    }
  }

  try {
    const index = fallbackPayouts.findIndex(p => p.id === id);
    if (index !== -1) {
      fallbackPayouts[index].status = status;
      return res.json(fallbackPayouts[index]);
    }
    return res.status(404).json({ error: "Payout tidak ditemukan" });
  } catch (error: any) {
    console.error("Error updating payout:", error);
    return res.status(500).json({ error: error.message });
  }
});

export default app;

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}
