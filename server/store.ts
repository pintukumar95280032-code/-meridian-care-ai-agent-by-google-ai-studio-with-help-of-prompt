import fs from 'fs';
import path from 'path';
import type {
  Appointment,
  AppointmentSlot,
  ChannelMessage,
  ClinicState,
  CrmActivity,
  EmergencyEscalation,
  HealthSummary,
  LabReport,
  MedicationReminder,
  Patient,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'clinic-state.json');

function createSeedState(): ClinicState {
  const patients: Patient[] = [
    {
      id: 'pat-jonathan',
      name: 'Jonathan Davis',
      dob: '1978-05-12',
      age: 48,
      sex: 'Male',
      mrn: 'MRN-987654',
      phone: '+1 (415) 555-0142',
      email: 'jonathan.davis@example.com',
      crmId: 'CRM-4401',
      crmStage: 'Follow-Up Required',
      primaryPhysician: 'Dr. Sarah Jenkins, MD',
      conditions: ['Borderline Prediabetes', 'Hyperlipidemia'],
      allergies: ['Penicillin'],
      emergencyContact: 'Claire Davis (Spouse) · +1 (415) 555-0199',
    },
    {
      id: 'pat-elena',
      name: 'Elena Martinez',
      dob: '1988-09-24',
      age: 38,
      sex: 'Female',
      mrn: 'MRN-987812',
      phone: '+1 (415) 555-0174',
      email: 'elena.martinez@example.com',
      crmId: 'CRM-4409',
      crmStage: 'Active Care',
      primaryPhysician: 'Dr. Sarah Jenkins, MD',
      conditions: ['Mild Persistent Asthma', 'Seasonal Allergic Rhinitis'],
      allergies: ['Sulfa Drugs'],
      emergencyContact: 'Mateo Martinez (Brother) · +1 (415) 555-0188',
      avatarUrl: '/src/assets/images/patient_avatar_1797059444051.jpg',
    },
    {
      id: 'pat-marcus',
      name: 'Marcus Chen',
      dob: '1964-02-08',
      age: 62,
      sex: 'Male',
      mrn: 'MRN-987405',
      phone: '+1 (415) 555-0163',
      email: 'marcus.chen@example.com',
      crmId: 'CRM-4382',
      crmStage: 'High Risk',
      primaryPhysician: 'Dr. Aris Thorne, MD (Cardiology)',
      conditions: ['Stage 2 Hypertension', 'Type 2 Diabetes Mellitus'],
      allergies: ['None Known'],
      emergencyContact: 'Hannah Chen (Daughter) · +1 (415) 555-0115',
    },
    {
      id: 'pat-priya',
      name: 'Priya Patel',
      dob: '1993-11-17',
      age: 33,
      sex: 'Female',
      mrn: 'MRN-988103',
      phone: '+1 (415) 555-0128',
      email: 'priya.patel@example.com',
      crmId: 'CRM-4425',
      crmStage: 'New Intake',
      primaryPhysician: 'Dr. Sarah Jenkins, MD',
      conditions: ['Iron Deficiency Anemia', 'Hypothyroidism'],
      allergies: ['Latex'],
      emergencyContact: 'Rohan Patel (Spouse) · +1 (415) 555-0131',
    },
  ];

  const slots: AppointmentSlot[] = [
    {
      id: 'slot-101',
      date: '2026-12-14',
      time: '09:30 AM',
      clinicianName: 'Dr. Sarah Jenkins, MD',
      specialty: 'Internal Medicine',
      type: 'Telehealth',
      available: true,
    },
    {
      id: 'slot-102',
      date: '2026-12-14',
      time: '11:00 AM',
      clinicianName: 'Dr. Sarah Jenkins, MD',
      specialty: 'Internal Medicine',
      type: 'In-Person',
      available: true,
    },
    {
      id: 'slot-103',
      date: '2026-12-14',
      time: '02:15 PM',
      clinicianName: 'Dr. Aris Thorne, MD',
      specialty: 'Cardiology',
      type: 'In-Person',
      available: true,
    },
    {
      id: 'slot-104',
      date: '2026-12-15',
      time: '10:00 AM',
      clinicianName: 'Dr. Maya Lin, MD',
      specialty: 'Endocrinology',
      type: 'Telehealth',
      available: true,
    },
    {
      id: 'slot-105',
      date: '2026-12-15',
      time: '01:30 PM',
      clinicianName: 'Dr. Sarah Jenkins, MD',
      specialty: 'Internal Medicine',
      type: 'In-Person',
      available: true,
    },
    {
      id: 'slot-106',
      date: '2026-12-16',
      time: '09:00 AM',
      clinicianName: 'Dr. Aris Thorne, MD',
      specialty: 'Cardiology',
      type: 'Telehealth',
      available: true,
    },
    {
      id: 'slot-107',
      date: '2026-12-12',
      time: '08:30 AM',
      clinicianName: 'Dr. Sarah Jenkins, MD',
      specialty: 'Urgent Triage',
      type: 'Urgent Triage',
      available: true,
    },
  ];

  const appointments: Appointment[] = [
    {
      id: 'apt-301',
      patientId: 'pat-jonathan',
      patientName: 'Jonathan Davis',
      clinicianName: 'Dr. Sarah Jenkins, MD',
      specialty: 'Internal Medicine',
      date: '2026-12-15',
      time: '03:45 PM',
      type: 'Telehealth',
      status: 'Confirmed',
      reason: 'Quarterly metabolic and lipid panel review',
      createdVia: 'Agent',
      calendarSyncId: 'CAL-99210',
      createdAt: '2026-12-10T16:20:00.000Z',
    },
    {
      id: 'apt-302',
      patientId: 'pat-marcus',
      patientName: 'Marcus Chen',
      clinicianName: 'Dr. Aris Thorne, MD',
      specialty: 'Cardiology',
      date: '2026-12-13',
      time: '10:30 AM',
      type: 'In-Person',
      status: 'Confirmed',
      reason: 'Blood pressure titration and ECG follow-up',
      createdVia: 'WhatsApp',
      calendarSyncId: 'CAL-99214',
      createdAt: '2026-12-11T09:15:00.000Z',
    },
  ];

  const medications: MedicationReminder[] = [
    {
      id: 'med-501',
      patientId: 'pat-jonathan',
      patientName: 'Jonathan Davis',
      medicationName: 'Atorvastatin',
      dosage: '20 mg',
      scheduleTime: '09:00 PM',
      frequency: 'Once daily at bedtime',
      channel: 'WhatsApp',
      status: 'Scheduled',
      nextDueAt: '2026-12-12T05:00:00.000Z',
      instructions: 'Take 1 tablet orally before sleep. Avoid grapefruit juice.',
    },
    {
      id: 'med-502',
      patientId: 'pat-jonathan',
      patientName: 'Jonathan Davis',
      medicationName: 'Metformin ER',
      dosage: '500 mg',
      scheduleTime: '08:00 AM',
      frequency: 'Once daily with breakfast',
      channel: 'Both',
      status: 'Acknowledged',
      nextDueAt: '2026-12-12T16:00:00.000Z',
      lastSentAt: '2026-12-11T16:00:00.000Z',
      instructions: 'Take with a full glass of water and morning meal.',
    },
    {
      id: 'med-503',
      patientId: 'pat-elena',
      patientName: 'Elena Martinez',
      medicationName: 'Budesonide-Formoterol Inhaler',
      dosage: '160/4.5 mcg',
      scheduleTime: '08:00 AM & 08:00 PM',
      frequency: 'Twice daily (2 puffs)',
      channel: 'WhatsApp',
      status: 'Scheduled',
      nextDueAt: '2026-12-12T04:00:00.000Z',
      instructions: 'Rinse mouth with water after inhalation.',
    },
    {
      id: 'med-504',
      patientId: 'pat-marcus',
      patientName: 'Marcus Chen',
      medicationName: 'Lisinopril',
      dosage: '10 mg',
      scheduleTime: '08:00 AM',
      frequency: 'Once daily',
      channel: 'Both',
      status: 'Sent',
      nextDueAt: '2026-12-12T16:00:00.000Z',
      lastSentAt: '2026-12-11T16:02:00.000Z',
      instructions: 'Check home blood pressure prior to morning dose.',
    },
    {
      id: 'med-505',
      patientId: 'pat-priya',
      patientName: 'Priya Patel',
      medicationName: 'Levothyroxine',
      dosage: '50 mcg',
      scheduleTime: '07:00 AM',
      frequency: 'Once daily on empty stomach',
      channel: 'Email',
      status: 'Scheduled',
      nextDueAt: '2026-12-12T15:00:00.000Z',
      instructions: 'Take 30–60 minutes before breakfast or iron supplements.',
    },
  ];

  const reports: LabReport[] = [
    {
      id: 'rep-701',
      patientId: 'pat-marcus',
      patientName: 'Marcus Chen',
      title: 'Comprehensive Metabolic & Cardiac Panel',
      uploadedAt: '2026-12-10T14:30:00.000Z',
      fileName: 'marcus_chen_cmp_dec2026.pdf',
      mimeType: 'application/pdf',
      summary:
        'Elevated fasting glucose (148 mg/dL) and HbA1c (7.4%) indicate suboptimal glycemic control. Kidney function (eGFR 74 mL/min) and potassium (4.3 mEq/L) remain stable on current ACE inhibitor therapy.',
      riskLevel: 'Attention',
      biomarkers: [
        {
          name: 'Fasting Glucose',
          value: '148',
          unit: 'mg/dL',
          referenceRange: '70–99',
          flag: 'High',
        },
        {
          name: 'HbA1c',
          value: '7.4',
          unit: '%',
          referenceRange: '4.0–5.6',
          flag: 'High',
        },
        {
          name: 'Serum Potassium',
          value: '4.3',
          unit: 'mEq/L',
          referenceRange: '3.5–5.1',
          flag: 'Normal',
        },
        {
          name: 'eGFR',
          value: '74',
          unit: 'mL/min/1.73m²',
          referenceRange: '>60',
          flag: 'Normal',
        },
      ],
      recommendations: [
        'Continue Lisinopril 10 mg daily and maintain home blood pressure log.',
        'Discuss Metformin dose adjustment during Dec 13 Cardiology/Primary follow-up.',
        'Adopt low-glycemic meal spacing and repeat HbA1c in 12 weeks.',
      ],
      followUpAction: 'Scheduled cardiology review on 2026-12-13 at 10:30 AM.',
    },
  ];

  const escalations: EmergencyEscalation[] = [];

  const messages: ChannelMessage[] = [
    {
      id: 'msg-801',
      patientId: 'pat-jonathan',
      patientName: 'Jonathan Davis',
      channel: 'WhatsApp',
      direction: 'inbound',
      content:
        'Hi, I just got my printed blood test back from St. Jude’s. Should I keep taking my evening Atorvastatin 20 mg before my appointment?',
      timestamp: '2026-12-11T18:10:00.000Z',
      status: 'Delivered',
    },
    {
      id: 'msg-802',
      patientId: 'pat-jonathan',
      patientName: 'Jonathan Davis',
      channel: 'WhatsApp',
      direction: 'outbound',
      content:
        'Hello Jonathan. Yes, please continue taking Atorvastatin 20 mg at 9:00 PM as prescribed by Dr. Sarah Jenkins unless you experience new muscle pain or weakness. You can upload a photo of your lab report here or in the Reports tab so I can extract the numbers and prepare a summary ahead of your Dec 15 Telehealth visit.',
      timestamp: '2026-12-11T18:10:18.000Z',
      status: 'Delivered',
      agentActions: [
        {
          id: 'act-1',
          toolName: 'get_patient_context',
          integration: 'CRM',
          status: 'completed',
          inputSummary: 'patientId: pat-jonathan',
          outputSummary: 'Loaded active meds (Atorvastatin 20mg, Metformin ER 500mg) & Dec 15 appointment.',
          timestamp: '2026-12-11T18:10:12.000Z',
        },
      ],
    },
    {
      id: 'msg-803',
      patientId: 'pat-elena',
      patientName: 'Elena Martinez',
      channel: 'Email',
      direction: 'inbound',
      subject: 'Prescription refill & upcoming asthma checkup',
      content:
        'Hello Meridian Care team, my Budesonide inhaler is running low and I would love to confirm when my next follow-up should be.',
      timestamp: '2026-12-11T19:45:00.000Z',
      status: 'Delivered',
    },
  ];

  const crmActivities: CrmActivity[] = [
    {
      id: 'crm-901',
      patientId: 'pat-jonathan',
      patientName: 'Jonathan Davis',
      eventType: 'Appointment',
      summary: 'Confirmed Telehealth visit with Dr. Sarah Jenkins on 2026-12-15 at 03:45 PM',
      externalRef: 'CAL-99210',
      timestamp: '2026-12-10T16:20:00.000Z',
      actor: 'Autonomous Agent',
    },
    {
      id: 'crm-902',
      patientId: 'pat-marcus',
      patientName: 'Marcus Chen',
      eventType: 'ReportAnalyzed',
      summary: 'Analyzed Comprehensive Metabolic & Cardiac Panel · Risk: Attention (HbA1c 7.4%)',
      externalRef: 'rep-701',
      timestamp: '2026-12-10T14:30:00.000Z',
      actor: 'Autonomous Agent',
    },
    {
      id: 'crm-903',
      patientId: 'pat-jonathan',
      patientName: 'Jonathan Davis',
      eventType: 'ChannelSync',
      summary: 'Answered WhatsApp medication question regarding evening Atorvastatin 20 mg',
      externalRef: 'msg-802',
      timestamp: '2026-12-11T18:10:18.000Z',
      actor: 'Autonomous Agent',
    },
  ];

  const healthSummaries: HealthSummary[] = [
    {
      id: 'sum-401',
      patientId: 'pat-marcus',
      patientName: 'Marcus Chen',
      generatedAt: '2026-12-10T15:00:00.000Z',
      period: 'Last 30 Days',
      overview:
        'Marcus Chen (62M) is actively managed for Stage 2 Hypertension and Type 2 Diabetes. Recent metabolic labs show elevated HbA1c (7.4%), while renal function remains preserved.',
      vitalsAndLabsDigest:
        'Fasting Glucose: 148 mg/dL (High) · HbA1c: 7.4% (High) · eGFR: 74 mL/min (Normal) · Potassium: 4.3 mEq/L (Normal).',
      activeMedicationsDigest:
        'Lisinopril 10 mg daily (adherence reminders active via WhatsApp & Email).',
      carePlanNextSteps: [
        'Attend Cardiology In-Person visit with Dr. Aris Thorne on Dec 13 at 10:30 AM.',
        'Bring 14-day home blood pressure log to appointment.',
        'Review glycemic targets and dietary fiber adjustment.',
      ],
      deliveredVia: ['Email', 'Portal'],
    },
  ];

  return {
    patients,
    slots,
    appointments,
    medications,
    reports,
    escalations,
    messages,
    crmActivities,
    healthSummaries,
    integrations: {
      whatsapp: {
        connected: true,
        mode: process.env.WHATSAPP_API_TOKEN ? 'Cloud API Relay' : 'Built-in Channel Relay',
        businessNumber: '+1 (415) 890-2200',
        webhookEndpoint: '/api/integrations/whatsapp/webhook',
        messagesDispatched: 2,
      },
      email: {
        connected: true,
        mode: process.env.EMAIL_WEBHOOK_URL ? 'Webhook Relay' : 'Built-in Channel Relay',
        senderAddress: 'care-agent@meridianclinical.org',
        webhookEndpoint: '/api/integrations/email/webhook',
        emailsDispatched: 1,
      },
      crm: {
        connected: true,
        provider: 'Meridian Clinical CRM',
        mode: process.env.CRM_WEBHOOK_URL ? 'Webhook Sync' : 'Built-in Clinical CRM',
        syncedRecords: 3,
      },
      appointments: {
        connected: true,
        provider: 'Meridian Scheduling Engine',
        openSlotsCount: slots.filter((s) => s.available).length,
        confirmedCount: appointments.filter((a) => a.status === 'Confirmed').length,
      },
    },
  };
}

