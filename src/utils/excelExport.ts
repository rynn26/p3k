import * as XLSX from 'xlsx';
import { CompanyItem, DepartmentItem, UserProfile } from '../types';

export interface ExportExcelParams {
  companies: CompanyItem[];
  departments: DepartmentItem[];
  workers: UserProfile[];
  rebaAssessments: any[];
  nbmAssessments: any[];
  healthRecords?: any[];
  companyFilter?: string;
  lang?: 'ID' | 'ENG';
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return dateStr;
  }
}

function calculateAge(birthDateStr?: string | null): string {
  if (!birthDateStr) return '-';
  try {
    const birth = new Date(birthDateStr);
    if (isNaN(birth.getTime())) return '-';
    const now = new Date();
    let age = now.getFullYear() - birth.getFullYear();
    const m = now.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
      age--;
    }
    return `${age} Thn`;
  } catch {
    return '-';
  }
}

function parsePositiveNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function getBmiCategory(bmi: number | null, isEng: boolean = false): string {
  if (bmi === null || !Number.isFinite(bmi) || bmi <= 0) return '-';
  if (bmi < 18.5) return isEng ? 'Underweight' : 'Berat Kurang (Underweight)';
  if (bmi < 23.0) return isEng ? 'Normal / Ideal' : 'Normal / Ideal';
  if (bmi < 25.0) return isEng ? 'Overweight' : 'Kelebihan Berat (Overweight)';
  return isEng ? 'Obesity' : 'Obesitas';
}

function buildWorkerMap(workers: UserProfile[]): Record<string, UserProfile> {
  const map: Record<string, UserProfile> = {};
  workers.forEach((w) => {
    if (w.id) map[w.id] = w;
  });
  return map;
}

function resolveRecordCompany(item: any, workerMap: Record<string, UserProfile>): string {
  const direct = item?.company_name;
  const fromProfile = item?.profiles?.company_name;
  const fromWorker = item?.user_id ? workerMap[item.user_id]?.company_name : '';
  return (direct || fromProfile || fromWorker || '').toString().trim().toLowerCase();
}

function extractHealthMetrics(h: any, isEng: boolean = false) {
  if (!h) {
    return {
      weight: '-' as string | number,
      height: '-' as string | number,
      bmi: '-' as string | number,
      bmiCategory: '-',
      idealWeight: '-' as string | number,
      exercise: '-',
      smoking: '-',
      comorbidity: '-',
    };
  }
  const wNum = parsePositiveNum(h.weight_kg);
  const hNum = parsePositiveNum(h.height_cm);
  let bmiNum = parsePositiveNum(h.bmi);
  if (bmiNum === null && wNum !== null && hNum !== null) {
    const hMeter = hNum / 100;
    bmiNum = parseFloat((wNum / (hMeter * hMeter)).toFixed(2));
  }
  let idealNum = parsePositiveNum(h.ideal_weight_kg);
  if (idealNum === null && hNum !== null && hNum > 100) {
    idealNum = parseFloat(((hNum - 100) * 0.9).toFixed(1));
  }
  const comorbRaw = h.comorbidity ?? h.comorbidities;
  const comorbidity = Array.isArray(comorbRaw)
    ? (comorbRaw.length > 0 ? comorbRaw.join(', ') : '-')
    : (comorbRaw ? String(comorbRaw).trim() || '-' : '-');

  return {
    weight: wNum !== null ? wNum : '-',
    height: hNum !== null ? hNum : '-',
    bmi: bmiNum !== null ? Number(bmiNum.toFixed(2)) : '-',
    bmiCategory: getBmiCategory(bmiNum, isEng),
    idealWeight: idealNum !== null ? Number(idealNum.toFixed(1)) : '-',
    exercise: (h.exercise_frequency || '').toString().trim() || '-',
    smoking: (h.smoking_habit || '').toString().trim() || '-',
    comorbidity,
  };
}

/**
 * Format data pekerja ke bentuk baris Excel
 */
