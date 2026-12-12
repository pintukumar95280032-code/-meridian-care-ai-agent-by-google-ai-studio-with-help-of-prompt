import React, { useState } from 'react';
import { Bell, CheckCircle2, Clock, Plus, Send } from 'lucide-react';
import type { ClinicState, Patient } from '../types';

interface MedicationsViewProps {
  state: ClinicState;
  activePatient: Patient;
  onRunSweep: () => Promise<void>;
  onSendReminder: (id: string) => Promise<void>;
  onAcknowledgeReminder: (id: string) => Promise<void>;
  onAddMedication: (params: {
    patientId: string;
    medicationName: string;
    dosage: string;
    scheduleTime: string;
    frequency: string;
    channel: 'WhatsApp' | 'Email' | 'Both';
    instructions: string;
  }) => Promise<void>;
  isSweeping: boolean;
}

export const MedicationsView: React.FC<MedicationsViewProps> = ({
  state,
  activePatient,
  onRunSweep,
  onSendReminder,
  onAcknowledgeReminder,
  onAddMedication,
  isSweeping,
}) => {
  const [medName, setMedName] = useState('');
  const [dosage, setDosage] = useState('');
  const [scheduleTime, setScheduleTime] = useState('08:00 AM');
  const [channel, setChannel] = useState<'WhatsApp' | 'Email' | 'Both'>('WhatsApp');
  const [instructions, setInstructions] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;
    await onAddMedication({
      patientId: activePatient.id,
      medicationName: medName.trim(),
      dosage: dosage.trim() || '1 tablet',
      scheduleTime: scheduleTime.trim() || '08:00 AM',
      frequency: 'Once daily',
      channel,
      instructions: instructions.trim() || 'Take as prescribed with water.',
    });
    setMedName('');
    setDosage('');
    setInstructions('');
  };

  return (
    <div className="space-y-8">
      {/* Top Sweep & Add Prescription Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Autonomous Reminder Dispatcher
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Trigger the AI agent to evaluate all scheduled or missed
              medication doses, craft personalized adherence instructions, and
              dispatch reminders via WhatsApp and Email.
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
            <span className="text-slate-600">Due / Scheduled Doses</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {
                state.medications.filter(
                  (m) => m.status === 'Scheduled' || m.status === 'Missed'
                ).length
              }{' '}
              pending
            </span>
          </div>

          <button
            type="button"
            disabled={isSweeping}
            onClick={onRunSweep}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Bell className="w-4 h-4" />
            {isSweeping
              ? 'Dispatching Personalized Reminders...'
              : 'Run Autonomous Medication Sweep'}
          </button>
        </section>

        {/* Add Medication Schedule */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Add Medication Reminder for {activePatient.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              New schedules sync automatically to the patient CRM and adherence
              queue.
            </p>
          </div>

          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={medName}
              onChange={(e) => setMedName(e.target.value)}
              placeholder="Medication name (e.g. Omega-3 Ethyl Esters)"
              className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
            <input
              type="text"
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              placeholder="Dosage (e.g. 1000 mg)"
              className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
            <input
              type="text"
              value={scheduleTime}
              onChange={(e) => setScheduleTime(e.target.value)}
              placeholder="Schedule time (e.g. 08:00 AM)"
              className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
            <select
              value={channel}
              onChange={(e) =>
                setChannel(e.target.value as 'WhatsApp' | 'Email' | 'Both')
              }
              className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
            >
              <option value="WhatsApp">WhatsApp</option>
              <option value="Email">Email</option>
              <option value="Both">WhatsApp & Email</option>
            </select>
            <input
              type="text"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Administration instructions (e.g. Take with evening meal)"
              className="sm:col-span-2 px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={!medName.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add Schedule
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Active Medication Schedules Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Medication Adherence Schedules ({state.medications.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Medication</th>
                <th className="py-3 px-4">Dosage</th>
                <th className="py-3 px-4">Schedule</th>
                <th className="py-3 px-4">Channel</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.medications.map((med) => (
                <tr key={med.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                    {med.patientName}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">
                      {med.medicationName}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {med.instructions}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-800 tabular-nums whitespace-nowrap">
                    {med.dosage}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                    {med.scheduleTime} · {med.frequency}
                  </td>
                  <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                    {med.channel}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        med.status === 'Acknowledged'
                          ? 'text-emerald-700'
                          : med.status === 'Sent'
                          ? 'text-teal-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {med.status === 'Acknowledged' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {med.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                    <button
                      type="button"
                      onClick={() => onSendReminder(med.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
                    >
                      <Send className="w-3 h-3" />
                      Send Now
                    </button>
                    {med.status !== 'Acknowledged' && (
                      <button
                        type="button"
                        onClick={() => onAcknowledgeReminder(med.id)}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
                      >
                        Mark Taken
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
