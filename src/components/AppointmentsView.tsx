import React, { useState } from 'react';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { ClinicState, Patient } from '../types';

interface AppointmentsViewProps {
  state: ClinicState;
  activePatient: Patient;
  onBookSlot: (params: {
    patientId: string;
    slotId: string;
    reason: string;
  }) => Promise<void>;
  onUpdateAppointmentStatus: (
    id: string,
    status: 'Confirmed' | 'Cancelled'
  ) => Promise<void>;
  isSubmitting: boolean;
}

export const AppointmentsView: React.FC<AppointmentsViewProps> = ({
  state,
  activePatient,
  onBookSlot,
  onUpdateAppointmentStatus,
  isSubmitting,
}) => {
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [filterType, setFilterType] = useState<'All' | 'In-Person' | 'Telehealth' | 'Urgent Triage'>('All');

  const openSlots = state.slots.filter((s) => {
    if (!s.available) return false;
    if (filterType !== 'All' && s.type !== filterType) return false;
    return true;
  });

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlotId || !reason.trim() || isSubmitting) return;
    await onBookSlot({
      patientId: activePatient.id,
      slotId: selectedSlotId,
      reason: reason.trim(),
    });
    setSelectedSlotId(null);
    setReason('');
  };

  return (
    <div className="space-y-8">
      {/* Available Slots Grid */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Open Clinician Slots ({openSlots.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Booking a slot for {activePatient.name} updates the Appointment
              System, logs to CRM, and sends WhatsApp & Email confirmations.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', 'In-Person', 'Telehealth', 'Urgent Triage'] as const).map(
              (t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterType(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filterType === t
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t}
                </button>
              )
            )}
          </div>
        </div>

        {openSlots.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No open slots match the selected visit type filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {openSlots.map((slot) => {
              const isSelected = selectedSlotId === slot.id;
              return (
                <div
                  key={slot.id}
                  className={`p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'border-teal-700 bg-teal-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {slot.date} · {slot.time}
                      </span>
                      <span
                        className={`font-medium ${
                          slot.type === 'Urgent Triage'
                            ? 'text-red-700'
                            : 'text-teal-700'
                        }`}
                      >
                        {slot.type}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      {slot.clinicianName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {slot.specialty}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedSlotId(isSelected ? null : slot.id)
                    }
                    className={`w-full px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    {isSelected ? 'Selected for Booking' : 'Select Slot'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {selectedSlotId && (
          <form
            onSubmit={handleConfirmBooking}
            className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={`Visit reason for ${activePatient.name} (e.g. Review lipid panel & HbA1c)`}
              className="flex-1 px-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
            />
            <button
              type="submit"
              disabled={isSubmitting || !reason.trim()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isSubmitting ? 'Booking...' : 'Confirm & Notify Patient'}
            </button>
          </form>
        )}
      </section>

      {/* Scheduled Appointments Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Scheduled Appointments ({state.appointments.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Synchronized across Meridian Scheduling Engine, CRM, WhatsApp, and
              Email.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-3 px-4">Patient</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Clinician</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.appointments.map((apt) => (
                <tr key={apt.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                    {apt.patientName}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-800 tabular-nums whitespace-nowrap">
                    {apt.date} · {apt.time}
                  </td>
                  <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                    {apt.clinicianName}
                  </td>
                  <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                    {apt.type}
                  </td>
                  <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                    {apt.createdVia} ·{' '}
                    <span className="font-mono">{apt.calendarSyncId}</span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                    {apt.reason}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        apt.status === 'Confirmed'
                          ? 'text-emerald-700'
                          : apt.status === 'Cancelled'
                          ? 'text-slate-400'
                          : 'text-amber-700'
                      }`}
                    >
                      {apt.status === 'Confirmed' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : apt.status === 'Cancelled' ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {apt.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {apt.status !== 'Cancelled' ? (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateAppointmentStatus(apt.id, 'Cancelled')
                        }
                        className="text-xs font-medium text-red-700 hover:underline"
                      >
                        Cancel
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateAppointmentStatus(apt.id, 'Confirmed')
                        }
                        className="text-xs font-medium text-teal-700 hover:underline"
                      >
                        Restore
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