export function formatWorkersForExcel(
  workers: UserProfile[],
  isEng: boolean = false,
  healthRecords: any[] = []
) {
  const healthByUserId: Record<string, any> = {};
  healthRecords.forEach((h) => {
    if (h?.user_id && !healthByUserId[h.user_id]) {
      healthByUserId[h.user_id] = h;
    }
  });

  return workers.map((w, idx) => {
    const hm = extractHealthMetrics(w.id ? healthByUserId[w.id] : null, isEng);
    return {
      [isEng ? 'No' : 'No']: idx + 1,
      [isEng ? 'Full Name' : 'Nama Lengkap']: w.full_name || '-',
      [isEng ? 'Employee ID / NIK' : 'NIK / ID Pekerja']: w.employee_id || '-',
      [isEng ? 'Company / Institution' : 'Instansi / Perusahaan']: w.company_name || '-',
      [isEng ? 'Department / Unit' : 'Departemen / Unit Kerja']: w.department_name || '-',
      [isEng ? 'Job Position' : 'Jabatan / Posisi']: w.job_role || '-',
      [isEng ? 'System Role' : 'Peran Sistem']: w.role === 'admin' ? 'Administrator' : (w.role === 'pic' ? 'PIC Perusahaan' : 'Pekerja (User)'),
      [isEng ? 'Gender' : 'Jenis Kelamin']: w.gender === 'male' || w.gender === 'Laki-laki' ? 'Laki-laki' : (w.gender === 'female' || w.gender === 'Perempuan' ? 'Perempuan' : (w.gender || '-')),
      [isEng ? 'Age' : 'Usia']: calculateAge(w.birth_date),
      [isEng ? 'Birth Date' : 'Tanggal Lahir']: w.birth_date ? formatDate(w.birth_date).split(' ')[0] : '-',
      [isEng ? 'Education' : 'Pendidikan']: w.education || '-',
      [isEng ? 'Join Date' : 'Masa Kerja / Tgl Masuk']: w.join_date ? formatDate(w.join_date).split(' ')[0] : '-',
      [isEng ? 'Email' : 'Email']: w.email || '-',
      [isEng ? 'Registered At' : 'Tanggal Terdaftar']: formatDate(w.created_at),
      [isEng ? 'Weight (kg)' : 'Berat Badan (kg)']: hm.weight,
      [isEng ? 'Height (cm)' : 'Tinggi Badan (cm)']: hm.height,
      [isEng ? 'BMI' : 'IMT / BMI']: hm.bmi,
      [isEng ? 'BMI Category' : 'Kategori IMT']: hm.bmiCategory,
      [isEng ? 'Ideal Weight (kg)' : 'Berat Badan Ideal (kg)']: hm.idealWeight,
      [isEng ? 'Exercise Frequency' : 'Frekuensi Olahraga']: hm.exercise,
      [isEng ? 'Smoking Habit' : 'Kebiasaan Merokok']: hm.smoking,
      [isEng ? 'Medical History / Comorbidities' : 'Riwayat Penyakit / Komorbiditas']: hm.comorbidity,
    };
  });
}

/**
 * Format data catatan kesehatan pekerja ke bentuk baris Excel
 */
export function formatHealthRecordsForExcel(
  healthList: any[],
  workers: UserProfile[],
  isEng: boolean = false
) {
  const workerMap = buildWorkerMap(workers);

  return healthList.map((h, idx) => {
    const prof = h.profiles || workerMap[h.user_id] || {};
    const workerName = prof.full_name || h.worker_name || 'Pekerja';
    const employeeId = prof.employee_id || h.employee_id || '-';
    const compName = prof.company_name || h.company_name || '-';
    const deptName = prof.department_name || h.department_name || '-';
    const jobRole = prof.job_role || h.job_role || '-';
    const hm = extractHealthMetrics(h, isEng);

    return {
      [isEng ? 'No' : 'No']: idx + 1,
      [isEng ? 'Worker Name' : 'Nama Pekerja']: workerName,
      [isEng ? 'Employee ID / NIK' : 'NIK / ID Pekerja']: employeeId,
      [isEng ? 'Company' : 'Perusahaan / Instansi']: compName,
      [isEng ? 'Department' : 'Departemen / Unit Kerja']: deptName,
      [isEng ? 'Job Position' : 'Jabatan / Posisi']: jobRole,
      [isEng ? 'Weight (kg)' : 'Berat Badan (kg)']: hm.weight,
      [isEng ? 'Height (cm)' : 'Tinggi Badan (cm)']: hm.height,
      [isEng ? 'BMI' : 'IMT / BMI']: hm.bmi,
      [isEng ? 'BMI Category' : 'Kategori IMT']: hm.bmiCategory,
      [isEng ? 'Ideal Weight (kg)' : 'Berat Badan Ideal (kg)']: hm.idealWeight,
      [isEng ? 'Exercise Frequency' : 'Frekuensi Olahraga']: hm.exercise,
      [isEng ? 'Smoking Habit' : 'Kebiasaan Merokok']: hm.smoking,
      [isEng ? 'Medical History / Comorbidities' : 'Riwayat Penyakit / Komorbiditas']: hm.comorbidity,
      [isEng ? 'Recorded At' : 'Tanggal Pencatatan']: formatDate(h.recorded_at || h.updated_at || h.created_at),
    };
  });
}

