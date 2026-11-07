import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react';
import { RebaAssessmentRecord } from '../types';
import { RebaScoringEngine } from '../utils/rebaScoring';

interface RebaWorksheetModalProps {
  record: RebaAssessmentRecord;
  workerName?: string;
  companyName?: string;
  departmentName?: string;
  onClose: () => void;
  lang?: 'ID' | 'ENG';
}

export const RebaWorksheetModal: React.FC<RebaWorksheetModalProps> = ({
  record,
  workerName = 'Karyawan',
  companyName = 'Perusahaan',
  departmentName = 'Unit K3',
  onClose,
  lang = 'ID',
}) => {
  const printRef = useRef<HTMLDivElement>(null);
  const isEng = lang === 'ENG';

  const neck = Math.min(Math.max(record.neck_score || 1, 1), 3);
  const trunk = Math.min(Math.max(record.trunk_score || 1, 1), 5);
  const legs = Math.min(Math.max(record.legs_score || 1, 1), 4);
  const postureScoreA = RebaScoringEngine.getTableAScore(neck, trunk, legs);
  const loadScore = record.load_score || 0;
  const scoreA = record.score_a || (postureScoreA + loadScore);

  const upperArm = Math.min(Math.max(record.upper_arm_score || 1, 1), 6);
  const lowerArm = Math.min(Math.max(record.lower_arm_score || 1, 1), 2);
  const wrist = Math.min(Math.max(record.wrist_score || 1, 1), 3);
  const postureScoreB = RebaScoringEngine.getTableBScore(upperArm, lowerArm, wrist);
  const couplingScore = record.coupling_score || 0;
  const scoreB = record.score_b || (postureScoreB + couplingScore);

  const tableCScore = record.table_c_score || RebaScoringEngine.getTableCScore(scoreA, scoreB);
  const activityScore = record.activity_score || 0;
  const finalScore = record.final_score || (tableCScore + activityScore);

  const handlePrint = () => {
    window.print();
  };

  const formattedDate = record.assessed_at
    ? new Date(record.assessed_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('id-ID');

  const getRiskInfo = (score: number) => {
    if (score <= 1) {
      return {
        level: 0,
        risk: isEng ? 'Negligible Risk' : 'Risiko Diabaikan (Negligible)',
        action: isEng ? 'No action necessary' : 'Tidak perlu tindakan',
        color: '#10B981',
        bg: '#ECFDF5',
      };
    } else if (score <= 3) {
      return {
        level: 1,
        risk: isEng ? 'Low Risk' : 'Risiko Rendah (Low Risk)',
        action: isEng ? 'Change may be needed' : 'Perubahan postur mungkin diperlukan',
        color: '#0284C7',
        bg: '#F0F9FF',
      };
    } else if (score <= 7) {
      return {
        level: 2,
        risk: isEng ? 'Medium Risk' : 'Risiko Sedang (Medium Risk)',
        action: isEng ? 'Further investigation, change soon' : 'Investigasi & perbaikan segera diperlukan',
        color: '#F59E0B',
        bg: '#FFFBEB',
      };
    } else if (score <= 10) {
      return {
        level: 3,
        risk: isEng ? 'High Risk' : 'Risiko Tinggi (High Risk)',
        action: isEng ? 'Investigate and implement change' : 'Investigasi menyeluruh & terapkan perbaikan',
        color: '#EA580C',
        bg: '#FFF7ED',
      };
    } else {
      return {
        level: 4,
        risk: isEng ? 'Very High Risk' : 'Risiko Sangat Tinggi (Very High)',
        action: isEng ? 'Implement change immediately' : 'Terapkan perubahan postur sekarang juga!',
        color: '#DC2626',
        bg: '#FEF2F2',
      };
    }
  };

  const riskInfo = getRiskInfo(finalScore);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="reba-modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
    >
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          .reba-worksheet-printable, .reba-worksheet-printable * {
            visibility: visible !important;
          }
          .reba-worksheet-printable {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 10px !important;
            box-shadow: none !important;
            background: #fff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print {
            display: none !important;
          }
          @page {
            size: A4 landscape;
            margin: 8mm;
          }
        }
        .reba-circle-neck {
          border: 2px solid #0F172A;
          border-radius: 9999px;
          background: #F1F5F9;
          font-weight: 900;
          padding: 1px 6px;
        }
        .reba-circle-legs {
          border: 2px solid #0284C7;
          border-radius: 9999px;
          background: #E0F2FE;
          font-weight: 900;
          color: #0369A1;
          padding: 1px 5px;
        }
        .reba-circle-trunk {
          border: 2px solid #EF4444;
          border-radius: 9999px;
          background: #FEE2E2;
          font-weight: 900;
          color: #B91C1C;
          padding: 1px 6px;
        }
        .reba-cell-match {
          border: 2.5px solid #16A34A !important;
          background-color: #DCFCE7 !important;
          border-radius: 9999px !important;
          font-weight: 900 !important;
          color: #15803D !important;
          box-shadow: 0 0 0 2px #86EFAC;
          transform: scale(1.15);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 22px;
          height: 22px;
        }
        .reba-table th, .reba-table td {
          border: 1px solid #CBD5E1;
          text-align: center;
          padding: 4px 5px;
          font-size: 11px;
        }
      `}</style>

      <div
        ref={printRef}
        className="reba-worksheet-printable"
        style={{
          width: '100%',
          maxWidth: '1060px',
          maxHeight: '94vh',
          backgroundColor: '#FFFFFF',
          borderRadius: 20,
          boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
        }}
      >
        {/* Top Control Bar (Hidden on print) */}
        <div
          className="no-print"
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#F8FAFC',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                color: '#0284C7',
                backgroundColor: '#E0F2FE',
                padding: '4px 10px',
                borderRadius: 8,
                letterSpacing: 0.5,
              }}
            >
              REBA ASSESSMENT WORKSHEET
            </span>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>
              {record.id} • {workerName}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              onClick={handlePrint}
              type="button"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 14px',
                backgroundColor: '#0284C7',
                color: '#FFFFFF',
                borderRadius: 10,
                border: 'none',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(2, 132, 199, 0.3)',
              }}
            >
              <Printer size={15} />
              {isEng ? 'Print / Export PDF' : 'Cetak / Unduh PDF'}
            </button>

            <button
              onClick={onClose}
              type="button"
              style={{
                background: '#F1F5F9',
                border: '1px solid #CBD5E1',
                borderRadius: 10,
                padding: 6,
                cursor: 'pointer',
                color: '#475569',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Worksheet Body */}
        <div
          style={{
            padding: '20px 24px',
            overflowY: 'auto',
            backgroundColor: '#FFFFFF',
          }}
        >
          {/* Header of Worksheet */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              borderBottom: '2px solid #0F172A',
              paddingBottom: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <h1
                style={{
                  fontSize: 20,
                  fontWeight: 900,
                  color: '#0F172A',
                  margin: 0,
                  letterSpacing: -0.3,
                }}
              >
                REBA Employee Assessment Worksheet
              </h1>
              <p style={{ margin: '3px 0 0 0', fontSize: 11, color: '#64748B' }}>
                Rapid Entire Body Assessment (Hignett & McAtamney, Applied Ergonomics 2000)
              </p>
            </div>

            <div style={{ textAlign: 'right', fontSize: 11, color: '#334155' }}>
              <div>
                <strong>{isEng ? 'Worker / Task' : 'Pekerja / Tugas'}:</strong> {workerName}
              </div>
              <div>
                <strong>{isEng ? 'Company / Dept' : 'Perusahaan / Dept'}:</strong> {companyName} • {departmentName}
              </div>
              <div>
                <strong>{isEng ? 'Date' : 'Tanggal'}:</strong> {formattedDate}
              </div>
            </div>
          </div>

          {/* MAIN 2-COLUMN LAYOUT: Group A (Left) & Group B (Right) */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: 20, alignItems: 'start' }}>
            {/* ======================= COLUMN A ======================= */}
            <div>
              {/* Title Section A */}
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: '#0F172A',
                  backgroundColor: '#F1F5F9',
                  padding: '6px 10px',
                  borderRadius: 6,
                  marginBottom: 10,
                  borderLeft: '4px solid #0284C7',
                }}
              >
                A. Neck, Trunk and Leg Analysis
              </div>

              {/* Step 1, 2, 3 Score Overview Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                {/* Step 1: Neck */}
                <div
                  style={{
                    backgroundColor: '#F8FAFC',
                    border: '1.5px solid #CBD5E1',
                    borderRadius: 10,
                    padding: '8px 10px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#64748B' }}>
                    STEP 1: LEHER (NECK)
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: '#0F172A',
                      marginTop: 2,
                    }}
                  >
                    <span className="reba-circle-neck">{record.neck_score}</span>
                  </div>
                  <div style={{ fontSize: 9.5, color: '#64748B', marginTop: 2 }}>
                    {isEng ? 'Neck Score' : 'Skor Leher'}
                  </div>
                </div>

                {/* Step 2: Trunk */}
                <div
                  style={{
                    backgroundColor: '#F0F9FF',
                    border: '1.5px solid #7DD3FC',
                    borderRadius: 10,
                    padding: '8px 10px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#0369A1' }}>
                    STEP 2: BADAN (TRUNK)
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: '#0284C7',
                      marginTop: 2,
                    }}
                  >
                    <span className="reba-circle-trunk">{record.trunk_score}</span>
                  </div>
                  <div style={{ fontSize: 9.5, color: '#0369A1', marginTop: 2 }}>
                    {isEng ? 'Trunk Score' : 'Skor Badan'}
                  </div>
                </div>

                {/* Step 3: Legs */}
                <div
                  style={{
                    backgroundColor: '#FEFCE8',
                    border: '1.5px solid #FDE047',
                    borderRadius: 10,
                    padding: '8px 10px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#A16207' }}>
                    STEP 3: KAKI (LEGS)
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: '#CA8A04',
                      marginTop: 2,
                    }}
                  >
                    <span className="reba-circle-legs">{record.legs_score}</span>
                  </div>
                  <div style={{ fontSize: 9.5, color: '#A16207', marginTop: 2 }}>
                    {isEng ? 'Leg Score' : 'Skor Kaki'}
                  </div>
                </div>
              </div>

              {/* TABLE A MATRIX */}
              <div style={{ marginBottom: 14 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 4,
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#0F172A' }}>
                    Table A (Scores Group A)
                  </span>
                  <span style={{ fontSize: 10, color: '#64748B' }}>
                    Abu-abu = Leher, Kuning = Kaki, Biru = Badan
                  </span>
                </div>

                <div style={{ overflowX: 'auto', border: '1px solid #CBD5E1', borderRadius: 8 }}>
                  <table
                    className="reba-table"
                    style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#FFFFFF' }}
                  >
                    <thead>
                      {/* Row 1: Neck Header (Abu-abu / Neutral Grey) */}
                      <tr style={{ backgroundColor: '#E2E8F0' }}>
                        <th
                          rowSpan={2}
                          style={{
                            backgroundColor: '#BAE6FD',
                            color: '#0369A1',
                            fontWeight: 800,
                            width: '75px',
                            borderBottom: '2px solid #94A3B8',
                          }}
                        >
                          Trunk Posture
                        </th>
                        <th
                          colSpan={4}
                          style={{
                            backgroundColor: '#E2E8F0',
                            color: '#1E293B',
                            fontWeight: 800,
                            borderRight: '2px solid #94A3B8',
                          }}
                        >
                          Neck 1 {neck === 1 && <span className="reba-circle-neck">1</span>}
                        </th>
                        <th
                          colSpan={4}
                          style={{
                            backgroundColor: '#E2E8F0',
                            color: '#1E293B',
                            fontWeight: 800,
                            borderRight: '2px solid #94A3B8',
                          }}
                        >
                          Neck 2 {neck === 2 && <span className="reba-circle-neck">2</span>}
                        </th>
                        <th
                          colSpan={4}
                          style={{
                            backgroundColor: '#E2E8F0',
                            color: '#1E293B',
                            fontWeight: 800,
                          }}
                        >
                          Neck 3 {neck === 3 && <span className="reba-circle-neck">3</span>}
                        </th>
                      </tr>

                      {/* Row 2: Legs Header (Kuning / Light Yellow) */}
                      <tr style={{ backgroundColor: '#FEF08A' }}>
                        {[1, 2, 3].map((nIdx) =>
                          [1, 2, 3, 4].map((lIdx) => {
                            const isSelectedCol = neck === nIdx && legs === lIdx;
                            return (
                              <th
                                key={`legs-h-${nIdx}-${lIdx}`}
                                style={{
                                  backgroundColor: isSelectedCol ? '#FDE047' : '#FEF08A',
                                  color: '#713F12',
                                  fontWeight: 800,
                                  fontSize: 10,
                                  padding: '2px 3px',
                                  borderRight: lIdx === 4 ? '2px solid #94A3B8' : '1px solid #CBD5E1',
                                }}
                              >
                                {isSelectedCol ? (
                                  <span className="reba-circle-legs">{lIdx}</span>
                                ) : (
                                  lIdx
                                )}
                              </th>
                            );
                          })
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {[1, 2, 3, 4, 5].map((tVal) => {
                        const isTrunkRow = trunk === tVal;
                        return (
                          <tr key={`trunk-r-${tVal}`}>
                            {/* Trunk row header (Biru Muda) */}
                            <td
                              style={{
                                backgroundColor: isTrunkRow ? '#7DD3FC' : '#BAE6FD',
                                color: '#0369A1',
                                fontWeight: 800,
                                textAlign: 'center',
                              }}
                            >
                              {isTrunkRow ? (
                                <span className="reba-circle-trunk">{tVal}</span>
                              ) : (
                                tVal
                              )}
                            </td>

                            {/* Cells: 3 Neck groups * 4 Legs */}
                            {[1, 2, 3].map((nVal) =>
                              [1, 2, 3, 4].map((lVal) => {
                                const cellScore = RebaScoringEngine.tableA[tVal - 1][nVal - 1][lVal - 1];
                                const isTargetCell = trunk === tVal && neck === nVal && legs === lVal;

                                return (
                                  <td
                                    key={`cell-a-${tVal}-${nVal}-${lVal}`}
                                    style={{
                                      backgroundColor: isTargetCell
                                        ? '#DCFCE7'
                                        : isTrunkRow || (neck === nVal && legs === lVal)
                                        ? '#F8FAFC'
                                        : '#FFFFFF',
                                      borderRight: lVal === 4 ? '2px solid #94A3B8' : '1px solid #CBD5E1',
                                      padding: isTargetCell ? '1px 2px' : '3px 4px',
                                    }}
                                  >
                                    {isTargetCell ? (
                                      <span className="reba-cell-match">{cellScore}</span>
                                    ) : (
                                      cellScore
                                    )}
                                  </td>
                                );
                              })
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Step 4, 5, 6: Calculation A Row */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  backgroundColor: '#F8FAFC',
                  padding: 10,
                  borderRadius: 10,
                  border: '1px solid #E2E8F0',
                }}
              >
                <div style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ fontSize: 9.5, fontWeight: 700, color: '#64748B' }}>
                    Step 4: Skor Postur A
                  </div>
                  <div
                    style={{
                      fontSize: 16,
                      fontWeight: 900,
                      color: '#16A34A',
                      marginTop: 2,
                    }}
                  >
                    {postureScoreA}
                  </div>
                </div>

                <div style={{ fontSize: 16, fontWeight: 900, color: '#94A3B8' }}>+</div>

                <div style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ fontSize: 9.5, fontWeight: 700, color: '#64748B' }}>
                    Step 5: Beban (Load)
                  </div>
                  <div
                    style={{
                      fontSize: 16,
                      fontWeight: 900,
                      color: '#0F172A',
                      marginTop: 2,
                    }}
                  >
                    +{loadScore}
                  </div>
                </div>

                <div style={{ fontSize: 16, fontWeight: 900, color: '#94A3B8' }}>=</div>

                <div
                  style={{
                    flex: 1.2,
                    textAlign: 'center',
                    backgroundColor: '#E0F2FE',
                    borderRadius: 8,
                    padding: '4px 6px',
                  }}
                >
                  <div style={{ fontSize: 9.5, fontWeight: 800, color: '#0369A1' }}>
                    Step 6: SKOR A
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: '#0284C7',
                      marginTop: 2,
                    }}
                  >
                    {scoreA}
                  </div>
                </div>
              </div>
            </div>

            {/* ======================= COLUMN B ======================= */}
            <div>
              {/* Title Section B */}
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: '#0F172A',
                  backgroundColor: '#F1F5F9',
                  padding: '6px 10px',
                  borderRadius: 6,
                  marginBottom: 10,
                  borderLeft: '4px solid #8B5CF6',
                }}
              >
                B. Arm and Wrist Analysis
              </div>

              {/* Step 7, 8, 9 Score Overview Cards */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                {/* Step 7: Upper Arm */}
                <div
                  style={{
                    backgroundColor: '#FFF1F2',
                    border: '1.5px solid #FECDD3',
                    borderRadius: 10,
                    padding: '8px 10px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#BE123C' }}>
                    STEP 7: LENGAN ATAS
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: '#E11D48',
                      marginTop: 2,
                    }}
                  >
                    <span
                      style={{
                        border: '2px solid #E11D48',
                        borderRadius: 9999,
                        background: '#FFE4E6',
                        padding: '1px 6px',
                      }}
                    >
                      {record.upper_arm_score}
                    </span>
                  </div>
                  <div style={{ fontSize: 9.5, color: '#BE123C', marginTop: 2 }}>
                    Upper Arm Score
                  </div>
                </div>

                {/* Step 8: Lower Arm */}
                <div
                  style={{
                    backgroundColor: '#ECFEFF',
                    border: '1.5px solid #A5F3FC',
                    borderRadius: 10,
                    padding: '8px 10px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#0E7490' }}>
                    STEP 8: LENGAN BAWAH
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: '#0891B2',
                      marginTop: 2,
                    }}
                  >
                    <span
                      style={{
                        border: '2px solid #0891B2',
                        borderRadius: 9999,
                        background: '#CFFAFE',
                        padding: '1px 6px',
                      }}
                    >
                      {record.lower_arm_score}
                    </span>
                  </div>
                  <div style={{ fontSize: 9.5, color: '#0E7490', marginTop: 2 }}>
                    Lower Arm Score
                  </div>
                </div>

                {/* Step 9: Wrist */}
                <div
                  style={{
                    backgroundColor: '#FFF7ED',
                    border: '1.5px solid #FED7AA',
                    borderRadius: 10,
                    padding: '8px 10px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#C2410C' }}>
                    STEP 9: PERGELANGAN
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: '#EA580C',
                      marginTop: 2,
                    }}
                  >
                    <span
                      style={{
                        border: '2px solid #EA580C',
                        borderRadius: 9999,
                        background: '#FFEDD5',
                        padding: '1px 6px',
                      }}
                    >
                      {record.wrist_score}
                    </span>
                  </div>
                  <div style={{ fontSize: 9.5, color: '#C2410C', marginTop: 2 }}>
                    Wrist Score
                  </div>
                </div>
              </div>

              {/* TABLE B MATRIX */}
              <div style={{ marginBottom: 14 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 4,
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#0F172A' }}>
                    Table B (Scores Group B)
                  </span>
                  <span style={{ fontSize: 10, color: '#64748B' }}>
                    Cyan = Lgn Bawah, Peach = Pergelangan, Pink = Lgn Atas
                  </span>
                </div>

                <div style={{ overflowX: 'auto', border: '1px solid #CBD5E1', borderRadius: 8 }}>
                  <table
                    className="reba-table"
                    style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#FFFFFF' }}
                  >
                    <thead>
                      {/* Row 1: Lower Arm (Cyan) */}
                      <tr style={{ backgroundColor: '#CFFAFE' }}>
                        <th
                          rowSpan={2}
                          style={{
                            backgroundColor: '#FFE4E6',
                            color: '#BE123C',
                            fontWeight: 800,
                            width: '80px',
                            borderBottom: '2px solid #94A3B8',
                          }}
                        >
                          Upper Arm
                        </th>
                        <th
                          colSpan={3}
                          style={{
                            backgroundColor: '#CFFAFE',
                            color: '#0E7490',
                            fontWeight: 800,
                            borderRight: '2px solid #94A3B8',
                          }}
                        >
                          Lower Arm 1 {lowerArm === 1 && (
                            <span
                              style={{
                                border: '2px solid #0E7490',
                                borderRadius: 9999,
                                background: '#A5F3FC',
                                padding: '1px 6px',
                              }}
                            >
                              1
                            </span>
                          )}
                        </th>
                        <th
                          colSpan={3}
                          style={{
                            backgroundColor: '#CFFAFE',
                            color: '#0E7490',
                            fontWeight: 800,
                          }}
                        >
                          Lower Arm 2 {lowerArm === 2 && (
                            <span
                              style={{
                                border: '2px solid #0E7490',
                                borderRadius: 9999,
                                background: '#A5F3FC',
                                padding: '1px 6px',
                              }}
                            >
                              2
                            </span>
                          )}
                        </th>
                      </tr>

                      {/* Row 2: Wrist Sub-columns (Peach) */}
                      <tr style={{ backgroundColor: '#FFEDD5' }}>
                        {[1, 2].map((laIdx) =>
                          [1, 2, 3].map((wIdx) => {
                            const isSelectedCol = lowerArm === laIdx && wrist === wIdx;
                            return (
                              <th
                                key={`wrist-h-${laIdx}-${wIdx}`}
                                style={{
                                  backgroundColor: isSelectedCol ? '#FED7AA' : '#FFEDD5',
                                  color: '#9A3412',
                                  fontWeight: 800,
                                  fontSize: 10,
                                  borderRight: wIdx === 3 ? '2px solid #94A3B8' : '1px solid #CBD5E1',
                                }}
                              >
                                {isSelectedCol ? (
                                  <span
                                    style={{
                                      border: '2px solid #EA580C',
                                      borderRadius: 9999,
                                      background: '#FFEDD5',
                                      padding: '1px 5px',
                                      color: '#C2410C',
                                    }}
                                  >
                                    {wIdx}
                                  </span>
                                ) : (
                                  wIdx
                                )}
                              </th>
                            );
                          })
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {[1, 2, 3, 4, 5, 6].map((uaVal) => {
                        const isUaRow = upperArm === uaVal;
                        return (
                          <tr key={`ua-r-${uaVal}`}>
                            {/* Upper arm row header (Pink) */}
                            <td
                              style={{
                                backgroundColor: isUaRow ? '#FECDD3' : '#FFE4E6',
                                color: '#BE123C',
                                fontWeight: 800,
                                textAlign: 'center',
                              }}
                            >
                              {isUaRow ? (
                                <span
                                  style={{
                                    border: '2px solid #E11D48',
                                    borderRadius: 9999,
                                    background: '#FFE4E6',
                                    padding: '1px 6px',
                                  }}
                                >
                                  {uaVal}
                                </span>
                              ) : (
                                uaVal
                              )}
                            </td>

                            {/* Cells: 2 Lower Arm groups * 3 Wrist */}
                            {[1, 2].map((laVal) =>
                              [1, 2, 3].map((wVal) => {
                                const cellScore = RebaScoringEngine.tableB[uaVal - 1][laVal - 1][wVal - 1];
                                const isTargetCell = upperArm === uaVal && lowerArm === laVal && wrist === wVal;

                                return (
                                  <td
                                    key={`cell-b-${uaVal}-${laVal}-${wVal}`}
                                    style={{
                                      backgroundColor: isTargetCell
                                        ? '#DCFCE7'
                                        : isUaRow || (lowerArm === laVal && wrist === wVal)
                                        ? '#F8FAFC'
                                        : '#FFFFFF',
                                      borderRight: wVal === 3 ? '2px solid #94A3B8' : '1px solid #CBD5E1',
                                      padding: isTargetCell ? '1px 2px' : '3px 4px',
                                    }}
                                  >
                                    {isTargetCell ? (
                                      <span className="reba-cell-match">{cellScore}</span>
                                    ) : (
                                      cellScore
                                    )}
                                  </td>
                                );
                              })
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Step 10, 11, 12: Calculation B Row */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  backgroundColor: '#F8FAFC',
                  padding: 10,
                  borderRadius: 10,
                  border: '1px solid #E2E8F0',
                }}
              >
                <div style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ fontSize: 9.5, fontWeight: 700, color: '#64748B' }}>
                    Step 10: Skor Postur B
                  </div>
                  <div
                    style={{
                      fontSize: 16,
                      fontWeight: 900,
                      color: '#16A34A',
                      marginTop: 2,
                    }}
                  >
                    {postureScoreB}
                  </div>
                </div>

                <div style={{ fontSize: 16, fontWeight: 900, color: '#94A3B8' }}>+</div>

                <div style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ fontSize: 9.5, fontWeight: 700, color: '#64748B' }}>
                    Step 11: Kopling
                  </div>
                  <div
                    style={{
                      fontSize: 16,
                      fontWeight: 900,
                      color: '#0F172A',
                      marginTop: 2,
                    }}
                  >
                    +{couplingScore}
                  </div>
                </div>

                <div style={{ fontSize: 16, fontWeight: 900, color: '#94A3B8' }}>=</div>

                <div
                  style={{
                    flex: 1.2,
                    textAlign: 'center',
                    backgroundColor: '#EDE9FE',
                    borderRadius: 8,
                    padding: '4px 6px',
                  }}
                >
                  <div style={{ fontSize: 9.5, fontWeight: 800, color: '#6D28D9' }}>
                    Step 12: SKOR B
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: '#7C3AED',
                      marginTop: 2,
                    }}
                  >
                    {scoreB}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ======================= BOTTOM SECTION: TABLE C & FINAL RISK ======================= */}
          <div
            style={{
              marginTop: 20,
              paddingTop: 16,
              borderTop: '2px solid #E2E8F0',
              display: 'grid',
              gridTemplateColumns: '1.25fr 1fr',
              gap: 20,
              alignItems: 'start',
            }}
          >
            {/* Table C Matrix */}
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                  Table C (Score A vs Score B)
                </div>
                <div style={{ fontSize: 10.5, color: '#64748B' }}>
                  Baris Score A: <strong>{scoreA}</strong> • Kolom Score B: <strong>{scoreB}</strong>
                </div>
              </div>

              <div style={{ overflowX: 'auto', border: '1px solid #CBD5E1', borderRadius: 8 }}>
                <table
                  className="reba-table"
                  style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#FFFFFF' }}
                >
                  <thead>
                    <tr style={{ backgroundColor: '#EDE9FE' }}>
                      <th
                        rowSpan={2}
                        style={{
                          backgroundColor: '#E0E7FF',
                          color: '#3730A3',
                          fontWeight: 800,
                          width: '55px',
                        }}
                      >
                        Score A
                      </th>
                      <th
                        colSpan={12}
                        style={{
                          backgroundColor: '#EDE9FE',
                          color: '#5B21B6',
                          fontWeight: 800,
                          padding: '3px 4px',
                        }}
                      >
                        Score B
                      </th>
                    </tr>
                    <tr style={{ backgroundColor: '#F5F3FF' }}>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((bVal) => {
                        const isSelectedB = scoreB === bVal;
                        return (
                          <th
                            key={`tb-c-h-${bVal}`}
                            style={{
                              backgroundColor: isSelectedB ? '#DDD6FE' : '#F5F3FF',
                              color: '#5B21B6',
                              fontWeight: 800,
                              fontSize: 9.5,
                              padding: '2px 3px',
                            }}
                          >
                            {isSelectedB ? (
                              <span
                                style={{
                                  border: '1.5px solid #7C3AED',
                                  borderRadius: 9999,
                                  background: '#EDE9FE',
                                  padding: '1px 4px',
                                }}
                              >
                                {bVal}
                              </span>
                            ) : (
                              bVal
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((aVal) => {
                      const isSelectedA = scoreA === aVal;
                      return (
                        <tr key={`tb-c-r-${aVal}`}>
                          <td
                            style={{
                              backgroundColor: isSelectedA ? '#C7D2FE' : '#EEF2FF',
                              color: '#3730A3',
                              fontWeight: 800,
                              textAlign: 'center',
                              fontSize: 10,
                              padding: '2px 4px',
                            }}
                          >
                            {isSelectedA ? (
                              <span
                                style={{
                                  border: '1.5px solid #4338CA',
                                  borderRadius: 9999,
                                  background: '#E0E7FF',
                                  padding: '1px 4px',
                                }}
                              >
                                {aVal}
                              </span>
                            ) : (
                              aVal
                            )}
                          </td>

                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((bVal) => {
                            const cScore = RebaScoringEngine.tableC[aVal - 1][bVal - 1];
                            const isMatch = scoreA === aVal && scoreB === bVal;

                            return (
                              <td
                                key={`tb-c-cell-${aVal}-${bVal}`}
                                style={{
                                  backgroundColor: isMatch ? '#DCFCE7' : isSelectedA || scoreB === bVal ? '#FAF5FF' : '#FFFFFF',
                                  padding: isMatch ? '0px 1px' : '2px 3px',
                                  fontSize: 10,
                                }}
                              >
                                {isMatch ? (
                                  <span
                                    style={{
                                      border: '2px solid #16A34A',
                                      backgroundColor: '#DCFCE7',
                                      borderRadius: 9999,
                                      fontWeight: 900,
                                      color: '#15803D',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      width: '18px',
                                      height: '18px',
                                      fontSize: 10,
                                    }}
                                  >
                                    {cScore}
                                  </span>
                                ) : (
                                  cScore
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Final Scoring & Risk Level Summary Card */}
            <div>
              <div
                style={{
                  backgroundColor: riskInfo.bg,
                  borderRadius: 14,
                  border: `2px solid ${riskInfo.color}`,
                  padding: 16,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.04)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      backgroundColor: riskInfo.color,
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {finalScore > 10 ? (
                      <ShieldAlert size={26} />
                    ) : finalScore > 7 ? (
                      <AlertTriangle size={24} />
                    ) : (
                      <CheckCircle2 size={24} />
                    )}
                  </div>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B' }}>
                      HASIL AKHIR ASESMEN REBA
                    </div>
                    <div style={{ fontSize: 17, fontWeight: 900, color: riskInfo.color }}>
                      {riskInfo.risk}
                    </div>
                  </div>
                </div>

                {/* Score Formula Box */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-around',
                    backgroundColor: '#FFFFFF',
                    borderRadius: 10,
                    padding: '8px 12px',
                    border: '1px solid #CBD5E1',
                    marginBottom: 12,
                  }}
                >
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 9.5, color: '#64748B' }}>Table C Score</div>
                    <div style={{ fontSize: 16, fontWeight: 900, color: '#0F172A' }}>
                      {tableCScore}
                    </div>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 900, color: '#94A3B8' }}>+</div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 9.5, color: '#64748B' }}>Activity Score</div>
                    <div style={{ fontSize: 16, fontWeight: 900, color: '#0F172A' }}>
                      +{activityScore}
                    </div>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 900, color: '#94A3B8' }}>=</div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 9.5, fontWeight: 800, color: riskInfo.color }}>
                      SKOR REBA
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 900, color: riskInfo.color }}>
                      {finalScore}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: 8,
                    padding: '10px 12px',
                    border: '1px solid #E2E8F0',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#334155', marginBottom: 2 }}>
                    Tindakan yang Diperlukan:
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#0F172A', lineHeight: 1.4 }}>
                    {record.action || riskInfo.action}
                  </div>
                </div>
              </div>

              {/* Standard Scoring Legend */}
              <div
                style={{
                  marginTop: 10,
                  padding: '10px 12px',
                  backgroundColor: '#F8FAFC',
                  borderRadius: 10,
                  border: '1px solid #E2E8F0',
                  fontSize: 10.5,
                  color: '#475569',
                }}
              >
                <div style={{ fontWeight: 800, color: '#0F172A', marginBottom: 4 }}>
                  Tingkat Tindakan (Action Levels):
                </div>
                <div>• <strong>1</strong>: Negligible Risk (Tidak perlu tindakan)</div>
                <div>• <strong>2 - 3</strong>: Low Risk (Mungkin perlu perubahan)</div>
                <div>• <strong>4 - 7</strong>: Medium Risk (Perlu investigasi & perbaikan)</div>
                <div>• <strong>8 - 10</strong>: High Risk (Investigasi & terapkan perubahan)</div>
                <div>• <strong>11+</strong>: Very High Risk (Terapkan perubahan segera)</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

