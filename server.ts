import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { supabase, testSupabaseConnection } from "./src/lib/supabase";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// In-memory database (starts empty, used if Supabase connection fails or tables are not created)
let fallbackMembers: any[] = [];
let fallbackPayouts: any[] = [];

// Helper function to log Supabase errors gracefully
function logSupabaseError(context: string, error: any) {
  if (error && (error.code === "42P01" || error.message?.includes("does not exist"))) {
    console.info(`[Supabase Info] Tabel untuk '${context}' belum dibuat di dashboard Supabase Anda. Aplikasi berjalan aman menggunakan Local Fallback.`);
  } else {
    console.warn(`[Supabase Warning] ${context} error:`, error?.message || error);
  }
}

// Config check (checks real Supabase connection and tables existence)
app.get("/api/config", async (req, res) => {
  const status = await testSupabaseConnection();
  res.json({
    dbConnected: status.connected,
    tablesCreated: status.tablesCreated,
    error: status.error
  });
});

// GET all members
app.get("/api/members", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("members")
      .select("*")
      .order("createdAt", { ascending: false });

    if (error) {
      logSupabaseError("members select", error);
      return res.json(fallbackMembers);
    }
    return res.json(data || []);
  } catch (err) {
    console.error("Error fetching members:", err);
    return res.json(fallbackMembers);
  }
});

// POST a new member
app.post("/api/members", async (req, res) => {
  const { name, phone, promoCode, status, referredBy } = req.body;
  const inputPromo = (referredBy || "").trim().toUpperCase();

  try {
    // Determine active members list
    let activeMembers = fallbackMembers;
    let useSupabase = true;

    const { data: dbMembers, error: fetchErr } = await supabase
      .from("members")
      .select("*");

    if (fetchErr) {
      logSupabaseError("members fetch", fetchErr);
      useSupabase = false;
    } else {
      activeMembers = dbMembers || [];
    }

    const isDbEmpty = activeMembers.length === 0;
    const isBootstrapCode = inputPromo === "FOUNDER" || inputPromo === "INSAIGHT" || inputPromo === "RIZQO_INS";

    let finalReferredBy = "-";

    if (!inputPromo) {
      return res.status(400).json({ error: "Pendaftaran akun baru WAJIB menggunakan kode promo / referral!" });
    }

    const referrer = activeMembers.find(m => m.promoCode.toUpperCase() === inputPromo);

    if (!referrer) {
      if (isDbEmpty && isBootstrapCode) {
        finalReferredBy = "SYSTEM";
      } else {
        return res.status(400).json({ error: "Kode promo tidak terdaftar!" });
      }
    } else {
      finalReferredBy = referrer.name;
    }

    const cleanNewPromo = promoCode.toUpperCase().replace(/[^A-Z0-9_]/g, "");
    const exists = activeMembers.some(m => m.promoCode === cleanNewPromo);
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
      referredBy: finalReferredBy
    };

    if (useSupabase) {
      const { data: insertedData, error: insertErr } = await supabase
        .from("members")
        .insert([newMemberObj])
        .select()
        .single();

      if (insertErr) {
        console.error("Supabase insert member error:", insertErr);
        return res.status(500).json({ error: "Gagal menyimpan member ke Supabase: " + insertErr.message });
      }
      return res.json(insertedData);
    } else {
      fallbackMembers.unshift(newMemberObj);
      return res.json(newMemberObj);
    }
  } catch (error: any) {
    console.error("Error saving member:", error);
    return res.status(500).json({ error: error.message || "Gagal menyimpan member" });
  }
});

// PUT verify member status
app.put("/api/members/:id/verify", async (req, res) => {
  const { id } = req.params;
  try {
    const { data, error } = await supabase
      .from("members")
      .update({ status: "Aktif" })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      logSupabaseError("members verify", error);
      const index = fallbackMembers.findIndex(m => m.id === id);
      if (index !== -1) {
        fallbackMembers[index].status = "Aktif";
        return res.json(fallbackMembers[index]);
      }
      return res.status(404).json({ error: "Member tidak ditemukan" });
    }
    return res.json(data);
  } catch (error: any) {
    console.error("Error verifying member:", error);
    return res.status(500).json({ error: error.message });
  }
});

// GET all payouts
app.get("/api/payouts", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("payouts")
      .select("*")
      .order("createdAt", { ascending: false });

    if (error) {
      logSupabaseError("payouts select", error);
      return res.json(fallbackPayouts);
    }
    return res.json(data || []);
  } catch (err) {
    console.error("Error fetching payouts:", err);
    return res.json(fallbackPayouts);
  }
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
    status: "Menunggu" as const,
    referredMemberId: referredMemberId || ""
  };

  try {
    const { data, error } = await supabase
      .from("payouts")
      .insert([newPayoutObj])
      .select()
      .single();

    if (error) {
      logSupabaseError("payouts insert", error);
      fallbackPayouts.unshift(newPayoutObj);
      return res.json(newPayoutObj);
    }
    return res.json(data);
  } catch (error: any) {
    console.error("Error saving payout:", error);
    return res.status(500).json({ error: error.message });
  }
});

// PUT update payout status (Cair/Selesai or Ditolak)
app.put("/api/payouts/:id", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    const { data, error } = await supabase
      .from("payouts")
      .update({ status })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      logSupabaseError("payouts status update", error);
      const index = fallbackPayouts.findIndex(p => p.id === id);
      if (index !== -1) {
        fallbackPayouts[index].status = status;
        return res.json(fallbackPayouts[index]);
      }
      return res.status(404).json({ error: "Payout tidak ditemukan" });
    }
    return res.json(data);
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