/**
 * Format data akun & kredensial login ke bentuk baris Excel
 */
export function formatLoginCredentialsForExcel(workers: UserProfile[], isEng: boolean = false) {
  return workers.map((w, idx) => ({
    [isEng ? 'No' : 'No']: idx + 1,
    [isEng ? 'Employee ID / NIK' : 'NIK / ID Pekerja']: w.employee_id || '-',
    [isEng ? 'Full Name' : 'Nama Lengkap']: w.full_name || '-',
    [isEng ? 'Login Email / Username' : 'Email / Akun Login']:
      w.email || (w.employee_id ? `${w.employee_id.toLowerCase()}@heruk3.id` : `${(w.full_name || 'pekerja').toLowerCase().replace(/[^a-z0-9]/g, '')}@heruk3.id`),
    [isEng ? 'Password' : 'Kata Sandi']: w.plain_password || '123456',
    [isEng ? 'Password Security Status' : 'Status Kata Sandi']: isEng ? 'Securely Encrypted (Bcrypt)' : 'Terenkripsi Aman (Bcrypt)',
    [isEng ? 'Access Role' : 'Hak Akses / Peran']:
      w.role === 'admin' ? 'Administrator K3' : (w.role === 'pic' ? 'PIC Perusahaan' : 'Pekerja Lapangan'),
    [isEng ? 'Company' : 'Instansi / Perusahaan']: w.company_name || '-',
    [isEng ? 'Department' : 'Departemen / Unit Kerja']: w.department_name || '-',
    [isEng ? 'Position' : 'Jabatan']: w.job_role || '-',
    [isEng ? 'Verification Status' : 'Status Verifikasi']:
      w.is_verified !== false ? (isEng ? 'Verified' : 'Terverifikasi') : (isEng ? 'Pending' : 'Menunggu'),
    [isEng ? 'Registered At' : 'Tanggal Terdaftar']: formatDate(w.created_at || w.join_date),
    [isEng ? 'System Access' : 'Status Akses']: isEng ? 'Active / Allowed' : 'Aktif / Diizinkan Masuk',
  }));
}

/**
 * Format data asesmen REBA ke bentuk baris Excel
 */
export function formatRebaForExcel(
  rebaList: any[],
  workers: UserProfile[],
  isEng: boolean = false
) {
  const workerMap: Record<string, UserProfile> = {};
  workers.forEach((w) => {
    workerMap[w.id] = w;
  });

  return rebaList.map((r, idx) => {
    const prof = r.profiles || workerMap[r.user_id] || {};
    const workerName = prof.full_name || r.user_name || r.worker_name || 'Pekerja';
    const compName = prof.company_name || r.company_name || '-';
    const deptName = prof.department_name || r.department_name || '-';

    return {
      [isEng ? 'No' : 'No']: idx + 1,
      [isEng ? 'Assessment ID' : 'ID Asesmen']: r.id || `REBA-${idx + 1}`,
      [isEng ? 'Assessment Date' : 'Tanggal Asesmen']: formatDate(r.assessed_at || r.created_at),
      [isEng ? 'Worker Name' : 'Nama Pekerja']: workerName,
      [isEng ? 'Company' : 'Perusahaan / Instansi']: compName,
      [isEng ? 'Department' : 'Departemen / Unit Kerja']: deptName,
      [isEng ? 'Final REBA Score' : 'Skor Akhir REBA']: r.final_score ?? r.score ?? '-',
      [isEng ? 'Risk Level' : 'Tingkat Risiko']: r.risk_level || '-',
      [isEng ? 'Action Recommendation' : 'Tindakan Perbaikan']: r.action || '-',
      [isEng ? 'Neck Score' : 'Skor Leher']: r.neck_score ?? '-',
      [isEng ? 'Trunk Score' : 'Skor Punggung']: r.trunk_score ?? '-',
      [isEng ? 'Legs Score' : 'Skor Kaki']: r.legs_score ?? '-',
      [isEng ? 'Load Score' : 'Skor Beban']: r.load_score ?? '-',
      [isEng ? 'Score A' : 'Skor Postur A']: r.score_a ?? '-',
      [isEng ? 'Upper Arm Score' : 'Skor Lengan Atas']: r.upper_arm_score ?? '-',
      [isEng ? 'Lower Arm Score' : 'Skor Lengan Bawah']: r.lower_arm_score ?? '-',
      [isEng ? 'Wrist Score' : 'Skor Pergelangan']: r.wrist_score ?? '-',
      [isEng ? 'Coupling Score' : 'Skor Kopling']: r.coupling_score ?? '-',
      [isEng ? 'Score B' : 'Skor Postur B']: r.score_b ?? '-',
      [isEng ? 'Table C Score' : 'Skor Tabel C']: r.table_c_score ?? '-',
      [isEng ? 'Activity Score' : 'Skor Aktivitas']: r.activity_score ?? '-',
    };
  });
}

