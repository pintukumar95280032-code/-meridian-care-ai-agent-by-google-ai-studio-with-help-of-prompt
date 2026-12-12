import {
  type Content,
  type FunctionDeclaration,
  GoogleGenAI,
  type Part,
  ThinkingLevel,
  Type,
} from '@google/genai';
import fs from 'fs';
import path from 'path';
import type {
  AgentToolExecution,
  ChannelMessage,
  ChannelType,
  CrmStage,
  HealthSummary,
  LabReport,
  MedicationReminder,
} from '../src/types.ts';
import {
  bookAppointmentInSystem,
  dispatchEmailMessage,
  dispatchWhatsAppMessage,
  sendSingleMedicationReminder,
  syncCrmEvent,
  triggerEmergencyEscalation,
} from './integrations.ts';
import { generateId, getClinicState, saveClinicState } from './store.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is missing. Please configure it in the Settings > Secrets panel.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const agentTools: FunctionDeclaration[] = [
  {
    name: 'get_patient_context',
    description:
      'Retrieve full clinical profile, medical conditions, allergies, active medications, upcoming appointments, and recent lab reports for a patient.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        patientId: {
          type: Type.STRING,
          description: 'Unique patient ID (e.g., pat-jonathan).',
        },
      },
      required: ['patientId'],
    },
  },
  {
    name: 'check_available_slots',
    description:
      'Check open appointment slots in the clinic Appointment System, optionally filtered by specialty or visit type.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        specialty: {
          type: Type.STRING,
          description:
            'Optional specialty filter such as Internal Medicine, Cardiology, Endocrinology, or Urgent Triage.',
        },
        visitType: {
          type: Type.STRING,
          description: 'Optional visit type: In-Person, Telehealth, or Urgent Triage.',
        },
      },
    },
  },
  {
    name: 'schedule_appointment',
    description:
      'Book an appointment slot for a patient in the Appointment System, sync to CRM, and send confirmation via WhatsApp and Email.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        patientId: { type: Type.STRING, description: 'Unique patient ID.' },
        slotId: {
          type: Type.STRING,
          description: 'Optional exact slotId from check_available_slots.',
        },
        date: {
          type: Type.STRING,
          description: 'Preferred date YYYY-MM-DD if slotId is not specified.',
        },
        time: {
          type: Type.STRING,
          description: 'Preferred time e.g. "10:00 AM" if slotId is not specified.',
        },
        specialty: {
          type: Type.STRING,
          description: 'Medical specialty (e.g., Internal Medicine, Cardiology).',
        },
        visitType: {
          type: Type.STRING,
          description: 'In-Person, Telehealth, or Urgent Triage.',
        },
        reason: {
          type: Type.STRING,
          description: 'Concise clinical reason for the appointment.',
        },
      },
      required: ['patientId', 'reason'],
    },
  },
  {
    name: 'send_medication_reminder',
    description:
      'Send an immediate medication adherence reminder to the patient via WhatsApp or Email and log it in the CRM.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        patientId: { type: Type.STRING, description: 'Unique patient ID.' },
        reminderId: {
          type: Type.STRING,
          description: 'Optional existing medication reminder ID.',
        },
        medicationName: {
          type: Type.STRING,
          description: 'Name of medication if creating or matching a reminder.',
        },
        customMessage: {
          type: Type.STRING,
          description: 'Clear patient-friendly reminder text.',
        },
      },
      required: ['patientId'],
    },
  },
  {
    name: 'escalate_emergency_case',
    description:
      'CRITICAL SAFETY TOOL: Call immediately if a patient reports severe or red-flag symptoms (chest pain, chest tightness, shortness of breath, fainting, neurological deficit, severe bleeding, suicidal ideation, anaphylaxis, or critically abnormal vitals). Pages on-call clinician, books Urgent Triage, updates CRM to High Risk, and dispatches emergency WhatsApp/Email alerts.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        patientId: { type: Type.STRING, description: 'Unique patient ID.' },
        severity: {
          type: Type.STRING,
          description: 'Either "High" or "Critical".',
        },
        symptoms: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'List of reported emergency symptoms.',
        },
        triageReason: {
          type: Type.STRING,
          description: 'Concise clinical triage rationale for escalation.',
        },
      },
      required: ['patientId', 'severity', 'symptoms', 'triageReason'],
    },
  },
  {
    name: 'send_channel_message',
    description:
      'Send a proactive follow-up message or care instruction to the patient on a secondary channel (WhatsApp or Email) in addition to the current reply.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        patientId: { type: Type.STRING, description: 'Unique patient ID.' },
        targetChannel: {
          type: Type.STRING,
          description: 'Either "WhatsApp" or "Email".',
        },
        subject: {
          type: Type.STRING,
          description: 'Email subject line when targetChannel is Email.',
        },
        message: {
          type: Type.STRING,
          description: 'Clear message body to deliver to the patient.',
        },
      },
      required: ['patientId', 'targetChannel', 'message'],
    },
  },
  {
    name: 'update_crm_record',
    description:
      'Update the patient CRM pipeline stage and add a clinical timeline note in Meridian Clinical CRM.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        patientId: { type: Type.STRING, description: 'Unique patient ID.' },
        newStage: {
          type: Type.STRING,
          description:
            'Optional stage: "Active Care", "Follow-Up Required", "High Risk", or "New Intake".',
        },
        note: {
          type: Type.STRING,
          description: 'Summary of interaction or clinical update for the CRM timeline.',
        },
      },
      required: ['patientId', 'note'],
    },
  },
  {
    name: 'generate_patient_health_summary',
    description:
      'Compile and store a comprehensive patient health summary combining labs, medications, appointments, and next steps, and optionally deliver it via Email/WhatsApp.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        patientId: { type: Type.STRING, description: 'Unique patient ID.' },
        deliverChannels: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Optional delivery channels such as ["Email", "WhatsApp"].',
        },
      },
      required: ['patientId'],
    },
  },
];

