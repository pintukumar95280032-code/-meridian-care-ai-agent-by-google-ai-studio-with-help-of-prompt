import type {
  Appointment,
  AppointmentType,
  ChannelMessage,
  ChannelType,
  CrmActivity,
  CrmStage,
  EmergencyEscalation,
  MedicationReminder,
  Patient,
} from '../src/types.ts';
import { generateId, getClinicState, saveClinicState } from './store.ts';

function isSafeWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function postWebhookSafe(url: string | undefined, payload: unknown, headers?: Record<string, string>) {
  if (!url || !isSafeWebhookUrl(url)) {
    return { deliveredExternally: false };
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(payload),
    });
    return { deliveredExternally: res.ok, statusCode: res.status };
  } catch (err) {
    console.warn('External webhook relay error:', err);
    return { deliveredExternally: false };
  }
}

export async function dispatchWhatsAppMessage(params: {
  patient: Patient;
  content: string;
  isEscalation?: boolean;
}): Promise<{ message: ChannelMessage; externalRelay: boolean }> {
  const state = getClinicState();
  const timestamp = new Date().toISOString();
  let externalRelay = false;

  const waToken = process.env.WHATSAPP_API_TOKEN;
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (waToken && waPhoneId) {
    const cleanPhone = params.patient.phone.replace(/[^\d+]/g, '');
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(waPhoneId)}/messages`;
    const result = await postWebhookSafe(
      url,
      {
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { body: params.content },
      },
      { Authorization: `Bearer ${waToken}` }
    );
    externalRelay = result.deliveredExternally;
  }

  const msg: ChannelMessage = {
    id: generateId('msg'),
    patientId: params.patient.id,
    patientName: params.patient.name,
    channel: 'WhatsApp',
    direction: 'outbound',
    content: params.content,
    timestamp,
    status: params.isEscalation ? 'Escalated' : 'Delivered',
  };

  state.messages.push(msg);
  saveClinicState(state);
  return { message: msg, externalRelay };
}

export async function dispatchEmailMessage(params: {
  patient: Patient;
  subject: string;
  content: string;
  isEscalation?: boolean;
}): Promise<{ message: ChannelMessage; externalRelay: boolean }> {
  const state = getClinicState();
  const timestamp = new Date().toISOString();

  const relayResult = await postWebhookSafe(process.env.EMAIL_WEBHOOK_URL, {
    to: params.patient.email,
    from: state.integrations.email.senderAddress,
    subject: params.subject,
    body: params.content,
    patientId: params.patient.id,
  });

  const msg: ChannelMessage = {
    id: generateId('msg'),
    patientId: params.patient.id,
    patientName: params.patient.name,
    channel: 'Email',
    direction: 'outbound',
    subject: params.subject,
    content: params.content,
    timestamp,
    status: params.isEscalation ? 'Escalated' : 'Delivered',
  };

  state.messages.push(msg);
  saveClinicState(state);
  return { message: msg, externalRelay: relayResult.deliveredExternally };
}

export async function syncCrmEvent(params: {
  patientId: string;
  eventType: CrmActivity['eventType'];
  summary: string;
  externalRef: string;
  newStage?: CrmStage;
  actor?: 'Autonomous Agent' | 'Clinician';
}): Promise<CrmActivity> {
  const state = getClinicState();
  const patient = state.patients.find((p) => p.id === params.patientId);
  if (!patient) {
    throw new Error(`Patient not found: ${params.patientId}`);
  }

  if (params.newStage) {
    patient.crmStage = params.newStage;
  }

  const activity: CrmActivity = {
    id: generateId('crm'),
    patientId: patient.id,
    patientName: patient.name,
    eventType: params.eventType,
    summary: params.summary,
    externalRef: params.externalRef,
    timestamp: new Date().toISOString(),
    actor: params.actor ?? 'Autonomous Agent',
  };

  state.crmActivities.unshift(activity);
  saveClinicState(state);

  await postWebhookSafe(process.env.CRM_WEBHOOK_URL, {
    crmId: patient.crmId,
    crmStage: patient.crmStage,
    activity,
  });

  return activity;
}

export async function bookAppointmentInSystem(params: {
  patientId: string;
  slotId?: string;
  date?: string;
  time?: string;
  clinicianName?: string;
  specialty?: string;
  type?: AppointmentType;
  reason: string;
  createdVia: 'Agent' | 'WhatsApp' | 'Email' | 'Manual';
  notifyChannels?: ('WhatsApp' | 'Email')[];
}): Promise<Appointment> {
  const state = getClinicState();
  const patient = state.patients.find((p) => p.id === params.patientId);
  if (!patient) {
    throw new Error(`Patient not found: ${params.patientId}`);
  }

  let chosenSlot = params.slotId
    ? state.slots.find((s) => s.id === params.slotId && s.available)
    : undefined;

  if (!chosenSlot && params.date && params.time) {
    chosenSlot = state.slots.find(
      (s) =>
        s.available &&
        s.date === params.date &&
        s.time.toLowerCase() === params.time!.toLowerCase()
    );
  }

  if (!chosenSlot && !params.date) {
    chosenSlot = state.slots.find(
      (s) =>
        s.available &&
        (!params.specialty ||
          s.specialty.toLowerCase().includes(params.specialty.toLowerCase())) &&
        (!params.type || s.type === params.type)
    );
  }

  const date = chosenSlot?.date ?? params.date ?? '2026-12-16';
  const time = chosenSlot?.time ?? params.time ?? '10:30 AM';
  const clinicianName =
    chosenSlot?.clinicianName ?? params.clinicianName ?? patient.primaryPhysician;
  const specialty = chosenSlot?.specialty ?? params.specialty ?? 'Internal Medicine';
  const type = chosenSlot?.type ?? params.type ?? 'Telehealth';

  const conflict = state.appointments.find(
    (a) =>
      a.status !== 'Cancelled' &&
      a.date === date &&
      a.time === time &&
      a.clinicianName === clinicianName
  );
  if (conflict) {
    throw new Error(`Slot conflict: ${clinicianName} already booked on ${date} at ${time}`);
  }

  if (chosenSlot) {
    chosenSlot.available = false;
  }

  const appointment: Appointment = {
    id: generateId('apt'),
    patientId: patient.id,
    patientName: patient.name,
    clinicianName,
    specialty,
    date,
    time,
    type,
    status: 'Confirmed',
    reason: params.reason,
    createdVia: params.createdVia,
    calendarSyncId: `CAL-${Math.floor(10000 + Math.random() * 89999)}`,
    createdAt: new Date().toISOString(),
  };

  state.appointments.unshift(appointment);
  saveClinicState(state);

  await syncCrmEvent({
    patientId: patient.id,
    eventType: 'Appointment',
    summary: `Booked ${type} with ${clinicianName} on ${date} at ${time} (${params.reason})`,
    externalRef: appointment.calendarSyncId,
    newStage: type === 'Urgent Triage' ? 'High Risk' : 'Active Care',
  });

  const channels = params.notifyChannels ?? ['WhatsApp', 'Email'];
  const confirmText = `Appointment Confirmed (${appointment.calendarSyncId}): ${type} visit with ${clinicianName} (${specialty}) on ${date} at ${time}. Reason: ${params.reason}.`;

  if (channels.includes('WhatsApp')) {
    await dispatchWhatsAppMessage({ patient, content: confirmText });
  }
  if (channels.includes('Email')) {
    await dispatchEmailMessage({
      patient,
      subject: `Appointment Confirmed: ${date} at ${time} — Meridian Care`,
      content: `${confirmText}\n\nTo reschedule or share pre-visit notes, reply directly to this email or message us on WhatsApp.`,
    });
  }

  return appointment;
}

export async function triggerEmergencyEscalation(params: {
  patientId: string;
  channel: ChannelType;
  severity: 'High' | 'Critical';
  symptoms: string[];
  triageReason: string;
}): Promise<EmergencyEscalation> {
  const state = getClinicState();
  const patient = state.patients.find((p) => p.id === params.patientId);
  if (!patient) {
    throw new Error(`Patient not found: ${params.patientId}`);
  }

  const assignedClinician = 'Dr. Sarah Jenkins, MD (On-Call Triage)';
  const now = new Date().toISOString();

  const urgentSlot = state.slots.find(
    (s) => s.available && s.type === 'Urgent Triage'
  );
  const dispatchLog = [
    `${now} · Triage protocol activated (${params.severity}) via ${params.channel}`,
    `${now} · Paged ${assignedClinician} with patient chart ${patient.mrn}`,
    `${now} · Emergency contact notified: ${patient.emergencyContact}`,
  ];

  if (urgentSlot) {
    urgentSlot.available = false;
    const urgentApt: Appointment = {
      id: generateId('apt'),
      patientId: patient.id,
      patientName: patient.name,
      clinicianName: urgentSlot.clinicianName,
      specialty: 'Urgent Triage',
      date: urgentSlot.date,
      time: urgentSlot.time,
      type: 'Urgent Triage',
      status: 'Confirmed',
      reason: `EMERGENCY TRIAGE: ${params.symptoms.join(', ')}`,
      createdVia: 'Agent',
      calendarSyncId: `CAL-URG-${Math.floor(1000 + Math.random() * 8999)}`,
      createdAt: now,
    };
    state.appointments.unshift(urgentApt);
    dispatchLog.push(
      `${now} · Reserved Urgent Triage slot ${urgentApt.date} ${urgentApt.time} (${urgentApt.calendarSyncId})`
    );
  }

  const escalation: EmergencyEscalation = {
    id: generateId('esc'),
    patientId: patient.id,
    patientName: patient.name,
    channel: params.channel,
    severity: params.severity,
    symptoms: params.symptoms,
    triageReason: params.triageReason,
    assignedClinician,
    status: 'Active',
    createdAt: now,
    dispatchLog,
  };

  state.escalations.unshift(escalation);
  saveClinicState(state);

  await syncCrmEvent({
    patientId: patient.id,
    eventType: 'EmergencyEscalation',
    summary: `ESCALATED (${params.severity}): ${params.triageReason}. Symptoms: ${params.symptoms.join(', ')}`,
    externalRef: escalation.id,
    newStage: 'High Risk',
  });

  const alertMsg = `URGENT CLINICAL ALERT: ${patient.name}, based on your reported symptoms (${params.symptoms.join(', ')}), we have escalated your case to ${assignedClinician}. If you are experiencing severe chest pain, trouble breathing, or acute distress, call 911 or go to the nearest emergency room immediately.`;

  await dispatchWhatsAppMessage({
    patient,
    content: alertMsg,
    isEscalation: true,
  });
  await dispatchEmailMessage({
    patient,
    subject: `URGENT Triage Escalation — ${patient.name} (${patient.mrn})`,
    content: `${alertMsg}\n\nAssigned Physician: ${assignedClinician}\nEmergency Contact Listed: ${patient.emergencyContact}`,
    isEscalation: true,
  });

  return escalation;
}

export async function sendSingleMedicationReminder(params: {
  reminderId: string;
  customMessage?: string;
}): Promise<MedicationReminder> {
  const state = getClinicState();
  const reminder = state.medications.find((m) => m.id === params.reminderId);
  if (!reminder) {
    throw new Error(`Medication reminder not found: ${params.reminderId}`);
  }
  const patient = state.patients.find((p) => p.id === reminder.patientId);
  if (!patient) {
    throw new Error(`Patient not found: ${reminder.patientId}`);
  }

  const body =
    params.customMessage ??
    `Medication Reminder for ${patient.name}: Please take ${reminder.medicationName} (${reminder.dosage}) scheduled for ${reminder.scheduleTime}. ${reminder.instructions}`;

  if (reminder.channel === 'WhatsApp' || reminder.channel === 'Both') {
    await dispatchWhatsAppMessage({ patient, content: body });
  }
  if (reminder.channel === 'Email' || reminder.channel === 'Both') {
    await dispatchEmailMessage({
      patient,
      subject: `Medication Reminder: ${reminder.medicationName} (${reminder.dosage})`,
      content: body,
    });
  }

  reminder.status = 'Sent';
  reminder.lastSentAt = new Date().toISOString();
  saveClinicState(state);

  await syncCrmEvent({
    patientId: patient.id,
    eventType: 'ReminderSent',
    summary: `Sent ${reminder.channel} reminder for ${reminder.medicationName} (${reminder.dosage})`,
    externalRef: reminder.id,
  });

  return reminder;
}