/**
 * Format data asesmen NBM ke bentuk baris Excel
 */
export function formatNbmForExcel(
  nbmList: any[],
  workers: UserProfile[],
  isEng: boolean = false
) {
  const workerMap: Record<string, UserProfile> = {};
  workers.forEach((w) => {
    workerMap[w.id] = w;
  });

  return nbmList.map((n, idx) => {
    const prof = n.profiles || workerMap[n.user_id] || {};
    const workerName = prof.full_name || n.user_name || n.worker_name || 'Pekerja';
    const compName = prof.company_name || n.company_name || '-';
    const deptName = prof.department_name || n.department_name || '-';

    // Rincian skor bagian tubuh (jika ada)
    const scores = n.scores || {};
    const vals = Object.values(scores) as number[];
    const countTidak = vals.filter((v) => v === 1).length;
    const countAgak = vals.filter((v) => v === 2).length;
    const countSakit = vals.filter((v) => v === 3).length;
    const countSangat = vals.filter((v) => v === 4).length;

    return {
      [isEng ? 'No' : 'No']: idx + 1,
      [isEng ? 'Assessment ID' : 'ID Asesmen']: n.id || `NBM-${idx + 1}`,
      [isEng ? 'Assessment Date' : 'Tanggal Asesmen']: formatDate(n.assessed_at || n.created_at),
      [isEng ? 'Worker Name' : 'Nama Pekerja']: workerName,
      [isEng ? 'Company' : 'Perusahaan / Instansi']: compName,
      [isEng ? 'Department' : 'Departemen / Unit Kerja']: deptName,
      [isEng ? 'Total NBM Score' : 'Total Skor NBM']: n.total_score ?? '-',
      [isEng ? 'Risk Level' : 'Tingkat Risiko']: n.risk_level || '-',
      [isEng ? 'Action Recommendation' : 'Tindakan Perbaikan']: n.action || '-',
      [isEng ? 'No Pain Count' : 'Jumlah Tidak Sakit']: countTidak || '-',
      [isEng ? 'Mild Pain Count' : 'Jumlah Agak Sakit']: countAgak || '-',
      [isEng ? 'Painful Count' : 'Jumlah Sakit']: countSakit || '-',
      [isEng ? 'Severe Pain Count' : 'Jumlah Sangat Sakit']: countSangat || '-',
    };
  });
}

/**
 * Format data Instansi & Departemen ke bentuk baris Excel
 */
export function formatCompaniesForExcel(
  companies: CompanyItem[],
  departments: DepartmentItem[],
  isEng: boolean = false
) {
  return companies.map((c, idx) => {
    const matchedDepts = departments
      .filter((d) => d.company_id === c.id || d.company_name === c.name)
      .map((d) => d.name)
      .join(', ');

    return {
      [isEng ? 'No' : 'No']: idx + 1,
      [isEng ? 'Company Name' : 'Nama Instansi / Perusahaan']: c.name,
      [isEng ? 'Industry Sector' : 'Bidang Industri']: c.industry || '-',
      [isEng ? 'Address' : 'Alamat']: c.address || '-',
      [isEng ? 'Contact Person (PIC)' : 'PIC / Penanggung Jawab']: c.contact_person || '-',
      [isEng ? 'Phone' : 'No. Telepon']: c.phone || '-',
      [isEng ? 'Email' : 'Email']: c.email || '-',
      [isEng ? 'Status' : 'Status']: c.is_active ? 'Aktif' : 'Nonaktif',
      [isEng ? 'Departments' : 'Daftar Unit Kerja / Departemen']: matchedDepts || '-',
      [isEng ? 'Created Date' : 'Tanggal Ditambahkan']: formatDate(c.created_at),
    };
  });
}