async function executeAgentTool(
  name: string,
  args: Record<string, unknown>,
  channel: ChannelType
): Promise<{ result: Record<string, unknown>; trace: AgentToolExecution }> {
  const timestamp = new Date().toISOString();
  const state = getClinicState();

  try {
    if (name === 'get_patient_context') {
      const patientId = String(args.patientId ?? '');
      const patient = state.patients.find((p) => p.id === patientId);
      if (!patient) {
        throw new Error(`Patient ${patientId} not found`);
      }
      const appointments = state.appointments.filter((a) => a.patientId === patientId);
      const medications = state.medications.filter((m) => m.patientId === patientId);
      const reports = state.reports.filter((r) => r.patientId === patientId);
      const escalations = state.escalations.filter((e) => e.patientId === patientId);
      const result = {
        patient,
        appointments,
        medications,
        reports: reports.map((r) => ({
          id: r.id,
          title: r.title,
          riskLevel: r.riskLevel,
          summary: r.summary,
          biomarkers: r.biomarkers,
        })),
        activeEscalations: escalations.filter((e) => e.status === 'Active'),
      };
      return {
        result,
        trace: {
          id: generateId('act'),
          toolName: name,
          integration: 'CRM',
          status: 'completed',
          inputSummary: `patientId: ${patientId}`,
          outputSummary: `Loaded chart for ${patient.name} (${appointments.length} appts, ${medications.length} meds, ${reports.length} reports)`,
          timestamp,
        },
      };
    }

    if (name === 'check_available_slots') {
      const specialty = args.specialty ? String(args.specialty).toLowerCase() : '';
      const visitType = args.visitType ? String(args.visitType) : '';
      const available = state.slots.filter((s) => {
        if (!s.available) return false;
        if (specialty && !s.specialty.toLowerCase().includes(specialty)) return false;
        if (visitType && s.type !== visitType) return false;
        return true;
      });
      return {
        result: { availableSlots: available },
        trace: {
          id: generateId('act'),
          toolName: name,
          integration: 'Appointment System',
          status: 'completed',
          inputSummary: specialty || visitType || 'All open slots',
          outputSummary: `Found ${available.length} open clinician slot(s)`,
          timestamp,
        },
      };
    }

    if (name === 'schedule_appointment') {
      const patientId = String(args.patientId ?? '');
      const reason = String(args.reason ?? 'Clinical follow-up');
      const createdVia =
        channel === 'WhatsApp' ? 'WhatsApp' : channel === 'Email' ? 'Email' : 'Agent';
      const appointment = await bookAppointmentInSystem({
        patientId,
        slotId: args.slotId ? String(args.slotId) : undefined,
        date: args.date ? String(args.date) : undefined,
        time: args.time ? String(args.time) : undefined,
        specialty: args.specialty ? String(args.specialty) : undefined,
        visitType: undefined,
        type:
          args.visitType === 'In-Person' ||
          args.visitType === 'Telehealth' ||
          args.visitType === 'Urgent Triage'
            ? args.visitType
            : undefined,
        reason,
        createdVia,
        notifyChannels: ['WhatsApp', 'Email'],
      } as Parameters<typeof bookAppointmentInSystem>[0]);
      return {
        result: { appointment },
        trace: {
          id: generateId('act'),
          toolName: name,
          integration: 'Appointment System',
          status: 'completed',
          inputSummary: `${patientId} · ${appointment.date} ${appointment.time}`,
          outputSummary: `Booked ${appointment.type} with ${appointment.clinicianName} (${appointment.calendarSyncId}) & sent WhatsApp/Email confirmations`,
          timestamp,
        },
      };
    }

    if (name === 'send_medication_reminder') {
      const patientId = String(args.patientId ?? '');
      const reminderId = args.reminderId ? String(args.reminderId) : '';
      const medName = args.medicationName ? String(args.medicationName).toLowerCase() : '';
      const target =
        state.medications.find((m) => m.id === reminderId) ??
        state.medications.find(
          (m) =>
            m.patientId === patientId &&
            (!medName || m.medicationName.toLowerCase().includes(medName))
        );
      if (!target) {
        throw new Error('No matching medication reminder found for patient.');
      }
      const updated = await sendSingleMedicationReminder({
        reminderId: target.id,
        customMessage: args.customMessage ? String(args.customMessage) : undefined,
      });
      return {
        result: { reminder: updated },
        trace: {
          id: generateId('act'),
          toolName: name,
          integration: target.channel === 'Email' ? 'Email' : 'WhatsApp',
          status: 'completed',
          inputSummary: `${updated.medicationName} (${updated.dosage})`,
          outputSummary: `Dispatched ${updated.channel} reminder to ${updated.patientName}`,
          timestamp,
        },
      };
    }

    if (name === 'escalate_emergency_case') {
      const patientId = String(args.patientId ?? '');
      const severity = args.severity === 'High' ? 'High' : 'Critical';
      const symptoms = Array.isArray(args.symptoms)
        ? args.symptoms.map((s) => String(s))
        : ['Reported urgent symptoms'];
      const triageReason = String(
        args.triageReason ?? 'Red-flag symptoms requiring immediate clinical review'
      );
      const escalation = await triggerEmergencyEscalation({
        patientId,
        channel,
        severity,
        symptoms,
        triageReason,
      });
      return {
        result: { escalation },
        trace: {
          id: generateId('act'),
          toolName: name,
          integration: 'Clinical Triage',
          status: 'completed',
          inputSummary: `${severity} · ${symptoms.join(', ')}`,
          outputSummary: `Paged ${escalation.assignedClinician}, flagged CRM High Risk, and sent emergency WhatsApp/Email alerts`,
          timestamp,
        },
      };
    }

    if (name === 'send_channel_message') {
      const patientId = String(args.patientId ?? '');
      const patient = state.patients.find((p) => p.id === patientId);
      if (!patient) throw new Error(`Patient ${patientId} not found`);
      const targetChannel = args.targetChannel === 'Email' ? 'Email' : 'WhatsApp';
      const msgBody = String(args.message ?? '');
      if (targetChannel === 'Email') {
        await dispatchEmailMessage({
          patient,
          subject: String(args.subject ?? 'Care Update from Meridian Care'),
          content: msgBody,
        });
      } else {
        await dispatchWhatsAppMessage({
          patient,
          content: msgBody,
        });
      }
      return {
        result: { delivered: true, targetChannel },
        trace: {
          id: generateId('act'),
          toolName: name,
          integration: targetChannel,
          status: 'completed',
          inputSummary: `${targetChannel} -> ${patient.name}`,
          outputSummary: `Delivered outbound ${targetChannel} message`,
          timestamp,
        },
      };
    }

    if (name === 'update_crm_record') {
      const patientId = String(args.patientId ?? '');
      const note = String(args.note ?? 'Updated patient record');
      const validStages: CrmStage[] = [
        'Active Care',
        'Follow-Up Required',
        'High Risk',
        'New Intake',
      ];
      const newStage = validStages.includes(args.newStage as CrmStage)
        ? (args.newStage as CrmStage)
        : undefined;
      const activity = await syncCrmEvent({
        patientId,
        eventType: 'ChannelSync',
        summary: note,
        externalRef: generateId('ref'),
        newStage,
      });
      return {
        result: { activity },
        trace: {
          id: generateId('act'),
          toolName: name,
          integration: 'CRM',
          status: 'completed',
          inputSummary: newStage ? `Stage -> ${newStage}` : 'Timeline note',
          outputSummary: note,
          timestamp,
        },
      };
    }

    if (name === 'generate_patient_health_summary') {
      const patientId = String(args.patientId ?? '');
      const deliverChannels = Array.isArray(args.deliverChannels)
        ? args.deliverChannels.filter(
            (c): c is 'WhatsApp' | 'Email' => c === 'WhatsApp' || c === 'Email'
          )
        : [];
      const summary = await generateHealthSummaryForPatient({
        patientId,
        deliverChannels,
      });
      return {
        result: { summary },
        trace: {
          id: generateId('act'),
          toolName: name,
          integration: 'CRM',
          status: 'completed',
          inputSummary: `patientId: ${patientId}`,
          outputSummary: `Generated clinical health summary (${summary.id})`,
          timestamp,
        },
      };
    }

    throw new Error(`Unknown tool: ${name}`);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Tool execution error';
    return {
      result: { error: errMsg },
      trace: {
        id: generateId('act'),
        toolName: name,
        integration: 'Clinical Triage',
        status: 'failed',
        inputSummary: JSON.stringify(args).slice(0, 120),
        outputSummary: errMsg,
        timestamp,
      },
    };
  }
}

