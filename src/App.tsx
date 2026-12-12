import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Calendar,
  Database,
  FileText,
  Menu,
  MessageSquare,
  Pill,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AgentConsole } from './components/AgentConsole';
import { AppointmentsView } from './components/AppointmentsView';
import { ChannelsView } from './components/ChannelsView';
import { CrmIntegrationsView } from './components/CrmIntegrationsView';
import { MedicationsView } from './components/MedicationsView';
import { ReportsAndSummariesView } from './components/ReportsAndSummariesView';
import type { ChannelType, ClinicState } from './types';

type NavTab =
  | 'console'
  | 'channels'
  | 'reports'
  | 'appointments'
  | 'medications'
  | 'crm';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'console', label: 'Agent Console', icon: Activity },
  { id: 'channels', label: 'WhatsApp & Email', icon: MessageSquare },
  { id: 'reports', label: 'Reports & Summaries', icon: FileText },
  { id: 'appointments', label: 'Appointments', icon: Calendar },
  { id: 'medications', label: 'Medications', icon: Pill },
  { id: 'crm', label: 'CRM & Integrations', icon: Database },
];

export default function App() {
  const [state, setState] = useState<ClinicState | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('console');
  const [activePatientId, setActivePatientId] = useState<string>('pat-jonathan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isProcessingAgent, setIsProcessingAgent] = useState(false);
  const [isAnalyzingReport, setIsAnalyzingReport] = useState(false);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [isSweepingMeds, setIsSweepingMeds] = useState(false);
  const [isBookingApt, setIsBookingApt] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  const fetchState = async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Unable to load clinic state.');
      const data = (await res.json()) as ClinicState;
      setState(data);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to load clinic workspace.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
  }, []);

  const showNotice = (text: string) => {
    setNoticeBanner(text);
    setTimeout(() => {
      setNoticeBanner((prev) => (prev === text ? null : prev));
    }, 5000);
  };

  const handleSendAgentMessage = async (params: {
    patientId: string;
    channel: ChannelType;
    message: string;
    subject?: string;
  }) => {
    setErrorBanner(null);
    setIsProcessingAgent(true);
    try {
      const res = await fetch('/api/agent/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Agent request failed.');
      setState(data.state);
      if (data.actions?.length > 0) {
        showNotice(
          `Agent completed ${data.actions.length} workflow action(s) across connected systems.`
        );
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to process patient message.'
      );
    } finally {
      setIsProcessingAgent(false);
    }
  };

  const handleAnalyzeReport = async (params: {
    patientId: string;
    fileName: string;
    mimeType: string;
    base64Data?: string;
    textContent?: string;
    useSampleImage?: boolean;
  }) => {
    setErrorBanner(null);
    setIsAnalyzingReport(true);
    try {
      const res = await fetch('/api/reports/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Report analysis failed.');
      setState(data.state);
      showNotice(
        data.autoEscalated
          ? `Report analyzed (${data.report.title}) — Critical values triggered emergency escalation.`
          : `Extracted ${data.report.biomarkers.length} biomarkers from ${data.report.title} and synced to CRM.`
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to analyze medical report.'
      );
    } finally {
      setIsAnalyzingReport(false);
    }
  };

  const handleGenerateSummary = async (params: {
    patientId: string;
    deliverChannels: ('WhatsApp' | 'Email')[];
  }) => {
    setErrorBanner(null);
    setIsGeneratingSummary(true);
    try {
      const res = await fetch('/api/agent/health-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Summary generation failed.');
      setState(data.state);
      showNotice(
        `Generated health summary for ${data.summary.patientName}${
          params.deliverChannels.length
            ? ` and dispatched via ${params.deliverChannels.join(' & ')}.`
            : '.'
        }`
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to generate health summary.'
      );
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  const handleRunMedicationSweep = async () => {
    setErrorBanner(null);
    setIsSweepingMeds(true);
    try {
      const res = await fetch('/api/agent/run-reminders', {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reminder sweep failed.');
      setState(data.state);
      showNotice(
        data.dispatched.length > 0
          ? `Dispatched ${data.dispatched.length} medication reminder(s) via WhatsApp & Email.`
          : 'All scheduled medication reminders have already been sent or acknowledged.'
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Failed to run medication reminder sweep.'
      );
    } finally {
      setIsSweepingMeds(false);
    }
  };

  const handleBookSlot = async (params: {
    patientId: string;
    slotId: string;
    reason: string;
  }) => {
    setErrorBanner(null);
    setIsBookingApt(true);
    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Booking failed.');
      setState(data.state);
      showNotice(
        `Confirmed ${data.appointment.type} visit (${data.appointment.calendarSyncId}) and notified patient via WhatsApp & Email.`
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to book appointment.'
      );
    } finally {
      setIsBookingApt(false);
    }
  };

  const handleUpdateAppointmentStatus = async (
    id: string,
    status: 'Confirmed' | 'Cancelled'
  ) => {
    try {
      const res = await fetch(`/api/appointments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      setState(data.state);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to update appointment.'
      );
    }
  };

  const handleSendSingleReminder = async (id: string) => {
    try {
      const res = await fetch(`/api/medications/${id}/send`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send reminder.');
      setState(data.state);
      showNotice(
        `Sent ${data.reminder.channel} reminder for ${data.reminder.medicationName}.`
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to send reminder.'
      );
    }
  };

  const handleAcknowledgeReminder = async (id: string) => {
    try {
      const res = await fetch(`/api/medications/${id}/acknowledge`, {
        method: 'PATCH',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update reminder.');
      setState(data.state);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to update reminder.'
      );
    }
  };

  const handleAddMedication = async (params: {
    patientId: string;
    medicationName: string;
    dosage: string;
    scheduleTime: string;
    frequency: string;
    channel: 'WhatsApp' | 'Email' | 'Both';
    instructions: string;
  }) => {
    try {
      const res = await fetch('/api/medications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add medication.');
      setState(data.state);
      showNotice(`Added ${data.reminder.medicationName} schedule.`);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to add medication.'
      );
    }
  };

  const handleUpdateEscalation = async (
    id: string,
    status: 'Acknowledged' | 'Resolved'
  ) => {
    try {
      const res = await fetch(`/api/escalations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update escalation.');
      setState(data.state);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to update escalation.'
      );
    }
  };

  const handleResetDemo = async () => {
    try {
      const res = await fetch('/api/state/reset', { method: 'POST' });
      const data = (await res.json()) as ClinicState;
      setState(data);
      showNotice('Clinical workspace restored to initial state.');
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to reset workspace.'
      );
    }
  };

  if (isLoading || !state) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">
          Loading Meridian Care clinical workspace...
        </div>
      </div>
    );
  }

  const activePatient =
    state.patients.find((p) => p.id === activePatientId) ?? state.patients[0];
  const activeEscalations = state.escalations.filter(
    (e) => e.status === 'Active'
  );
  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="px-6 py-5 border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Meridian Care
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3 text-xs">
          <div className="text-slate-500 space-y-1">
            <div className="font-medium text-slate-700">
              Connected Integrations
            </div>
            <div>WhatsApp · Email · CRM · Calendar</div>
          </div>
          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-full bg-white border-r border-slate-200 flex flex-col z-10">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display text-lg font-bold text-slate-900">
                Meridian Care
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Single-Row Workspace Header */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              aria-label="Active patient context"
              value={activePatient.id}
              onChange={(e) => setActivePatientId(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-teal-700"
            >
              {state.patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.crmStage})
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={isSweepingMeds}
              onClick={handleRunMedicationSweep}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Bell className="w-3.5 h-3.5" />
              {isSweepingMeds ? 'Running Sweep...' : 'Run Reminder Sweep'}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1440px] w-full mx-auto space-y-6">
          {/* Active Emergency Escalation Banner */}
          {activeEscalations.map((esc) => (
            <div
              key={esc.id}
              role="alert"
              className="bg-red-50 border border-red-300 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-red-700">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>CRITICAL ESCALATION</span>
                  <span aria-hidden="true">·</span>
                  <span>{esc.patientName}</span>
                  <span aria-hidden="true">·</span>
                  <span>Via {esc.channel}</span>
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  {esc.triageReason}
                </p>
                <p className="text-xs text-slate-700">
                  Symptoms: {esc.symptoms.join(', ')} · Assigned:{' '}
                  {esc.assignedClinician}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleUpdateEscalation(esc.id, 'Acknowledged')}
                  className="px-3.5 py-2 text-xs font-medium text-red-800 bg-white border border-red-200 rounded-lg hover:bg-red-100 transition-colors whitespace-nowrap"
                >
                  Acknowledge
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateEscalation(esc.id, 'Resolved')}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-red-700 rounded-lg hover:bg-red-800 transition-colors whitespace-nowrap"
                >
                  Mark Resolved
                </button>
              </div>
            </div>
          ))}

          {/* Error & Notice Banners */}
          {errorBanner && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-800"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                {errorBanner}
              </span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="text-red-700 font-semibold hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {noticeBanner && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-emerald-900 font-medium">
              <span>{noticeBanner}</span>
              <button
                type="button"
                onClick={() => setNoticeBanner(null)}
                className="text-emerald-700 hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Active View */}
          {activeTab === 'console' && (
            <AgentConsole
              state={state}
              activePatient={activePatient}
              onSendMessage={handleSendAgentMessage}
              isProcessing={isProcessingAgent}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'channels' && (
            <ChannelsView
              state={state}
              activePatient={activePatient}
              onSendMessage={handleSendAgentMessage}
              isProcessing={isProcessingAgent}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsAndSummariesView
              state={state}
              activePatient={activePatient}
              onAnalyzeReport={handleAnalyzeReport}
              onGenerateSummary={handleGenerateSummary}
              isAnalyzing={isAnalyzingReport}
              isGeneratingSummary={isGeneratingSummary}
            />
          )}

          {activeTab === 'appointments' && (
            <AppointmentsView
              state={state}
              activePatient={activePatient}
              onBookSlot={handleBookSlot}
              onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
              isSubmitting={isBookingApt}
            />
          )}

          {activeTab === 'medications' && (
            <MedicationsView
              state={state}
              activePatient={activePatient}
              onRunSweep={handleRunMedicationSweep}
              onSendReminder={handleSendSingleReminder}
              onAcknowledgeReminder={handleAcknowledgeReminder}
              onAddMedication={handleAddMedication}
              isSweeping={isSweepingMeds}
            />
          )}

          {activeTab === 'crm' && (
            <CrmIntegrationsView
              state={state}
              activePatientId={activePatient.id}
              onSelectPatient={setActivePatientId}
            />
          )}
        </main>
      </div>
    </div>
  );
}