function cleanCompanyName(name?: string): string {
  if (!name || !name.trim() || name.trim().toLowerCase() === 'semua') {
    return 'Semua_Perusahaan';
  }
  return name.trim().replace(/[^a-zA-Z0-9_\-]/g, '_');
}

function filterParamsByCompany(params: ExportExcelParams) {
  const isFiltered = !!(
    params.companyFilter &&
    params.companyFilter.trim() &&
    params.companyFilter.trim().toLowerCase() !== 'semua'
  );
  const targetLower = (params.companyFilter || '').trim().toLowerCase();
  const allWorkerMap = buildWorkerMap(params.workers);
  const healthList = params.healthRecords || [];

  return {
    filteredWorkers: isFiltered
      ? params.workers.filter((w) => (w.company_name || '').trim().toLowerCase() === targetLower)
      : params.workers,
    filteredHealth: isFiltered
      ? healthList.filter((h) => resolveRecordCompany(h, allWorkerMap) === targetLower)
      : healthList,
    filteredReba: isFiltered
      ? params.rebaAssessments.filter((r) => resolveRecordCompany(r, allWorkerMap) === targetLower)
      : params.rebaAssessments,
    filteredNbm: isFiltered
      ? params.nbmAssessments.filter((n) => resolveRecordCompany(n, allWorkerMap) === targetLower)
      : params.nbmAssessments,
    filteredCompanies: isFiltered
      ? params.companies.filter((c) => (c.name || '').trim().toLowerCase() === targetLower)
      : params.companies,
    filteredDepts: isFiltered
      ? params.departments.filter((d) => (d.company_name || '').trim().toLowerCase() === targetLower)
      : params.departments,
  };
}

/**
 * Export Semua Data ke satu file Excel multi-sheet (.xlsx)
 */
export function exportAllDataToExcel(params: ExportExcelParams) {
  const isEng = params.lang === 'ENG';
  const wb = XLSX.utils.book_new();

  const {
    filteredWorkers,
    filteredHealth,
    filteredReba,
    filteredNbm,
    filteredCompanies,
    filteredDepts,
  } = filterParamsByCompany(params);

  // 1. Sheet Data Pekerja (dilengkapi ringkasan catatan kesehatan)
  const workersData = formatWorkersForExcel(filteredWorkers, isEng, filteredHealth);
  const wsWorkers = XLSX.utils.json_to_sheet(workersData.length > 0 ? workersData : [{ Info: 'Tidak ada data pekerja' }]);
  XLSX.utils.book_append_sheet(wb, wsWorkers, isEng ? 'Workers Data' : 'Data Pekerja');

  // 2. Sheet Catatan Kesehatan
  const healthData = formatHealthRecordsForExcel(filteredHealth, params.workers, isEng);
  const wsHealth = XLSX.utils.json_to_sheet(healthData.length > 0 ? healthData : [{ Info: 'Tidak ada data catatan kesehatan' }]);
  XLSX.utils.book_append_sheet(wb, wsHealth, isEng ? 'Health Records' : 'Catatan Kesehatan');

  // 3. Sheet Asesmen REBA
  const rebaData = formatRebaForExcel(filteredReba, params.workers, isEng);
  const wsReba = XLSX.utils.json_to_sheet(rebaData.length > 0 ? rebaData : [{ Info: 'Tidak ada data asesmen REBA' }]);
  XLSX.utils.book_append_sheet(wb, wsReba, isEng ? 'REBA Assessments' : 'Asesmen REBA');

  // 4. Sheet Asesmen NBM
  const nbmData = formatNbmForExcel(filteredNbm, params.workers, isEng);
  const wsNbm = XLSX.utils.json_to_sheet(nbmData.length > 0 ? nbmData : [{ Info: 'Tidak ada data asesmen NBM' }]);
  XLSX.utils.book_append_sheet(wb, wsNbm, isEng ? 'NBM Assessments' : 'Asesmen NBM');

  // 5. Sheet Instansi & Unit Kerja
  const compData = formatCompaniesForExcel(filteredCompanies, filteredDepts, isEng);
  const wsComp = XLSX.utils.json_to_sheet(compData.length > 0 ? compData : [{ Info: 'Tidak ada data instansi' }]);
  XLSX.utils.book_append_sheet(wb, wsComp, isEng ? 'Companies & Depts' : 'Instansi & Unit');

  // 6. Sheet Akun & Kredensial Login
  const credsData = formatLoginCredentialsForExcel(filteredWorkers, isEng);
  const wsCreds = XLSX.utils.json_to_sheet(credsData.length > 0 ? credsData : [{ Info: 'Tidak ada data kredensial' }]);
  XLSX.utils.book_append_sheet(wb, wsCreds, isEng ? 'Login & Credentials' : 'Akun & Kredensial Login');

  // File naming with current timestamp & company tag
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const dateSuffix = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
  const compTag = cleanCompanyName(params.companyFilter);
  const fileName = `HERU_K3_Master_${compTag}_${dateSuffix}.xlsx`;

  XLSX.writeFile(wb, fileName);
}