export async function runAutonomousAgentTurn(params: {
  patientId: string;
  channel: ChannelType;
  message: string;
  subject?: string;
}): Promise<{
  inboundMessage: ChannelMessage;
  outboundMessage: ChannelMessage;
  actions: AgentToolExecution[];
}> {
  const state = getClinicState();
  const patient = state.patients.find((p) => p.id === params.patientId);
  if (!patient) {
    throw new Error(`Patient not found: ${params.patientId}`);
  }

  const inboundMessage: ChannelMessage = {
    id: generateId('msg'),
    patientId: patient.id,
    patientName: patient.name,
    channel: params.channel,
    direction: 'inbound',
    subject: params.subject,
    content: params.message,
    timestamp: new Date().toISOString(),
    status: 'Delivered',
  };
  state.messages.push(inboundMessage);
  saveClinicState(state);

  const ai = getAiClient();
  const recentHistory = state.messages
    .filter((m) => m.patientId === patient.id)
    .slice(-8)
    .map(
      (m) =>
        `[${m.channel} · ${m.direction.toUpperCase()} · ${m.timestamp}] ${m.subject ? `Subject: ${m.subject} | ` : ''}${m.content}`
    )
    .join('\n');

  const systemInstruction = `You are Meridian Care, an autonomous clinical healthcare assistant AI agent operating on behalf of Meridian Clinical Care.
Current date/time: ${new Date().toISOString()}.
Active patient: ${patient.name} (ID: ${patient.id}, MRN: ${patient.mrn}, Age: ${patient.age}, Primary Physician: ${patient.primaryPhysician}).
Inbound channel: ${params.channel}.

Your responsibilities:
1. Answer patient clinical & care-navigation questions accurately, empathetically, and clearly (remind patients to consult their physician for definitive medical decisions; never fabricate lab values).
2. Schedule appointments autonomously using check_available_slots and schedule_appointment when requested or clinically indicated.
3. Send or manage medication reminders using send_medication_reminder.
4. IMMEDIATELY escalate emergency cases using escalate_emergency_case whenever a patient reports red-flag symptoms (e.g., chest pain, pressure, radiating arm/jaw pain, shortness of breath, dizziness/fainting, sudden weakness/numbness, severe allergic reaction, uncontrolled bleeding, or suicidal thoughts). When escalating, always advise calling 911 or going to the nearest ER immediately in your patient response.
5. Generate health summaries using generate_patient_health_summary when asked for an overview or doctor-ready summary.
6. Keep the CRM updated via update_crm_record for significant interactions.

Always call get_patient_context first if you need medication, allergy, lab, or appointment details before answering or taking action. Write concise, warm, clear plain-text responses tailored to ${params.channel}.`;

  const contents: Content[] = [
    {
      role: 'user',
      parts: [
        {
          text: `Recent patient communication history:\n${recentHistory}\n\nLatest inbound ${params.channel} message from ${patient.name}:\n${params.subject ? `Subject: ${params.subject}\n` : ''}${params.message}`,
        },
      ],
    },
  ];

  const actions: AgentToolExecution[] = [];
  let finalReplyText = '';

  for (let step = 0; step < 6; step++) {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        tools: [{ functionDeclarations: agentTools }],
      },
    });

    const modelContent = response.candidates?.[0]?.content;
    const functionCalls = response.functionCalls;

    if (!functionCalls || functionCalls.length === 0) {
      finalReplyText =
        response.text?.trim() ||
        'Thank you for reaching out to Meridian Care. Our clinical team has logged your request.';
      break;
    }

    if (modelContent) {
      contents.push(modelContent);
    }

    const responseParts: Part[] = [];
    for (const fc of functionCalls) {
      const toolName = fc.name ?? 'unknown_tool';
      const args = (fc.args ?? {}) as Record<string, unknown>;
      const exec = await executeAgentTool(toolName, args, params.channel);
      actions.push(exec.trace);

      responseParts.push({
        functionResponse: {
          id: fc.id,
          name: toolName,
          response: exec.result,
        },
      });
    }

    contents.push({
      role: 'user',
      parts: responseParts,
    });
  }

  if (!finalReplyText) {
    finalReplyText =
      'I have completed your request and updated your Meridian Care clinical record. Please let me know if you need anything else.';
  }

  const wasEscalated = actions.some(
    (a) => a.toolName === 'escalate_emergency_case' && a.status === 'completed'
  );

  let outboundMessage: ChannelMessage;
  if (params.channel === 'WhatsApp') {
    const dispatched = await dispatchWhatsAppMessage({
      patient,
      content: finalReplyText,
      isEscalation: wasEscalated,
    });
    outboundMessage = dispatched.message;
    outboundMessage.agentActions = actions;
    saveClinicState(getClinicState());
  } else if (params.channel === 'Email') {
    const dispatched = await dispatchEmailMessage({
      patient,
      subject: params.subject
        ? `Re: ${params.subject}`
        : 'Meridian Care Clinical Assistant Update',
      content: finalReplyText,
      isEscalation: wasEscalated,
    });
    outboundMessage = dispatched.message;
    outboundMessage.agentActions = actions;
    saveClinicState(getClinicState());
  } else {
    const currentState = getClinicState();
    outboundMessage = {
      id: generateId('msg'),
      patientId: patient.id,
      patientName: patient.name,
      channel: 'Web Chat',
      direction: 'outbound',
      content: finalReplyText,
      timestamp: new Date().toISOString(),
      status: wasEscalated ? 'Escalated' : 'Delivered',
      agentActions: actions,
    };
    currentState.messages.push(outboundMessage);
    saveClinicState(currentState);
  }

  if (
    !actions.some((a) =>
      [
        'schedule_appointment',
        'escalate_emergency_case',
        'send_medication_reminder',
        'update_crm_record',
        'generate_patient_health_summary',
      ].includes(a.toolName)
    )
  ) {
    await syncCrmEvent({
      patientId: patient.id,
      eventType: 'ChannelSync',
      summary: `Answered ${params.channel} patient inquiry: "${params.message.slice(0, 72)}"`,
      externalRef: outboundMessage.id,
    });
  }

  return {
    inboundMessage,
    outboundMessage,
    actions,
  };
}

