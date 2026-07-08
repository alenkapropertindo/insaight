import React, { useState, useEffect, useMemo } from "react";
import { 
  LayoutDashboard, 
  User, 
  Copy, 
  ExternalLink, 
  DollarSign, 
  Users, 
  Share2, 
  ArrowLeft, 
  Save, 
  Wallet, 
  LogOut, 
  Award, 
  TrendingUp,
  CheckCircle,
  Phone,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Database
} from "lucide-react";
import { motion } from "motion/react";
import { 
  getMembers, 
  getPayouts, 
  addPayout, 
  addMember as apiAddMember,
  checkDatabaseConnection,
  checkFullDatabaseStatus,
  MemberRecord,
  PayoutRecord
} from "../lib/api";

interface MemberPortalProps {
  onBackToHome: () => void;
  onRegisterClick?: () => void;
  onAdminLoginSuccess?: () => void;
}

interface ReferralRecord {
  id: string;
  name: string;
  date: string;
  memberStatus: "Aktif" | "Pending";
  payoutStatus: "Cair" | "Diajukan" | "Pending" | "Belum Diajukan" | "Ditolak";
  commission: number;
}

export default function MemberPortal({ onBackToHome, onRegisterClick, onAdminLoginSuccess }: MemberPortalProps) {
  const [activeTab, setActiveTab] = useState<"dashboard" | "profile">("dashboard");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loginForm, setLoginForm] = useState({
    name: "",
    phone: "",
    promoCode: ""
  });

  // User Settings stored in LocalStorage for persistence
  const [refCode, setRefCode] = useState("RIZQO_INS");
  const [walletType, setWalletType] = useState("Dana");
  const [walletNumber, setWalletNumber] = useState("082371068831");
  const [walletOwner, setWalletOwner] = useState("Rizqo Fadhilah");

  // Notifications
  const [notification, setNotification] = useState<string | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isSupabaseConnected, setIsSupabaseConnected] = useState(false);
  const [areTablesCreated, setAreTablesCreated] = useState(false);

  // Confirmation state
  const [confirmAction, setConfirmAction] = useState<{
    type: "request_individual" | "request_all";
    targetId?: string;
    targetName?: string;
    title: string;
    message: string;
  } | null>(null);

  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [payouts, setPayouts] = useState<PayoutRecord[]>([]);

  // Load members and payouts from server/Prisma layer when logged in or refCode changes
  useEffect(() => {
    async function loadData() {
      const status = await checkFullDatabaseStatus();
      setIsSupabaseConnected(status.dbConnected);
      setAreTablesCreated(status.tablesCreated);

      const fetchedMembers = await getMembers();
      setMembers(fetchedMembers);
      let activeMembers = fetchedMembers;

      // Automatically sync/resolve correct promoCode if already logged in!
      const savedLogin = localStorage.getItem("insaight_is_logged_in");
      const savedName = localStorage.getItem("insaight_member_name");
      const savedPhone = localStorage.getItem("insaight_member_phone");
      if (savedLogin === "true" && savedName && savedPhone) {
        const cleanPhone = (p: string) => p.replace(/[^0-9]/g, "");
        const stdPhone = cleanPhone(savedPhone);
        const matched = activeMembers.find(m => {
          const dbPhone = cleanPhone(m.phone);
          return dbPhone === stdPhone || m.name.toLowerCase() === savedName.toLowerCase();
        });
        if (matched) {
          setRefCode(matched.promoCode);
          localStorage.setItem("insaight_ref_code", matched.promoCode);
        }
      }

      const fetchedPayouts = await getPayouts();
      setPayouts(fetchedPayouts);
    }

    loadData();
  }, [isLoggedIn]);

  // Load custom values from LocalStorage on mount
  useEffect(() => {
    const savedCode = localStorage.getItem("insaight_ref_code");
    const savedWalletType = localStorage.getItem("insaight_wallet_type");
    const savedWalletNum = localStorage.getItem("insaight_wallet_num");
    const savedWalletOwner = localStorage.getItem("insaight_wallet_owner");
    const savedLogin = localStorage.getItem("insaight_is_logged_in");
    const savedName = localStorage.getItem("insaight_member_name");
    const savedPhone = localStorage.getItem("insaight_member_phone");

    if (savedCode) setRefCode(savedCode);
    if (savedWalletType) setWalletType(savedWalletType);
    if (savedWalletNum) setWalletNumber(savedWalletNum);
    if (savedWalletOwner) setWalletOwner(savedWalletOwner);
    if (savedLogin === "true") setIsLoggedIn(true);

    if (window.innerWidth < 1024) {
      setIsSidebarCollapsed(true);
    }
  }, []);

  // Auto-redirect if Admin is already logged in
  useEffect(() => {
    const savedAdminLogin = localStorage.getItem("insaight_admin_logged_in");
    if (savedAdminLogin === "true" && onAdminLoginSuccess) {
      onAdminLoginSuccess();
    }
  }, [onAdminLoginSuccess]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const inputName = loginForm.name.trim();
    const inputPhone = loginForm.phone.trim();

    if (!inputName || !inputPhone) {
      showNotification("Nama dan Nomor WhatsApp harus diisi!");
      return;
    }

    const cleanPhone = (p: string) => p.replace(/[^0-9]/g, "");
    const stdPhone = cleanPhone(inputPhone);

    const foundMember = members.find(m => {
      const dbPhone = cleanPhone(m.phone);
      return dbPhone === stdPhone && m.name.toLowerCase() === inputName.toLowerCase();
    });

    if (foundMember) {
      const isAdmin = foundMember.role && foundMember.role.toLowerCase() === "admin";
      
      if (isAdmin) {
        // Enforce exact match for Admin role: both name and phone must match perfectly
        const dbPhone = cleanPhone(foundMember.phone);
        const isPhoneMatch = dbPhone === stdPhone;
        const isNameMatch = foundMember.name.toLowerCase() === inputName.toLowerCase();

        if (isPhoneMatch && isNameMatch) {
          localStorage.setItem("insaight_admin_logged_in", "true");
          localStorage.setItem("insaight_admin_name", foundMember.name);
          showNotification(`Selamat datang kembali, Admin ${foundMember.name}! Mengalihkan...`);
          if (onAdminLoginSuccess) {
            setTimeout(() => {
              onAdminLoginSuccess();
            }, 1000);
          }
        } else {
          showNotification("Akun terdaftar sebagai Admin, namun Nama dan Nomor WhatsApp tidak sesuai!");
        }
      } else {
        // Log in as normal Member
        const codeToUse = foundMember.promoCode;
        setRefCode(codeToUse);
        localStorage.setItem("insaight_ref_code", codeToUse);
        localStorage.setItem("insaight_member_name", foundMember.name);
        localStorage.setItem("insaight_member_phone", foundMember.phone);
        setLoginForm({ name: foundMember.name, phone: foundMember.phone, promoCode: "" });
        setIsLoggedIn(true);
        localStorage.setItem("insaight_is_logged_in", "true");
        showNotification(`Selamat datang kembali, ${foundMember.name}!`);
      }
    } else {
      showNotification("Akun tidak terdaftar! Silakan daftar terlebih dahulu.");
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    localStorage.removeItem("insaight_is_logged_in");
    localStorage.removeItem("insaight_member_name");
    localStorage.removeItem("insaight_member_phone");
    setLoginForm({ name: "", phone: "", promoCode: "" });
    showNotification("Berhasil keluar dari Portal Member.");
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const formattedCode = refCode.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
    if (!formattedCode) {
      showNotification("Kode referral tidak boleh kosong dan hanya boleh alfanumerik!");
      return;
    }
    setRefCode(formattedCode);
    localStorage.setItem("insaight_ref_code", formattedCode);
    localStorage.setItem("insaight_wallet_type", walletType);
    localStorage.setItem("insaight_wallet_num", walletNumber);
    localStorage.setItem("insaight_wallet_owner", walletOwner);
    showNotification("Pengaturan Profil & Kode Referral berhasil disimpan!");
  };

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  const getReferralLink = () => {
    return `${window.location.origin}/${refCode.toUpperCase()}`;
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(getReferralLink());
    showNotification("Tautan referral berhasil disalin ke papan klip! 🚀");
  };

  const copyPromoOnly = () => {
    navigator.clipboard.writeText(refCode);
    showNotification(`Kode Promo "${refCode}" berhasil disalin!`);
  };

  // Dynamic metrics from LocalStorage members and payouts
  const totalClicks = 142; // static simulated clicks
  
  const referrals = useMemo(() => {
    // Get current user's name to support name-based referredBy match
    const currentMember = members.find(m => m.promoCode.toUpperCase() === refCode.toUpperCase());
    const currentMemberName = currentMember ? currentMember.name : (localStorage.getItem("insaight_member_name") || "");

    // Find all members referred by the current user's refCode or name
    const myReferred = members.filter(m => {
      const isPromoMatch = m.referredBy.toUpperCase() === refCode.toUpperCase();
      const isNameMatch = currentMemberName && m.referredBy.toLowerCase() === currentMemberName.toLowerCase();
      return isPromoMatch || isNameMatch;
    });
    
    return myReferred.map(m => {
      let payoutStatus: "Cair" | "Diajukan" | "Pending" | "Belum Diajukan" | "Ditolak" = "Pending";
      
      if (m.status === "Pending") {
        payoutStatus = "Belum Diajukan";
      } else {
        // Andi, Sarah, Budi are pre-seeded as Selesai (Cair) in the default mock records
        if (m.id === "m-2" || m.id === "m-3" || m.id === "m-4") {
          payoutStatus = "Cair";
        } else {
          // Look up corresponding payout record in insaight_admin_payouts
          const matchingPayout = payouts.find(p => p.referredMemberId === m.id);
          if (matchingPayout) {
            if (matchingPayout.status === "Selesai") {
              payoutStatus = "Cair";
            } else if (matchingPayout.status === "Menunggu") {
              payoutStatus = "Diajukan";
            } else {
              payoutStatus = "Ditolak";
            }
          } else {
            payoutStatus = "Pending";
          }
        }
      }

      return {
        id: m.id,
        name: m.name,
        date: m.joinedAt,
        memberStatus: m.status, // "Aktif" | "Pending"
        payoutStatus,
        commission: 50000
      };
    });
  }, [members, payouts, refCode]);

  const totalEarnings = useMemo(() => {
    return referrals
      .filter(r => r.payoutStatus === "Cair")
      .reduce((sum, r) => sum + r.commission, 0);
  }, [referrals]);

  const pendingEarnings = useMemo(() => {
    return referrals
      .filter(r => r.payoutStatus === "Diajukan")
      .reduce((sum, r) => sum + r.commission, 0);
  }, [referrals]);

  const claimableEarnings = useMemo(() => {
    return referrals
      .filter(r => r.payoutStatus === "Pending")
      .reduce((sum, r) => sum + r.commission, 0);
  }, [referrals]);

  const verifiedReferralsCount = useMemo(() => {
    return referrals.filter(r => r.memberStatus === "Aktif").length;
  }, [referrals]);

  const handleRequestIndividualPayout = (referredId: string, referredName: string) => {
    setConfirmAction({
      type: "request_individual",
      targetId: referredId,
      targetName: referredName,
      title: "Ajukan Pencairan Komisi?",
      message: `Apakah Anda yakin ingin mengajukan pencairan komisi sebesar Rp 50.000 atas pendaftaran member "${referredName}"?`
    });
  };

  const handleRequestAllPayouts = () => {
    setConfirmAction({
      type: "request_all",
      title: "Ajukan Semua Komisi?",
      message: `Apakah Anda yakin ingin mengajukan penarikan semua komisi sebesar Rp ${claimableEarnings.toLocaleString("id-ID")} secara masal?`
    });
  };

  const handleConfirmSubmit = async () => {
    if (!confirmAction) return;
    const { type, targetId, targetName } = confirmAction;
    setConfirmAction(null);

    if (type === "request_individual" && targetId && targetName) {
      try {
        const created = await addPayout({
          memberName: loginForm.name,
          refCode: refCode,
          amount: 50000,
          walletType: walletType,
          walletNumber: walletNumber,
          walletOwner: walletOwner,
          referredMemberId: targetId
        });

        setPayouts(prev => [created, ...prev]);

        const adminPhone = "6282371068831";
        const waText = `Halo Admin insAIght Kendari, saya ${loginForm.name} ingin mengajukan pencairan komisi affiliate sebesar Rp 50.000 atas pendaftaran member "${targetName}".

Metode Payout: ${walletType}
No Rekening/E-Wallet: ${walletNumber}
Atas Nama: ${walletOwner}

Mohon bantu proses pencairannya. Terima kasih! 🚀`;

        showNotification(`Berhasil mengajukan komisi untuk ${targetName}! Membuka WhatsApp...`);
        setTimeout(() => {
          window.open(`https://wa.me/${adminPhone}?text=${encodeURIComponent(waText)}`, "_blank");
        }, 1200);
      } catch (err) {
        showNotification("Gagal mengajukan komisi. Silakan coba lagi.");
      }
    } else if (type === "request_all") {
      const claimableReferrals = referrals.filter(r => r.payoutStatus === "Pending");
      if (claimableReferrals.length === 0) return;

      try {
        const createdPayouts = await Promise.all(
          claimableReferrals.map(r => 
            addPayout({
              memberName: loginForm.name,
              refCode: refCode,
              amount: r.commission,
              walletType: walletType,
              walletNumber: walletNumber,
              walletOwner: walletOwner,
              referredMemberId: r.id
            })
          )
        );

        setPayouts(prev => [...createdPayouts, ...prev]);

        const adminPhone = "6282371068831";
        const waText = `Halo Admin insAIght Kendari, saya ${loginForm.name} ingin mengajukan pencairan komisi affiliate dari kode referral "${refCode}" sebesar Rp ${claimableEarnings.toLocaleString("id-ID")}.

Metode Payout: ${walletType}
No Rekening/E-Wallet: ${walletNumber}
Atas Nama: ${walletOwner}

Mohon bantu proses pencairannya. Terima kasih! 🚀`;

        showNotification(`Berhasil mengajukan ${claimableReferrals.length} komisi! Membuka WhatsApp...`);
        setTimeout(() => {
          window.open(`https://wa.me/${adminPhone}?text=${encodeURIComponent(waText)}`, "_blank");
        }, 1200);
      } catch (err) {
        showNotification("Gagal mengajukan komisi masal. Silakan coba lagi.");
      }
    }
  };

  const handleWithdraw = () => {
    const adminPhone = "6282371068831";
    const waText = `Halo Admin insAIght Kendari, saya ${loginForm.name} ingin mengajukan pencairan komisi affiliate dari kode referral "${refCode}" sebesar Rp ${totalEarnings.toLocaleString("id-ID")}.

Metode Payout: ${walletType}
No Rekening/E-Wallet: ${walletNumber}
Atas Nama: ${walletOwner}

Mohon bantu proses pencairannya. Terima kasih! 🚀`;

    window.open(`https://wa.me/${adminPhone}?text=${encodeURIComponent(waText)}`, "_blank");
  };

  return (
    <div className="relative min-h-screen bg-[#e2e8f0] text-slate-700 pt-24 pb-20 px-4 sm:px-6 lg:px-8 z-10 selection:bg-[#7b6cff]/25 selection:text-[#7b6cff]">
      {/* Floating alert */}
      {notification && (
        <div className="fixed top-24 right-4 z-50 max-w-sm bg-emerald-100 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl shadow-md flex items-center gap-2 text-xs font-semibold animate-bounce">
          <CheckCircle className="w-4.5 h-4.5 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-[#e2e8f0] shadow-neu-flat rounded-3xl max-w-md w-full p-6 space-y-4 border border-white/20">
            <h3 className="text-base font-black text-slate-800 tracking-tight">
              {confirmAction.title}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {confirmAction.message}
            </p>
            <div className="flex gap-3 justify-end pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-xl bg-[#e2e8f0] shadow-neu-flat hover:shadow-neu-inset text-xs font-bold text-slate-600 transition-all border-0"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#7b6cff] to-[#00d4ff] text-white text-xs font-extrabold transition-all shadow-md"
              >
                Ya, Yakin
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Navigation Bar Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-300">
          <div className="flex items-center gap-3">
            <button
              onClick={onBackToHome}
              className="p-2 bg-[#e2e8f0] shadow-neu-flat rounded-xl text-slate-700 hover:shadow-neu-inset hover:text-slate-800 transition-all"
              title="Kembali ke Beranda"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#7b6cff] bg-[#e2e8f0] shadow-neu-inset-sm px-2.5 py-0.5 rounded-full border-0 uppercase tracking-wider">
                  Program Affiliate
                </span>
                <span className={`inline-flex items-center gap-1.5 text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                  isSupabaseConnected 
                    ? areTablesCreated 
                      ? "bg-emerald-100 text-emerald-700 border-emerald-200" 
                      : "bg-amber-100 text-amber-700 border-amber-200"
                    : "bg-red-100 text-red-700 border-red-200"
                }`}>
                  <Database className="w-3 h-3" />
                  <span>
                    {!isSupabaseConnected 
                      ? "Supabase Terputus" 
                      : !areTablesCreated 
                        ? "Terkoneksi (Tabel Belum Dibuat)" 
                        : "Supabase Terkoneksi"}
                  </span>
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 tracking-tight mt-1">
                Portal Member insAIght
              </h1>
            </div>
          </div>
        </div>

        {!isLoggedIn ? (
          /* LOGIN PANEL / REGISTRATION AREA */
          <div className="max-w-md mx-auto py-12">
            <div className="bg-[#e2e8f0] shadow-neu-flat rounded-3xl p-6 sm:p-8 relative">
              <div className="text-center space-y-2 mb-6">
                <div className="w-14 h-14 rounded-2xl bg-[#e2e8f0] shadow-neu-inset text-[#7b6cff] flex items-center justify-center mx-auto shadow-sm">
                  <User className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-bold text-slate-800">Masuk Area Member</h3>
                <p className="text-xs text-slate-500">
                  Gunakan nama dan nomor WhatsApp Anda untuk mengelola link affiliate dan memonitor komisi Anda.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600">Nama Lengkap *</label>
                  <input
                    required
                    type="text"
                    value={loginForm.name}
                    onChange={(e) => setLoginForm({ ...loginForm, name: e.target.value })}
                    placeholder=""
                    className="w-full bg-[#e2e8f0] shadow-neu-inset-sm rounded-xl px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:shadow-neu-inset transition-all border-0"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600">Nomor WhatsApp *</label>
                  <input
                    required
                    type="tel"
                    value={loginForm.phone}
                    onChange={(e) => setLoginForm({ ...loginForm, phone: e.target.value })}
                    placeholder="Contoh: 08xxxxxx"
                    className="w-full bg-[#e2e8f0] shadow-neu-inset-sm rounded-xl px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:shadow-neu-inset transition-all border-0"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#7b6cff] to-[#00d4ff] text-white font-extrabold text-sm shadow-neu-primary hover:opacity-95 active:scale-95 transition-all mt-4"
                >
                  Masuk Sekarang
                </button>
              </form>

              <div className="mt-4 text-center">
                <p className="text-xs text-slate-500">
                  Belum punya akun?{" "}
                  <button
                    type="button"
                    onClick={onRegisterClick}
                    className="text-[#7b6cff] hover:underline font-bold"
                  >
                    Daftar Sekarang
                  </button>
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-300 text-center">
                <button 
                  onClick={onBackToHome}
                  className="text-xs text-[#7b6cff] hover:underline font-bold"
                >
                  Kembali ke Halaman Utama
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* PORTAL DASHBOARD AND PROFILING CONTENT */
          <div className="flex flex-col lg:flex-row gap-6 items-start w-full">
            
            {/* Mobile Top Toggle Bar (visible only on mobile) */}
            <div className="lg:hidden w-full bg-[#e2e8f0] shadow-neu-flat rounded-2xl p-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#e2e8f0] shadow-neu-inset flex items-center justify-center text-xs font-black text-[#7b6cff]">
                  {loginForm.name.substring(0, 2).toUpperCase()}
                </div>
                <div className="text-left">
                  <span className="text-[10px] font-bold text-[#7b6cff] uppercase tracking-wider block">Navigasi</span>
                  <span className="text-xs font-bold text-slate-800">
                    {activeTab === "dashboard" ? "Affiliate Dashboard" : "Pengaturan Profil"}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                className="p-2 rounded-xl bg-[#e2e8f0] shadow-neu-flat hover:shadow-neu-inset text-slate-600 transition-all"
                title="Toggle Menu"
              >
                {isSidebarCollapsed ? <Menu className="w-5 h-5" /> : <X className="w-5 h-5" />}
              </button>
            </div>

            {/* Sidebar Navigation */}
            <div 
              className={`bg-[#e2e8f0] shadow-neu-flat rounded-3xl p-5 border-0 transition-all duration-300 flex flex-col justify-between shrink-0 ${
                isSidebarCollapsed 
                  ? "hidden lg:flex lg:w-20 w-full" 
                  : "flex lg:w-72 w-full"
              }`}
            >
              <div>
                {/* Sidebar Header & Toggle Button (Desktop Only) */}
                <div className="flex items-center justify-between mb-4 px-1">
                  {!isSidebarCollapsed && (
                    <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider">
                      Navigasi Area
                    </span>
                  )}
                  <button
                    onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                    className="hidden lg:flex p-1.5 rounded-lg bg-[#e2e8f0] shadow-neu-flat hover:shadow-neu-inset text-slate-500 hover:text-slate-800 transition-all ml-auto animate-fade-in"
                    title={isSidebarCollapsed ? "Perluas Sidebar" : "Lipat Sidebar"}
                  >
                    {isSidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                  </button>
                </div>

                {/* User Info Block */}
                <div className="mb-6 pb-5 border-b border-slate-300 flex flex-col">
                  {isSidebarCollapsed ? (
                    <>
                      {/* Collapsed view on desktop, fully shown as wide panel on mobile */}
                      <div 
                        className="hidden lg:flex w-10 h-10 rounded-full bg-[#e2e8f0] shadow-neu-inset items-center justify-center text-xs font-black text-[#7b6cff] cursor-pointer mx-auto"
                        title={`${loginForm.name} (Kode: ${refCode})`}
                      >
                        {loginForm.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div className="lg:hidden w-full flex items-center gap-3 bg-[#e2e8f0] shadow-neu-inset rounded-2xl p-3">
                        <div className="w-10 h-10 rounded-full bg-[#e2e8f0] shadow-neu-inset flex items-center justify-center text-sm font-black text-[#7b6cff] shrink-0">
                          {loginForm.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div className="text-left overflow-hidden">
                          <div className="text-xs font-bold text-slate-800 truncate" title={loginForm.name}>
                            {loginForm.name}
                          </div>
                          <div className="text-[10px] text-slate-400 font-bold font-mono truncate">
                            Kode: {refCode}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="w-full flex items-center gap-3 bg-[#e2e8f0] shadow-neu-inset rounded-2xl p-3">
                      <div className="w-10 h-10 rounded-full bg-[#e2e8f0] shadow-neu-inset flex items-center justify-center text-sm font-black text-[#7b6cff] shrink-0">
                        {loginForm.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div className="text-left overflow-hidden">
                        <div className="text-xs font-bold text-slate-800 truncate" title={loginForm.name}>
                          {loginForm.name}
                        </div>
                        <div className="text-[10px] text-slate-400 font-bold font-mono truncate">
                          Kode: {refCode}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Navigation Items */}
                <div className="space-y-2">
                  <button
                    onClick={() => {
                      setActiveTab("dashboard");
                      if (window.innerWidth < 1024) {
                        setIsSidebarCollapsed(true);
                      }
                    }}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl text-sm font-bold transition-all ${
                      activeTab === "dashboard"
                        ? "shadow-neu-inset text-[#7b6cff] bg-[#e2e8f0]"
                        : "text-slate-600 hover:text-slate-800 hover:shadow-neu-inset-sm bg-transparent"
                    } ${isSidebarCollapsed ? "lg:justify-center justify-start" : "justify-start"}`}
                    title="Affiliate Dashboard"
                  >
                    <LayoutDashboard className="w-4 h-4 shrink-0" />
                    <span className={isSidebarCollapsed ? "lg:hidden block" : "block"}>
                      Affiliate Dashboard
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setActiveTab("profile");
                      if (window.innerWidth < 1024) {
                        setIsSidebarCollapsed(true);
                      }
                    }}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl text-sm font-bold transition-all ${
                      activeTab === "profile"
                        ? "shadow-neu-inset text-[#7b6cff] bg-[#e2e8f0]"
                        : "text-slate-600 hover:text-slate-800 hover:shadow-neu-inset-sm bg-transparent"
                    } ${isSidebarCollapsed ? "lg:justify-center justify-start" : "justify-start"}`}
                    title="Pengaturan Referral & Profil"
                  >
                    <User className="w-4 h-4 shrink-0" />
                    <span className={isSidebarCollapsed ? "lg:hidden block" : "block"}>
                      Pengaturan Profil
                    </span>
                  </button>
                </div>
              </div>

              {/* Sidebar Footer Section */}
              <div className="pt-5 border-t border-slate-300 mt-6 space-y-2">
                <button
                  onClick={onBackToHome}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl text-sm font-bold text-slate-500 hover:text-slate-700 transition-all bg-transparent ${
                    isSidebarCollapsed ? "lg:justify-center justify-start" : "justify-start"
                  }`}
                  title="Kembali ke Beranda"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span className={isSidebarCollapsed ? "lg:hidden block" : "block"}>
                    Kembali ke Beranda
                  </span>
                </button>

                <button
                  onClick={handleLogout}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl text-sm font-bold text-red-600 hover:bg-red-50 hover:text-red-700 transition-all bg-transparent ${
                    isSidebarCollapsed ? "lg:justify-center justify-start" : "justify-start"
                  }`}
                  title="Keluar"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span className={isSidebarCollapsed ? "lg:hidden block" : "block"}>
                    Keluar
                  </span>
                </button>
              </div>
            </div>

            {/* Main Content Pane */}
            <div className="flex-1 w-full space-y-6">
              
              {/* TAB 1: DASHBOARD */}
              {activeTab === "dashboard" && (
                <div className="space-y-6">
                  
                  {/* Headline Stats Banner */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-[#e2e8f0] shadow-neu-flat rounded-2xl p-4 border-0">
                      <div className="flex items-center justify-between text-slate-500 mb-1">
                        <span className="text-xs font-bold">Total Klik</span>
                        <TrendingUp className="w-4 h-4 text-[#7b6cff]" />
                      </div>
                      <div className="text-2xl font-black text-slate-800">{totalClicks}</div>
                      <span className="text-[10px] text-slate-400 font-semibold">Kunjungan tautan unik</span>
                    </div>

                    <div className="bg-[#e2e8f0] shadow-neu-flat rounded-2xl p-4 border-0">
                      <div className="flex items-center justify-between text-slate-500 mb-1">
                        <span className="text-xs font-bold">Total Referral</span>
                        <Users className="w-4 h-4 text-[#7b6cff]" />
                      </div>
                      <div className="text-2xl font-black text-slate-800">{referrals.length}</div>
                      <span className="text-[10px] text-emerald-600 font-bold">{verifiedReferralsCount} Terverifikasi</span>
                    </div>

                    <div className="bg-[#e2e8f0] shadow-neu-flat rounded-2xl p-4 border-0">
                      <div className="flex items-center justify-between text-slate-500 mb-1">
                        <span className="text-xs font-bold">Komisi Cair</span>
                        <DollarSign className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="text-2xl font-black text-[#7b6cff]">
                        Rp {totalEarnings.toLocaleString("id-ID")}
                      </div>
                      <span className="text-[10px] text-slate-400 font-semibold">Siap dicairkan</span>
                    </div>

                    <div className="bg-[#e2e8f0] shadow-neu-flat rounded-2xl p-4 border-0">
                      <div className="flex items-center justify-between text-slate-500 mb-1">
                        <span className="text-xs font-bold">Komisi Menunggu</span>
                        <Wallet className="w-4 h-4 text-amber-600" />
                      </div>
                      <div className="text-2xl font-black text-amber-600">
                        Rp {pendingEarnings.toLocaleString("id-ID")}
                      </div>
                      <span className="text-[10px] text-slate-400 font-semibold">Menunggu pembayaran</span>
                    </div>
                  </div>

                  {/* Referral Link & Promo Share Board */}
                  <div className="shadow-neu-flat rounded-3xl p-6 space-y-4 bg-[#e2e8f0] border-0">
                    <div className="flex items-center gap-2">
                      <Share2 className="w-5 h-5 text-[#7b6cff]" />
                      <h3 className="text-lg font-bold text-slate-800 tracking-tight">Bagikan & Cari Komisi</h3>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Kamu mendapatkan komisi sebesar <span className="text-emerald-600 font-extrabold">Rp 50.000,-</span> untuk setiap pendaftar baru yang menggunakan kode promo atau link referral milikmu.
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      {/* Unique Referral Link Card */}
                      <div className="bg-[#e2e8f0] shadow-neu-inset rounded-xl p-4 space-y-2 text-left border-0">
                        <div className="text-xs font-bold text-[#7b6cff] flex items-center gap-1.5">
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Tautan Referral Kamu:</span>
                        </div>
                        <div className="bg-[#e2e8f0] shadow-neu-inset-sm rounded-lg p-2.5 flex items-center justify-between gap-2 border-0">
                          <span className="text-xs font-mono text-slate-700 overflow-hidden text-ellipsis whitespace-nowrap">
                            {getReferralLink()}
                          </span>
                          <button
                            onClick={copyToClipboard}
                            className="p-1.5 bg-[#e2e8f0] shadow-neu-flat hover:shadow-neu-inset text-[#7b6cff] rounded-md transition-all shrink-0"
                            title="Salin Tautan"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Code Promo Card */}
                      <div className="bg-[#e2e8f0] shadow-neu-inset rounded-xl p-4 space-y-2 text-left border-0">
                        <div className="text-xs font-bold text-[#7b6cff] flex items-center gap-1.5">
                          <Award className="w-3.5 h-3.5" />
                          <span>Kode Promo Kamu:</span>
                        </div>
                        <div className="bg-[#e2e8f0] shadow-neu-inset-sm rounded-lg p-2.5 flex items-center justify-between gap-2 border-0">
                          <span className="text-sm font-black font-mono text-[#7b6cff] tracking-wider">
                            {refCode}
                          </span>
                          <button
                            onClick={copyPromoOnly}
                            className="p-1.5 bg-[#e2e8f0] shadow-neu-flat hover:shadow-neu-inset text-[#7b6cff] rounded-md transition-all shrink-0"
                            title="Salin Kode Promo"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Commission Cash-out CTA */}
                    {claimableEarnings > 0 && (
                      <div className="bg-emerald-50 border border-emerald-100 shadow-sm rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 mt-2">
                        <div className="flex gap-3 items-start text-left">
                          <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200">
                            <Wallet className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-slate-800">Komisi Siap Dicairkan!</h4>
                            <p className="text-xs text-slate-600 mt-0.5">
                              Ada saldo komisi sebesar <span className="text-green-600 font-bold">Rp {claimableEarnings.toLocaleString("id-ID")}</span> dari referal aktif yang belum kamu ajukan.
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={handleRequestAllPayouts}
                          className="w-full sm:w-auto px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold rounded-xl shadow-md flex items-center justify-center gap-1.5 shrink-0 transition-transform hover:-translate-y-0.5 active:translate-y-0"
                        >
                          <Phone className="w-3.5 h-3.5 fill-white" />
                          <span>Ajukan & Tarik Semua via WA</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Referral History / Ledger */}
                  <div className="bg-[#e2e8f0] shadow-neu-flat rounded-3xl p-6 space-y-4 border-0">
                    <h3 className="text-lg font-bold text-slate-800 tracking-tight flex items-center gap-2">
                      <Users className="w-4.5 h-4.5 text-[#7b6cff]" />
                      <span>Daftar Transaksi Referral</span>
                    </h3>

                    <div className="overflow-x-auto rounded-2xl border border-slate-300">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#e2e8f0]/40 border-b border-slate-300 text-xs text-slate-500 uppercase font-bold">
                            <th className="p-4">Nama Lengkap</th>
                            <th className="p-4">Tanggal Pendaftaran</th>
                            <th className="p-4">Status Member</th>
                            <th className="p-4">Status Payout</th>
                            <th className="p-4 text-right">Potensi Komisi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-300 text-xs text-slate-600">
                          {referrals.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="p-8 text-center text-slate-400 font-bold">
                                Belum ada pendaftaran melalui referral kamu.
                              </td>
                            </tr>
                          ) : (
                            referrals.map((item) => (
                              <tr key={item.id} className="hover:bg-[#e2e8f0]/60 transition-colors">
                                <td className="p-4 font-bold text-slate-800">{item.name}</td>
                                <td className="p-4 font-mono text-slate-500">{item.date}</td>
                                <td className="p-4">
                                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[10px] border ${
                                    item.memberStatus === "Aktif"
                                      ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                      : "bg-amber-100 text-amber-700 border-amber-200 animate-pulse"
                                  }`}>
                                    <span>●</span> {item.memberStatus}
                                  </span>
                                </td>
                                <td className="p-4">
                                  <div className="flex items-center gap-2">
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[10px] border ${
                                      item.payoutStatus === "Cair"
                                        ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                        : item.payoutStatus === "Diajukan"
                                        ? "bg-amber-100 text-amber-700 border-amber-200 animate-pulse"
                                        : item.payoutStatus === "Pending"
                                        ? "bg-blue-100 text-blue-700 border-blue-200"
                                        : item.payoutStatus === "Ditolak"
                                        ? "bg-red-100 text-red-700 border-red-200"
                                        : "bg-slate-200 text-slate-500 border-slate-300"
                                    }`}>
                                      <span>●</span> {item.payoutStatus}
                                    </span>
                                    {item.payoutStatus === "Pending" && (
                                      <button
                                        onClick={() => handleRequestIndividualPayout(item.id, item.name)}
                                        className="px-2 py-0.5 bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-bold rounded-md shadow-sm transition-all flex items-center gap-1 shrink-0"
                                        title="Ajukan pembayaran komisi ini"
                                      >
                                        Ajukan
                                      </button>
                                    )}
                                  </div>
                                </td>
                                <td className="p-4 text-right font-black text-slate-800">
                                  Rp {item.commission.toLocaleString("id-ID")}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PROFILE & SETTINGS */}
              {activeTab === "profile" && (
                <div className="bg-[#e2e8f0] shadow-neu-flat rounded-3xl p-6 space-y-6 border-0">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800 tracking-tight">Kustomisasi Kode Referral</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Kustomisasikan kode promo/referral kamu sendiri dan atur detail rekening bank / e-wallet untuk keperluan pencairan komisi.
                    </p>
                  </div>

                  <form onSubmit={handleSaveSettings} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      
                      {/* Left: Referral Code customization */}
                      <div className="bg-[#e2e8f0] shadow-neu-inset rounded-2xl p-5 space-y-4 border-0">
                        <h4 className="text-xs font-bold text-[#7b6cff] uppercase tracking-wider">
                          Kode Referral & Promo
                        </h4>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-600">Kode Kustom</label>
                          <input
                            required
                            type="text"
                            value={refCode}
                            onChange={(e) => setRefCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""))}
                            placeholder="Contoh: RIZQO_INS"
                            className="w-full bg-[#e2e8f0] shadow-neu-inset-sm rounded-xl px-4 py-2.5 text-sm text-[#7b6cff] font-extrabold uppercase tracking-wider focus:outline-none focus:shadow-neu-inset transition-all border-0"
                          />
                          <p className="text-[10px] text-slate-400 font-bold leading-relaxed mt-1">
                            * Hanya boleh huruf besar, angka, dan underscore (_). Kode ini akan diinputkan oleh temanmu pada kolom "Kode Promo" saat mereka mendaftar komunitas.
                          </p>
                        </div>
                      </div>

                      {/* Right: Payment detail */}
                      <div className="bg-[#e2e8f0] shadow-neu-inset rounded-2xl p-5 space-y-4 border-0">
                        <h4 className="text-xs font-bold text-[#7b6cff] uppercase tracking-wider">
                          Tujuan Payout / Pencairan
                        </h4>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-600">Metode Pembayaran</label>
                          <select
                            value={walletType}
                            onChange={(e) => setWalletType(e.target.value)}
                            className="w-full bg-[#e2e8f0] shadow-neu-inset-sm rounded-xl px-4 py-2.5 text-sm text-slate-800 focus:outline-none focus:shadow-neu-inset cursor-pointer transition-all border-0 font-bold"
                          >
                            <option value="Dana">DANA</option>
                            <option value="Gopay">GoPay</option>
                            <option value="OVO">OVO</option>
                            <option value="BCA">Bank BCA</option>
                            <option value="Bank Mandiri">Bank Mandiri</option>
                            <option value="BRI">Bank BRI</option>
                            <option value="Lainnya">Lainnya (Hubungi Admin)</option>
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-600">Nomor Rekening / E-Wallet</label>
                          <input
                            required
                            type="text"
                            value={walletNumber}
                            onChange={(e) => setWalletNumber(e.target.value)}
                            placeholder="Contoh: 082371068831 / 123-456-789"
                            className="w-full bg-[#e2e8f0] shadow-neu-inset-sm rounded-xl px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:shadow-neu-inset transition-all border-0"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-600">Nama Pemilik Rekening</label>
                          <input
                            required
                            type="text"
                            value={walletOwner}
                            onChange={(e) => setWalletOwner(e.target.value)}
                            placeholder="Atas nama siapa rekening terdaftar"
                            className="w-full bg-[#e2e8f0] shadow-neu-inset-sm rounded-xl px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:shadow-neu-inset transition-all border-0"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end pt-4 border-t border-slate-300">
                      <button
                        type="submit"
                        className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#7b6cff] to-[#00d4ff] text-white font-extrabold text-sm shadow-neu-primary hover:opacity-95 active:scale-95 transition-all"
                      >
                        <Save className="w-4 h-4" />
                        <span>Simpan Pengaturan</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
