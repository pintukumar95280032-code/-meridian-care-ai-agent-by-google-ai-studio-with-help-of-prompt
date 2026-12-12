import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Mail,
  MessageSquare,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { ClinicState, Patient } from '../types';

interface ReportsAndSummariesViewProps {
  state: ClinicState;
  activePatient: Patient;
  onAnalyzeReport: (params: {
    patientId: string;
    fileName: string;
    mimeType: string;
    base64Data?: string;
    textContent?: string;
    useSampleImage?: boolean;
  }) => Promise<void>;
  onGenerateSummary: (params: {
    patientId: string;
    deliverChannels: ('WhatsApp' | 'Email')[];
  }) => Promise<void>;
  isAnalyzing: boolean;
  isGeneratingSummary: boolean;
}

export const ReportsAndSummariesView: React.FC<ReportsAndSummariesViewProps> = ({
  state,
  activePatient,
  onAnalyzeReport,
  onGenerateSummary,
  isAnalyzing,
  isGeneratingSummary,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [deliverEmail, setDeliverEmail] = useState(true);
  const [deliverWhatsApp, setDeliverWhatsApp] = useState(true);
  const [sampleThumbError, setSampleThumbError] = useState(false);

  const patientReports = state.reports.filter(
    (r) => r.patientId === activePatient.id
  );
  const displayReports =
    patientReports.length > 0 ? patientReports : state.reports;

  const patientSummaries = state.healthSummaries.filter(
    (s) => s.patientId === activePatient.id
  );
  const displaySummaries =
    patientSummaries.length > 0 ? patientSummaries : state.healthSummaries;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      await onAnalyzeReport({
        patientId: activePatient.id,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data: result,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleLoadSampleReport = async () => {
    await onAnalyzeReport({
      patientId: activePatient.id,
      fileName: 'st_judes_clinical_lab_panel.jpg',
      mimeType: 'image/jpeg',
      useSampleImage: true,
    });
  };

  const handleCreateSummary = async () => {
    const channels: ('WhatsApp' | 'Email')[] = [];
    if (deliverWhatsApp) channels.push('WhatsApp');
    if (deliverEmail) channels.push('Email');
    await onGenerateSummary({
      patientId: activePatient.id,
      deliverChannels: channels,
    });
  };

  return (
    <div className="space-y-8">
      {/* Top Action Row: Upload Report & Generate Health Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Clinical Report Multimodal Analyzer
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Upload a blood panel, diagnostic imaging report, PDF, or text
                export for {activePatient.name}. Biomarkers are extracted,
                flagged, synced to CRM, and critical values auto-escalate.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.txt,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              {isAnalyzing ? 'Analyzing Report...' : 'Upload Medical Report'}
            </button>

            <button
              type="button"
              disabled={isAnalyzing}
              onClick={handleLoadSampleReport}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <FileText className="w-4 h-4 text-teal-700" />
              Analyze Sample Lab Sheet
            </button>
          </div>

          <div className="flex items-center gap-4 pt-3 border-t border-slate-100">
            {sampleThumbError ? (
              <div className="w-16 h-20 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-slate-400" />
              </div>
            ) : (
              <img
                src="/src/assets/images/sample_lab_report_1797059446090.jpg"
                alt="Sample printed laboratory blood test report"
                referrerPolicy="no-referrer"
                onError={() => setSampleThumbError(true)}
                className="w-16 h-20 rounded-lg object-cover border border-slate-200 shrink-0"
              />
            )}
            <div className="text-xs text-slate-600 space-y-1">
              <div className="font-semibold text-slate-900">
                Ready Sample: St. Jude’s CBC, Biochemistry & Lipid Panel
              </div>
              <p>
                Includes Hemoglobin, Fasting Glucose, HbA1c, Total Cholesterol,
                Triglycerides, HDL, and LDL values for instant multimodal
                extraction.
              </p>
            </div>
          </div>
        </section>

        {/* Health Summary Generator */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Autonomous Health Summary Generator
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Synthesize {activePatient.name}’s latest labs, active
              medications, and appointments into a structured summary and
              dispatch to patient channels.
            </p>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={deliverWhatsApp}
                onChange={(e) => setDeliverWhatsApp(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>Deliver summary via WhatsApp ({activePatient.phone})</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={deliverEmail}
                onChange={(e) => setDeliverEmail(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              <Mail className="w-3.5 h-3.5 text-teal-700" />
              <span>Deliver summary via Email ({activePatient.email})</span>
            </label>
          </div>

          <button
            type="button"
            disabled={isGeneratingSummary}
            onClick={handleCreateSummary}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            {isGeneratingSummary
              ? 'Compiling Health Summary...'
              : 'Generate & Dispatch Health Summary'}
          </button>
        </section>
      </div>

      {/* Analyzed Reports List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            Extracted Lab Reports ({displayReports.length})
          </h3>
          <span className="text-xs text-slate-500">
            Showing {patientReports.length > 0 ? activePatient.name : 'All Clinic Reports'}
          </span>
        </div>

        <div className="space-y-6">
          {displayReports.map((rep) => (
            <article
              key={rep.id}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className="font-medium text-slate-700">
                      {rep.patientName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{rep.fileName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(rep.uploadedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h4 className="text-base font-semibold text-slate-900">
                    {rep.title}
                  </h4>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  {rep.riskLevel === 'Critical' ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-red-600" />
                      <span className="text-red-700">Critical Risk</span>
                    </>
                  ) : rep.riskLevel === 'Attention' ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span className="text-amber-700">Attention Required</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-700">Normal Range</span>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {rep.previewUrl && (
                  <div className="lg:col-span-3">
                    <img
                      src={rep.previewUrl}
                      alt={`Uploaded report ${rep.title}`}
                      referrerPolicy="no-referrer"
                      className="w-full rounded-lg border border-slate-200 object-cover max-h-72"
                    />
                  </div>
                )}

                <div
                  className={`${
                    rep.previewUrl ? 'lg:col-span-9' : 'lg:col-span-12'
                  } space-y-4`}
                >
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {rep.summary}
                  </p>

                  {rep.biomarkers.length > 0 && (
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                            <th className="py-2.5 px-3.5">Biomarker</th>
                            <th className="py-2.5 px-3.5 text-right">Result</th>
                            <th className="py-2.5 px-3.5">Unit</th>
                            <th className="py-2.5 px-3.5">Reference</th>
                            <th className="py-2.5 px-3.5">Flag</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {rep.biomarkers.map((bio, i) => (
                            <tr key={`${rep.id}-bio-${i}`} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3.5 font-medium text-slate-900">
                                {bio.name}
                              </td>
                              <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                                {bio.value}
                              </td>
                              <td className="py-2.5 px-3.5 text-slate-600">
                                {bio.unit}
                              </td>
                              <td className="py-2.5 px-3.5 font-mono text-slate-500 tabular-nums">
                                {bio.referenceRange}
                              </td>
                              <td
                                className={`py-2.5 px-3.5 font-semibold ${
                                  bio.flag === 'Critical'
                                    ? 'text-red-700'
                                    : bio.flag === 'High' || bio.flag === 'Low'
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {bio.flag}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {rep.recommendations.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-800">
                        Clinical Recommendations
                      </div>
                      <ul className="list-disc list-inside text-xs text-slate-600 space-y-1">
                        {rep.recommendations.map((rec, idx) => (
                          <li key={idx}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {rep.followUpAction && (
                    <div className="text-xs text-teal-800 font-medium pt-1">
                      Follow-Up Plan: {rep.followUpAction}
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Generated Health Summaries */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-slate-900">
          Generated Longitudinal Health Summaries ({displaySummaries.length})
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {displaySummaries.map((sum) => (
            <article
              key={sum.id}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    {sum.patientName} · {sum.period}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Delivered via {sum.deliveredVia.join(' · ')} ·{' '}
                    <span className="font-mono tabular-nums">
                      {new Date(sum.generatedAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
                <div>
                  <span className="font-semibold text-slate-900 block mb-0.5">
                    Clinical Overview
                  </span>
                  <p>{sum.overview}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-900 block mb-0.5">
                    Labs & Vitals Digest
                  </span>
                  <p>{sum.vitalsAndLabsDigest}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-900 block mb-0.5">
                    Active Medications
                  </span>
                  <p>{sum.activeMedicationsDigest}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-900 block mb-1">
                    Care Plan Next Steps
                  </span>
                  <ul className="list-disc list-inside space-y-1 text-slate-600">
                    {sum.carePlanNextSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
