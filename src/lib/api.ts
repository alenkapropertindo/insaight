export interface MemberRecord {
  id: string;
  name: string;
  phone: string;
  promoCode: string;
  joinedAt: string;
  status: "Aktif" | "Pending";
  referredBy: string;
  role?: string;
}

export interface PayoutRecord {
  id: string;
  memberName: string;
  refCode: string;
  amount: number;
  walletType: string;
  walletNumber: string;
  walletOwner: string;
  requestedAt: string;
  status: "Menunggu" | "Selesai" | "Ditolak";
  referredMemberId?: string;
}

// Check if database is connected via the API config
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    const res = await fetch("/api/config");
    if (!res.ok) return false;
    const data = await res.json();
    return !!(data.dbConnected && data.tablesCreated);
  } catch {
    return false;
  }
}

// Get full details of the database status (connected, tables created, errors)
export async function checkFullDatabaseStatus(): Promise<{ dbConnected: boolean; tablesCreated: boolean; error?: string }> {
  try {
    const res = await fetch("/api/config");
    if (!res.ok) {
      return { dbConnected: false, tablesCreated: false, error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    return {
      dbConnected: !!data.dbConnected,
      tablesCreated: !!data.tablesCreated,
      error: data.error
    };
  } catch (err: any) {
    return { dbConnected: false, tablesCreated: false, error: err.message || "Gagal menghubungi server" };
  }
}

// Get all members
export async function getMembers(): Promise<MemberRecord[]> {
  try {
    const res = await fetch("/api/members");
    if (res.ok) {
      const serverData = await res.json();
      localStorage.setItem("insaight_admin_members", JSON.stringify(serverData));
      return serverData;
    }
  } catch (err) {
    console.warn("Server fetch failed, loading from localStorage:", err);
  }
  
  const saved = localStorage.getItem("insaight_admin_members");
  return saved ? JSON.parse(saved) : [];
}

// Save a new member
export async function addMember(member: Omit<MemberRecord, "id" | "joinedAt">): Promise<MemberRecord> {
  let isServerError = false;
  let serverErrorMessage = "Gagal menyimpan member di server";

  try {
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(member)
    });
    if (res.ok) {
      const created = await res.json();
      const saved = localStorage.getItem("insaight_admin_members");
      const list = saved ? JSON.parse(saved) : [];
      list.unshift(created);
      localStorage.setItem("insaight_admin_members", JSON.stringify(list));
      return created;
    } else {
      isServerError = true;
      const errData = await res.json();
      serverErrorMessage = errData.error || serverErrorMessage;
      throw new Error(serverErrorMessage);
    }
  } catch (err: any) {
    if (isServerError) {
      throw err;
    }
    console.warn("Server save failed, saving to localStorage:", err);
    
    const newMember: MemberRecord = {
      ...member,
      id: "m-" + Date.now(),
      joinedAt: new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    };
    const saved = localStorage.getItem("insaight_admin_members");
    const list = saved ? JSON.parse(saved) : [];
    if (list.some((m: any) => m.promoCode === newMember.promoCode)) {
      throw new Error("Kode promo sudah digunakan oleh member lain!");
    }
    list.unshift(newMember);
    localStorage.setItem("insaight_admin_members", JSON.stringify(list));
    return newMember;
  }
}

// Verify member
export async function verifyMember(id: string): Promise<MemberRecord> {
  try {
    const res = await fetch(`/api/members/${id}/verify`, {
      method: "PUT"
    });
    if (res.ok) {
      const updated = await res.json();
      const saved = localStorage.getItem("insaight_admin_members");
      if (saved) {
        const list = JSON.parse(saved);
        const idx = list.findIndex((m: any) => m.id === id);
        if (idx !== -1) {
          list[idx].status = "Aktif";
          localStorage.setItem("insaight_admin_members", JSON.stringify(list));
        }
      }
      return updated;
    }
  } catch (err) {
    console.warn("Server verify failed, updating localStorage:", err);
  }

  const saved = localStorage.getItem("insaight_admin_members");
  if (saved) {
    const list = JSON.parse(saved);
    const idx = list.findIndex((m: any) => m.id === id);
    if (idx !== -1) {
      list[idx].status = "Aktif";
      localStorage.setItem("insaight_admin_members", JSON.stringify(list));
      return list[idx];
    }
  }
  throw new Error("Member tidak ditemukan");
}

// Get all payouts
export async function getPayouts(): Promise<PayoutRecord[]> {
  try {
    const res = await fetch("/api/payouts");
    if (res.ok) {
      const serverData = await res.json();
      localStorage.setItem("insaight_admin_payouts", JSON.stringify(serverData));
      return serverData;
    }
  } catch (err) {
    console.warn("Server fetch payouts failed, loading from localStorage:", err);
  }

  const saved = localStorage.getItem("insaight_admin_payouts");
  return saved ? JSON.parse(saved) : [];
}

// Add payout
export async function addPayout(payout: Omit<PayoutRecord, "id" | "requestedAt" | "status">): Promise<PayoutRecord> {
  try {
    const res = await fetch("/api/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payout)
    });
    if (res.ok) {
      const created = await res.json();
      const saved = localStorage.getItem("insaight_admin_payouts");
      const list = saved ? JSON.parse(saved) : [];
      list.unshift(created);
      localStorage.setItem("insaight_admin_payouts", JSON.stringify(list));
      return created;
    }
  } catch (err) {
    console.warn("Server save payout failed, saving to localStorage:", err);
  }

  const newPayout: PayoutRecord = {
    ...payout,
    id: "p-" + Date.now(),
    requestedAt: new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
    status: "Menunggu"
  };
  const saved = localStorage.getItem("insaight_admin_payouts");
  const list = saved ? JSON.parse(saved) : [];
  list.unshift(newPayout);
  localStorage.setItem("insaight_admin_payouts", JSON.stringify(list));
  return newPayout;
}

// Update payout status
export async function updatePayoutStatus(id: string, status: "Selesai" | "Ditolak"): Promise<PayoutRecord> {
  try {
    const res = await fetch(`/api/payouts/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    if (res.ok) {
      const updated = await res.json();
      const saved = localStorage.getItem("insaight_admin_payouts");
      if (saved) {
        const list = JSON.parse(saved);
        const idx = list.findIndex((p: any) => p.id === id);
        if (idx !== -1) {
          list[idx].status = status;
          localStorage.setItem("insaight_admin_payouts", JSON.stringify(list));
        }
      }
      return updated;
    }
  } catch (err) {
    console.warn("Server update payout failed, updating localStorage:", err);
  }

  const saved = localStorage.getItem("insaight_admin_payouts");
  if (saved) {
    const list = JSON.parse(saved);
    const idx = list.findIndex((p: any) => p.id === id);
    if (idx !== -1) {
      list[idx].status = status;
      localStorage.setItem("insaight_admin_payouts", JSON.stringify(list));
      return list[idx];
    }
  }
  throw new Error("Payout tidak ditemukan");
}