export async function analyzeMedicalReport(params: {
  patientId: string;
  fileName: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
  useSampleImage?: boolean;
}): Promise<{ report: LabReport; autoEscalated: boolean }> {
  const state = getClinicState();
  const patient = state.patients.find((p) => p.id === params.patientId);
  if (!patient) {
    throw new Error(`Patient not found: ${params.patientId}`);
  }

  const ai = getAiClient();
  const parts: Part[] = [];
  let previewUrl: string | undefined;

  if (params.useSampleImage) {
    const sampleRel = '/src/assets/images/sample_lab_report_1797059446090.jpg';
    const sampleAbs = path.resolve(process.cwd(), 'src/assets/images/sample_lab_report_1797059446090.jpg');
    if (!fs.existsSync(sampleAbs)) {
      throw new Error('Sample lab report image could not be located on server.');
    }
    const imgBytes = fs.readFileSync(sampleAbs);
    parts.push({
      inlineData: {
        mimeType: 'image/jpeg',
        data: imgBytes.toString('base64'),
      },
    });
    previewUrl = sampleRel;
  } else if (params.base64Data) {
    const cleanBase64 = params.base64Data.includes(',')
      ? params.base64Data.split(',')[1]
      : params.base64Data;
    if (params.mimeType.startsWith('text/') || params.mimeType === 'application/json') {
      const decoded = Buffer.from(cleanBase64, 'base64').toString('utf-8');
      parts.push({ text: `Uploaded clinical report content (${params.fileName}):\n${decoded}` });
    } else {
      parts.push({
        inlineData: {
          mimeType: params.mimeType,
          data: cleanBase64,
        },
      });
      if (params.mimeType.startsWith('image/')) {
        previewUrl = `data:${params.mimeType};base64,${cleanBase64}`;
      }
    }
  } else if (params.textContent) {
    parts.push({ text: `Uploaded clinical report content:\n${params.textContent}` });
  } else {
    throw new Error('No report content or file provided for analysis.');
  }

  parts.push({
    text: `Analyze this medical report for patient ${patient.name} (Age: ${patient.age}, Conditions: ${patient.conditions.join(', ')}). Extract all measurable biomarkers, reference ranges, and abnormality flags. Classify overall riskLevel as "Normal", "Attention", or "Critical" (use "Critical" only for life-threatening or severely out-of-range critical panic values). Provide a concise, accurate clinical summary and actionable next-step recommendations.`,
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction:
        'You are a clinical diagnostic assistant extracting structured laboratory biomarkers and clinical summaries. Extract exact numbers visible in the document without fabricating values.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'Concise report title, e.g., Clinical Laboratory & Lipid Panel.',
          },
          summary: {
            type: Type.STRING,
            description: 'Clear 2-3 sentence clinical and patient-accessible summary of findings.',
          },
          riskLevel: {
            type: Type.STRING,
            description: 'One of: Normal, Attention, Critical.',
          },
          biomarkers: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                value: { type: Type.STRING },
                unit: { type: Type.STRING },
                referenceRange: { type: Type.STRING },
                flag: {
                  type: Type.STRING,
                  description: 'One of: Normal, High, Low, Critical.',
                },
              },
              required: ['name', 'value', 'unit', 'referenceRange', 'flag'],
            },
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          followUpAction: {
            type: Type.STRING,
            description: 'Recommended follow-up timeline or clinician review.',
          },
        },
        required: [
          'title',
          'summary',
          'riskLevel',
          'biomarkers',
          'recommendations',
          'followUpAction',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    title?: string;
    summary?: string;
    riskLevel?: string;
    biomarkers?: LabReport['biomarkers'];
    recommendations?: string[];
    followUpAction?: string;
  };

  const riskLevel: LabReport['riskLevel'] =
    parsed.riskLevel === 'Critical'
      ? 'Critical'
      : parsed.riskLevel === 'Attention'
      ? 'Attention'
      : 'Normal';

  const report: LabReport = {
    id: generateId('rep'),
    patientId: patient.id,
    patientName: patient.name,
    title: parsed.title || 'Uploaded Clinical Report',
    uploadedAt: new Date().toISOString(),
    fileName: params.fileName,
    mimeType: params.mimeType,
    previewUrl,
    summary: parsed.summary || 'Report analyzed.',
    riskLevel,
    biomarkers: Array.isArray(parsed.biomarkers) ? parsed.biomarkers : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    followUpAction: parsed.followUpAction,
  };

  state.reports.unshift(report);
  saveClinicState(state);

  await syncCrmEvent({
    patientId: patient.id,
    eventType: 'ReportAnalyzed',
    summary: `Analyzed ${report.title} (${report.biomarkers.length} biomarkers) · Risk: ${report.riskLevel}`,
    externalRef: report.id,
    newStage:
      riskLevel === 'Critical'
        ? 'High Risk'
        : riskLevel === 'Attention'
        ? 'Follow-Up Required'
        : undefined,
  });

  let autoEscalated = false;
  if (riskLevel === 'Critical') {
    autoEscalated = true;
    await triggerEmergencyEscalation({
      patientId: patient.id,
      channel: 'Web Chat',
      severity: 'Critical',
      symptoms: report.biomarkers
        .filter((b) => b.flag === 'Critical' || b.flag === 'High' || b.flag === 'Low')
        .map((b) => `${b.name}: ${b.value} ${b.unit}`),
      triageReason: `Critical laboratory findings detected in ${report.title}: ${report.summary}`,
    });
  }

  return { report, autoEscalated };
}

