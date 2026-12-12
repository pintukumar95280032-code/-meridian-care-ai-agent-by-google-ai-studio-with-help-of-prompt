import React from 'react';
import {
  ArrowRight,
  Calendar,
  Database,
  Mail,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import type { ClinicState, Patient } from '../types';

interface CrmIntegrationsViewProps {
  state: ClinicState;
  activePatientId: string;
  onSelectPatient: (patientId: string) => void;
}

export const CrmIntegrationsView: React.FC<CrmIntegrationsViewProps> = ({
  state,
  activePatientId,
  onSelectPatient,
}) => {
  const { integrations } = state;

  return (
    <div className="space-y-8">
      {/* Agent Workflow & Connected Systems Architecture */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Autonomous Agent Workflow & Integrated Systems
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            End-to-end orchestration linking inbound patient channels to
            clinical reasoning, triage escalation, appointment booking, and CRM
            persistence.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
              <span className="inline-flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                WhatsApp
              </span>
              <span className="text-emerald-700">Connected</span>
            </div>
            <div className="text-xs text-slate-600">
              {integrations.whatsapp.mode} ·{' '}
              <span className="font-mono tabular-nums">
                {integrations.whatsapp.businessNumber}
              </span>
            </div>
            <div className="text-xs font-mono text-slate-500 truncate">
              POST {integrations.whatsapp.webhookEndpoint}
            </div>
            <div className="text-xs text-slate-700 font-medium tabular-nums">
              {integrations.whatsapp.messagesDispatched} outbound messages
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-teal-700" />
                Email
              </span>
              <span className="text-emerald-700">Connected</span>
            </div>
            <div className="text-xs text-slate-600 truncate">
              {integrations.email.mode} · {integrations.email.senderAddress}
            </div>
            <div className="text-xs font-mono text-slate-500 truncate">
              POST {integrations.email.webhookEndpoint}
            </div>
            <div className="text-xs text-slate-700 font-medium tabular-nums">
              {integrations.email.emailsDispatched} outbound emails
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
              <span className="inline-flex items-center gap-1.5">
                <Database className="w-4 h-4 text-slate-800" />
                Clinical CRM
              </span>
              <span className="text-emerald-700">Synchronized</span>
            </div>
            <div className="text-xs text-slate-600">
              {integrations.crm.provider} · {integrations.crm.mode}
            </div>
            <div className="text-xs text-slate-500">
              Real-time stage & risk sync
            </div>
            <div className="text-xs text-slate-700 font-medium tabular-nums">
              {integrations.crm.syncedRecords} timeline events
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-teal-700" />
                Appointment System
              </span>
              <span className="text-emerald-700">Active</span>
            </div>
            <div className="text-xs text-slate-600">
              {integrations.appointments.provider}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {integrations.appointments.openSlotsCount} open slots available
            </div>
            <div className="text-xs text-slate-700 font-medium tabular-nums">
              {integrations.appointments.confirmedCount} confirmed bookings
            </div>
          </div>
        </div>

        {/* Clean 4-Stage Workflow Pipeline */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <span className="font-mono font-semibold text-teal-700">01</span>
            <span>Inbound WhatsApp, Email, Web Chat, or Lab Upload</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden md:block shrink-0 ml-auto" />
          </div>
          <div className="flex items-center gap-2 text-slate-700">
            <span className="font-mono font-semibold text-teal-700">02</span>
            <span>Clinical Intent, Biomarker & Emergency Triage</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden md:block shrink-0 ml-auto" />
          </div>
          <div className="flex items-center gap-2 text-slate-700">
            <span className="font-mono font-semibold text-teal-700">03</span>
            <span>Autonomous Tool Execution (Slots, Meds, Escalation)</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden md:block shrink-0 ml-auto" />
          </div>
          <div className="flex items-center gap-2 text-slate-700">
            <span className="font-mono font-semibold text-teal-700">04</span>
            <span>CRM Sync & Patient Reply on Originating Channel</span>
          </div>
        </div>
      </section>

      {/* Patient CRM Directory */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Patient CRM Directory ({state.patients.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a patient row to switch the active clinical workspace
              context.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">MRN / CRM ID</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Primary Physician</th>
                <th className="py-3 px-4">WhatsApp & Email</th>
                <th className="py-3 px-4">Conditions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.patients.map((pat: Patient) => {
                const isSelected = pat.id === activePatientId;
                return (
                  <tr
                    key={pat.id}
                    onClick={() => onSelectPatient(pat.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {pat.name}
                      {isSelected && (
                        <span className="ml-2 text-teal-700 font-medium">
                          · Active
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {pat.mrn} · {pat.crmId}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          pat.crmStage === 'High Risk'
                            ? 'text-red-700'
                            : pat.crmStage === 'Follow-Up Required'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {pat.crmStage}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {pat.primaryPhysician}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      <span className="font-mono tabular-nums">{pat.phone}</span>{' '}
                      · {pat.email}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {pat.conditions.join(' · ')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* CRM Activity Timeline */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">
              CRM Synchronization Audit Ledger ({state.crmActivities.length})
            </h2>
          </div>
        </div>

        <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
          {state.crmActivities.map((act) => (
            <div
              key={act.id}
              className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    {act.patientName}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span
                    className={`font-medium ${
                      act.eventType === 'EmergencyEscalation'
                        ? 'text-red-700'
                        : 'text-teal-700'
                    }`}
                  >
                    {act.eventType}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-500">{act.actor}</span>
                </div>
                <p className="text-slate-700">{act.summary}</p>
              </div>
              <div className="text-right font-mono text-slate-400 tabular-nums shrink-0">
                <div>{act.externalRef}</div>
                <div>
                  {new Date(act.timestamp).toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
