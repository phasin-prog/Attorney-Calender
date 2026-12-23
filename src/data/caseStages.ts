import type { CaseProcedure } from '../types'

export interface CaseStageDef {
  key: string
  label: string
  detail: string
}

export const PROCEDURE_LABEL: Record<CaseProcedure, string> = {
  civil: 'คดีแพ่ง',
  criminal: 'คดีอาญา',
}

/** ลำดับขั้นตอนการดำเนินคดีแพ่งในศาลยุติธรรม */
export const CIVIL_STAGES: CaseStageDef[] = [
  {
    key: 'civil_filing',
    label: 'เตรียมฟ้องและยื่นคำฟ้อง',
    detail: 'ชำระค่าธรรมเนียมศาล ส่งหมายเรียกและสำเนาคำฟ้องให้จำเลย',
  },
  {
    key: 'civil_answer',
    label: 'ยื่นคำให้การ / คำร้อง',
    detail: 'จำเลยยื่นคำให้การแก้ฟ้อง (อาจมีฟ้องแย้งหรือขอคุ้มครองชั่วคราว)',
  },
  {
    key: 'civil_settlement',
    label: 'นัดพร้อม / นัดไกล่เกลี่ย',
    detail: 'ตรวจความพร้อมของคู่ความ และเปิดโอกาสให้ประนีประนอมยอมความ',
  },
  {
    key: 'civil_issues',
    label: 'นัดชี้สองสถาน (ถ้ามี)',
    detail: 'กำหนดประเด็นข้อพิพาทและภาระการพิสูจน์',
  },
  {
    key: 'civil_evidence',
    label: 'ยื่นบัญชีระบุพยานและสืบพยาน',
    detail: 'ยื่นพยานล่วงหน้าตามกำหนด ซักถาม ซักค้าน ถามติง และแถลงการณ์ปิดคดี',
  },
  {
    key: 'civil_judgment',
    label: 'นัดฟังคำพิพากษา',
    detail: 'ศาลอ่านคำพิพากษา',
  },
  {
    key: 'civil_appeal',
    label: 'ชั้นอุทธรณ์ / ชั้นฎีกา',
    detail: 'หากไม่เห็นด้วย ยื่นอุทธรณ์หรือฎีกาตามเงื่อนไขและกำหนดเวลาของกฎหมาย',
  },
  {
    key: 'civil_execution',
    label: 'ชั้นบังคับคดี',
    detail:
      'ออกคำบังคับ ออกหมายบังคับคดี ยึด/อายัดทรัพย์ ขายทอดตลาด (ทั่วไปต้องดำเนินการภายใน 10 ปีนับแต่วันที่คำพิพากษาถึงที่สุด)',
  },
]

/** ลำดับขั้นตอนการดำเนินคดีอาญาในศาลยุติธรรม */
export const CRIMINAL_STAGES: CaseStageDef[] = [
  {
    key: 'criminal_pre_filing',
    label: 'ชั้นก่อนฟ้อง (พนักงานสอบสวน)',
    detail:
      'แจ้งความร้องทุกข์ สืบสวน สอบสวน ส่งสำนวนให้อัยการพิจารณาสั่งฟ้อง (ส่วนคดีที่ผู้เสียหายฟ้องเองสามารถยื่นฟ้องต่อศาลได้โดยตรง)',
  },
  {
    key: 'criminal_filing',
    label: 'ยื่นฟ้องและตรวจฟ้อง',
    detail: 'ศาลตรวจคำฟ้องและรับคดี',
  },
  {
    key: 'criminal_inquiry',
    label: 'นัดไต่สวนมูลฟ้อง',
    detail:
      'เฉพาะกรณีที่ผู้เสียหายเป็นโจทก์ฟ้องเอง เพื่อดูว่าคดีมีมูลพอจะรับไว้พิจารณาหรือไม่',
  },
  {
    key: 'criminal_plea',
    label: 'นัดสอบคำให้การจำเลย',
    detail: 'แจ้งข้อหาและถามว่าจำเลยจะรับสารภาพหรือปฏิเสธ',
  },
  {
    key: 'criminal_evidence_check',
    label: 'นัดตรวจพยานหลักฐาน',
    detail: 'จัดระเบียบพยานหลักฐานและกำหนดแนวทางสืบพยาน (หากมีพยานมากหรือตามคำร้อง)',
  },
  {
    key: 'criminal_trial',
    label: 'นัดสืบพยาน',
    detail: 'ไต่สวนพยานโจทก์และจำเลย',
  },
  {
    key: 'criminal_judgment',
    label: 'นัดฟังคำพิพากษา',
    detail: 'พิพากษายกฟ้อง หรือลงโทษตามกฎหมาย (จำคุก ปรับ กักขัง ฯลฯ)',
  },
  {
    key: 'criminal_appeal',
    label: 'ชั้นอุทธรณ์ / ชั้นฎีกา',
    detail:
      'คัดค้านคำพิพากษาตามกำหนดเวลาและเงื่อนไขกฎหมาย (เช่น ภายใน 1 เดือนนับแต่วันอ่านคำพิพากษาในหลายกรณี)',
  },
  {
    key: 'criminal_penalty',
    label: 'ชั้นบังคับโทษ',
    detail: 'รับโทษ คุมประพฤติ ชำระค่าปรับ หรือมาตรการทางเลือกอื่น',
  },
]

export const CASE_STAGES: Record<CaseProcedure, CaseStageDef[]> = {
  civil: CIVIL_STAGES,
  criminal: CRIMINAL_STAGES,
}

export function getStages(track: CaseProcedure | undefined): CaseStageDef[] {
  return CASE_STAGES[track === 'criminal' ? 'criminal' : 'civil']
}

export function getStageIndex(track: CaseProcedure | undefined, stageKey: string | undefined): number {
  if (!stageKey) return -1
  return getStages(track).findIndex((s) => s.key === stageKey)
}

export function getStageDef(track: CaseProcedure | undefined, stageKey: string | undefined): CaseStageDef | undefined {
  if (!stageKey) return undefined
  return getStages(track).find((s) => s.key === stageKey)
}