export async function generateHealthSummaryForPatient(params: {
  patientId: string;
  deliverChannels?: ('WhatsApp' | 'Email')[];
}): Promise<HealthSummary> {
  const state = getClinicState();
  const patient = state.patients.find((p) => p.id === params.patientId);
  if (!patient) {
    throw new Error(`Patient not found: ${params.patientId}`);
  }

  const ai = getAiClient();
  const patientReports = state.reports.filter((r) => r.patientId === patient.id);
  const patientMeds = state.medications.filter((m) => m.patientId === patient.id);
  const patientApts = state.appointments.filter((a) => a.patientId === patient.id);
  const patientMsgs = state.messages.filter((m) => m.patientId === patient.id).slice(-6);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Generate a structured clinical & patient-ready Health Summary for ${patient.name}.
Profile: Age ${patient.age}, Sex ${patient.sex}, Conditions: ${patient.conditions.join(', ')}, Allergies: ${patient.allergies.join(', ')}, Primary Physician: ${patient.primaryPhysician}.
Reports: ${JSON.stringify(patientReports.map((r) => ({ title: r.title, riskLevel: r.riskLevel, summary: r.summary, biomarkers: r.biomarkers })))}
Medications: ${JSON.stringify(patientMeds.map((m) => ({ medication: m.medicationName, dosage: m.dosage, schedule: m.scheduleTime, status: m.status })))}
Appointments: ${JSON.stringify(patientApts.map((a) => ({ date: a.date, time: a.time, clinician: a.clinicianName, type: a.type, status: a.status, reason: a.reason })))}
Recent Communications: ${JSON.stringify(patientMsgs.map((m) => ({ channel: m.channel, direction: m.direction, content: m.content })))}`,
    config: {
      systemInstruction:
        'You synthesize structured longitudinal health summaries for clinicians and patients. Be concise, precise, and strictly grounded in the provided data.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overview: { type: Type.STRING },
          vitalsAndLabsDigest: { type: Type.STRING },
          activeMedicationsDigest: { type: Type.STRING },
          carePlanNextSteps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'overview',
          'vitalsAndLabsDigest',
          'activeMedicationsDigest',
          'carePlanNextSteps',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    overview?: string;
    vitalsAndLabsDigest?: string;
    activeMedicationsDigest?: string;
    carePlanNextSteps?: string[];
  };

  const deliverChannels = params.deliverChannels ?? [];
  const summary: HealthSummary = {
    id: generateId('sum'),
    patientId: patient.id,
    patientName: patient.name,
    generatedAt: new Date().toISOString(),
    period: 'Current Longitudinal Record',
    overview: parsed.overview || 'Health summary compiled.',
    vitalsAndLabsDigest: parsed.vitalsAndLabsDigest || 'No recent laboratory panels recorded.',
    activeMedicationsDigest:
      parsed.activeMedicationsDigest || 'No active medication schedules on file.',
    carePlanNextSteps: Array.isArray(parsed.carePlanNextSteps) ? parsed.carePlanNextSteps : [],
    deliveredVia: ['Portal', ...deliverChannels],
  };

  state.healthSummaries.unshift(summary);
  saveClinicState(state);

  const formattedDigest = `Health Summary for ${patient.name} (${patient.mrn})\n\nOverview:\n${summary.overview}\n\nLabs & Vitals:\n${summary.vitalsAndLabsDigest}\n\nMedications:\n${summary.activeMedicationsDigest}\n\nNext Steps:\n${summary.carePlanNextSteps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}`;

  if (deliverChannels.includes('WhatsApp')) {
    await dispatchWhatsAppMessage({
      patient,
      content: formattedDigest,
    });
  }
  if (deliverChannels.includes('Email')) {
    await dispatchEmailMessage({
      patient,
      subject: `Clinical Health Summary — ${patient.name}`,
      content: formattedDigest,
    });
  }

  await syncCrmEvent({
    patientId: patient.id,
    eventType: 'HealthSummary',
    summary: `Generated longitudinal health summary${deliverChannels.length ? ` & delivered via ${deliverChannels.join(', ')}` : ''}`,
    externalRef: summary.id,
  });

  return summary;
}

export async function runMedicationReminderSweep(): Promise<{
  dispatched: MedicationReminder[];
}> {
  const state = getClinicState();
  const due = state.medications.filter(
    (m) => m.status === 'Scheduled' || m.status === 'Missed'
  );

  if (due.length === 0) {
    return { dispatched: [] };
  }

  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Generate brief, warm, personalized 1-2 sentence medication reminder messages for each of these due prescriptions:\n${JSON.stringify(
      due.map((m) => ({
        id: m.id,
        patientName: m.patientName,
        medicationName: m.medicationName,
        dosage: m.dosage,
        scheduleTime: m.scheduleTime,
        instructions: m.instructions,
      }))
    )}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            message: { type: Type.STRING },
          },
          required: ['id', 'message'],
        },
      },
    },
  });

  const drafts = JSON.parse((response.text ?? '[]').trim()) as Array<{
    id: string;
    message: string;
  }>;
  const draftMap = new Map(drafts.map((d) => [d.id, d.message]));

  const dispatched: MedicationReminder[] = [];
  for (const item of due) {
    const updated = await sendSingleMedicationReminder({
      reminderId: item.id,
      customMessage: draftMap.get(item.id),
    });
    dispatched.push(updated);
  }

  return { dispatched };
}
