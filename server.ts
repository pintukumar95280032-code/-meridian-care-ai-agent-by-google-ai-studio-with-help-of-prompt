import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  analyzeMedicalReport,
  generateHealthSummaryForPatient,
  runAutonomousAgentTurn,
  runMedicationReminderSweep,
} from './server/agent.ts';
import {
  bookAppointmentInSystem,
  sendSingleMedicationReminder,
  syncCrmEvent,
} from './server/integrations.ts';
import {
  generateId,
  getClinicState,
  resetClinicState,
  saveClinicState,
} from './server/store.ts';
import type { AppointmentType, ChannelType, MedicationReminder } from './src/types.ts';

dotenv.config();

const app = express();
app.use(express.json({ limit: '15mb' }));

const ALLOWED_CHANNELS: ChannelType[] = ['WhatsApp', 'Email', 'Web Chat'];

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'meridian-care-agent' });
});

app.get('/api/state', (_req, res) => {
  res.json(getClinicState());
});

app.post('/api/state/reset', (_req, res) => {
  res.json(resetClinicState());
});

app.post('/api/agent/message', async (req, res) => {
  try {
    const { patientId, channel, message, subject } = req.body ?? {};
    if (typeof patientId !== 'string' || !patientId.trim()) {
      return res.status(400).json({ error: 'Valid patientId is required.' });
    }
    if (typeof message !== 'string' || !message.trim() || message.length > 4000) {
      return res.status(400).json({ error: 'Message must be between 1 and 4000 characters.' });
    }
    const safeChannel: ChannelType = ALLOWED_CHANNELS.includes(channel)
      ? channel
      : 'Web Chat';

    const result = await runAutonomousAgentTurn({
      patientId: patientId.trim(),
      channel: safeChannel,
      message: message.trim(),
      subject: typeof subject === 'string' ? subject.slice(0, 200) : undefined,
    });

    res.json({
      ...result,
      state: getClinicState(),
    });
  } catch (err) {
    console.error('Agent message error:', err);
    const msg = err instanceof Error ? err.message : 'Failed to process agent message.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/reports/analyze', async (req, res) => {
  try {
    const { patientId, fileName, mimeType, base64Data, textContent, useSampleImage } =
      req.body ?? {};
    if (typeof patientId !== 'string' || !patientId.trim()) {
      return res.status(400).json({ error: 'Valid patientId is required.' });
    }
    const result = await analyzeMedicalReport({
      patientId: patientId.trim(),
      fileName:
        typeof fileName === 'string' && fileName.trim()
          ? fileName.slice(0, 140)
          : 'clinical_lab_report.jpg',
      mimeType:
        typeof mimeType === 'string' && mimeType.trim()
          ? mimeType.slice(0, 100)
          : 'image/jpeg',
      base64Data: typeof base64Data === 'string' ? base64Data : undefined,
      textContent: typeof textContent === 'string' ? textContent.slice(0, 20000) : undefined,
      useSampleImage: Boolean(useSampleImage),
    });

    res.json({
      ...result,
      state: getClinicState(),
    });
  } catch (err) {
    console.error('Report analysis error:', err);
    const msg = err instanceof Error ? err.message : 'Failed to analyze medical report.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/agent/health-summary', async (req, res) => {
  try {
    const { patientId, deliverChannels } = req.body ?? {};
    if (typeof patientId !== 'string' || !patientId.trim()) {
      return res.status(400).json({ error: 'Valid patientId is required.' });
    }
    const channels = Array.isArray(deliverChannels)
      ? deliverChannels.filter(
          (c): c is 'WhatsApp' | 'Email' => c === 'WhatsApp' || c === 'Email'
        )
      : [];

    const summary = await generateHealthSummaryForPatient({
      patientId: patientId.trim(),
      deliverChannels: channels,
    });

    res.json({
      summary,
      state: getClinicState(),
    });
  } catch (err) {
    console.error('Health summary error:', err);
    const msg = err instanceof Error ? err.message : 'Failed to generate health summary.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/agent/run-reminders', async (_req, res) => {
  try {
    const result = await runMedicationReminderSweep();
    res.json({
      ...result,
      state: getClinicState(),
    });
  } catch (err) {
    console.error('Reminder sweep error:', err);
    const msg = err instanceof Error ? err.message : 'Failed to run medication reminder sweep.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/appointments', async (req, res) => {
  try {
    const { patientId, slotId, date, time, clinicianName, specialty, type, reason } =
      req.body ?? {};
    if (typeof patientId !== 'string' || !patientId.trim()) {
      return res.status(400).json({ error: 'Valid patientId is required.' });
    }
    if (typeof reason !== 'string' || !reason.trim()) {
      return res.status(400).json({ error: 'Appointment reason is required.' });
    }
    const validTypes: AppointmentType[] = ['In-Person', 'Telehealth', 'Urgent Triage'];
    const safeType = validTypes.includes(type) ? type : undefined;

    const appointment = await bookAppointmentInSystem({
      patientId: patientId.trim(),
      slotId: typeof slotId === 'string' ? slotId : undefined,
      date: typeof date === 'string' ? date : undefined,
      time: typeof time === 'string' ? time : undefined,
      clinicianName: typeof clinicianName === 'string' ? clinicianName : undefined,
      specialty: typeof specialty === 'string' ? specialty : undefined,
      type: safeType,
      reason: reason.trim().slice(0, 300),
      createdVia: 'Manual',
      notifyChannels: ['WhatsApp', 'Email'],
    });

    res.json({ appointment, state: getClinicState() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to book appointment.';
    res.status(400).json({ error: msg });
  }
});

app.patch('/api/appointments/:id', async (req, res) => {
  try {
    const state = getClinicState();
    const apt = state.appointments.find((a) => a.id === req.params.id);
    if (!apt) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }
    const { status } = req.body ?? {};
    if (status === 'Cancelled' || status === 'Confirmed' || status === 'Rescheduled') {
      apt.status = status;
      saveClinicState(state);
      await syncCrmEvent({
        patientId: apt.patientId,
        eventType: 'Appointment',
        summary: `Appointment ${apt.calendarSyncId} marked ${status}`,
        externalRef: apt.calendarSyncId,
        actor: 'Clinician',
      });
    }
    res.json({ appointment: apt, state: getClinicState() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to update appointment.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/medications', async (req, res) => {
  try {
    const { patientId, medicationName, dosage, scheduleTime, frequency, channel, instructions } =
      req.body ?? {};
    const state = getClinicState();
    const patient = state.patients.find((p) => p.id === patientId);
    if (!patient) {
      return res.status(404).json({ error: 'Patient not found.' });
    }
    if (typeof medicationName !== 'string' || !medicationName.trim()) {
      return res.status(400).json({ error: 'Medication name is required.' });
    }
    const reminder: MedicationReminder = {
      id: generateId('med'),
      patientId: patient.id,
      patientName: patient.name,
      medicationName: medicationName.trim().slice(0, 120),
      dosage: typeof dosage === 'string' && dosage.trim() ? dosage.trim() : 'As directed',
      scheduleTime:
        typeof scheduleTime === 'string' && scheduleTime.trim() ? scheduleTime.trim() : '09:00 AM',
      frequency:
        typeof frequency === 'string' && frequency.trim() ? frequency.trim() : 'Once daily',
      channel: channel === 'Email' || channel === 'Both' ? channel : 'WhatsApp',
      status: 'Scheduled',
      nextDueAt: new Date(Date.now() + 3600 * 1000).toISOString(),
      instructions:
        typeof instructions === 'string' && instructions.trim()
          ? instructions.trim().slice(0, 240)
          : 'Take as prescribed with water.',
    };
    state.medications.unshift(reminder);
    saveClinicState(state);
    await syncCrmEvent({
      patientId: patient.id,
      eventType: 'ReminderSent',
      summary: `Created ${reminder.channel} medication schedule for ${reminder.medicationName} (${reminder.dosage})`,
      externalRef: reminder.id,
      actor: 'Clinician',
    });
    res.json({ reminder, state: getClinicState() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to create medication reminder.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/medications/:id/send', async (req, res) => {
  try {
    const reminder = await sendSingleMedicationReminder({ reminderId: req.params.id });
    res.json({ reminder, state: getClinicState() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to send reminder.';
    res.status(404).json({ error: msg });
  }
});

app.patch('/api/medications/:id/acknowledge', (req, res) => {
  const state = getClinicState();
  const med = state.medications.find((m) => m.id === req.params.id);
  if (!med) {
    return res.status(404).json({ error: 'Medication reminder not found.' });
  }
  med.status = 'Acknowledged';
  saveClinicState(state);
  res.json({ reminder: med, state: getClinicState() });
});

app.patch('/api/escalations/:id', async (req, res) => {
  const state = getClinicState();
  const esc = state.escalations.find((e) => e.id === req.params.id);
  if (!esc) {
    return res.status(404).json({ error: 'Escalation not found.' });
  }
  const { status } = req.body ?? {};
  if (status === 'Acknowledged' || status === 'Resolved') {
    esc.status = status;
    esc.dispatchLog.push(`${new Date().toISOString()} · Clinician marked escalation as ${status}`);
    saveClinicState(state);
    await syncCrmEvent({
      patientId: esc.patientId,
      eventType: 'EmergencyEscalation',
      summary: `Emergency case ${esc.id} ${status} by clinical team`,
      externalRef: esc.id,
      newStage: status === 'Resolved' ? 'Active Care' : undefined,
      actor: 'Clinician',
    });
  }
  res.json({ escalation: esc, state: getClinicState() });
});

// Real WhatsApp Cloud API verification challenge & inbound webhook
app.get('/api/integrations/whatsapp/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  if (mode === 'subscribe' && verifyToken && token === verifyToken) {
    return res.status(200).send(String(challenge ?? ''));
  }
  return res.status(403).json({ error: 'Verification failed' });
});

app.post('/api/integrations/whatsapp/webhook', async (req, res) => {
  try {
    const body = req.body ?? {};
    const text =
      body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.text?.body ??
      body?.message ??
      '';
    const patientId =
      typeof body?.patientId === 'string' ? body.patientId : 'pat-jonathan';
    if (!text || typeof text !== 'string') {
      return res.status(200).json({ status: 'ignored' });
    }
    const result = await runAutonomousAgentTurn({
      patientId,
      channel: 'WhatsApp',
      message: text.slice(0, 4000),
    });
    res.json({ status: 'processed', result });
  } catch (err) {
    console.error('WhatsApp webhook error:', err);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// Inbound Email webhook
app.post('/api/integrations/email/webhook', async (req, res) => {
  try {
    const { fromEmail, subject, body, patientId } = req.body ?? {};
    const state = getClinicState();
    const matched =
      state.patients.find((p) => p.id === patientId) ??
      state.patients.find(
        (p) =>
          typeof fromEmail === 'string' &&
          p.email.toLowerCase() === fromEmail.toLowerCase()
      ) ??
      state.patients[0];

    if (typeof body !== 'string' || !body.trim()) {
      return res.status(400).json({ error: 'Email body is required.' });
    }
    const result = await runAutonomousAgentTurn({
      patientId: matched.id,
      channel: 'Email',
      subject: typeof subject === 'string' ? subject.slice(0, 200) : 'Patient Inquiry',
      message: body.trim().slice(0, 4000),
    });
    res.json({ status: 'processed', result });
  } catch (err) {
    console.error('Email webhook error:', err);
    res.status(500).json({ error: 'Email webhook processing failed' });
  }
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Meridian Care server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
