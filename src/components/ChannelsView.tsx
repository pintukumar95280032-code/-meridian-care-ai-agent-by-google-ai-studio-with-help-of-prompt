import React, { useState } from 'react';
import { Mail, MessageSquare, Send, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { ChannelType, ClinicState, Patient } from '../types';

interface ChannelsViewProps {
  state: ClinicState;
  activePatient: Patient;
  onSendMessage: (params: {
    patientId: string;
    channel: ChannelType;
    message: string;
    subject?: string;
  }) => Promise<void>;
  isProcessing: boolean;
}

export const ChannelsView: React.FC<ChannelsViewProps> = ({
  state,
  activePatient,
  onSendMessage,
  isProcessing,
}) => {
  const [filterChannel, setFilterChannel] = useState<'All' | 'WhatsApp' | 'Email'>('All');
  const [simChannel, setSimChannel] = useState<'WhatsApp' | 'Email'>('WhatsApp');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const channelMessages = state.messages
    .filter((m) => {
      if (filterChannel === 'All') {
        return m.channel === 'WhatsApp' || m.channel === 'Email';
      }
      return m.channel === filterChannel;
    })
    .slice()
    .reverse();

  const handleSimulateInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || isProcessing) return;
    const text = body.trim();
    const subj = simChannel === 'Email' ? subject.trim() || 'Patient Follow-Up' : undefined;
    setBody('');
    setSubject('');
    await onSendMessage({
      patientId: activePatient.id,
      channel: simChannel,
      message: text,
      subject: subj,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Inbound Channel Simulator */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Inbound Channel Trigger (WhatsApp & Email)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Simulate an incoming patient message from WhatsApp or Email. The
            autonomous agent processes the payload, updates CRM or Appointments,
            and dispatches the reply back on the originating channel.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['WhatsApp', 'Email'] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setSimChannel(ch)}
              className={`flex-1 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                simChannel === ch
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {ch} Inbound
            </button>
          ))}
        </div>

        <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-500">Sender Patient</span>
            <span className="font-medium text-slate-900">{activePatient.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">
              {simChannel === 'WhatsApp' ? 'WhatsApp Number' : 'Email Address'}
            </span>
            <span className="font-mono text-slate-900 tabular-nums">
              {simChannel === 'WhatsApp' ? activePatient.phone : activePatient.email}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Webhook Endpoint</span>
            <span className="font-mono text-teal-700">
              {simChannel === 'WhatsApp'
                ? state.integrations.whatsapp.webhookEndpoint
                : state.integrations.email.webhookEndpoint}
            </span>
          </div>
        </div>

        <form onSubmit={handleSimulateInbound} className="space-y-3">
          {simChannel === 'Email' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Question about morning medication or appointment"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {simChannel} Message Body
            </label>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                simChannel === 'WhatsApp'
                  ? 'e.g. Can you move my appointment to Tuesday morning and send me my lab summary?'
                  : 'e.g. Hello, I need a copy of my latest health summary and want to confirm my dosage.'
              }
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={isProcessing || !body.trim()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            {isProcessing
              ? `Processing ${simChannel} Turn...`
              : `Trigger Autonomous ${simChannel} Reply`}
          </button>
        </form>
      </section>

      {/* Omnichannel Audit & Delivery Stream */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Omnichannel Dispatch & Inbound Log
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {state.integrations.whatsapp.messagesDispatched} WhatsApp sent ·{' '}
              {state.integrations.email.emailsDispatched} Emails sent
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', 'WhatsApp', 'Email'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterChannel(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filterChannel === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
          {channelMessages.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No WhatsApp or Email messages in this view yet.
            </div>
          ) : (
            channelMessages.map((msg) => (
              <div key={msg.id} className="px-6 py-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    {msg.channel === 'WhatsApp' ? (
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Mail className="w-3.5 h-3.5 text-teal-700" />
                    )}
                    <span className="font-semibold text-slate-900">
                      {msg.channel}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-700 font-medium">
                      {msg.direction === 'inbound'
                        ? `From ${msg.patientName}`
                        : `To ${msg.patientName}`}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span
                      className={
                        msg.status === 'Escalated'
                          ? 'text-red-700 font-semibold'
                          : 'text-emerald-700 font-medium'
                      }
                    >
                      {msg.status}
                    </span>
                  </div>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {new Date(msg.timestamp).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                {msg.subject && (
                  <div className="text-xs font-semibold text-slate-800">
                    Subject: {msg.subject}
                  </div>
                )}

                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {msg.content}
                </p>

                {msg.agentActions && msg.agentActions.length > 0 && (
                  <div className="pt-1 flex flex-wrap gap-3 text-xs text-slate-500">
                    {msg.agentActions.map((act) => (
                      <span
                        key={act.id}
                        className="inline-flex items-center gap-1 text-slate-600"
                      >
                        {act.status === 'completed' ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <AlertTriangle className="w-3 h-3 text-amber-600" />
                        )}
                        <span className="font-mono">{act.toolName}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
