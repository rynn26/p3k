import React, { useState, useEffect } from 'react';
import { supabase } from '../services/supabase';
import { CompanyItem, DepartmentItem, UserProfile } from '../types';
import { formatSmartTitle } from '../utils/textFormatter';
import {
  getResetTickets,
  approveResetTicket,
  rejectResetTicket,
  subscribeToResetBroadcast,
  PasswordResetTicket,
} from '../services/passwordResetStore';
import {
  ArrowLeft,
  Building2,
  Users,
  Search,
  Plus,
  Edit2,
  Trash2,
  HelpCircle,
  LogOut,
  MapPin,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  SlidersHorizontal,
  BarChart3,
  Contact,
  X,
  ExternalLink,
  ChevronRight,
  Shield,
  Layers,
  Phone,
  Mail,
  Info,
  Save,
  FileText,
  User,
  RefreshCw,
  FileSpreadsheet,
  KeyRound,
  Copy,
  Lock,
  Share2,
  Bell,
  Check,
  Eye,
  EyeOff,
  HeartPulse,
} from 'lucide-react';
import { exportAllDataToExcel, exportSingleCategoryToExcel } from '../utils/excelExport';

interface AdminManagementScreenProps {
  onBackToHome: () => void;
  onLogout: () => void;
  lang?: 'ID' | 'ENG';
  initialTabIndex?: number;
  currentUserProfile?: UserProfile | null;
}