let cachedState: ClinicState | null = null;

export function getClinicState(): ClinicState {
  if (cachedState) {
    return refreshIntegrationMetrics(cachedState);
  }
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as ClinicState;
      cachedState = refreshIntegrationMetrics(parsed);
      return cachedState;
    }
  } catch (err) {
    console.warn('Could not read persisted clinic state, initializing fresh seed:', err);
  }
  cachedState = createSeedState();
  saveClinicState(cachedState);
  return cachedState;
}

export function refreshIntegrationMetrics(state: ClinicState): ClinicState {
  state.integrations.whatsapp.mode = process.env.WHATSAPP_API_TOKEN
    ? 'Cloud API Relay'
    : 'Built-in Channel Relay';
  state.integrations.email.mode = process.env.EMAIL_WEBHOOK_URL
    ? 'Webhook Relay'
    : 'Built-in Channel Relay';
  state.integrations.crm.mode = process.env.CRM_WEBHOOK_URL
    ? 'Webhook Sync'
    : 'Built-in Clinical CRM';
  state.integrations.whatsapp.messagesDispatched = state.messages.filter(
    (m) => m.channel === 'WhatsApp' && m.direction === 'outbound'
  ).length;
  state.integrations.email.emailsDispatched = state.messages.filter(
    (m) => m.channel === 'Email' && m.direction === 'outbound'
  ).length;
  state.integrations.crm.syncedRecords = state.crmActivities.length;
  state.integrations.appointments.openSlotsCount = state.slots.filter(
    (s) => s.available
  ).length;
  state.integrations.appointments.confirmedCount = state.appointments.filter(
    (a) => a.status === 'Confirmed'
  ).length;
  return state;
}

export function saveClinicState(state: ClinicState): ClinicState {
  const updated = refreshIntegrationMetrics(state);
  cachedState = updated;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(updated, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error('Failed to persist clinic state:', err);
  }
  return updated;
}

export function resetClinicState(): ClinicState {
  cachedState = createSeedState();
  return saveClinicState(cachedState);
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
