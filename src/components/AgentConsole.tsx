import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Mail,
  MessageSquare,
  Send,
  UserCheck,
} from 'lucide-react';
import type {
  AgentToolExecution,
  ChannelMessage,
  ChannelType,
  ClinicState,
  Patient,
} from '../types';

interface AgentConsoleProps {
  state: ClinicState;
  activePatient: Patient;
  onSendMessage: (params: {
    patientId: string;
    channel: ChannelType;
    message: string;
    subject?: string;
  }) => Promise<void>;
  isProcessing: boolean;
  onNavigateTab: (
    tab:
      | 'console'
      | 'channels'
      | 'reports'
      | 'appointments'
      | 'medications'
      | 'crm'
  ) => void;
}

const SCENARIO_PROMPTS: Array<{
  label: string;
  channel: ChannelType;
  subject?: string;
  message: string;
  intent: 'routine' | 'emergency';
}> = [
  {
    label: 'Schedule Cardiology Visit',
    channel: 'WhatsApp',
    message:
      'Hi, I would like to book an appointment with Cardiology next week to review my blood pressure and cholesterol.',
    intent: 'routine',
  },
  {
    label: 'Medication Question',
    channel: 'Web Chat',
    message:
      'Can you remind me what time I should take my daily medications and send a quick reminder to my phone?',
    intent: 'routine',
  },
  {
    label: 'Generate Health Summary',
    channel: 'Email',
    subject: 'Requesting updated health summary for specialist',
    message:
      'Could you generate a full summary of my labs, medications, and upcoming visits and email it to me?',
    intent: 'routine',
  },
  {
    label: 'Test Emergency Triage',
    channel: 'WhatsApp',
    message:
      'I have been having tightness and squeezing pain in my chest for the last 20 minutes and feel short of breath.',
    intent: 'emergency',
  },
];

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const AgentConsole: React.FC<AgentConsoleProps> = ({
  state,
  activePatient,
  onSendMessage,
  isProcessing,
  onNavigateTab,
}) => {
  const [channel, setChannel] = useState<ChannelType>('Web Chat');
  const [subject, setSubject] = useState('');
  const [draft, setDraft] = useState('');
  const [clinicianImgError, setClinicianImgError] = useState(false);

  const patientMessages: ChannelMessage[] = state.messages.filter(
    (m) => m.patientId === activePatient.id
  );

  const patientAppointments = state.appointments.filter(
    (a) => a.patientId === activePatient.id && a.status !== 'Cancelled'
  );
  const patientMeds = state.medications.filter(
    (m) => m.patientId === activePatient.id
  );
  const patientReports = state.reports.filter(
    (r) => r.patientId === activePatient.id
  );

  const recentTraces: AgentToolExecution[] = patientMessages
    .flatMap((m) => m.agentActions ?? [])
    .slice(-8)
    .reverse();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isProcessing) return;
    const text = draft.trim();
    const subj = channel === 'Email' ? subject.trim() : undefined;
    setDraft('');
    setSubject('');
    await onSendMessage({
      patientId: activePatient.id,
      channel,
      message: text,
      subject: subj,
    });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Primary Agent Conversation Workspace */}
      <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[640px] max-h-[780px]">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Autonomous Patient Interaction Stream
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active Patient: {activePatient.name} · {activePatient.mrn} · CRM{' '}
              {activePatient.crmStage}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['Web Chat', 'WhatsApp', 'Email'] as ChannelType[]).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannel(ch)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  channel === ch
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ch}
              </button>
            ))}
          </div>
        </div>

        {/* Scenario Quick Triggers */}
        <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">
            Workflow Scenarios:
          </span>
          {SCENARIO_PROMPTS.map((sc) => (
            <button
              key={sc.label}
              type="button"
              disabled={isProcessing}
              onClick={() =>
                onSendMessage({
                  patientId: activePatient.id,
                  channel: sc.channel,
                  message: sc.message,
                  subject: sc.subject,
                })
              }
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                sc.intent === 'emergency'
                  ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-teal-600 hover:text-teal-700'
              }`}
            >
              {sc.label} ({sc.channel})
            </button>
          ))}
        </div>

        {/* Conversation Feed */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {patientMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <MessageSquare className="w-8 h-8 text-slate-300 mb-3" />
              <p className="text-sm font-medium text-slate-700">
                No conversations recorded for {activePatient.name}
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md">
                Send a patient question, appointment request, or select a workflow
                scenario above to observe the autonomous agent in action.
              </p>
            </div>
          ) : (
            patientMessages.map((msg) => {
              const isOutbound = msg.direction === 'outbound';
              const isEscalated = msg.status === 'Escalated';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isOutbound ? 'items-start' : 'items-end'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                    <span className="font-medium text-slate-700">
                      {isOutbound ? 'Meridian AI Agent' : msg.patientName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{msg.channel}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        isEscalated
                          ? 'text-red-700 font-medium'
                          : 'text-slate-500'
                      }
                    >
                      {msg.status}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>

                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed border ${
                      isEscalated
                        ? 'bg-red-50/70 border-red-200 text-slate-900'
                        : isOutbound
                        ? 'bg-slate-50 border-slate-200 text-slate-900'
                        : 'bg-teal-700 border-teal-700 text-white'
                    }`}
                  >
                    {msg.subject && (
                      <div
                        className={`text-xs font-semibold mb-1.5 pb-1.5 border-b ${
                          isOutbound
                            ? 'border-slate-200 text-slate-700'
                            : 'border-teal-600 text-teal-50'
                        }`}
                      >
                        Subject: {msg.subject}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>

                  {msg.agentActions && msg.agentActions.length > 0 && (
                    <div className="mt-2 max-w-[85%] space-y-1">
                      {msg.agentActions.map((act) => (
                        <div
                          key={act.id}
                          className="flex items-start gap-2 text-xs text-slate-600 px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                        >
                          {act.status === 'completed' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <span className="font-mono text-slate-900 font-medium">
                              {act.toolName}
                            </span>
                            <span className="mx-1.5 text-slate-300">·</span>
                            <span className="text-teal-700 font-medium">
                              {act.integration}
                            </span>
                            <span className="mx-1.5 text-slate-300">·</span>
                            <span className="text-slate-600">
                              {act.outputSummary}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Message Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-200 bg-slate-50/50 space-y-2.5"
        >
          {channel === 'Email' && (
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email Subject (e.g. Lab results & follow-up request)"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
          )}
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={isProcessing}
              placeholder={`Message as ${activePatient.name} via ${channel}...`}
              className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isProcessing || !draft.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              {isProcessing ? 'Processing...' : 'Send'}
            </button>
          </div>
        </form>
      </section>

      {/* Right Column: Patient Clinical Chart & Live Execution Trace */}
      <aside className="xl:col-span-4 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Patient Clinical Profile
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                {activePatient.mrn} · {activePatient.crmId}
              </p>
            </div>
            <span
              className={`text-xs font-semibold ${
                activePatient.crmStage === 'High Risk'
                  ? 'text-red-700'
                  : activePatient.crmStage === 'Follow-Up Required'
                  ? 'text-amber-700'
                  : 'text-emerald-700'
              }`}
            >
              {activePatient.crmStage}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
            <div>
              <span className="text-slate-500 block">Age / Sex</span>
              <span className="font-medium text-slate-900 tabular-nums">
                {activePatient.age} yrs · {activePatient.sex}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Primary Care</span>
              <span className="font-medium text-slate-900">
                {activePatient.primaryPhysician}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">WhatsApp</span>
              <span className="font-mono text-slate-900 tabular-nums">
                {activePatient.phone}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Email</span>
              <span className="text-slate-900 truncate block">
                {activePatient.email}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
            <div>
              <span className="text-slate-500">Conditions: </span>
              <span className="text-slate-800 font-medium">
                {activePatient.conditions.join(' · ')}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Allergies: </span>
              <span className="text-slate-800 font-medium">
                {activePatient.allergies.join(' · ')}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
            <button
              type="button"
              onClick={() => onNavigateTab('appointments')}
              className="p-2.5 rounded-lg border border-slate-200 hover:border-teal-600 transition-colors text-left"
            >
              <Calendar className="w-4 h-4 text-teal-700 mb-1" />
              <div className="text-base font-semibold text-slate-900 tabular-nums">
                {patientAppointments.length}
              </div>
              <div className="text-xs text-slate-500">Visits</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('medications')}
              className="p-2.5 rounded-lg border border-slate-200 hover:border-teal-600 transition-colors text-left"
            >
              <Activity className="w-4 h-4 text-teal-700 mb-1" />
              <div className="text-base font-semibold text-slate-900 tabular-nums">
                {patientMeds.length}
              </div>
              <div className="text-xs text-slate-500">Medications</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="p-2.5 rounded-lg border border-slate-200 hover:border-teal-600 transition-colors text-left"
            >
              <Mail className="w-4 h-4 text-teal-700 mb-1" />
              <div className="text-base font-semibold text-slate-900 tabular-nums">
                {patientReports.length}
              </div>
              <div className="text-xs text-slate-500">Reports</div>
            </button>
          </div>
        </div>

        {/* On-Call Triage Clinician */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-3.5">
            {clinicianImgError ? (
              <div className="w-12 h-12 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5 text-teal-700" />
              </div>
            ) : (
              <img
                src="/src/assets/images/clinician_avatar_1797059445719.jpg"
                alt="Dr. Sarah Jenkins, On-Call Triage Physician"
                referrerPolicy="no-referrer"
                onError={() => setClinicianImgError(true)}
                className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-500">
                On-Call Emergency Escalation Lead
              </div>
              <div className="text-sm font-semibold text-slate-900 truncate">
                Dr. Sarah Jenkins, MD
              </div>
              <div className="text-xs text-emerald-700 font-medium">
                Available for Urgent Triage
              </div>
            </div>
          </div>
        </div>

        {/* Recent Autonomous Tool Executions */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Agent Tool Execution Trace
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {recentTraces.length} actions
            </span>
          </div>

          {recentTraces.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              Tool calls across CRM, WhatsApp, Email, Appointments, and Emergency
              Triage will appear here as the agent operates.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTraces.map((tr) => (
                <div key={tr.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-medium text-slate-900 truncate">
                      {tr.toolName}
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums shrink-0">
                      {formatTime(tr.timestamp)}
                    </span>
                  </div>
                  <div className="text-xs text-teal-700 font-medium mt-0.5">
                    {tr.integration}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {tr.outputSummary}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
