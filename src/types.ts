export type ChannelType = 'WhatsApp' | 'Email' | 'Web Chat';

export type CrmStage =
  | 'Active Care'
  | 'Follow-Up Required'
  | 'High Risk'
  | 'New Intake';

export type AppointmentStatus =
  | 'Confirmed'
  | 'Pending'
  | 'Rescheduled'
  | 'Cancelled';

export type AppointmentType = 'In-Person' | 'Telehealth' | 'Urgent Triage';

export type MedicationStatus =
  | 'Scheduled'
  | 'Sent'
  | 'Acknowledged'
  | 'Missed';

export type RiskLevel = 'Normal' | 'Attention' | 'Critical';

export type BiomarkerFlag = 'Normal' | 'High' | 'Low' | 'Critical';

export interface Patient {
  id: string;
  name: string;
  dob: string;
  age: number;
  sex: string;
  mrn: string;
  phone: string;
  email: string;
  crmId: string;
  crmStage: CrmStage;
  primaryPhysician: string;
  conditions: string[];
  allergies: string[];
  emergencyContact: string;
  avatarUrl?: string;
}

export interface AppointmentSlot {
  id: string;
  date: string;
  time: string;
  clinicianName: string;
  specialty: string;
  type: AppointmentType;
  available: boolean;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  clinicianName: string;
  specialty: string;
  date: string;
  time: string;
  type: AppointmentType;
  status: AppointmentStatus;
  reason: string;
  createdVia: 'Agent' | 'WhatsApp' | 'Email' | 'Manual';
  calendarSyncId: string;
  createdAt: string;
}

export interface MedicationReminder {
  id: string;
  patientId: string;
  patientName: string;
  medicationName: string;
  dosage: string;
  scheduleTime: string;
  frequency: string;
  channel: 'WhatsApp' | 'Email' | 'Both';
  status: MedicationStatus;
  nextDueAt: string;
  lastSentAt?: string;
  instructions: string;
}

export interface Biomarker {
  name: string;
  value: string;
  unit: string;
  referenceRange: string;
  flag: BiomarkerFlag;
}

export interface LabReport {
  id: string;
  patientId: string;
  patientName: string;
  title: string;
  uploadedAt: string;
  fileName: string;
  mimeType: string;
  previewUrl?: string;
  summary: string;
  riskLevel: RiskLevel;
  biomarkers: Biomarker[];
  recommendations: string[];
  followUpAction?: string;
}

export interface EmergencyEscalation {
  id: string;
  patientId: string;
  patientName: string;
  channel: ChannelType;
  severity: 'High' | 'Critical';
  symptoms: string[];
  triageReason: string;
  assignedClinician: string;
  status: 'Active' | 'Acknowledged' | 'Resolved';
  createdAt: string;
  dispatchLog: string[];
}

export interface AgentToolExecution {
  id: string;
  toolName: string;
  integration:
    | 'Appointment System'
    | 'CRM'
    | 'WhatsApp'
    | 'Email'
    | 'Clinical Triage'
    | 'Report Analyzer';
  status: 'completed' | 'failed';
  inputSummary: string;
  outputSummary: string;
  timestamp: string;
}

export interface ChannelMessage {
  id: string;
  patientId: string;
  patientName: string;
  channel: ChannelType;
  direction: 'inbound' | 'outbound';
  subject?: string;
  content: string;
  timestamp: string;
  status: 'Delivered' | 'Queued' | 'Escalated';
  agentActions?: AgentToolExecution[];
}

export interface CrmActivity {
  id: string;
  patientId: string;
  patientName: string;
  eventType:
    | 'Intake'
    | 'Appointment'
    | 'ReportAnalyzed'
    | 'ReminderSent'
    | 'EmergencyEscalation'
    | 'HealthSummary'
    | 'ChannelSync';
  summary: string;
  externalRef: string;
  timestamp: string;
  actor: 'Autonomous Agent' | 'Clinician';
}

export interface HealthSummary {
  id: string;
  patientId: string;
  patientName: string;
  generatedAt: string;
  period: string;
  overview: string;
  vitalsAndLabsDigest: string;
  activeMedicationsDigest: string;
  carePlanNextSteps: string[];
  deliveredVia: ('WhatsApp' | 'Email' | 'Portal')[];
}

export interface IntegrationStatus {
  whatsapp: {
    connected: boolean;
    mode: 'Cloud API Relay' | 'Built-in Channel Relay';
    businessNumber: string;
    webhookEndpoint: string;
    messagesDispatched: number;
  };
  email: {
    connected: boolean;
    mode: 'Webhook Relay' | 'Built-in Channel Relay';
    senderAddress: string;
    webhookEndpoint: string;
    emailsDispatched: number;
  };
  crm: {
    connected: boolean;
    provider: string;
    mode: 'Webhook Sync' | 'Built-in Clinical CRM';
    syncedRecords: number;
  };
  appointments: {
    connected: boolean;
    provider: string;
    openSlotsCount: number;
    confirmedCount: number;
  };
}

export interface ClinicState {
  patients: Patient[];
  slots: AppointmentSlot[];
  appointments: Appointment[];
  medications: MedicationReminder[];
  reports: LabReport[];
  escalations: EmergencyEscalation[];
  messages: ChannelMessage[];
  crmActivities: CrmActivity[];
  healthSummaries: HealthSummary[];
  integrations: IntegrationStatus;
}