export const AdminManagementScreen: React.FC<AdminManagementScreenProps> = ({
  onBackToHome,
  onLogout,
  lang = 'ID',
  initialTabIndex = 0,
  currentUserProfile = null,
}) => {
  const isEng = lang === 'ENG';

  // Multi-tenant / Role context
  const isPic = currentUserProfile?.role === 'pic';
  const userCompany = (currentUserProfile?.company_name || '').trim();
  const [selectedReportCompany, setSelectedReportCompany] = useState<string>(
    isPic && userCompany ? userCompany : 'Semua'
  );

  // Tabs: 0: Instansi, 1: Unit Kerja, 2: Pekerja, 3: Asesmen & Rumus, 4: Master K3
  const [activeTab, setActiveTab] = useState<number>(initialTabIndex);

  // Data states
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [workers, setWorkers] = useState<UserProfile[]>([]);
  const [rebaAssessments, setRebaAssessments] = useState<any[]>([]);
  const [nbmAssessments, setNbmAssessments] = useState<any[]>([]);
  const [healthRecords, setHealthRecords] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Search states
  const [companySearch, setCompanySearch] = useState<string>('');
  const [deptSearch, setDeptSearch] = useState<string>('');
  const [workerSearch, setWorkerSearch] = useState<string>('');
  const [filterWorkerCompany, setFilterWorkerCompany] = useState<string>(
    isPic && userCompany ? userCompany : 'Semua'
  );

  // Modals state
  const [showCompanyModal, setShowCompanyModal] = useState<boolean>(false);
  const [editingCompany, setEditingCompany] = useState<CompanyItem | null>(null);

  const [showDeptModal, setShowDeptModal] = useState<boolean>(false);
  const [editingDept, setEditingDept] = useState<DepartmentItem | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'company' | 'dept' | 'worker';
    id: string;
    name: string;
  } | null>(null);

  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [showLogoutModal, setShowLogoutModal] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [showCredentialsModal, setShowCredentialsModal] = useState<boolean>(false);
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [passwordEditTarget, setPasswordEditTarget] = useState<UserProfile | null>(null);
  const [newPlainPassword, setNewPlainPassword] = useState<string>('');
  const [isSavingPassword, setIsSavingPassword] = useState<boolean>(false);
  const [credentialsTab, setCredentialsTab] = useState<'workers' | 'requests'>('workers');
  const [credentialsSearch, setCredentialsSearch] = useState<string>('');
  const [resettingUserId, setResettingUserId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [pendingTickets, setPendingTickets] = useState<PasswordResetTicket[]>([]);
  const [incomingAlertTicket, setIncomingAlertTicket] = useState<PasswordResetTicket | null>(null);

  useEffect(() => {
    const syncTickets = () => {
      const all = getResetTickets();
      const pendings = all.filter((t) => t.status === 'PENDING');
      setPendingTickets(pendings);
      if (pendings.length > 0) {
        setIncomingAlertTicket((prev) => prev || pendings[0]);
      }
    };

    syncTickets();

    const unsubscribe = subscribeToResetBroadcast((event) => {
      syncTickets();
      if (event.type === 'NEW_TICKET' && event.ticket) {
        setIncomingAlertTicket(event.ticket);
      }
    });

    return unsubscribe;
  }, []);

  const getSyncedEmail = (worker: UserProfile): string => (worker.email || '').trim();

  const handleSendWorkerPasswordReset = async (worker: UserProfile) => {
    const targetEmail = getSyncedEmail(worker);
    if (!targetEmail) {
      setToastMsg(
        isEng
          ? 'Worker login email is not synced in profiles yet. Run sync_profiles_email.sql in Supabase.'
          : 'Email login pekerja belum tersinkron di profiles. Jalankan supabase/sync_profiles_email.sql di Supabase SQL Editor.'
      );
      setTimeout(() => setToastMsg(null), 4000);
      return;
    }

    setResettingUserId(worker.id);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail);
      if (error) throw error;
      setToastMsg(`Tautan reset sandi berhasil dikirim ke ${targetEmail}`);
      setTimeout(() => setToastMsg(null), 3000);
    } catch (err: any) {
      console.error('Reset error:', err);
      setToastMsg(`Gagal mengirim reset sandi: ${err?.message || 'Error'}`);
      setTimeout(() => setToastMsg(null), 3000);
    } finally {
      setResettingUserId(null);
    }
  };

  const togglePasswordVisibility = (workerId: string) => {
    setVisiblePasswords((prev) => ({
      ...prev,
      [workerId]: !prev[workerId],
    }));
  };

  const handleCopyWorkerCredentials = (worker: UserProfile) => {
    const email = getSyncedEmail(worker) || 'Email belum tersinkron';
    const pass = worker.plain_password || '123456';
    const text = `Nama: ${worker.full_name || '-'}\nNIK: ${worker.employee_id || '-'}\nEmail/Login: ${email}\nKata Sandi: ${pass}\nPerusahaan: ${worker.company_name || '-'}\nUnit Kerja: ${worker.department_name || '-'}\nRole: ${worker.role || 'user'}`;
    navigator.clipboard.writeText(text);
    setToastMsg(`Info akun & kata sandi ${worker.full_name || 'pekerja'} disalin ke clipboard`);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const handleSaveDirectPassword = async () => {
    if (!passwordEditTarget) return;
    if (newPlainPassword.trim().length < 6) {
      alert(isEng ? 'Password must be at least 6 characters.' : 'Kata sandi baru minimal 6 karakter.');
      return;
    }

    const targetEmail = getSyncedEmail(passwordEditTarget);
    if (!targetEmail) {
      alert(
        isEng
          ? 'Cannot update password because this worker email is not synced in profiles yet. Run supabase/sync_profiles_email.sql in Supabase SQL Editor first.'
          : 'Gagal ubah sandi: Email asli pekerja belum tersinkron di tabel profiles. Jalankan supabase/sync_profiles_email.sql di Supabase SQL Editor terlebih dahulu.'
      );
      return;
    }

    setIsSavingPassword(true);
    try {
      // 1. Panggil RPC reset_password_without_email dan pastikan berhasil di auth.users
      const { data: rpcData, error: rpcErr } = await supabase.rpc('reset_password_without_email', {
        target_email: targetEmail,
        new_password: newPlainPassword.trim(),
        master_pin: '123456',
      });
      if (rpcErr) throw rpcErr;
      if (rpcData && rpcData.success === false) {
        throw new Error(rpcData.message || 'Gagal memperbarui kata sandi pada Supabase Auth.');
      }

      // 2. Update plain_password langsung di profiles
      const { error: profErr } = await supabase
        .from('profiles')
        .update({ plain_password: newPlainPassword.trim() })
        .eq('id', passwordEditTarget.id);

      if (profErr) {
        console.warn('Gagal update profiles plain_password:', profErr);
      }

      // 3. Update lokal state workers
      setWorkers((prev) =>
        prev.map((w) =>
          w.id === passwordEditTarget.id ? { ...w, plain_password: newPlainPassword.trim() } : w
        )
      );

      // Buat otomatis visible agar admin langsung melihatnya
      setVisiblePasswords((prev) => ({
        ...prev,
        [passwordEditTarget.id]: true,
      }));

      setToastMsg(`✅ Kata sandi untuk ${passwordEditTarget.full_name} berhasil diubah jadi "${newPlainPassword.trim()}"!`);
      setTimeout(() => setToastMsg(null), 4000);
      setPasswordEditTarget(null);
      setNewPlainPassword('');
    } catch (err: any) {
      console.error('Error changing password:', err);
      alert(isEng ? `Failed to change password: ${err.message}` : `Gagal mengubah kata sandi: ${err.message}`);
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleExportAll = () => {
    try {
      exportAllDataToExcel({
        companies,
        departments,
        workers,
        rebaAssessments,
        nbmAssessments,
        healthRecords,
        companyFilter: selectedReportCompany,
        lang,
      });
      const tag = selectedReportCompany === 'Semua' ? '' : ` (${selectedReportCompany})`;
      setToastMsg(isEng ? `Master Excel data exported successfully!${tag}` : `Seluruh data berhasil diekspor ke Excel!${tag}`);
      setShowExportModal(false);
      setTimeout(() => setToastMsg(null), 3000);
    } catch (err) {
      console.error('Export error:', err);
      setToastMsg(isEng ? 'Failed to export Excel data' : 'Gagal mengekspor data ke Excel');
      setTimeout(() => setToastMsg(null), 3000);
    }
  };

  const handleExportCategory = (category: 'workers' | 'health' | 'reba' | 'nbm' | 'companies' | 'credentials') => {
    try {
      exportSingleCategoryToExcel(category, {
        companies,
        departments,
        workers,
        rebaAssessments,
        nbmAssessments,
        healthRecords,
        companyFilter: selectedReportCompany,
        lang,
      });
      const tag = selectedReportCompany === 'Semua' ? '' : ` (${selectedReportCompany})`;
      setToastMsg(isEng ? `Data exported to Excel successfully!${tag}` : `Data berhasil diekspor ke Excel!${tag}`);
      setShowExportModal(false);
      setTimeout(() => setToastMsg(null), 3000);
    } catch (err) {
      console.error('Export error:', err);
      setToastMsg(isEng ? 'Failed to export Excel data' : 'Gagal mengekspor data ke Excel');
      setTimeout(() => setToastMsg(null), 3000);
    }
  };

  // Form states for Company
  const [compName, setCompName] = useState<string>('');
  const [compIndustry, setCompIndustry] = useState<string>('');
  const [compAddress, setCompAddress] = useState<string>('');
  const [compPic, setCompPic] = useState<string>('');
  const [compPhone, setCompPhone] = useState<string>('');
  const [compEmail, setCompEmail] = useState<string>('');
  const [compIsActive, setCompIsActive] = useState<boolean>(true);
  const [compFormError, setCompFormError] = useState<string | null>(null);

  // Form states for Department
  const [deptName, setDeptName] = useState<string>('');
  const [deptCompanyName, setDeptCompanyName] = useState<string>('');
  const [deptOfficer, setDeptOfficer] = useState<string>('');
  const [deptFormError, setDeptFormError] = useState<string | null>(null);

  // States for Tab 3: Asesmen & Rumus
  const [assessmentFilter, setAssessmentFilter] = useState<'Semua' | 'REBA' | 'NBM' | 'Risiko Tinggi'>('Semua');
  const [selectedAssessmentModal, setSelectedAssessmentModal] = useState<any | null>(null);

  // States for Tab 4: Master K3 / Main Company (Persis Screenshot 4 Flutter)
  const [mainCompName, setMainCompName] = useState<string>(() => {
    return localStorage.getItem('heru_main_comp_name') || 'PT. Sumber Energi Nusantara (Persero)';
  });
  const [mainCompTagline, setMainCompTagline] = useState<string>(() => {
    return localStorage.getItem('heru_main_comp_tagline') || 'Keselamatan & Kesehatan Kerja Adalah Prioritas Utama';
  });
  const [mainCompPic, setMainCompPic] = useState<string>(() => {
    return localStorage.getItem('heru_main_comp_pic') || 'Ir. Bambang Hariyanto, M.K.K.K';
  });
  const [mainCompNoIzin, setMainCompNoIzin] = useState<string>(() => {
    return localStorage.getItem('heru_main_comp_no_izin') || 'KEP-782/K3-BINW/X/2024';
  });
  const [mainCompEmail, setMainCompEmail] = useState<string>(() => {
    return localStorage.getItem('heru_main_comp_email') || 'hse@sumberenerginusantara.co.id';
  });
  const [mainCompPhone, setMainCompPhone] = useState<string>(() => {
    return localStorage.getItem('heru_main_comp_phone') || '(021) 587-9921';
  });
  const [mainCompAddress, setMainCompAddress] = useState<string>(() => {
    return localStorage.getItem('heru_main_comp_address') || 'Kawasan Industri Terpadu Blok A4, Jakarta';
  });

  const handleSaveMainCompany = () => {
    localStorage.setItem('heru_main_comp_name', mainCompName);
    localStorage.setItem('heru_main_comp_tagline', mainCompTagline);
    localStorage.setItem('heru_main_comp_pic', mainCompPic);
    localStorage.setItem('heru_main_comp_no_izin', mainCompNoIzin);
    localStorage.setItem('heru_main_comp_email', mainCompEmail);
    localStorage.setItem('heru_main_comp_phone', mainCompPhone);
    localStorage.setItem('heru_main_comp_address', mainCompAddress);
    showToast(isEng ? 'Main company profile updated successfully' : 'Profil instansi induk berhasil diperbarui');
  };

  useEffect(() => {
    loadAllAdminData();
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadAllAdminData = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch Instansi (Companies) langsung dari Supabase
      const { data: compData, error: compErr } = await supabase
        .from('companies')
        .select('*')
        .order('name', { ascending: true });

      if (compErr) {
        console.error('Error fetching companies:', compErr);
      } else if (compData) {
        setCompanies(compData);
      }

      // 2. Fetch Unit Kerja (Departments) langsung dari Supabase
      const { data: deptData, error: deptErr } = await supabase
        .from('departments')
        .select('*')
        .order('company_name', { ascending: true })
        .order('name', { ascending: true });

      if (deptErr) {
        console.error('Error fetching departments:', deptErr);
      } else if (deptData) {
        setDepartments(deptData);
      }

      // 3. Fetch Profil Pekerja (Workers) langsung dari Supabase
      const { data: profData, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      const profileMap = new Map<string, UserProfile>();
      if (profErr) {
        console.error('Error fetching profiles:', profErr);
      } else if (profData) {
        setWorkers(profData);
        profData.forEach((p) => {
          if (p.id) profileMap.set(p.id, p);
        });
      }

      const attachWorkerProfile = (row: any) => {
        const prof = row?.user_id ? profileMap.get(row.user_id) : undefined;
        if (!prof) return row;
        return {
          ...row,
          profiles: prof,
          worker_name: prof.full_name || row.worker_name || '',
          employee_id: prof.employee_id || row.employee_id || '',
          company_name: prof.company_name || row.company_name || '',
          department_name: prof.department_name || row.department_name || '',
          job_role: prof.job_role || row.job_role || '',
        };
      };

      // 4. Fetch SEMUA data asesmen REBA dari database Supabase
      const { data: rebaData, error: rebaErr } = await supabase
        .from('reba_assessments')
        .select('*')
        .order('assessed_at', { ascending: false });

      if (rebaErr) {
        console.error('Error fetching REBA assessments:', rebaErr);
      } else if (rebaData) {
        setRebaAssessments(rebaData.map(attachWorkerProfile));
      }

      // 5. Fetch SEMUA data asesmen NBM dari database Supabase
      const { data: nbmData, error: nbmErr } = await supabase
        .from('nbm_assessments')
        .select('*')
        .order('assessed_at', { ascending: false });

      if (nbmErr) {
        console.error('Error fetching NBM assessments:', nbmErr);
      } else if (nbmData) {
        setNbmAssessments(nbmData.map(attachWorkerProfile));
      }

      // 6. Fetch SEMUA data catatan kesehatan (health_records) dari database Supabase
      const { data: healthData, error: healthErr } = await supabase
        .from('health_records')
        .select('*')
        .order('recorded_at', { ascending: false });

      if (healthErr) {
        console.error('Error fetching health records:', healthErr);
      } else if (healthData) {
        setHealthRecords(healthData.map(attachWorkerProfile));
      }
    } catch (e) {
      console.error('loadAllAdminData error:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // ==================== COMPANY HANDLERS ====================
  const handleOpenCompanyForm = (company?: CompanyItem) => {
    if (company) {
      setEditingCompany(company);
      setCompName(company.name);
      setCompIndustry(company.industry || '');
      setCompAddress(company.address || '');
      setCompPic(company.contact_person || '');
      setCompPhone(company.phone || '');
      setCompEmail(company.email || '');
      setCompIsActive(company.is_active ?? true);
    } else {
      setEditingCompany(null);
      setCompName('');
      setCompIndustry('');
      setCompAddress('');
      setCompPic('');
      setCompPhone('');
      setCompEmail('');
      setCompIsActive(true);
    }
    setCompFormError(null);
    setShowCompanyModal(true);
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    const formatted = formatSmartTitle(compName.trim());
    if (!formatted) {
      setCompFormError(isEng ? 'Company name is required' : 'Nama instansi wajib diisi');
      return;
    }
    if (!compIndustry.trim()) {
      setCompFormError(isEng ? 'Industry sector is required' : 'Sektor industri wajib diisi');
      return;
    }

    const duplicate = companies.some(
      (c) =>
        c.name.trim().toLowerCase() === formatted.toLowerCase() &&
        (!editingCompany || c.id !== editingCompany.id)
    );
    if (duplicate) {
      setCompFormError(
        isEng
          ? `Company "${formatted}" is already registered!`
          : `Nama instansi "${formatted}" sudah terdaftar, gunakan nama lain!`
      );
      return;
    }

    try {
      if (editingCompany) {
        const { error } = await supabase
          .from('companies')
          .update({
            name: formatted,
            industry: compIndustry.trim(),
            address: compAddress.trim(),
            contact_person: compPic.trim(),
            phone: compPhone.trim(),
            email: compEmail.trim(),
            is_active: compIsActive,
          })
          .eq('id', editingCompany.id);

        if (error) throw error;
        showToast(isEng ? 'Company updated successfully!' : 'Instansi berhasil diperbarui!');
      } else {
        const { error } = await supabase.from('companies').insert({
          name: formatted,
          industry: compIndustry.trim(),
          address: compAddress.trim(),
          contact_person: compPic.trim(),
          phone: compPhone.trim(),
          email: compEmail.trim(),
          is_active: compIsActive,
        });

        if (error) throw error;
        showToast(isEng ? 'New company added successfully!' : 'Instansi baru berhasil ditambahkan!');
      }

      setShowCompanyModal(false);
      loadAllAdminData();
    } catch (err: any) {
      console.error('Save company error:', err);
      setCompFormError(err.message || 'Gagal menyimpan instansi ke database');
    }
  };

  const handleToggleCompanyStatus = async (company: CompanyItem) => {
    const newStatus = !(company.is_active ?? true);
    // Optimistic UI update
    setCompanies((prev) =>
      prev.map((c) => (c.id === company.id ? { ...c, is_active: newStatus } : c))
    );

    try {
      const { error } = await supabase
        .from('companies')
        .update({ is_active: newStatus })
        .eq('id', company.id);

      if (error) throw error;
      showToast(
        newStatus
          ? `Instansi ${company.name} diaktifkan`
          : `Instansi ${company.name} dinonaktifkan`
      );
    } catch (err) {
      console.error('Toggle status error:', err);
      // Revert if failed
      loadAllAdminData();
    }
  };

  // ==================== DEPARTMENT HANDLERS ====================
  const handleOpenDeptForm = (dept?: DepartmentItem) => {
    const defaultComp =
      dept?.company_name || (companies.length > 0 ? companies[0].name : '');
    if (dept) {
      setEditingDept(dept);
      setDeptName(dept.name);
      setDeptCompanyName(dept.company_name || defaultComp);
      setDeptOfficer(dept.k3_officer || '');
    } else {
      setEditingDept(null);
      setDeptName('');
      setDeptCompanyName(defaultComp);
      setDeptOfficer('');
    }
    setDeptFormError(null);
    setShowDeptModal(true);
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    const formatted = formatSmartTitle(deptName.trim());
    if (!formatted) {
      setDeptFormError(isEng ? 'Department name is required' : 'Nama departemen wajib diisi');
      return;
    }
    if (!deptCompanyName.trim()) {
      setDeptFormError(isEng ? 'Please select a parent company' : 'Pilih instansi induk');
      return;
    }

    const matchedComp = companies.find((c) => c.name === deptCompanyName);
    const companyId = matchedComp ? matchedComp.id : null;

    try {
      if (editingDept) {
        const { error } = await supabase
          .from('departments')
          .update({
            name: formatted,
            company_id: companyId,
            company_name: deptCompanyName.trim(),
            k3_officer: deptOfficer.trim(),
          })
          .eq('id', editingDept.id);

        if (error) throw error;
        showToast(isEng ? 'Department updated successfully!' : 'Departemen berhasil diperbarui!');
      } else {
        const { error } = await supabase.from('departments').insert({
          name: formatted,
          company_id: companyId,
          company_name: deptCompanyName.trim(),
          k3_officer: deptOfficer.trim(),
        });

        if (error) throw error;
        showToast(isEng ? 'Department added successfully!' : 'Departemen baru berhasil ditambahkan!');
      }

      setShowDeptModal(false);
      loadAllAdminData();
    } catch (err: any) {
      console.error('Save department error:', err);
      setDeptFormError(err.message || 'Gagal menyimpan departemen ke database');
    }
  };

  // ==================== DELETE HANDLERS ====================
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    try {
      if (deleteTarget.type === 'company') {
        const { error } = await supabase
          .from('companies')
          .delete()
          .eq('id', deleteTarget.id);
        if (error) throw error;
        showToast(`Instansi ${deleteTarget.name} berhasil dihapus`);
      } else if (deleteTarget.type === 'dept') {
        const { error } = await supabase
          .from('departments')
          .delete()
          .eq('id', deleteTarget.id);
        if (error) throw error;
        showToast(`Departemen ${deleteTarget.name} berhasil dihapus`);
      }
      setDeleteTarget(null);
      loadAllAdminData();
    } catch (err: any) {
      console.error('Delete error:', err);
      showToast('Gagal menghapus data: ' + (err.message || 'Terjadi kesalahan'));
    }
  };

  // Filtered lists
  const filteredCompanies = companies.filter((c) => {
    const q = companySearch.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.industry && c.industry.toLowerCase().includes(q)) ||
      (c.address && c.address.toLowerCase().includes(q))
    );
  });

  const filteredDepts = departments.filter((d) => {
    const q = deptSearch.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      (d.company_name && d.company_name.toLowerCase().includes(q)) ||
      (d.k3_officer && d.k3_officer.toLowerCase().includes(q))
    );
  });

  const uniqueCompanyNames = Array.from(
    new Set(companies.filter((c) => c.is_active !== false).map((c) => c.name))
  );

  // Combine REBA and NBM assessments for Tab 3 (Sama Persis Flutter)
  const combinedAssessments = React.useMemo(() => {
    const list: Array<{
      id: string;
      type: 'REBA' | 'NBM';
      score: number;
      riskLevel: string;
      action: string;
      workerName: string;
      companyName: string;
      deptName: string;
      date: Date;
      raw: any;
    }> = [];

    // Lookup map untuk pencarian profil pekerja secepat O(1)
    const workerMap = new Map<string, UserProfile>();
    workers.forEach((w) => {
      if (w.id) workerMap.set(w.id, w);
    });

    // 1. Map data REBA dari database Supabase
    rebaAssessments.forEach((r) => {
      const matched = workerMap.get(r.user_id);
      const workerName = (r.profiles?.full_name || matched?.full_name || '').trim();
      const compName = (r.profiles?.company_name || matched?.company_name || '').trim();
      const deptName = (r.profiles?.department_name || matched?.department_name || '').trim();

      list.push({
        id: r.id,
        type: 'REBA',
        score: r.final_score ?? 0,
        riskLevel: r.risk_level || 'Sedang',
        action: r.action || 'Investigasi menyeluruh stasiun kerja dan postur',
        workerName: workerName.length > 0 ? workerName : 'Pekerja K3',
        companyName: compName.length > 0 ? compName : '-',
        deptName: deptName.length > 0 ? deptName : '-',
        date: r.assessed_at ? new Date(r.assessed_at) : new Date(),
        raw: r,
      });
    });

    // 2. Map data NBM dari database Supabase
    nbmAssessments.forEach((n) => {
      const matched = workerMap.get(n.user_id);
      const workerName = (n.profiles?.full_name || matched?.full_name || '').trim();
      const compName = (n.profiles?.company_name || matched?.company_name || '').trim();
      const deptName = (n.profiles?.department_name || matched?.department_name || '').trim();

      list.push({
        id: n.id,
        type: 'NBM',
        score: n.total_score ?? 0,
        riskLevel: n.risk_level || 'Sedang',
        action: n.action || 'Pertahankan postur kerja ergonomis dan lakukan peregangan rutin.',
        workerName: workerName.length > 0 ? workerName : 'Pekerja K3',
        companyName: compName.length > 0 ? compName : '-',
        deptName: deptName.length > 0 ? deptName : '-',
        date: n.assessed_at ? new Date(n.assessed_at) : new Date(),
        raw: n,
      });
    });

    // Urutkan tanggal terbaru (sama persis dengan Flutter)
    list.sort((a, b) => b.date.getTime() - a.date.getTime());
    return list;
  }, [rebaAssessments, nbmAssessments, workers]);

  // Statistik 100% dinamis dari database Supabase (REBA >= 8 atau NBM >= 71)
  const totalRebaCount = rebaAssessments.length;
  const totalNbmCount = nbmAssessments.length;
  const totalHighRiskCount = combinedAssessments.filter((a) =>
    a.type === 'REBA' ? a.score >= 8 : a.score >= 71
  ).length;

  const filteredAssessments = combinedAssessments.filter((item) => {
    if (assessmentFilter === 'REBA') return item.type === 'REBA';
    if (assessmentFilter === 'NBM') return item.type === 'NBM';
    if (assessmentFilter === 'Risiko Tinggi') {
      return item.type === 'REBA' ? item.score >= 8 : item.score >= 71;
    }
    return true;
  });

  const reportScopeData = React.useMemo(() => {
    const workerMap = new Map<string, UserProfile>();
    workers.forEach((w) => {
      if (w.id) workerMap.set(w.id, w);
    });

    const isFiltered = selectedReportCompany !== 'Semua' && selectedReportCompany.trim() !== '';
    const targetLower = selectedReportCompany.toLowerCase().trim();
    const resolveCompany = (item: any) =>
      (item.company_name || item.profiles?.company_name || (item.user_id ? workerMap.get(item.user_id)?.company_name : '') || '')
        .toString()
        .toLowerCase()
        .trim();

    return {
      isFiltered,
      targetLabel: isFiltered ? selectedReportCompany : (isEng ? 'All Companies' : 'Semua Perusahaan'),
      fWorkers: isFiltered
        ? workers.filter((w) => (w.company_name || '').toLowerCase().trim() === targetLower)
        : workers,
      fHealth: isFiltered
        ? healthRecords.filter((h) => resolveCompany(h) === targetLower)
        : healthRecords,
      fReba: isFiltered
        ? rebaAssessments.filter((r) => resolveCompany(r) === targetLower)
        : rebaAssessments,
      fNbm: isFiltered
        ? nbmAssessments.filter((n) => resolveCompany(n) === targetLower)
        : nbmAssessments,
      fCompanies: isFiltered
        ? companies.filter((c) => (c.name || '').toLowerCase().trim() === targetLower)
        : companies,
      fDepts: isFiltered
        ? departments.filter((d) => (d.company_name || '').toLowerCase().trim() === targetLower)
        : departments,
    };
  }, [workers, healthRecords, rebaAssessments, nbmAssessments, companies, departments, selectedReportCompany, isEng]);

  const renderCompanyScopeSelector = () => (
    <div
      style={{
        backgroundColor: isPic ? '#F0FDF4' : '#F8FAFC',
        border: `1.5px solid ${isPic ? '#86EFAC' : '#E2E8F0'}`,
        borderRadius: 14,
        padding: '12px 14px',
        marginBottom: 4,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: '#0F172A' }}>
            {isEng ? '🏢 Data Scope / Company' : '🏢 Lingkup Data Perusahaan'}
          </span>
          <span
            style={{
              fontSize: 9.5,
              fontWeight: 800,
              backgroundColor: isPic ? '#16A34A' : '#0284C7',
              color: '#FFFFFF',
              padding: '1px 6px',
              borderRadius: 4,
            }}
          >
            {isPic ? 'HAK AKSES PIC (TERKUNCI)' : 'ADMIN GLOBAL'}
          </span>
        </div>
      </div>

      {isPic ? (
        <div style={{ fontSize: 12.5, fontWeight: 700, color: '#15803D' }}>
          🔒 {userCompany || 'Perusahaan PIC'}
          <div style={{ fontSize: 10.5, fontWeight: 500, color: '#475569', marginTop: 2 }}>
            {isEng
              ? 'Reports are restricted strictly to your company data.'
              : 'Penarikan data laporan diisolasi khusus untuk data perusahaan Anda.'}
          </div>
        </div>
      ) : (
        <select
          value={selectedReportCompany}
          onChange={(e) => setSelectedReportCompany(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 10px',
            borderRadius: 8,
            border: '1px solid #CBD5E1',
            fontSize: 12.5,
            fontWeight: 700,
            color: '#0F172A',
            backgroundColor: '#FFFFFF',
          }}
        >
          <option value="Semua">
            {isEng ? '🌐 All Companies (Global / Complete)' : '🌐 Semua Perusahaan (Global / Lengkap)'}
          </option>
          {companies.map((c) => (
            <option key={c.id} value={c.name}>
              🏢 {c.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );

  return (
    <div
      className="fade-in"
      style={{
        width: '100%',
        minHeight: '100vh',
        backgroundColor: '#F8FAFC',
        display: 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        position: 'relative',
      }}
    >
      {/* Toast Alert */}
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            top: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            padding: '10px 18px',
            borderRadius: 12,
            fontSize: 12.5,
            fontWeight: 700,
            zIndex: 1000,
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <CheckCircle2 size={16} color="#10B981" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ==================== 1. APP BAR ==================== */}
      <header
        style={{
          width: '100%',
          height: 64,
          backgroundColor: '#FFFFFF',
          borderBottom: '1px solid #E2E8F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 16px',
          position: 'sticky',
          top: 0,
          zIndex: 50,
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Back to Worker View Button */}
          <button
            onClick={onBackToHome}
            type="button"
            title="Kembali ke Beranda"
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              backgroundColor: '#F8FAFC',
              border: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#0F172A',
            }}
          >
            <ArrowLeft size={18} />
          </button>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span
                style={{
                  fontSize: 16.5,
                  fontWeight: 800,
                  color: '#0F172A',
                  letterSpacing: -0.3,
                }}
              >
                Panel Administrator
              </span>
              <span
                style={{
                  backgroundColor: '#0F172A',
                  color: '#FFFFFF',
                  fontSize: 8.5,
                  fontWeight: 800,
                  padding: '2px 5px',
                  borderRadius: 5,
                  letterSpacing: 0.5,
                }}
              >
                K3
              </span>
            </div>
            <p
              style={{
                fontSize: 10.5,
                fontWeight: 500,
                color: '#64748B',
                margin: '1px 0 0 0',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: 220,
              }}
            >
              Kelola instansi, unit kerja &amp; master profil
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {/* Help Button */}
          <button
            onClick={() => setShowHelpModal(true)}
            type="button"
            title="Panduan Administrator"
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              backgroundColor: '#F8FAFC',
              border: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#64748B',
            }}
          >
            <HelpCircle size={18} />
          </button>

          {/* Logout Button */}
          <button
            onClick={() => setShowLogoutModal(true)}
            type="button"
            title="Keluar (Logout)"
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              backgroundColor: '#FEE2E2',
              border: '1px solid #FECACA',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#DC2626',
            }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <div
        style={{
          width: '100%',
          maxWidth: 520,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          paddingBottom: 40,
        }}
      >
        {/* ==================== 2. KPI STATS BANNER ==================== */}
        <div style={{ padding: '14px 16px 10px 16px' }}>
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              border: '1px solid #E2E8F0',
              padding: '14px',
              boxShadow: '0 4px 14px rgba(15, 23, 42, 0.04)',
            }}
          >
            {/* Banner Top Row */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    backgroundColor: '#10B981',
                  }}
                />
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: 0.8,
                    color: '#64748B',
                  }}
                >
                  RINGKASAN DATA MASTER
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  loadAllAdminData();
                  showToast('Menyinkronkan data langsung dari Supabase...');
                }}
                disabled={isLoading}
                title="Sinkronkan data dari database Supabase"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '3px 8px',
                  backgroundColor: '#F1F5F9',
                  borderRadius: 6,
                  border: '1px solid #E2E8F0',
                  fontSize: 9.5,
                  fontWeight: 600,
                  color: '#475569',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <RefreshCw
                  size={10}
                  style={{
                    animation: isLoading ? 'spin 1s linear infinite' : 'none',
                  }}
                />
                <span>{isLoading ? 'Menyinkron...' : 'Tersinkron'}</span>
              </button>
            </div>

            {/* 3 Metric Columns */}
            <div style={{ display: 'flex', alignItems: 'center' }}>
              {/* Instansi */}
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <div
                  style={{
                    padding: 7,
                    backgroundColor: '#EFF6FF',
                    borderRadius: 9,
                    color: '#2563EB',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Building2 size={16} />
                </div>
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0F172A', lineHeight: 1 }}>
                    {companies.length}
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: '#64748B', marginTop: 2 }}>
                    Instansi
                  </div>
                </div>
              </div>

              <div style={{ height: 32, width: 1, backgroundColor: '#E2E8F0' }} />

              {/* Unit Kerja */}
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <div
                  style={{
                    padding: 7,
                    backgroundColor: '#F0FDF4',
                    borderRadius: 9,
                    color: '#16A34A',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Users size={16} />
                </div>
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0F172A', lineHeight: 1 }}>
                    {departments.length}
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: '#64748B', marginTop: 2 }}>
                    Unit Kerja
                  </div>
                </div>
              </div>

              <div style={{ height: 32, width: 1, backgroundColor: '#E2E8F0' }} />

              {/* Pekerja */}
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <div
                  style={{
                    padding: 7,
                    backgroundColor: '#FFFBEB',
                    borderRadius: 9,
                    color: '#D97706',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Contact size={16} />
                </div>
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0F172A', lineHeight: 1 }}>
                    {workers.length}
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: '#64748B', marginTop: 2 }}>
                    Pekerja
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ==================== 3. MODERN TAB BAR ==================== */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderBottom: '1px solid #E2E8F0',
            overflowX: 'auto',
            display: 'flex',
            padding: '0 8px',
          }}
        >
          {[
            { id: 0, label: 'Instansi', icon: Building2 },
            { id: 1, label: 'Unit Kerja', icon: Users },
            { id: 2, label: 'Pekerja', icon: Contact },
            { id: 3, label: 'Asesmen & Rumus', icon: BarChart3 },
            { id: 4, label: 'Master K3', icon: SlidersHorizontal },
            { id: 5, label: 'Laporan', icon: FileSpreadsheet },
          ].map((tab) => {
            const IconComp = tab.icon;
            const isSel = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === 5) {
                    setShowExportModal(true);
                  }
                }}
                type="button"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  padding: '10px 14px',
                  backgroundColor: 'transparent',
                  border: 'none',
                  borderBottom: isSel ? '3px solid #0F172A' : '3px solid transparent',
                  color: isSel ? '#0F172A' : '#64748B',
                  fontWeight: isSel ? 800 : 600,
                  fontSize: 11.5,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  minWidth: 76,
                  transition: 'all 0.15s ease',
                }}
              >
                <IconComp size={18} color={isSel ? '#0F172A' : '#64748B'} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ==================== 4. TAB CONTENTS ==================== */}
        <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* ==================== TAB 0: INSTANSI ==================== */}
          {activeTab === 0 && (
            <>
              {/* Banner Info */}
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 14,
                  border: '1px solid #E2E8F0',
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    padding: 8,
                    backgroundColor: '#F1F5F9',
                    borderRadius: 10,
                    color: '#0F172A',
                  }}
                >
                  <Building2 size={18} />
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                    Pengaturan Instansi Profil
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 500, color: '#64748B', marginTop: 2, lineHeight: 1.35 }}>
                    Setiap instansi yang ditambahkan di sini akan langsung muncul di formulir Profil Pekerja.
                  </div>
                </div>
              </div>

              {/* Search Bar & Add Button */}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <div
                  style={{
                    flex: 1,
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: 12,
                    padding: '8px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Search size={16} color="#94A3B8" />
                  <input
                    type="text"
                    value={companySearch}
                    onChange={(e) => setCompanySearch(e.target.value)}
                    placeholder="Cari instansi atau sektor..."
                    style={{
                      border: 'none',
                      outline: 'none',
                      fontSize: 12.5,
                      fontWeight: 600,
                      width: '100%',
                      backgroundColor: 'transparent',
                    }}
                  />
                  {companySearch && (
                    <button
                      onClick={() => setCompanySearch('')}
                      style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
                    >
                      <X size={14} color="#94A3B8" />
                    </button>
                  )}
                </div>

                <button
                  onClick={() => handleOpenCompanyForm()}
                  type="button"
                  style={{
                    backgroundColor: '#0F172A',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: 12,
                    padding: '10px 14px',
                    fontSize: 12.5,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.15)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Plus size={16} />
                  <span>Tambah</span>
                </button>
              </div>

              {/* Company Cards List */}
              {isLoading ? (
                <div style={{ textAlign: 'center', padding: '30px 0', color: '#64748B', fontSize: 13 }}>
                  Memuat data instansi...
                </div>
              ) : filteredCompanies.length === 0 ? (
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: 16,
                    border: '1px dashed #CBD5E1',
                    padding: '36px 20px',
                    textAlign: 'center',
                  }}
                >
                  <Building2 size={36} color="#94A3B8" style={{ margin: '0 auto 10px' }} />
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>
                    Tidak Ada Instansi Ditemukan
                  </div>
                  <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 4 }}>
                    Tambahkan instansi baru menggunakan tombol "Tambah" di atas.
                  </div>
                </div>
              ) : (
                filteredCompanies.map((company) => {
                  const isActive = company.is_active ?? true;
                  return (
                    <div
                      key={company.id}
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderRadius: 16,
                        border: isActive ? '1.2px solid #E2E8F0' : '1.2px solid #F1F5F9',
                        padding: 14,
                        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          {/* Initials Avatar */}
                          <div
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: 12,
                              backgroundColor: isActive ? '#F1F5F9' : '#F8FAFC',
                              border: isActive ? '1px solid #CBD5E1' : '1px solid #E2E8F0',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 18,
                              fontWeight: 800,
                              color: isActive ? '#0F172A' : '#94A3B8',
                            }}
                          >
                            {company.name.charAt(0).toUpperCase()}
                          </div>

                          <div>
                            <div
                              style={{
                                fontSize: 14.5,
                                fontWeight: 800,
                                color: isActive ? '#0F172A' : '#94A3B8',
                              }}
                            >
                              {company.name}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                              {company.industry && (
                                <span
                                  style={{
                                    backgroundColor: '#F1F5F9',
                                    color: '#475569',
                                    fontSize: 10.5,
                                    fontWeight: 600,
                                    padding: '2px 7px',
                                    borderRadius: 6,
                                  }}
                                >
                                  {company.industry}
                                </span>
                              )}
                              <span
                                style={{
                                  backgroundColor: isActive ? '#DCFCE7' : '#FEE2E2',
                                  color: isActive ? '#16A34A' : '#DC2626',
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: '2px 6px',
                                  borderRadius: 6,
                                }}
                              >
                                {isActive ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Status Switch */}
                        <label style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={isActive}
                            onChange={() => handleToggleCompanyStatus(company)}
                            style={{ display: 'none' }}
                          />
                          <div
                            style={{
                              width: 38,
                              height: 22,
                              backgroundColor: isActive ? '#0F172A' : '#CBD5E1',
                              borderRadius: 12,
                              position: 'relative',
                              transition: 'all 0.2s ease',
                            }}
                          >
                            <div
                              style={{
                                width: 18,
                                height: 18,
                                backgroundColor: '#FFFFFF',
                                borderRadius: '50%',
                                position: 'absolute',
                                top: 2,
                                left: isActive ? 18 : 2,
                                transition: 'all 0.2s ease',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                              }}
                            />
                          </div>
                        </label>
                      </div>

                      {/* Extra Info: Address / PIC */}
                      {(company.address || company.contact_person) && (
                        <div
                          style={{
                            borderTop: '1px solid #F1F5F9',
                            paddingTop: 8,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                          }}
                        >
                          {company.address && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#64748B' }}>
                              <MapPin size={13} color="#94A3B8" />
                              <span>{company.address}</span>
                            </div>
                          )}
                          {company.contact_person && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#64748B' }}>
                              <UserCheck size={13} color="#94A3B8" />
                              <span>
                                PIC K3: {company.contact_person}{' '}
                                {company.phone ? `(${company.phone})` : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Card Action Row */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'flex-end',
                          alignItems: 'center',
                          gap: 12,
                          borderTop: '1px solid #F8FAFC',
                          paddingTop: 4,
                        }}
                      >
                        <button
                          onClick={() => handleOpenCompanyForm(company)}
                          type="button"
                          style={{
                            backgroundColor: 'transparent',
                            border: 'none',
                            color: '#0F172A',
                            fontSize: 12,
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            cursor: 'pointer',
                            padding: '4px 6px',
                          }}
                        >
                          <Edit2 size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() =>
                            setDeleteTarget({
                              type: 'company',
                              id: company.id,
                              name: company.name,
                            })
                          }
                          type="button"
                          style={{
                            backgroundColor: 'transparent',
                            border: 'none',
                            color: '#EF4444',
                            fontSize: 12,
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            cursor: 'pointer',
                            padding: '4px 6px',
                          }}
                        >
                          <Trash2 size={14} />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {/* ==================== TAB 1: UNIT KERJA / DEPARTEMEN ==================== */}
          {activeTab === 1 && (
            <>
              {/* Banner Info */}
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 14,
                  border: '1px solid #E2E8F0',
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    padding: 8,
                    backgroundColor: '#F1F5F9',
                    borderRadius: 10,
                    color: '#0F172A',
                  }}
                >
                  <Users size={18} />
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                    Master Unit &amp; Departemen
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 500, color: '#64748B', marginTop: 2, lineHeight: 1.35 }}>
                    Daftar departemen ini akan tersinkronisasi langsung pada pilihan dropdown Unit Kerja di Profil Pekerja.
                  </div>
                </div>
              </div>

              {/* Search Bar & Add Button */}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <div
                  style={{
                    flex: 1,
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: 12,
                    padding: '8px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Search size={16} color="#94A3B8" />
                  <input
                    type="text"
                    value={deptSearch}
                    onChange={(e) => setDeptSearch(e.target.value)}
                    placeholder="Cari departemen atau instansi..."
                    style={{
                      border: 'none',
                      outline: 'none',
                      fontSize: 12.5,
                      fontWeight: 600,
                      width: '100%',
                      backgroundColor: 'transparent',
                    }}
                  />
                  {deptSearch && (
                    <button
                      onClick={() => setDeptSearch('')}
                      style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
                    >
                      <X size={14} color="#94A3B8" />
                    </button>
                  )}
                </div>

                <button
                  onClick={() => handleOpenDeptForm()}
                  type="button"
                  style={{
                    backgroundColor: '#0F172A',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: 12,
                    padding: '10px 14px',
                    fontSize: 12.5,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.15)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Plus size={16} />
                  <span>Tambah</span>
                </button>
              </div>

              {/* Departments Cards List */}
              {isLoading ? (
                <div style={{ textAlign: 'center', padding: '30px 0', color: '#64748B', fontSize: 13 }}>
                  Memuat data departemen...
                </div>
              ) : filteredDepts.length === 0 ? (
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: 16,
                    border: '1px dashed #CBD5E1',
                    padding: '36px 20px',
                    textAlign: 'center',
                  }}
                >
                  <Layers size={36} color="#94A3B8" style={{ margin: '0 auto 10px' }} />
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>
                    Tidak Ada Departemen
                  </div>
                  <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 4 }}>
                    Gunakan tombol "Tambah" untuk menambahkan unit atau departemen baru.
                  </div>
                </div>
              ) : (
                filteredDepts.map((dept) => (
                  <div
                    key={dept.id}
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: 16,
                      border: '1.2px solid #E2E8F0',
                      padding: 14,
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 10,
                            backgroundColor: '#F1F5F9',
                            border: '1px solid #E2E8F0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#0F172A',
                          }}
                        >
                          <Layers size={20} />
                        </div>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
                            {dept.name}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                            <Building2 size={13} color="#64748B" />
                            <span style={{ fontSize: 11.5, fontWeight: 600, color: '#475569' }}>
                              {dept.company_name || 'Instansi Terdaftar'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button
                          onClick={() => handleOpenDeptForm(dept)}
                          type="button"
                          title="Edit Departemen"
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 6,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#1E293B',
                          }}
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() =>
                            setDeleteTarget({
                              type: 'dept',
                              id: dept.id,
                              name: dept.name,
                            })
                          }
                          type="button"
                          title="Hapus Departemen"
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 6,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#EF4444',
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    {dept.k3_officer && (
                      <div
                        style={{
                          backgroundColor: '#F0F9FF',
                          borderRadius: 8,
                          border: '1px solid #BAE6FD',
                          padding: '6px 10px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 4,
                        }}
                      >
                        <CheckCircle2 size={14} color="#0284C7" />
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#0369A1' }}>
                          PIC K3: {dept.k3_officer}
                        </span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </>
          )}

          {/* ==================== TAB 2: PEKERJA (TAHAP 2 STEP PREVIEW) ==================== */}
          {activeTab === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 14,
                  border: '1px solid #E2E8F0',
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
              >
                <div style={{ padding: 8, backgroundColor: '#EFF6FF', borderRadius: 10, color: '#2563EB' }}>
                  <Contact size={18} />
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                    Direktori Pekerja Terdaftar ({workers.length} Pekerja)
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 500, color: '#64748B', marginTop: 2, lineHeight: 1.35 }}>
                    Data pekerja yang terhubung dengan akun Supabase dan formulir identitas K3.
                  </div>
                </div>
              </div>

              {/* Search & Actions */}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <div
                  style={{
                    flex: 1,
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: 12,
                    padding: '8px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Search size={16} color="#94A3B8" />
                  <input
                    type="text"
                    value={workerSearch}
                    onChange={(e) => setWorkerSearch(e.target.value)}
                    placeholder="Cari nama pekerja, divisi, atau instansi..."
                    style={{
                      border: 'none',
                      outline: 'none',
                      fontSize: 12.5,
                      fontWeight: 600,
                      width: '100%',
                      backgroundColor: 'transparent',
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowCredentialsModal(true)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '9px 13px',
                    backgroundColor: '#CCFBF1',
                    color: '#0D9488',
                    border: '1px solid #99F6E4',
                    borderRadius: 12,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <KeyRound size={15} />
                  <span>{isEng ? 'Accounts & Keys' : 'Akun & Sandi'}</span>
                </button>
              </div>

              {/* Workers list */}
              {workers
                .filter((w) => {
                  const q = workerSearch.toLowerCase();
                  return (
                    (w.full_name && w.full_name.toLowerCase().includes(q)) ||
                    (w.company_name && w.company_name.toLowerCase().includes(q)) ||
                    (w.department_name && w.department_name.toLowerCase().includes(q))
                  );
                })
                .map((worker) => (
                  <div
                    key={worker.id}
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: 16,
                      border: '1.2px solid #E2E8F0',
                      padding: 14,
                      boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: '50%',
                            backgroundColor: worker.gender === 'Perempuan' ? '#FCE7F3' : '#DBEAFE',
                            color: worker.gender === 'Perempuan' ? '#DB2777' : '#2563EB',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: 14,
                          }}
                        >
                          {worker.full_name ? worker.full_name.charAt(0).toUpperCase() : 'W'}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span style={{ fontSize: 13.5, fontWeight: 800, color: '#0F172A' }}>
                              {worker.full_name || 'Pengguna Baru'}
                            </span>
                            <CheckCircle2 size={14} color="#10B981" />
                          </div>
                          <span style={{ fontSize: 11, fontWeight: 500, color: '#64748B' }}>
                            {worker.job_role || (worker.role === 'admin' ? 'HSE Administrator' : 'Operator')}
                          </span>
                        </div>
                      </div>

                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: 6,
                          backgroundColor: worker.role === 'admin' ? '#0F172A' : '#EFF6FF',
                          color: worker.role === 'admin' ? '#FFFFFF' : '#2563EB',
                        }}
                      >
                        {worker.role === 'admin' ? 'ADMIN' : 'PEKERJA'}
                      </span>
                    </div>

                    <div
                      style={{
                        backgroundColor: '#F8FAFC',
                        borderRadius: 10,
                        border: '1px solid #E2E8F0',
                        padding: '8px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 9.5, color: '#94A3B8', fontWeight: 600 }}>Instansi</div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#1E293B' }}>
                          {worker.company_name || '-'}
                        </div>
                      </div>
                      <div style={{ width: 1, height: 24, backgroundColor: '#E2E8F0' }} />
                      <div>
                        <div style={{ fontSize: 9.5, color: '#94A3B8', fontWeight: 600 }}>Unit Kerja</div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#1E293B' }}>
                          {worker.department_name || '-'}
                        </div>
                      </div>
                    </div>

                    {/* Baris Email & Kredensial Login */}
                    <div
                      style={{
                        backgroundColor: '#F1F5F9',
                        borderRadius: 10,
                        padding: '7px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: 1 }}>
                        <Mail size={13} color="#0D9488" style={{ flexShrink: 0 }} />
                        <span
                          style={{
                            fontSize: 11.5,
                            fontWeight: 600,
                            color: '#334155',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {(worker.email || '').trim() || 'Email belum tersinkron'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                            padding: '2px 6px',
                            backgroundColor: '#DCFCE7',
                            color: '#16A34A',
                            borderRadius: 4,
                            fontSize: 9.5,
                            fontWeight: 700,
                          }}
                        >
                          <Lock size={10} />
                          Sandi Aman
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyWorkerCredentials(worker)}
                          title="Salin Kredensial"
                          style={{
                            border: 'none',
                            backgroundColor: '#E2E8F0',
                            borderRadius: 4,
                            padding: '3px 6px',
                            fontSize: 10,
                            fontWeight: 700,
                            color: '#334155',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 3,
                            fontFamily: 'inherit',
                          }}
                        >
                          <Copy size={11} />
                          <span>Salin</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* ==================== TAB 3: ASESMEN & RUMUS (SAMA PERSIS SCREENSHOT 3) ==================== */}
          {activeTab === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Header Info Card */}
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 16,
                  border: '1px solid #E2E8F0',
                  padding: '14px 16px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    padding: 8,
                    backgroundColor: '#F1F5F9',
                    borderRadius: 12,
                    color: '#0F172A',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <BarChart3 size={20} />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
                    Hasil Asesmen &amp; Rumus Ergonomi
                  </div>
                  <div style={{ fontSize: 11.5, fontWeight: 500, color: '#64748B', marginTop: 3, lineHeight: 1.4 }}>
                    Pantau seluruh hasil penilaian REBA dan NBM yang diisi para pekerja. Ketuk kartu asesmen untuk melihat rincian rumus perhitungan dan tindakan K3.
                  </div>
                </div>
              </div>

              {/* 3 KPI Stats Row (Sama Persis Flutter) */}
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 16,
                  border: '1px solid #E2E8F0',
                  padding: '12px 14px',
                  display: 'flex',
                  gap: 8,
                }}
              >
                <div
                  style={{
                    flex: 1,
                    backgroundColor: '#E0F2FE',
                    borderRadius: 12,
                    padding: '10px 6px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 18, fontWeight: 900, color: '#0284C7' }}>
                    {totalRebaCount}
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#0369A1', marginTop: 2 }}>
                    Total REBA
                  </div>
                </div>

                <div
                  style={{
                    flex: 1,
                    backgroundColor: '#F3E8FF',
                    borderRadius: 12,
                    padding: '10px 6px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 18, fontWeight: 900, color: '#7C3AED' }}>
                    {totalNbmCount}
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#6D28D9', marginTop: 2 }}>
                    Total NBM
                  </div>
                </div>

                <div
                  style={{
                    flex: 1,
                    backgroundColor: '#FEE2E2',
                    borderRadius: 12,
                    padding: '10px 6px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 18, fontWeight: 900, color: '#DC2626' }}>
                    {totalHighRiskCount}
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#B91C1C', marginTop: 2 }}>
                    Risiko Tinggi
                  </div>
                </div>
              </div>

              {/* Filter Chips (Semua, REBA, NBM, Risiko Tinggi) */}
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
                {(['Semua', 'REBA', 'NBM', 'Risiko Tinggi'] as const).map((filter) => {
                  const isSel = assessmentFilter === filter;
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setAssessmentFilter(filter)}
                      style={{
                        padding: '6px 14px',
                        borderRadius: 20,
                        backgroundColor: isSel ? '#0F172A' : '#FFFFFF',
                        color: isSel ? '#FFFFFF' : '#475569',
                        border: isSel ? '1px solid #0F172A' : '1px solid #CBD5E1',
                        fontSize: 11.5,
                        fontWeight: isSel ? 800 : 600,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {filter}
                    </button>
                  );
                })}
              </div>

              {/* Assessment Cards List */}
              {filteredAssessments.length === 0 ? (
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: 16,
                    border: '1px dashed #CBD5E1',
                    padding: '36px 20px',
                    textAlign: 'center',
                    color: '#64748B',
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#0F172A' }}>
                    Belum Ada Data Asesmen
                  </div>
                  <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 4 }}>
                    Belum ada data pengisian REBA atau NBM pekerja yang tersimpan.
                  </div>
                </div>
              ) : (
                filteredAssessments.map((item) => {
                  const isReba = item.type === 'REBA';
                  const isHigh = item.riskLevel.toLowerCase().includes('tinggi');
                  const scoreColor = isHigh ? '#EA580C' : isReba ? '#0284C7' : '#7C3AED';
                  const scoreBg = isHigh ? '#FFF7ED' : isReba ? '#F0F9FF' : '#FAF5FF';
                  const scoreBorder = isHigh ? '#FDBA74' : isReba ? '#BAE6FD' : '#E9D5FF';

                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedAssessmentModal(item)}
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderRadius: 16,
                        border: '1.2px solid #E2E8F0',
                        padding: 14,
                        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                        {/* Squircle Badge (Sama Persis Flutter) */}
                        <div
                          style={{
                            width: 48,
                            height: 48,
                            borderRadius: 12,
                            backgroundColor: scoreBg,
                            border: `1.5px solid ${scoreBorder}`,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <span style={{ fontSize: 16, fontWeight: 900, color: scoreColor, lineHeight: 1 }}>
                            {item.score}
                          </span>
                          <span style={{ fontSize: 8.5, fontWeight: 800, color: scoreColor, marginTop: 1 }}>
                            {item.type}
                          </span>
                        </div>

                        {/* Middle Info */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                              <div
                                style={{
                                  padding: 2.5,
                                  borderRadius: 4,
                                  backgroundColor: isReba ? '#E0F2FE' : '#F3E8FF',
                                  color: isReba ? '#0284C7' : '#7C3AED',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <User size={12} />
                              </div>
                              <span style={{ fontSize: 13.5, fontWeight: 800, color: '#0F172A' }}>
                                {item.workerName}
                              </span>
                            </div>
                            <span style={{ fontSize: 10, color: '#94A3B8' }}>
                              {item.date.toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </div>

                          <div
                            style={{
                              fontSize: 10.5,
                              color: '#64748B',
                              fontWeight: 500,
                              marginTop: 2,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {item.companyName} • {item.deptName}
                          </div>

                          <div style={{ marginTop: 4 }}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '2px 7px',
                                borderRadius: 6,
                                backgroundColor: isHigh ? '#FFEDD5' : '#E0F2FE',
                                color: isHigh ? '#C2410C' : '#0284C7',
                                fontSize: 10.5,
                                fontWeight: 800,
                              }}
                            >
                              {item.riskLevel}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom Action Bar */}
                      <div
                        style={{
                          backgroundColor: '#F8FAFC',
                          borderRadius: 8,
                          padding: '6px 10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 10.5,
                            color: '#475569',
                            fontWeight: 500,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            flex: 1,
                          }}
                        >
                          {item.action}
                        </span>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            color: isReba ? '#0284C7' : '#7C3AED',
                            fontWeight: 700,
                            fontSize: 10.5,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <span>{isReba ? 'Lihat Rumus' : 'Lihat Hasil'}</span>
                          <ChevronRight size={13} />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ==================== TAB 4: MASTER K3 SETTINGS (SAMA PERSIS SCREENSHOT 4) ==================== */}
          {activeTab === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Header Banner */}
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 16,
                  border: '1px solid #E2E8F0',
                  padding: '14px 16px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    padding: 8,
                    backgroundColor: '#F1F5F9',
                    borderRadius: 12,
                    color: '#0F172A',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <SlidersHorizontal size={20} />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
                    Pengaturan Profil Instansi Induk
                  </div>
                  <div style={{ fontSize: 11.5, fontWeight: 500, color: '#64748B', marginTop: 3, lineHeight: 1.4 }}>
                    Konfigurasi instansi induk yang memegang lisensi sistem HERU K3 serta master data pilihan profil.
                  </div>
                </div>
              </div>

              {/* Main Company Profile Card (Identitas Instansi Induk) */}
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 16,
                  border: '1.2px solid #E2E8F0',
                  padding: 16,
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0F172A' }}>
                  Identitas Instansi Induk (Main Company)
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                    Nama Perusahaan Induk
                  </label>
                  <input
                    type="text"
                    value={mainCompName}
                    onChange={(e) => setMainCompName(e.target.value)}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#F1F5F9',
                      border: '1px solid #E2E8F0',
                      borderRadius: 10,
                      padding: '10px 12px',
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: '#0F172A',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                    Slogan / Kebijakan K3
                  </label>
                  <input
                    type="text"
                    value={mainCompTagline}
                    onChange={(e) => setMainCompTagline(e.target.value)}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: 10,
                      padding: '10px 12px',
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: '#0F172A',
                    }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                      Ketua / PIC K3
                    </label>
                    <input
                      type="text"
                      value={mainCompPic}
                      onChange={(e) => setMainCompPic(e.target.value)}
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        backgroundColor: '#F8FAFC',
                        border: '1px solid #E2E8F0',
                        borderRadius: 10,
                        padding: '10px 12px',
                        fontSize: 12,
                        fontWeight: 600,
                        color: '#0F172A',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                      No. Lisensi K3
                    </label>
                    <input
                      type="text"
                      value={mainCompNoIzin}
                      onChange={(e) => setMainCompNoIzin(e.target.value)}
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        backgroundColor: '#F8FAFC',
                        border: '1px solid #E2E8F0',
                        borderRadius: 10,
                        padding: '10px 12px',
                        fontSize: 12,
                        fontWeight: 600,
                        color: '#0F172A',
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                      Email K3
                    </label>
                    <input
                      type="email"
                      value={mainCompEmail}
                      onChange={(e) => setMainCompEmail(e.target.value)}
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        backgroundColor: '#F8FAFC',
                        border: '1px solid #E2E8F0',
                        borderRadius: 10,
                        padding: '10px 12px',
                        fontSize: 12,
                        fontWeight: 600,
                        color: '#0F172A',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                      Telepon Darurat
                    </label>
                    <input
                      type="text"
                      value={mainCompPhone}
                      onChange={(e) => setMainCompPhone(e.target.value)}
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        backgroundColor: '#F8FAFC',
                        border: '1px solid #E2E8F0',
                        borderRadius: 10,
                        padding: '10px 12px',
                        fontSize: 12,
                        fontWeight: 600,
                        color: '#0F172A',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                    Alamat Kantor Pusat
                  </label>
                  <textarea
                    rows={2}
                    value={mainCompAddress}
                    onChange={(e) => setMainCompAddress(e.target.value)}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      backgroundColor: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: 10,
                      padding: '10px 12px',
                      fontSize: 12,
                      fontWeight: 600,
                      color: '#0F172A',
                      resize: 'vertical',
                    }}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSaveMainCompany}
                  style={{
                    backgroundColor: '#0F172A',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: 12,
                    padding: '13px',
                    fontSize: 13,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    cursor: 'pointer',
                    marginTop: 6,
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.15)',
                  }}
                >
                  <Save size={16} />
                  <span>Simpan Profil Instansi Induk</span>
                </button>
              </div>
            </div>
          )}

          {/* ==================== TAB 5: LAPORAN & EKSPOR DATA ==================== */}
          {activeTab === 5 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Info Card */}
              <div
                style={{
                  backgroundColor: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  borderRadius: 14,
                  padding: '14px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    backgroundColor: '#DCFCE7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#16A34A',
                    flexShrink: 0,
                  }}
                >
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <h4 style={{ fontSize: 13.5, fontWeight: 800, color: '#14532D', margin: '0 0 2px 0' }}>
                    {isEng ? 'OHS Reports & Data Center' : 'Pusat Laporan & Data K3'}
                  </h4>
                  <p style={{ fontSize: 11.5, color: '#166534', margin: 0, lineHeight: 1.4 }}>
                    {isEng
                      ? 'Download comprehensive records of master data, worker profiles, and ergonomics assessments in Excel (.xlsx) format.'
                      : 'Unduh laporan rekapitulasi data master, profil pekerja, dan evaluasi asesmen ergonomi dalam format spreadsheet Excel (.xlsx).'}
                  </p>
                </div>
              </div>

              {/* Multi-Tenant Company Scope Selector */}
              {renderCompanyScopeSelector()}

              {/* Big Action Button to open popup */}
              <div
                onClick={() => setShowExportModal(true)}
                style={{
                  padding: '16px',
                  borderRadius: 16,
                  background: 'linear-gradient(135deg, #107C41 0%, #15803D 100%)',
                  boxShadow: '0 4px 14px rgba(16, 124, 65, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  color: '#FFFFFF',
                  transition: 'transform 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      backgroundColor: 'rgba(255, 255, 255, 0.18)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#FFFFFF',
                    }}
                  >
                    <FileSpreadsheet size={24} />
                  </div>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 800 }}>
                      {isEng ? 'Select Report Format' : 'Pilih Format Laporan'}
                    </div>
                    <div style={{ fontSize: 11.5, opacity: 0.9, marginTop: 2 }}>
                      {isEng ? 'Click to open popup dialog for report options' : 'Klik untuk menampilkan popup pilihan laporan'}
                    </div>
                  </div>
                </div>
                <ChevronRight size={20} color="#FFFFFF" />
              </div>

              {/* Categories Section */}
              <div style={{ marginTop: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <div style={{ width: 4, height: 16, backgroundColor: '#0F172A', borderRadius: 2 }} />
                  <span style={{ fontSize: 13.5, fontWeight: 800, color: '#0F172A' }}>
                    {isEng ? 'Available Report Categories' : 'Kategori Laporan Tersedia'}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {/* Item 1 */}
                  <div
                    onClick={handleExportAll}
                    style={{
                      padding: '14px',
                      borderRadius: 14,
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 10,
                          backgroundColor: '#E8F5E9',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#107C41',
                        }}
                      >
                        <FileSpreadsheet size={20} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                            Semua Data Master (Multi-Sheet)
                          </span>
                          <span
                            style={{
                              fontSize: 9.5,
                              fontWeight: 800,
                              backgroundColor: '#E8F5E9',
                              color: '#107C41',
                              padding: '1px 6px',
                              borderRadius: 4,
                            }}
                          >
                            {reportScopeData.isFiltered ? reportScopeData.targetLabel : 'LENGKAP'}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                          Pekerja, Catatan Kesehatan, REBA, NBM, Instansi & Unit Kerja ({reportScopeData.targetLabel})
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={18} color="#94A3B8" />
                  </div>

                  {/* Item 2 */}
                  <div
                    onClick={() => handleExportCategory('workers')}
                    style={{
                      padding: '14px',
                      borderRadius: 14,
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 10,
                          backgroundColor: '#E0F2FE',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#0284C7',
                        }}
                      >
                        <Users size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                          {isEng ? 'Workers Data Only' : 'Data Pekerja'}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                          {reportScopeData.fWorkers.length} data profil pekerja ({reportScopeData.targetLabel})
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={18} color="#94A3B8" />
                  </div>

                  {/* Item 2b: Catatan Kesehatan Pekerja */}
                  <div
                    onClick={() => handleExportCategory('health')}
                    style={{
                      padding: '14px',
                      borderRadius: 14,
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 10,
                          backgroundColor: '#FFE4E6',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#E11D48',
                        }}
                      >
                        <HeartPulse size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                          {isEng ? 'Worker Health Records' : 'Catatan Kesehatan Pekerja'}
                        </div>
                        <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                          {reportScopeData.fHealth.length} data BB, TB, IMT, olahraga, rokok & komorbiditas ({reportScopeData.targetLabel})
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={18} color="#94A3B8" />
                  </div>

                  {/* Item 3 */}
                  <div
                    onClick={() => handleExportCategory('reba')}
                    style={{
                      padding: '14px',
                      borderRadius: 14,
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 10,
                          backgroundColor: '#EFF6FF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#2563EB',
                        }}
                      >
                        <BarChart3 size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                          Hasil Asesmen Ergonomi REBA
                        </div>
                        <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                          {reportScopeData.fReba.length} riwayat evaluasi postur kerja ({reportScopeData.targetLabel})
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={18} color="#94A3B8" />
                  </div>

                  {/* Item 4 */}
                  <div
                    onClick={() => handleExportCategory('nbm')}
                    style={{
                      padding: '14px',
                      borderRadius: 14,
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 10,
                          backgroundColor: '#F3E8FF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#7C3AED',
                        }}
                      >
                        <Shield size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                          Hasil Nordic Body Map (NBM)
                        </div>
                        <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                          {reportScopeData.fNbm.length} riwayat keluhan otot/sendi tubuh ({reportScopeData.targetLabel})
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={18} color="#94A3B8" />
                  </div>

                  {/* Item 5 */}
                  <div
                    onClick={() => handleExportCategory('companies')}
                    style={{
                      padding: '14px',
                      borderRadius: 14,
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 10,
                          backgroundColor: '#FEF3C7',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#D97706',
                        }}
                      >
                        <Building2 size={20} />
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                          Instansi & Unit Kerja
                        </div>
                        <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                          {reportScopeData.fCompanies.length} instansi dan {reportScopeData.fDepts.length} unit kerja ({reportScopeData.targetLabel})
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={18} color="#94A3B8" />
                  </div>

                  {/* Item 6: Akun & Kredensial Login */}
                  <div
                    onClick={() => setShowCredentialsModal(true)}
                    style={{
                      padding: '14px',
                      borderRadius: 14,
                      border: '1px solid #99F6E4',
                      backgroundColor: '#F0FDFA',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 10,
                          backgroundColor: '#CCFBF1',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#0D9488',
                        }}
                      >
                        <KeyRound size={20} />
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                            {isEng ? 'Login & Password Credentials Report' : 'Laporan Akun & Kredensial Login'}
                          </span>
                          <span
                            style={{
                              fontSize: 9.5,
                              fontWeight: 800,
                              backgroundColor: '#CCFBF1',
                              color: '#0D9488',
                              padding: '1px 6px',
                              borderRadius: 4,
                            }}
                          >
                            LOGIN & SANDI
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: '#0F766E', marginTop: 2 }}>
                          {workers.length} {isEng ? 'registered worker accounts & credential security status' : 'akun pekerja terdaftar & status keamanan sandi'}
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={18} color="#0D9488" />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==================== 5. MODAL: ADD/EDIT COMPANY ==================== */}
      {showCompanyModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCompanyModal(false);
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              width: '100%',
              maxWidth: 520,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: '16px 20px 24px 20px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxSizing: 'border-box',
              animation: 'slideUp 0.25s ease-out',
            }}
          >
            {/* Modal Handle */}
            <div
              style={{
                width: 40,
                height: 4,
                backgroundColor: '#CBD5E1',
                borderRadius: 2,
                margin: '0 auto 16px',
              }}
            />

            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: -0.3 }}>
                  {editingCompany ? 'Edit Data Instansi' : 'Tambah Instansi Baru'}
                </h3>
                <p style={{ fontSize: 12, fontWeight: 500, color: '#64748B', margin: '2px 0 0 0' }}>
                  Kelola identitas instansi mitra &amp; kontak PIC K3
                </p>
              </div>
              <button
                onClick={() => setShowCompanyModal(false)}
                type="button"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  backgroundColor: '#F1F5F9',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#64748B',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid #F1F5F9', margin: '14px 0' }} />

            {/* Error Message */}
            {compFormError && (
              <div
                style={{
                  backgroundColor: '#FEF2F2',
                  border: '1px solid #FECACA',
                  borderRadius: 10,
                  padding: '10px 14px',
                  color: '#DC2626',
                  fontSize: 12,
                  fontWeight: 600,
                  marginBottom: 14,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <AlertCircle size={16} />
                <span>{compFormError}</span>
              </div>
            )}

            <form onSubmit={handleSaveCompany} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                  Nama Instansi / Perusahaan *
                </label>
                <input
                  type="text"
                  required
                  value={compName}
                  onChange={(e) => setCompName(e.target.value)}
                  onBlur={() => setCompName(formatSmartTitle(compName))}
                  placeholder="Contoh: PT. Adhi Reksa Persada"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: 10,
                    border: '1.2px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    fontSize: 13,
                    fontWeight: 600,
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                  Sektor Industri *
                </label>
                <input
                  type="text"
                  required
                  value={compIndustry}
                  onChange={(e) => setCompIndustry(e.target.value)}
                  placeholder="Contoh: Manufaktur / Logistik / Migas"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: 10,
                    border: '1.2px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    fontSize: 13,
                    fontWeight: 600,
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                  Alamat Kantor / Pabrik
                </label>
                <input
                  type="text"
                  value={compAddress}
                  onChange={(e) => setCompAddress(e.target.value)}
                  placeholder="Alamat lengkap instansi operasional"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: 10,
                    border: '1.2px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    fontSize: 13,
                    fontWeight: 600,
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                    Nama PIC K3
                  </label>
                  <input
                    type="text"
                    value={compPic}
                    onChange={(e) => setCompPic(e.target.value)}
                    placeholder="Nama koordinator"
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: 10,
                      border: '1.2px solid #E2E8F0',
                      backgroundColor: '#F8FAFC',
                      fontSize: 13,
                      fontWeight: 600,
                      boxSizing: 'border-box',
                      outline: 'none',
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                    No. Kontak / WA
                  </label>
                  <input
                    type="text"
                    value={compPhone}
                    onChange={(e) => setCompPhone(e.target.value)}
                    placeholder="0812-xxxx"
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: 10,
                      border: '1.2px solid #E2E8F0',
                      backgroundColor: '#F8FAFC',
                      fontSize: 13,
                      fontWeight: 600,
                      boxSizing: 'border-box',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                  Email Instansi / K3
                </label>
                <input
                  type="email"
                  value={compEmail}
                  onChange={(e) => setCompEmail(e.target.value)}
                  placeholder="k3@perusahaan.com"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: 10,
                    border: '1.2px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    fontSize: 13,
                    fontWeight: 600,
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Status Switch Card */}
              <div
                style={{
                  backgroundColor: '#F8FAFC',
                  borderRadius: 12,
                  border: '1px solid #E2E8F0',
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 4,
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>
                    Status Aktif di Profil
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 500, color: '#64748B' }}>
                    Tampilkan instansi ini di formulir profil pekerja
                  </div>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={compIsActive}
                    onChange={(e) => setCompIsActive(e.target.checked)}
                    style={{ display: 'none' }}
                  />
                  <div
                    style={{
                      width: 38,
                      height: 22,
                      backgroundColor: compIsActive ? '#0F172A' : '#CBD5E1',
                      borderRadius: 12,
                      position: 'relative',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div
                      style={{
                        width: 18,
                        height: 18,
                        backgroundColor: '#FFFFFF',
                        borderRadius: '50%',
                        position: 'absolute',
                        top: 2,
                        left: compIsActive ? 18 : 2,
                        transition: 'all 0.2s ease',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                      }}
                    />
                  </div>
                </label>
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowCompanyModal(false)}
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: 12,
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    color: '#64748B',
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 2,
                    padding: '12px',
                    borderRadius: 12,
                    backgroundColor: '#0F172A',
                    border: 'none',
                    color: '#FFFFFF',
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.2)',
                  }}
                >
                  {editingCompany ? 'Simpan Perubahan' : 'Tambah Instansi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== 6. MODAL: ADD/EDIT DEPARTMENT ==================== */}
      {showDeptModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDeptModal(false);
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              width: '100%',
              maxWidth: 520,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: '16px 20px 24px 20px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxSizing: 'border-box',
              animation: 'slideUp 0.25s ease-out',
            }}
          >
            <div
              style={{
                width: 40,
                height: 4,
                backgroundColor: '#CBD5E1',
                borderRadius: 2,
                margin: '0 auto 16px',
              }}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: -0.3 }}>
                  {editingDept ? 'Edit Unit / Departemen' : 'Tambah Unit / Departemen'}
                </h3>
                <p style={{ fontSize: 12, fontWeight: 500, color: '#64748B', margin: '2px 0 0 0' }}>
                  Tautkan unit kerja dengan instansi induk K3
                </p>
              </div>
              <button
                onClick={() => setShowDeptModal(false)}
                type="button"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  backgroundColor: '#F1F5F9',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#64748B',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid #F1F5F9', margin: '14px 0' }} />

            {deptFormError && (
              <div
                style={{
                  backgroundColor: '#FEF2F2',
                  border: '1px solid #FECACA',
                  borderRadius: 10,
                  padding: '10px 14px',
                  color: '#DC2626',
                  fontSize: 12,
                  fontWeight: 600,
                  marginBottom: 14,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <AlertCircle size={16} />
                <span>{deptFormError}</span>
              </div>
            )}

            <form onSubmit={handleSaveDepartment} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                  Nama Unit / Departemen *
                </label>
                <input
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  onBlur={() => setDeptName(formatSmartTitle(deptName))}
                  placeholder="Misal: Divisi Fabrikasi & Workshop"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: 10,
                    border: '1.2px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    fontSize: 13,
                    fontWeight: 600,
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                  Pilih Instansi Induk *
                </label>
                <select
                  required
                  value={deptCompanyName}
                  onChange={(e) => setDeptCompanyName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: 10,
                    border: '1.2px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    fontSize: 13,
                    fontWeight: 600,
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                >
                  {uniqueCompanyNames.map((cName) => (
                    <option key={cName} value={cName}>
                      {cName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                  Penanggung Jawab / PIC K3
                </label>
                <input
                  type="text"
                  value={deptOfficer}
                  onChange={(e) => setDeptOfficer(e.target.value)}
                  placeholder="Nama PIC K3 divisi ini"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: 10,
                    border: '1.2px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    fontSize: 13,
                    fontWeight: 600,
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowDeptModal(false)}
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: 12,
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    color: '#64748B',
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 2,
                    padding: '12px',
                    borderRadius: 12,
                    backgroundColor: '#0F172A',
                    border: 'none',
                    color: '#FFFFFF',
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.2)',
                  }}
                >
                  {editingDept ? 'Simpan Perubahan' : 'Tambah Departemen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== 7. MODAL: DELETE CONFIRMATION ==================== */}
      {deleteTarget && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: 16,
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              width: '100%',
              maxWidth: 400,
              borderRadius: 20,
              padding: '24px 20px',
              textAlign: 'center',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                backgroundColor: '#FEE2E2',
                color: '#DC2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <Trash2 size={24} />
            </div>

            <h3 style={{ fontSize: 17, fontWeight: 800, color: '#0F172A', margin: '0 0 8px 0' }}>
              Hapus Data {deleteTarget.type === 'company' ? 'Instansi' : 'Departemen'}?
            </h3>
            <p style={{ fontSize: 13, color: '#64748B', margin: '0 0 20px 0', lineHeight: 1.4 }}>
              Apakah Anda yakin ingin menghapus "{deleteTarget.name}"? Data yang dihapus tidak dapat
              dikembalikan.
            </p>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                style={{
                  flex: 1,
                  padding: '11px',
                  borderRadius: 10,
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  color: '#64748B',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                style={{
                  flex: 1,
                  padding: '11px',
                  borderRadius: 10,
                  backgroundColor: '#DC2626',
                  border: 'none',
                  color: '#FFFFFF',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 8. MODAL: LOGOUT CONFIRMATION ==================== */}
      {showLogoutModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: 16,
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              width: '100%',
              maxWidth: 380,
              borderRadius: 20,
              padding: '24px 20px',
              textAlign: 'center',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                backgroundColor: '#FEE2E2',
                color: '#DC2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <LogOut size={22} />
            </div>

            <h3 style={{ fontSize: 17, fontWeight: 800, color: '#0F172A', margin: '0 0 8px 0' }}>
              Konfirmasi Keluar
            </h3>
            <p style={{ fontSize: 13, color: '#64748B', margin: '0 0 20px 0', lineHeight: 1.4 }}>
              Apakah Anda yakin ingin logout dari akun Administrator K3?
            </p>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                style={{
                  flex: 1,
                  padding: '11px',
                  borderRadius: 10,
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  color: '#64748B',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutModal(false);
                  onLogout();
                }}
                style={{
                  flex: 1,
                  padding: '11px',
                  borderRadius: 10,
                  backgroundColor: '#DC2626',
                  border: 'none',
                  color: '#FFFFFF',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 9. MODAL: ADMIN HELP GUIDE ==================== */}
      {showHelpModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: 16,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowHelpModal(false);
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              width: '100%',
              maxWidth: 440,
              borderRadius: 20,
              padding: '24px 20px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    backgroundColor: '#EFF6FF',
                    color: '#2563EB',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Shield size={20} />
                </div>
                <div>
                  <h4 style={{ fontSize: 16, fontWeight: 800, color: '#0F172A', margin: 0 }}>
                    Panduan Administrator K3
                  </h4>
                  <p style={{ fontSize: 11, color: '#64748B', margin: '2px 0 0 0' }}>
                    Sistem Manajemen Ergonomi HERU
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowHelpModal(false)}
                style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748B' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 12.5, color: '#334155' }}>
              <div style={{ backgroundColor: '#F8FAFC', padding: 12, borderRadius: 10, border: '1px solid #E2E8F0' }}>
                <div style={{ fontWeight: 700, color: '#0F172A', marginBottom: 3 }}>1. Sinkronisasi Instansi</div>
                Setiap nama perusahaan yang ditambahkan akan langsung tersedia pada pilihan pendaftaran dan profil pekerja.
              </div>
              <div style={{ backgroundColor: '#F8FAFC', padding: 12, borderRadius: 10, border: '1px solid #E2E8F0' }}>
                <div style={{ fontWeight: 700, color: '#0F172A', marginBottom: 3 }}>2. Unit Kerja &amp; PIC K3</div>
                Departemen dapat ditautkan ke instansi induk beserta PIC K3 untuk koordinasi inspeksi ergonomi.
              </div>
              <div style={{ backgroundColor: '#F8FAFC', padding: 12, borderRadius: 10, border: '1px solid #E2E8F0' }}>
                <div style={{ fontWeight: 700, color: '#0F172A', marginBottom: 3 }}>3. Validasi Rumus Ergonomi</div>
                Admin dapat memeriksa log penilaian postur REBA &amp; keluhan muskuloskeletal NBM setiap pekerja secara objektif.
              </div>
            </div>

            <button
              onClick={() => setShowHelpModal(false)}
              type="button"
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: 12,
                backgroundColor: '#0F172A',
                color: '#FFFFFF',
                fontSize: 13,
                fontWeight: 700,
                border: 'none',
                marginTop: 18,
                cursor: 'pointer',
              }}
            >
              Mengerti
            </button>
          </div>
        </div>
      )}

      {/* ==================== 8. MODAL: RINCIAN RUMUS ASESMEN (SESUAI FLUTTER) ==================== */}
      {selectedAssessmentModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedAssessmentModal(null);
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              width: '100%',
              maxWidth: 520,
              maxHeight: '88vh',
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: '16px 20px 24px 20px',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 -10px 40px rgba(0, 0, 0, 0.2)',
              overflowY: 'auto',
            }}
          >
            {/* Drag Pill */}
            <div
              style={{
                width: 44,
                height: 4,
                backgroundColor: '#CBD5E1',
                borderRadius: 10,
                margin: '0 auto 12px auto',
              }}
            />

            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
                    Rincian Rumus {selectedAssessmentModal.type}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 800,
                      padding: '2px 7px',
                      borderRadius: 4,
                      backgroundColor: selectedAssessmentModal.type === 'REBA' ? '#E0F2FE' : '#F3E8FF',
                      color: selectedAssessmentModal.type === 'REBA' ? '#0284C7' : '#7C3AED',
                    }}
                  >
                    Khusus Admin K3
                  </span>
                </div>
                <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 3 }}>
                  Pekerja: <strong style={{ color: '#1E293B' }}>{selectedAssessmentModal.workerName}</strong> • {selectedAssessmentModal.companyName} ({selectedAssessmentModal.deptName})
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedAssessmentModal(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 4,
                  cursor: 'pointer',
                  color: '#64748B',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Score & Risk Banner */}
            <div
              style={{
                backgroundColor: selectedAssessmentModal.riskLevel.toLowerCase().includes('tinggi') ? '#FFF7ED' : '#F0F9FF',
                border: `1.5px solid ${selectedAssessmentModal.riskLevel.toLowerCase().includes('tinggi') ? '#FDBA74' : '#BAE6FD'}`,
                borderRadius: 14,
                padding: '12px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 16,
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B' }}>
                  Total Skor Akhir
                </div>
                <div
                  style={{
                    fontSize: 24,
                    fontWeight: 900,
                    color: selectedAssessmentModal.riskLevel.toLowerCase().includes('tinggi') ? '#EA580C' : '#0284C7',
                  }}
                >
                  {selectedAssessmentModal.score} Poin
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '4px 10px',
                    borderRadius: 8,
                    backgroundColor: selectedAssessmentModal.riskLevel.toLowerCase().includes('tinggi') ? '#EA580C' : '#0284C7',
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  {selectedAssessmentModal.riskLevel}
                </span>
                <div style={{ fontSize: 10, color: '#64748B', marginTop: 4 }}>
                  Tingkat Bahaya Ergonomi
                </div>
              </div>
            </div>

            {/* Formula Breakdown Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                Logika Perhitungan Rumus:
              </div>

              {selectedAssessmentModal.type === 'REBA' ? (
                <>
                  {/* Nilai Rill Parameter REBA */}
                  {selectedAssessmentModal.raw && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 4 }}>
                      <div style={{ backgroundColor: '#F0F9FF', borderRadius: 10, border: '1px solid #BAE6FD', padding: '10px 12px' }}>
                        <div style={{ fontSize: 10.5, fontWeight: 800, color: '#0284C7', marginBottom: 4 }}>
                          GRUP A (Skor: {selectedAssessmentModal.raw.score_a ?? '-'})
                        </div>
                        <div style={{ fontSize: 10, color: '#334155', lineHeight: 1.5 }}>
                          • Leher: <strong>{selectedAssessmentModal.raw.neck_score ?? '-'}</strong><br />
                          • Punggung: <strong>{selectedAssessmentModal.raw.trunk_score ?? '-'}</strong><br />
                          • Kaki: <strong>{selectedAssessmentModal.raw.legs_score ?? '-'}</strong><br />
                          • Beban: <strong>{selectedAssessmentModal.raw.load_score ?? '-'}</strong>
                        </div>
                      </div>

                      <div style={{ backgroundColor: '#FAF5FF', borderRadius: 10, border: '1px solid #E9D5FF', padding: '10px 12px' }}>
                        <div style={{ fontSize: 10.5, fontWeight: 800, color: '#7C3AED', marginBottom: 4 }}>
                          GRUP B (Skor: {selectedAssessmentModal.raw.score_b ?? '-'})
                        </div>
                        <div style={{ fontSize: 10, color: '#334155', lineHeight: 1.5 }}>
                          • Lengan Atas: <strong>{selectedAssessmentModal.raw.upper_arm_score ?? '-'}</strong><br />
                          • Lengan Bawah: <strong>{selectedAssessmentModal.raw.lower_arm_score ?? '-'}</strong><br />
                          • Pergelangan: <strong>{selectedAssessmentModal.raw.wrist_score ?? '-'}</strong><br />
                          • Kopling: <strong>{selectedAssessmentModal.raw.coupling_score ?? '-'}</strong>
                        </div>
                      </div>
                    </div>
                  )}

                  <div style={{ backgroundColor: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0', padding: 12, fontSize: 11.5 }}>
                    <div style={{ fontWeight: 800, color: '#0284C7', marginBottom: 4 }}>1. Grup A (Batang Tubuh &amp; Kaki)</div>
                    Skor Punggung + Leher + Kaki dimasukkan ke Tabel A, ditambah Skor Beban/Beban Angkat = <strong>Skor A ({selectedAssessmentModal.raw?.score_a ?? '-'})</strong>.
                  </div>
                  <div style={{ backgroundColor: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0', padding: 12, fontSize: 11.5 }}>
                    <div style={{ fontWeight: 800, color: '#7C3AED', marginBottom: 4 }}>2. Grup B (Lengan &amp; Pergelangan)</div>
                    Skor Lengan Atas + Lengan Bawah + Pergelangan dimasukkan ke Tabel B, ditambah Skor Kopling Pegangan = <strong>Skor B ({selectedAssessmentModal.raw?.score_b ?? '-'})</strong>.
                  </div>
                  <div style={{ backgroundColor: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0', padding: 12, fontSize: 11.5 }}>
                    <div style={{ fontWeight: 800, color: '#0F172A', marginBottom: 4 }}>3. Tabel C &amp; Skor Aktivitas</div>
                    Tabel C: <strong>{selectedAssessmentModal.raw?.table_c_score ?? '-'}</strong> + Skor Aktivitas: <strong>{selectedAssessmentModal.raw?.activity_score ?? '-'}</strong> = Skor Akhir: <strong>{selectedAssessmentModal.score}</strong>.
                  </div>
                </>
              ) : (
                <>
                  <div style={{ backgroundColor: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0', padding: 12, fontSize: 11.5 }}>
                    <div style={{ fontWeight: 800, color: '#7C3AED', marginBottom: 4 }}>Survei Keluhan NBM (Nordic Body Map)</div>
                    Kuesioner 28 bagian otot skeletal tubuh pekerja dengan skala Likert 4 tingkat (0 = Normal, 1 = Agak Sakit, 2 = Sakit, 3 = Sangat Sakit). Total akumulasi skor: <strong>{selectedAssessmentModal.score}</strong>.
                  </div>
                  <div style={{ backgroundColor: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0', padding: 12, fontSize: 11.5 }}>
                    <div style={{ fontWeight: 800, color: '#0F172A', marginBottom: 4 }}>Kategori Risiko NBM</div>
                    Skor total akumulasi: 0–20 (Rendah), 21–50 (Sedang), 51–80 (Tinggi), 81–112 (Sangat Tinggi).
                  </div>
                </>
              )}

              {/* Action Box */}
              <div
                style={{
                  backgroundColor: '#F1F5F9',
                  borderRadius: 10,
                  border: '1px solid #CBD5E1',
                  padding: 12,
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>
                  Tindakan &amp; Rekomendasi K3:
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', marginTop: 3 }}>
                  {selectedAssessmentModal.action}
                </div>
              </div>
            </div>

            {/* Bottom Button */}
            <button
              type="button"
              onClick={() => setSelectedAssessmentModal(null)}
              style={{
                width: '100%',
                backgroundColor: '#0F172A',
                color: '#FFFFFF',
                borderRadius: 12,
                padding: '12px',
                fontSize: 13,
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Tutup Rincian
            </button>
          </div>
        </div>
      )}

      {/* ==================== EXPORT EXCEL MODAL ==================== */}
      {showExportModal && (
        <div
          onClick={() => setShowExportModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="fade-in"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 20,
              maxWidth: 460,
              width: '100%',
              padding: '24px 20px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
              boxSizing: 'border-box',
            }}
          >
            {/* Header Modal */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    backgroundColor: '#E8F5E9',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#107C41',
                  }}
                >
                  <FileSpreadsheet size={22} />
                </div>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#0F172A', margin: 0 }}>
                    {isEng ? 'OHS Reports (.xlsx)' : 'Laporan Data K3 (.xlsx)'}
                  </h3>
                  <p style={{ fontSize: 11, color: '#64748B', margin: '2px 0 0 0' }}>
                    {isEng ? 'Select which data report you want to download' : 'Pilih format laporan spreadsheet yang ingin diunduh'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#94A3B8' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Multi-Tenant Company Scope Selector */}
            <div style={{ marginBottom: 10 }}>
              {renderCompanyScopeSelector()}
            </div>

            {/* Export Option Cards */}
            {(() => {
              const { isFiltered, fWorkers, fHealth, fReba, fNbm, targetLabel } = reportScopeData;

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
                  {/* Option 1: Master All Data */}
                  <button
                    type="button"
                    onClick={handleExportAll}
                    style={{
                      padding: '14px',
                      borderRadius: 14,
                      border: '2px solid #107C41',
                      backgroundColor: '#F0FDF4',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                        <span style={{ fontSize: 13.5, fontWeight: 800, color: '#107C41' }}>
                          {isEng ? '📊 All Data (Master Multi-Sheet)' : '📊 Semua Data (Master Multi-Sheet)'}
                        </span>
                        <span
                          style={{
                            fontSize: 9.5,
                            fontWeight: 800,
                            backgroundColor: '#107C41',
                            color: '#FFFFFF',
                            padding: '1px 6px',
                            borderRadius: 4,
                          }}
                        >
                          {isFiltered ? targetLabel : (isEng ? 'RECOMMENDED' : 'LENGKAP')}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: '#334155', lineHeight: 1.35 }}>
                        {isEng
                          ? `Single workbook with 6 sheets (incl. Health Records) for ${targetLabel}`
                          : `1 file Excel berisi 6 Sheet lengkap (termasuk Catatan Kesehatan) untuk ${targetLabel}`}
                      </div>
                    </div>
                    <ChevronRight size={18} color="#107C41" />
                  </button>

                  {/* Option 2: Workers Only */}
                  <button
                    type="button"
                    onClick={() => handleExportCategory('workers')}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', marginBottom: 2 }}>
                        {isEng ? '👷 Workers Data Only' : '👷 Data Pekerja Saja'}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#64748B' }}>
                        {isEng
                          ? `Profiles and department details (${fWorkers.length} workers in ${targetLabel})`
                          : `Profil, NIK, jabatan & unit kerja (${fWorkers.length} pekerja di ${targetLabel})`}
                      </div>
                    </div>
                    <ChevronRight size={18} color="#64748B" />
                  </button>

                  {/* Option 2b: Health Records Only */}
                  <button
                    type="button"
                    onClick={() => handleExportCategory('health')}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', marginBottom: 2 }}>
                        {isEng ? '❤️ Worker Health Records Only' : '❤️ Catatan Kesehatan Pekerja'}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#64748B' }}>
                        {isEng
                          ? `BMI, weight, height, lifestyle & comorbidities (${fHealth.length} records in ${targetLabel})`
                          : `BB, TB, IMT, olahraga, rokok & komorbiditas (${fHealth.length} catatan di ${targetLabel})`}
                      </div>
                    </div>
                    <ChevronRight size={18} color="#64748B" />
                  </button>

                  {/* Option 3: REBA Only */}
                  <button
                    type="button"
                    onClick={() => handleExportCategory('reba')}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', marginBottom: 2 }}>
                        {isEng ? '📋 REBA Assessments Only' : '📋 Hasil Asesmen REBA Saja'}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#64748B' }}>
                        {isEng
                          ? `Detailed posture scores & action items (${fReba.length} records in ${targetLabel})`
                          : `Skor postur A/B/C, skor akhir & rekomendasi tindakan (${fReba.length} asesmen di ${targetLabel})`}
                      </div>
                    </div>
                    <ChevronRight size={18} color="#64748B" />
                  </button>

                  {/* Option 4: NBM Only */}
                  <button
                    type="button"
                    onClick={() => handleExportCategory('nbm')}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', marginBottom: 2 }}>
                        {isEng ? '🩺 NBM Survey Assessments Only' : '🩺 Hasil Asesmen NBM Saja'}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#64748B' }}>
                        {isEng
                          ? `Musculoskeletal pain symptoms (${fNbm.length} records in ${targetLabel})`
                          : `Survei 28 keluhan otot rangka (${fNbm.length} asesmen di ${targetLabel})`}
                      </div>
                    </div>
                    <ChevronRight size={18} color="#64748B" />
                  </button>

                  {/* Option 5: Companies & Units */}
                  <button
                    type="button"
                    onClick={() => handleExportCategory('companies')}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      backgroundColor: '#FFFFFF',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', marginBottom: 2 }}>
                        {isEng ? '🏢 Companies & Departments' : '🏢 Data Instansi & Unit Kerja'}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#64748B' }}>
                        {isEng
                          ? `Company directory & registered units (${targetLabel})`
                          : `Direktori perusahaan, PIC & unit departemen (${targetLabel})`}
                      </div>
                    </div>
                    <ChevronRight size={18} color="#64748B" />
                  </button>

                  {/* Option 6: Credentials Report */}
                  <button
                    type="button"
                    onClick={() => handleExportCategory('credentials')}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid #99F6E4',
                      backgroundColor: '#F0FDFA',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#0D9488', marginBottom: 2 }}>
                        {isEng ? '🔑 Login & Credentials Report' : '🔑 Laporan Akun & Kredensial Login'}
                      </div>
                      <div style={{ fontSize: 10.5, color: '#0F766E' }}>
                        {isEng
                          ? `Email login, NIK, role & password status (${fWorkers.length} workers in ${targetLabel})`
                          : `Email login, NIK, role & status sandi (${fWorkers.length} pekerja di ${targetLabel})`}
                      </div>
                    </div>
                    <ChevronRight size={18} color="#0D9488" />
                  </button>
                </div>
              );
            })()}

            {/* Footer Close */}
            <button
              type="button"
              onClick={() => setShowExportModal(false)}
              style={{
                width: '100%',
                padding: '11px',
                borderRadius: 10,
                border: '1px solid #E2E8F0',
                backgroundColor: '#F8FAFC',
                color: '#475569',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {isEng ? 'Cancel' : 'Batal'}
            </button>
          </div>
        </div>
      )}

      {/* ==================== 8. MODAL: REKAP AKUN & KREDENSIAL LOGIN ==================== */}
      {showCredentialsModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            animation: 'fadeIn 0.2s ease',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowCredentialsModal(false);
            }
          }}
        >
          <div
            style={{
              maxWidth: 540,
              width: '100%',
              maxHeight: '90vh',
              backgroundColor: '#FFFFFF',
              borderRadius: 24,
              padding: 22,
              boxShadow: '0 20px 45px rgba(0, 0, 0, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: '#CCFBF1',
                    color: '#0D9488',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <KeyRound size={22} />
                </div>
                <div>
                  <h3 style={{ fontSize: 16.5, fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: -0.3 }}>
                    {isEng ? 'Login & Password Credentials' : 'Laporan Login & Kata Sandi'}
                  </h3>
                  <p style={{ fontSize: 11.5, color: '#64748B', margin: '2px 0 0' }}>
                    {isEng
                      ? 'Worker accounts, login emails & credential security'
                      : 'Rekap data email login & status keamanan sandi pekerja'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCredentialsModal(false)}
                style={{
                  border: 'none',
                  backgroundColor: '#F1F5F9',
                  borderRadius: '50%',
                  width: 32,
                  height: 32,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#64748B',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* KPI Summary */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
              <div style={{ padding: '8px 10px', backgroundColor: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, color: '#64748B' }}>TOTAL AKUN</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#0F172A', marginTop: 2 }}>{workers.length}</div>
              </div>
              <div style={{ padding: '8px 10px', backgroundColor: '#F0FDF4', borderRadius: 10, border: '1px solid #DCFCE7' }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, color: '#16A34A' }}>TERVERIFIKASI</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#15803D', marginTop: 2 }}>
                  {workers.filter((w) => w.is_verified !== false).length}
                </div>
              </div>
              <div style={{ padding: '8px 10px', backgroundColor: '#F0FDFA', borderRadius: 10, border: '1px solid #CCFBF1' }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, color: '#0D9488' }}>KEAMANAN</div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0F766E', marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  Bcrypt Hash
                </div>
              </div>
            </div>

            {/* Tab Switcher: Akun Pekerja vs Permintaan PIN Reset */}
            <div
              style={{
                display: 'flex',
                backgroundColor: '#F1F5F9',
                borderRadius: 10,
                padding: 3,
                marginBottom: 12,
              }}
            >
              <button
                type="button"
                onClick={() => setCredentialsTab('workers')}
                style={{
                  flex: 1,
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: 'none',
                  backgroundColor: credentialsTab === 'workers' ? '#FFFFFF' : 'transparent',
                  color: credentialsTab === 'workers' ? '#0F172A' : '#64748B',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: credentialsTab === 'workers' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  fontFamily: 'inherit',
                }}
              >
                👥 {isEng ? 'Worker Accounts' : 'Daftar Akun'} ({workers.length})
              </button>
              <button
                type="button"
                onClick={() => setCredentialsTab('requests')}
                style={{
                  flex: 1,
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: 'none',
                  backgroundColor: credentialsTab === 'requests' ? '#FFFFFF' : 'transparent',
                  color: credentialsTab === 'requests' ? '#0F172A' : '#64748B',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: credentialsTab === 'requests' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  fontFamily: 'inherit',
                }}
              >
                <span>🔔 {isEng ? 'Reset Requests' : 'Permintaan PIN'}</span>
                {pendingTickets.length > 0 && (
                  <span
                    style={{
                      padding: '1px 6px',
                      backgroundColor: '#EF4444',
                      color: '#FFFFFF',
                      borderRadius: 10,
                      fontSize: 10,
                      fontWeight: 800,
                    }}
                  >
                    {pendingTickets.length}
                  </span>
                )}
              </button>
            </div>

            {credentialsTab === 'requests' ? (
              /* TAB 2: DAFTAR PERMINTAAN RESET PIN */
              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {getResetTickets().length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '30px 10px', color: '#64748B' }}>
                    <KeyRound size={32} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                    <div style={{ fontSize: 13, fontWeight: 700 }}>Belum Ada Permintaan Reset PIN</div>
                    <div style={{ fontSize: 11.5, marginTop: 4 }}>
                      Ketika pekerja mengeklik "Minta PIN ke Admin" di layar login, permintaan akan muncul di sini.
                    </div>
                  </div>
                ) : (
                  getResetTickets().map((ticket) => (
                    <div
                      key={ticket.id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 12,
                        border: '1px solid #E2E8F0',
                        backgroundColor:
                          ticket.status === 'PENDING'
                            ? '#FFFBEB'
                            : ticket.status === 'APPROVED'
                            ? '#F0FDF4'
                            : '#F8FAFC',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0F172A' }}>
                          {ticket.email}
                        </div>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: 6,
                            backgroundColor:
                              ticket.status === 'APPROVED'
                                ? '#DCFCE7'
                                : ticket.status === 'PENDING'
                                ? '#FEF3C7'
                                : '#E2E8F0',
                            color:
                              ticket.status === 'APPROVED'
                                ? '#16A34A'
                                : ticket.status === 'PENDING'
                                ? '#D97706'
                                : '#475569',
                          }}
                        >
                          #{ticket.id} • {ticket.status}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                        <span style={{ fontSize: 11, color: '#64748B' }}>
                          Waktu: {new Date(ticket.requestedAt).toLocaleTimeString()}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 11, color: '#475569', fontWeight: 600 }}>Kode PIN:</span>
                          <span style={{ fontSize: 14, fontWeight: 900, color: '#0284C7', letterSpacing: 2 }}>
                            {ticket.pin}
                          </span>
                        </div>
                      </div>

                      {ticket.status === 'PENDING' ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => {
                              approveResetTicket(ticket.id);
                              const msg = `Halo, permintaan reset sandi K3 Anda disetujui. Gunakan PIN: ${ticket.pin} di layar login.`;
                              navigator.clipboard.writeText(msg);
                              setToastMsg(`✅ PIN ${ticket.pin} disetujui & pesan disalin!`);
                              setTimeout(() => setToastMsg(null), 3000);
                              setPendingTickets(getResetTickets().filter((t) => t.status === 'PENDING'));
                            }}
                            style={{
                              flex: 1,
                              padding: '6px 10px',
                              backgroundColor: '#0D9488',
                              color: '#FFFFFF',
                              border: 'none',
                              borderRadius: 8,
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 4,
                            }}
                          >
                            <Check size={13} />
                            <span>Setujui & Salin PIN</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              rejectResetTicket(ticket.id);
                              setPendingTickets(getResetTickets().filter((t) => t.status === 'PENDING'));
                            }}
                            style={{
                              padding: '6px 10px',
                              backgroundColor: '#FEF2F2',
                              color: '#DC2626',
                              border: '1px solid #FECACA',
                              borderRadius: 8,
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Tolak
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(ticket.pin);
                              setToastMsg(`PIN ${ticket.pin} disalin ke clipboard`);
                              setTimeout(() => setToastMsg(null), 2500);
                            }}
                            style={{
                              padding: '4px 8px',
                              backgroundColor: '#E2E8F0',
                              color: '#334155',
                              border: 'none',
                              borderRadius: 6,
                              fontSize: 10.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <Copy size={12} />
                            <span>Salin PIN</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            ) : (
              /* TAB 1: DAFTAR AKUN PEKERJA (DEFAULT) */
              <>
            {/* Search Bar */}
            <div
              style={{
                backgroundColor: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: 10,
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: 12,
              }}
            >
              <Search size={16} color="#94A3B8" />
              <input
                type="text"
                value={credentialsSearch}
                onChange={(e) => setCredentialsSearch(e.target.value)}
                placeholder={isEng ? 'Search worker name, NIK, or email...' : 'Cari nama pekerja, NIK, email, atau divisi...'}
                style={{
                  border: 'none',
                  outline: 'none',
                  fontSize: 12.5,
                  fontWeight: 600,
                  width: '100%',
                  backgroundColor: 'transparent',
                  fontFamily: 'inherit',
                }}
              />
            </div>

            {/* List of Worker Accounts */}
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 2 }}>
              {(() => {
                const q = credentialsSearch.trim().toLowerCase();
                const filtered = workers.filter((w) => {
                  if (!q) return true;
                  return (
                    (w.full_name && w.full_name.toLowerCase().includes(q)) ||
                    (w.employee_id && w.employee_id.toLowerCase().includes(q)) ||
                    (w.email && w.email.toLowerCase().includes(q)) ||
                    (w.company_name && w.company_name.toLowerCase().includes(q)) ||
                    (w.department_name && w.department_name.toLowerCase().includes(q)) ||
                    (w.role && w.role.toLowerCase().includes(q))
                  );
                });

                if (filtered.length === 0) {
                  return (
                    <div style={{ textAlign: 'center', padding: '30px 10px', color: '#94A3B8', fontSize: 13 }}>
                      {isEng ? 'No matching accounts found.' : 'Tidak ada akun pekerja yang cocok.'}
                    </div>
                  );
                }

                return filtered.map((w) => {
                  const syncedEmail = getSyncedEmail(w);
                  const hasEmail = syncedEmail.length > 0;
                  const emailLabel = hasEmail
                    ? syncedEmail
                    : (isEng ? 'Email not synced (run sync_profiles_email.sql)' : 'Email belum tersinkron (jalankan SQL sync email)');
                  const isResetting = resettingUserId === w.id;

                  return (
                    <div
                      key={w.id}
                      style={{
                        padding: 12,
                        borderRadius: 14,
                        border: '1px solid #E2E8F0',
                        backgroundColor: '#FFFFFF',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: '50%',
                              backgroundColor: w.gender === 'Perempuan' ? '#FCE7F3' : '#DBEAFE',
                              color: w.gender === 'Perempuan' ? '#DB2777' : '#2563EB',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 800,
                              fontSize: 13,
                            }}
                          >
                            {w.full_name ? w.full_name.charAt(0).toUpperCase() : 'W'}
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                              <span style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                                {w.full_name || 'Pengguna Baru'}
                              </span>
                              <CheckCircle2 size={13} color="#10B981" />
                            </div>
                            <span style={{ fontSize: 10.5, color: '#64748B' }}>
                              NIK: {w.employee_id || '-'} • {w.company_name || '-'}
                            </span>
                          </div>
                        </div>

                        <span
                          style={{
                            fontSize: 9.5,
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: 6,
                            backgroundColor: w.role === 'admin' ? '#0F172A' : '#EFF6FF',
                            color: w.role === 'admin' ? '#FFFFFF' : '#2563EB',
                          }}
                        >
                          {w.role === 'admin' ? 'ADMIN' : (w.role === 'pic' ? 'PIC' : 'PEKERJA')}
                        </span>
                      </div>

                      {/* Email Row */}
                      <div
                        style={{
                          backgroundColor: '#F8FAFC',
                          borderRadius: 8,
                          padding: '6px 10px',
                          border: '1px solid #E2E8F0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: 1 }}>
                          <Mail size={13} color={hasEmail ? '#0D9488' : '#D97706'} style={{ flexShrink: 0 }} />
                          <span
                            style={{
                              fontSize: 11.5,
                              fontWeight: 700,
                              color: hasEmail ? '#1E293B' : '#B45309',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {emailLabel}
                          </span>
                        </div>
                        {hasEmail && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(syncedEmail);
                              setToastMsg(`Email ${syncedEmail} disalin`);
                              setTimeout(() => setToastMsg(null), 2000);
                            }}
                            title="Salin Email"
                            style={{
                              border: 'none',
                              backgroundColor: 'transparent',
                              color: '#64748B',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              padding: 2,
                            }}
                          >
                            <Copy size={13} />
                          </button>
                        )}
                      </div>

                      {/* Box Password / Kata Sandi */}
                      {(() => {
                        const isVisible = !!visiblePasswords[w.id];
                        const plainPass = w.plain_password || '123456';
                        return (
                          <div
                            style={{
                              backgroundColor: isVisible ? '#F0FDF4' : '#F8FAFC',
                              borderRadius: 10,
                              padding: '6px 10px',
                              border: `1px solid ${isVisible ? '#86EFAC' : '#E2E8F0'}`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 6,
                              marginBottom: 8,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flex: 1 }}>
                              <Lock size={13} color={isVisible ? '#16A34A' : '#64748B'} style={{ flexShrink: 0 }} />
                              <span style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>
                                Sandi:
                              </span>
                              <span
                                style={{
                                  fontSize: 12,
                                  fontWeight: 800,
                                  color: isVisible ? '#15803D' : '#0F172A',
                                  fontFamily: isVisible ? 'monospace' : 'inherit',
                                  letterSpacing: isVisible ? 0.5 : 2,
                                }}
                              >
                                {isVisible ? plainPass : '••••••••'}
                              </span>
                              {!w.plain_password && isVisible && (
                                <span style={{ fontSize: 9.5, color: '#94A3B8', fontStyle: 'italic' }}>
                                  (Default)
                                </span>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <button
                                type="button"
                                onClick={() => togglePasswordVisibility(w.id)}
                                title={isVisible ? "Sembunyikan Kata Sandi" : "Lihat Kata Sandi"}
                                style={{
                                  border: 'none',
                                  backgroundColor: isVisible ? '#DCFCE7' : '#F1F5F9',
                                  color: isVisible ? '#15803D' : '#475569',
                                  cursor: 'pointer',
                                  borderRadius: 6,
                                  padding: '3px 6px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 3,
                                  fontSize: 10,
                                  fontWeight: 700,
                                }}
                              >
                                {isVisible ? <EyeOff size={12} /> : <Eye size={12} />}
                                <span>{isVisible ? 'Tutup' : 'Lihat'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(plainPass);
                                  setToastMsg(`Sandi untuk ${w.full_name} disalin: ${plainPass}`);
                                  setTimeout(() => setToastMsg(null), 2000);
                                }}
                                title="Salin Kata Sandi"
                                style={{
                                  border: 'none',
                                  backgroundColor: 'transparent',
                                  color: '#64748B',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  padding: 2,
                                }}
                              >
                                <Copy size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Status Sandi & Aksi */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <CheckCircle2 size={12} color="#16A34A" />
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: '#16A34A' }}>
                            {w.plain_password ? 'Sandi Terdaftar' : 'Sandi Standar (123456)'}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => {
                              setPasswordEditTarget(w);
                              setNewPlainPassword(w.plain_password || '123456');
                            }}
                            style={{
                              border: 'none',
                              backgroundColor: '#E0F2FE',
                              color: '#0284C7',
                              borderRadius: 6,
                              padding: '4px 8px',
                              fontSize: 10,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              fontFamily: 'inherit',
                            }}
                          >
                            <Edit2 size={11} />
                            <span>Ubah Sandi</span>
                          </button>
                          <button
                            type="button"
                            disabled={isResetting}
                            onClick={() => handleSendWorkerPasswordReset(w)}
                            style={{
                              border: 'none',
                              backgroundColor: '#FEF3C7',
                              color: '#B45309',
                              borderRadius: 6,
                              padding: '4px 8px',
                              fontSize: 10,
                              fontWeight: 700,
                              cursor: isResetting ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              fontFamily: 'inherit',
                            }}
                          >
                            <KeyRound size={11} />
                            <span>{isResetting ? 'Mengirim...' : 'Reset Link'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyWorkerCredentials(w)}
                            style={{
                              border: 'none',
                              backgroundColor: '#F1F5F9',
                              color: '#475569',
                              borderRadius: 6,
                              padding: '4px 8px',
                              fontSize: 10,
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              fontFamily: 'inherit',
                            }}
                          >
                            <Share2 size={11} />
                            <span>Salin Akun</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
            </>
            )}

            {/* Footer Unduh Excel */}
            <div style={{ marginTop: 14 }}>
              <button
                type="button"
                onClick={() => {
                  setShowCredentialsModal(false);
                  handleExportCategory('credentials');
                }}
                style={{
                  width: '100%',
                  height: 44,
                  borderRadius: 12,
                  border: 'none',
                  backgroundColor: '#0D9488',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  fontFamily: 'inherit',
                }}
              >
                <FileSpreadsheet size={17} />
                <span>Unduh Laporan Excel (.xlsx)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 9. FLOATING POPUP: NOTIFIKASI PERMINTAAN RESET DARI PEKERJA ==================== */}
      {incomingAlertTicket && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 10001,
            backgroundColor: '#FFFFFF',
            borderRadius: 20,
            boxShadow: '0 20px 45px rgba(0, 0, 0, 0.25)',
            border: '2px solid #F59E0B',
            padding: '20px',
            maxWidth: 420,
            width: 'calc(100% - 48px)',
            animation: 'fadeIn 0.25s ease-out',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  padding: 8,
                  borderRadius: 12,
                  backgroundColor: '#FEF3C7',
                  color: '#D97706',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Bell size={20} />
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: 14.5, fontWeight: 800, color: '#0F172A' }}>
                  Permintaan Reset Kata Sandi!
                </h4>
                <span style={{ fontSize: 11, color: '#64748B' }}>
                  Pekerja sedang menunggu PIN pemulihan Anda
                </span>
              </div>
            </div>
            <button
              onClick={() => setIncomingAlertTicket(null)}
              style={{
                border: 'none',
                backgroundColor: '#F1F5F9',
                borderRadius: '50%',
                width: 28,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: '#64748B',
              }}
            >
              <X size={15} />
            </button>
          </div>

          <div
            style={{
              backgroundColor: '#F8FAFC',
              borderRadius: 14,
              padding: '12px 14px',
              marginBottom: 14,
              border: '1px solid #E2E8F0',
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0F172A' }}>
              Akun: {incomingAlertTicket.email}
            </div>
            <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
              Tiket: #{incomingAlertTicket.id} • {incomingAlertTicket.workerName}
            </div>
            <div
              style={{
                marginTop: 10,
                backgroundColor: '#EFF6FF',
                border: '1px dashed #3B82F6',
                borderRadius: 10,
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#1E40AF' }}>
                PIN Disarankan:
              </span>
              <span style={{ fontSize: 18, fontWeight: 900, color: '#1D4ED8', letterSpacing: 3 }}>
                {incomingAlertTicket.pin}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => {
                approveResetTicket(incomingAlertTicket.id);
                const msg = `Halo, permintaan reset sandi akun K3 Anda telah disetujui. Gunakan PIN: ${incomingAlertTicket.pin} di layar login untuk mengatur sandi baru.`;
                navigator.clipboard.writeText(msg);
                setToastMsg(`✅ PIN ${incomingAlertTicket.pin} disetujui & pesan disalin ke clipboard!`);
                setTimeout(() => setToastMsg(null), 3500);
                setIncomingAlertTicket(null);
                setPendingTickets(getResetTickets().filter((t) => t.status === 'PENDING'));
              }}
              style={{
                flex: 1,
                padding: '10px 14px',
                backgroundColor: '#0D9488',
                color: '#FFFFFF',
                borderRadius: 12,
                border: 'none',
                fontSize: 12.5,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                boxShadow: '0 4px 12px rgba(13, 148, 136, 0.3)',
              }}
            >
              <Check size={16} />
              <span>Setujui & Salin PIN</span>
            </button>
            <button
              onClick={() => {
                rejectResetTicket(incomingAlertTicket.id);
                setToastMsg('Permintaan reset ditolak.');
                setTimeout(() => setToastMsg(null), 2500);
                setIncomingAlertTicket(null);
                setPendingTickets(getResetTickets().filter((t) => t.status === 'PENDING'));
              }}
              style={{
                padding: '10px 14px',
                backgroundColor: '#FEF2F2',
                color: '#DC2626',
                borderRadius: 12,
                border: '1px solid #FECACA',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Tolak
            </button>
          </div>
        </div>
      )}

      {/* Modal Ubah Kata Sandi Langsung */}
      {passwordEditTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => {
            if (!isSavingPassword) {
              setPasswordEditTarget(null);
              setNewPlainPassword('');
            }
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: 440,
              width: '100%',
              backgroundColor: '#FFFFFF',
              borderRadius: 22,
              padding: 22,
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    backgroundColor: '#ECFDF5',
                    color: '#059669',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <KeyRound size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
                    {isEng ? 'Set Worker Password' : 'Ubah / Atur Kata Sandi'}
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748B' }}>
                    {isEng ? 'Update password directly without email' : 'Update kata sandi langsung tanpa link email'}
                  </p>
                </div>
              </div>
              <button
                disabled={isSavingPassword}
                onClick={() => {
                  setPasswordEditTarget(null);
                  setNewPlainPassword('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#94A3B8',
                  padding: 4,
                  display: 'flex',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Info Pekerja */}
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                backgroundColor: '#F8FAFC',
                border: '1px solid #E2E8F0',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                {passwordEditTarget.full_name || 'Pekerja'}
              </div>
              <div style={{ fontSize: 11.5, color: '#64748B', fontFamily: 'monospace' }}>
                {getSyncedEmail(passwordEditTarget) || 'Email belum tersinkron'}
              </div>
            </div>

            {/* Input Password Baru */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}>
                {isEng ? 'New Password' : 'Kata Sandi Baru'}
              </label>
              <input
                type="text"
                value={newPlainPassword}
                onChange={(e) => setNewPlainPassword(e.target.value)}
                placeholder="Minimal 6 karakter (contoh: 123456)"
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 12,
                  border: '1.5px solid #CBD5E1',
                  fontSize: 13,
                  outline: 'none',
                  boxSizing: 'border-box',
                  fontFamily: 'monospace',
                  fontWeight: 600,
                  color: '#0F172A',
                }}
              />
            </div>

            {/* Quick Presets */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', marginBottom: 6 }}>
                {isEng ? 'Quick presets:' : 'Pilihan cepat:'}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setNewPlainPassword('123456')}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 8,
                    fontSize: 11,
                    fontWeight: 700,
                    backgroundColor: '#F1F5F9',
                    border: '1px solid #CBD5E1',
                    color: '#334155',
                    cursor: 'pointer',
                  }}
                >
                  123456 (Default)
                </button>
                {passwordEditTarget.employee_id && (
                  <button
                    type="button"
                    onClick={() => setNewPlainPassword(`K3${passwordEditTarget.employee_id}`)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 8,
                      fontSize: 11,
                      fontWeight: 700,
                      backgroundColor: '#F1F5F9',
                      border: '1px solid #CBD5E1',
                      color: '#334155',
                      cursor: 'pointer',
                    }}
                  >
                    K3{passwordEditTarget.employee_id}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNewPlainPassword('Pekerja123!')}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 8,
                    fontSize: 11,
                    fontWeight: 700,
                    backgroundColor: '#F1F5F9',
                    border: '1px solid #CBD5E1',
                    color: '#334155',
                    cursor: 'pointer',
                  }}
                >
                  Pekerja123!
                </button>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                disabled={isSavingPassword}
                onClick={() => {
                  setPasswordEditTarget(null);
                  setNewPlainPassword('');
                }}
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  borderRadius: 12,
                  backgroundColor: '#F1F5F9',
                  border: '1px solid #E2E8F0',
                  color: '#475569',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: isSavingPassword ? 'not-allowed' : 'pointer',
                }}
              >
                {isEng ? 'Cancel' : 'Batal'}
              </button>
              <button
                type="button"
                disabled={isSavingPassword || newPlainPassword.trim().length < 6}
                onClick={handleSaveDirectPassword}
                style={{
                  flex: 2,
                  padding: '10px 14px',
                  borderRadius: 12,
                  backgroundColor: newPlainPassword.trim().length < 6 || isSavingPassword ? '#94A3B8' : '#059669',
                  border: 'none',
                  color: '#FFFFFF',
                  fontSize: 12.5,
                  fontWeight: 800,
                  cursor: newPlainPassword.trim().length < 6 || isSavingPassword ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  boxShadow: '0 4px 12px rgba(5, 150, 105, 0.25)',
                }}
              >
                {isSavingPassword ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>{isEng ? 'Saving...' : 'Menyimpan...'}</span>
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    <span>{isEng ? 'Save Password' : 'Simpan Sandi'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