/**
 * Export data spesifik berdasarkan jenis (workers / health / reba / nbm / companies / credentials)
 */
export function exportSingleCategoryToExcel(
  category: 'workers' | 'health' | 'reba' | 'nbm' | 'companies' | 'credentials',
  params: ExportExcelParams
) {
  const isEng = params.lang === 'ENG';
  const wb = XLSX.utils.book_new();
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const dateSuffix = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
  const compTag = cleanCompanyName(params.companyFilter);

  const {
    filteredWorkers,
    filteredHealth,
    filteredReba,
    filteredNbm,
    filteredCompanies,
    filteredDepts,
  } = filterParamsByCompany(params);

  let fileName = '';

  switch (category) {
    case 'workers': {
      const data = formatWorkersForExcel(filteredWorkers, isEng, filteredHealth);
      const ws = XLSX.utils.json_to_sheet(data.length > 0 ? data : [{ Info: 'Tidak ada data' }]);
      XLSX.utils.book_append_sheet(wb, ws, isEng ? 'Workers Data' : 'Data Pekerja');
      fileName = `HERU_Pekerja_${compTag}_${dateSuffix}.xlsx`;
      break;
    }
    case 'health': {
      const data = formatHealthRecordsForExcel(filteredHealth, params.workers, isEng);
      const ws = XLSX.utils.json_to_sheet(data.length > 0 ? data : [{ Info: 'Tidak ada data' }]);
      XLSX.utils.book_append_sheet(wb, ws, isEng ? 'Health Records' : 'Catatan Kesehatan');
      fileName = `HERU_Catatan_Kesehatan_${compTag}_${dateSuffix}.xlsx`;
      break;
    }
    case 'reba': {
      const data = formatRebaForExcel(filteredReba, params.workers, isEng);
      const ws = XLSX.utils.json_to_sheet(data.length > 0 ? data : [{ Info: 'Tidak ada data' }]);
      XLSX.utils.book_append_sheet(wb, ws, isEng ? 'REBA Assessments' : 'Asesmen REBA');
      fileName = `HERU_REBA_${compTag}_${dateSuffix}.xlsx`;
      break;
    }
    case 'nbm': {
      const data = formatNbmForExcel(filteredNbm, params.workers, isEng);
      const ws = XLSX.utils.json_to_sheet(data.length > 0 ? data : [{ Info: 'Tidak ada data' }]);
      XLSX.utils.book_append_sheet(wb, ws, isEng ? 'NBM Assessments' : 'Asesmen NBM');
      fileName = `HERU_NBM_${compTag}_${dateSuffix}.xlsx`;
      break;
    }
    case 'companies': {
      const data = formatCompaniesForExcel(filteredCompanies, filteredDepts, isEng);
      const ws = XLSX.utils.json_to_sheet(data.length > 0 ? data : [{ Info: 'Tidak ada data' }]);
      XLSX.utils.book_append_sheet(wb, ws, isEng ? 'Companies & Depts' : 'Instansi & Unit');
      fileName = `HERU_Instansi_Unit_${compTag}_${dateSuffix}.xlsx`;
      break;
    }
    case 'credentials': {
      const data = formatLoginCredentialsForExcel(filteredWorkers, isEng);
      const ws = XLSX.utils.json_to_sheet(data.length > 0 ? data : [{ Info: 'Tidak ada data' }]);
      XLSX.utils.book_append_sheet(wb, ws, isEng ? 'Login & Credentials' : 'Akun & Kredensial Login');
      fileName = `HERU_Laporan_Login_Sandi_${compTag}_${dateSuffix}.xlsx`;
      break;
    }
  }

  XLSX.writeFile(wb, fileName);
}
