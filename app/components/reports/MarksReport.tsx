"use client";

/**
 * Programme marks report (owner 2026-11-29). Choose Mathematics, Physics or Computing; then the test(s) and filters;
 * choose and order the student information columns (or a saved layout); preview; export Excel or PDF, for the whole
 * test or one student. The server computes every mark, total, state and statistic with the same rules for the preview
 * and both files: "—" when a question has no final approved mark, 0 only for an approved zero, and a total only when
 * every question is approved.
 *
 * Owner 2026-11-30 (§13): after the total, "Suspected to Cheat", "Coming to Camp" and, last, "Submitted Paper" (Open
 * paper). Both decisions are recorded here by Administrators and Head Coaches (the coaches record them while marking);
 * each can be filtered, switched off, and saved in a layout. An Excel or PDF "Open paper" link comes back to this page
 * with ?programme&test&paper and opens that paper.
 */
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { Fragment, useEffect, useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { CAMP_OPTIONS, CHEATING_OPTIONS, marksApi, type ConditionOp, type MarksFilters, type MarksOptionsFlags, type MarksRequest, type MarksRow, type MarksTemplate } from "@/lib/api/marks-reports";
import { saveFile } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { CONDITION_OP_LABEL, DASH, STATE_BADGE, compatibleTests, conditionText, infoText, markText, moveColumn, paperLink, toggleColumn } from "@/lib/reports/marks-report";
import PaperFlagsDialog from "./PaperFlagsDialog";
import ReassignDialog from "@/app/components/test-management/ReassignDialog";
import MovePaperDialog from "@/app/components/test-management/MovePaperDialog";
import ReportPaperDialog from "./ReportPaperDialog";
import { ChangeMarkDialog, CoachAccessPanel, MarkChangesPanel } from "./MarksReportCoaches";
import { useSession } from "@/lib/auth/session";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { PageFrame } from "@/app/components/ui/PageFrame";

const btn = "inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50";
const primary = `${btn} bg-brand text-white hover:bg-[#00336d]`;
const secondary = `${btn} border border-gray-300 bg-white text-gray-800 hover:bg-gray-50`;
const field = "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";
const label = "block text-xs font-semibold text-gray-700";
/** The optional columns after the total: shown unless switched off (the cheating note only when switched on). */
const TAIL_DEFAULTS: Required<Pick<MarksOptionsFlags, "showCheating" | "showCheatingNote" | "showCamp" | "showPaper">> = { showCheating: true, showCheatingNote: false, showCamp: true, showPaper: true };
const kigaliDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "short", year: "numeric" });

export default function MarksReport() {
  const qc = useQueryClient();
  // Coaches use the report of the subjects their Head Coach (or an Administrator) gave them (owner 2026-11-30).
  const { role } = useSession();
  const audience = role === "MENTOR" ? "coach" : "staff";
  const marksReportsApi = marksApi(audience);
  const [proposing, setProposing] = useState<{ row: MarksRow; q: number } | null>(null);
  // Owner 2026-11-30: "transfer the paper to the right place" from the report, for papers not marked yet. Administrators
  // use their reassignment; Head Coaches and Coaches the marking move (the server allows tests they mark).
  const [moving, setMoving] = useState<MarksRow | null>(null);
  const adminMove = role === "ADMIN" || role === "SUPER_ADMIN";
  const [programmeId, setProgrammeId] = useState<string | null>(null);
  const [testIds, setTestIds] = useState<string[]>([]);
  const [filters, setFilters] = useState<MarksFilters>({});
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [showStatus, setShowStatus] = useState(true);
  const [showDetails, setShowDetails] = useState(false);
  const [page, setPage] = useState(1);
  const [templateId, setTemplateId] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [tailOpts, setTailOpts] = useState(TAIL_DEFAULTS);
  const [flagsFor, setFlagsFor] = useState<MarksRow | null>(null);
  const [paperOf, setPaperOf] = useState<{ testId: string; submissionId: string } | null>(null);
  const [cond, setCond] = useState<{ field: string; op: ConditionOp; value: string }>({ field: "", op: "contains", value: "" });
  // An "Open paper" link from an Excel or PDF export: choose its programme and test, then open the paper.
  useEffect(() => {
    const link = paperLink(window.location.search);
    if (!link) return;
    // The URL is read once after the first render (not during it: the server render has no URL), so the page hydrates cleanly.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProgrammeId(link.programme); setTestIds([link.test]); setPaperOf({ testId: link.test, submissionId: link.paper });
  }, []);

  const base = useQuery({ queryKey: ["marks-report", "options", audience], queryFn: () => marksReportsApi.options() });
  const opts = useQuery({ queryKey: ["marks-report", "options", audience, programmeId], queryFn: () => marksReportsApi.options(programmeId!), enabled: !!programmeId });
  const o = opts.data;
  // The chosen columns; until the user changes them, the default layout.
  const columns = chosen ?? base.data?.defaultColumns ?? [];
  const setColumns = (next: string[] | ((cur: string[]) => string[])) => setChosen(typeof next === "function" ? next(columns) : next);

  const chosenTests = useMemo(() => (o?.tests ?? []).filter((t) => testIds.includes(t.id)), [o, testIds]);
  const compatible = compatibleTests(chosenTests);
  const request: MarksRequest | null = programmeId && testIds.length && compatible
    ? { programmeId, testIds, filters, columns, options: { showStatus, showDetails, ...tailOpts }, page, limit: LIST_PAGE_SIZE } : null;
  const report = useQuery({ queryKey: ["marks-report", "report", audience, request], queryFn: () => marksReportsApi.report(request!), enabled: !!request, placeholderData: keepPreviousData });

  const pickProgramme = (id: string) => { setProgrammeId(id); setTestIds([]); setFilters({}); setPage(1); setTemplateId(""); setNotice(null); };
  const addCondition = () => {
    if (!cond.field || !cond.value.trim()) return;
    setFilters((f) => ({ ...f, conditions: [...(f.conditions ?? []), { ...cond, value: cond.value.trim() }].slice(0, 10) }));
    setCond((c) => ({ ...c, value: "" })); setPage(1);
  };
  const removeCondition = (i: number) => { setFilters((f) => ({ ...f, conditions: (f.conditions ?? []).filter((_, j) => j !== i) })); setPage(1); };
  const setFilter = (k: Exclude<keyof MarksFilters, "conditions">, v: string) => { setFilters((f) => ({ ...f, [k]: v || undefined })); setPage(1); };
  const applyTemplate = (t: MarksTemplate | undefined) => {
    setTemplateId(t?.id ?? "");
    if (!t) return;
    setColumns(t.columns);
    setShowStatus(t.options.showStatus ?? true);
    setShowDetails(t.options.showDetails ?? false);
    setTailOpts({
      showCheating: t.options.showCheating ?? TAIL_DEFAULTS.showCheating, showCheatingNote: t.options.showCheatingNote ?? TAIL_DEFAULTS.showCheatingNote,
      showCamp: t.options.showCamp ?? TAIL_DEFAULTS.showCamp, showPaper: t.options.showPaper ?? TAIL_DEFAULTS.showPaper,
    });
  };

  const exportFile = useMutation({
    mutationFn: (x: { format: "xlsx" | "pdf"; submissionId?: string }) => marksReportsApi.export({ ...request!, ...x }),
    onSuccess: (file) => saveFile(file),
    onError: (e) => setNotice({ tone: "error", text: errorMessage(e) }),
  });
  const saveTemplate = useMutation({
    mutationFn: (x: { name: string; id?: string }) => marksReportsApi.saveTemplate({ name: x.name, programmeId: programmeId!, columns, options: { showStatus, showDetails, ...tailOpts } }, x.id),
    onSuccess: async (t) => { setTemplateId(t.id); setNotice({ tone: "success", text: `Layout "${t.name}" saved.` }); await qc.invalidateQueries({ queryKey: ["marks-report", "options", audience, programmeId] }); },
    onError: (e) => setNotice({ tone: "error", text: errorMessage(e) }),
  });
  const deleteTemplate = useMutation({
    mutationFn: (id: string) => marksReportsApi.deleteTemplate(id),
    onSuccess: async () => { setTemplateId(""); setNotice({ tone: "success", text: "Layout deleted." }); await qc.invalidateQueries({ queryKey: ["marks-report", "options", audience, programmeId] }); },
    onError: (e) => setNotice({ tone: "error", text: errorMessage(e) }),
  });
  const currentTemplate = o?.templates?.find((t) => t.id === templateId);
  const askName = (suggested: string) => {
    const name = window.prompt("Name of this layout (e.g. Mathematics — Detailed Student Report)", suggested)?.trim();
    return name && name.length >= 3 ? name : null;
  };

  if (base.isPending) return <PageFrame title="Marks reports"><LoadingBlock /></PageFrame>;
  if (base.isError) return <PageFrame title="Marks reports"><ErrorState error={base.error} title="Couldn't load the reports" onRetry={() => base.refetch()} /></PageFrame>;
  const allColumns = base.data.columns;
  const colLabel = (k: string) => allColumns.find((c) => c.key === k)?.label ?? k;
  const r = report.data;
  // What "More filters" can use: the student columns, the total, each question and the two decisions.
  const questionCount = r?.questions.length ?? (o?.tests ?? []).find((t) => testIds.includes(t.id))?.questions.length ?? 0;
  const condFields = [
    ...allColumns.map((c) => ({ key: c.key, label: c.label })),
    { key: "total", label: "Total" },
    ...Array.from({ length: questionCount }, (_, i) => ({ key: `q${i + 1}`, label: `Question ${i + 1}` })),
    { key: "suspectedCheating", label: "Suspected to Cheat" }, { key: "comingToCamp", label: "Coming to Camp" },
  ];
  const condLabel = (k: string) => condFields.find((x) => x.key === k)?.label ?? (/^q\d+$/.test(k) ? `Question ${k.slice(1)}` : k);

  return (
    <PageFrame title="Marks reports" description="Question-by-question marks of every student who submitted, for one programme at a time. Unmarked or not yet approved questions show —; a total appears only when every question is approved.">
      {notice && <div className="mb-4"><Alert tone={notice.tone}>{notice.text}</Alert></div>}

      {/* 1. Programme */}
      <section className="mb-5" aria-label="Programme">
        <p className={label}>1. Programme</p>
        <div className="mt-2 flex flex-wrap gap-2" data-testid="mr-programmes">
          {base.data.programmes.length === 0 && <p className="text-sm text-gray-600">{audience === "coach"
            ? "You have no marks report yet. Ask the Head Coach of your subject to give you access."
            : "No programme you may report on has tests yet."}</p>}
          {base.data.programmes.map((p) => (
            <button key={p.id} type="button" onClick={() => pickProgramme(p.id)} aria-pressed={programmeId === p.id} data-testid={`mr-programme-${p.code}`}
              className={`${btn} ${programmeId === p.id ? "bg-brand text-white" : "border border-gray-300 bg-white text-gray-800"}`}>
              {p.name} report
            </button>
          ))}
        </div>
      </section>

      {programmeId && (opts.isPending ? <LoadingBlock /> : opts.isError ? <ErrorState error={opts.error} title="Couldn't load this programme" onRetry={() => opts.refetch()} /> : o && (
        <>
          {audience === "staff" && <CoachAccessPanel programmeId={programmeId} programmeName={o.programme?.name ?? ""} />}
          <MarkChangesPanel audience={audience} programmeId={programmeId} />
          {/* 2. Tests and filters */}
          <section className="mb-5 rounded-xl border border-gray-100 bg-white p-4 shadow-sm" aria-label="Tests and filters">
            <p className={label}>2. Test(s) — {o.programme?.name}</p>
            {(o.tests ?? []).length === 0 ? <p className="mt-2 text-sm text-gray-600">This programme has no tests yet.</p> : (
              <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto" data-testid="mr-tests">
                {(o.tests ?? []).map((t) => (
                  <li key={t.id}>
                    <label className="flex items-start gap-2 text-sm text-gray-800">
                      <input type="checkbox" className="mt-1" checked={testIds.includes(t.id)} onChange={() => { setTestIds((x) => (x.includes(t.id) ? x.filter((y) => y !== t.id) : [...x, t.id])); setPage(1); }} data-testid={`mr-test-${t.id}`} />
                      <span><span className="font-semibold">{t.title}</span> · {t.levelLabel ?? t.level} · {t.questions.length} questions ({t.maxMarks} marks) · {t.submitted} submitted · {kigaliDate(t.opensAt)} – {kigaliDate(t.closesAt)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {!compatible && <div className="mt-2"><Alert tone="error">These tests have different questions or maximum marks, so they cannot share one report. Choose tests with the same questions.</Alert></div>}
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div><label className={label} htmlFor="mr-grade">Level (class)</label>
                <select id="mr-grade" className={field} value={filters.grade ?? ""} onChange={(e) => setFilter("grade", e.target.value)} data-testid="mr-filter-grade">
                  <option value="">All classes</option>{(o.grades ?? []).map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                </select></div>
              <div><label className={label} htmlFor="mr-level">Olympiad level</label>
                <select id="mr-level" className={field} value={filters.level ?? ""} onChange={(e) => setFilter("level", e.target.value)}>
                  <option value="">All levels</option>{(o.levels ?? []).map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                </select></div>
              <div><label className={label} htmlFor="mr-school">School</label>
                <select id="mr-school" className={field} value={filters.schoolId ?? ""} onChange={(e) => setFilter("schoolId", e.target.value)}>
                  <option value="">All schools</option>{(o.schools ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select></div>
              <div><label className={label} htmlFor="mr-district">District</label>
                <select id="mr-district" className={field} value={filters.district ?? ""} onChange={(e) => setFilter("district", e.target.value)}>
                  <option value="">All districts</option>{(o.districts ?? []).map((d) => <option key={d} value={d}>{d}</option>)}
                </select></div>
              <div><label className={label} htmlFor="mr-student">Student</label>
                <select id="mr-student" className={field} value={filters.studentId ?? ""} onChange={(e) => setFilter("studentId", e.target.value)}>
                  <option value="">All students</option>{(o.students ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select></div>
              <div><label className={label} htmlFor="mr-sub">Submission status</label>
                <select id="mr-sub" className={field} value={filters.submissionStatus ?? ""} onChange={(e) => setFilter("submissionStatus", e.target.value)}>
                  <option value="">Any</option>
                  {["SUBMITTED", "ASSIGNED", "MARKING_IN_PROGRESS", "MARKED", "AWAITING_SECOND_MARKING", "RETURNED", "APPROVED", "PUBLISHED"].map((s) => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ")}</option>)}
                </select></div>
              <div><label className={label} htmlFor="mr-progress">Marking status</label>
                <select id="mr-progress" className={field} value={filters.markingProgress ?? ""} onChange={(e) => setFilter("markingProgress", e.target.value)}>
                  <option value="">Any</option><option value="COMPLETE">Fully marked</option><option value="IN_PROGRESS">Marking in progress</option><option value="NOT_STARTED">Not started</option>
                </select></div>
              <div><label className={label} htmlFor="mr-cheat">Suspected to Cheat</label>
                <select id="mr-cheat" className={field} value={filters.suspectedCheating ?? ""} onChange={(e) => setFilter("suspectedCheating", e.target.value)} data-testid="mr-filter-cheat">
                  <option value="">Any</option>{CHEATING_OPTIONS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                </select></div>
              <div><label className={label} htmlFor="mr-camp">Coming to Camp</label>
                <select id="mr-camp" className={field} value={filters.comingToCamp ?? ""} onChange={(e) => setFilter("comingToCamp", e.target.value)} data-testid="mr-filter-camp">
                  <option value="">Any</option>{CAMP_OPTIONS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                </select></div>
            </div>
            {/* Any other filter: a column, the total, a question or a decision, with a value. */}
            <div className="mt-4 rounded-lg border border-gray-200 p-3" data-testid="mr-conditions">
              <p className={label}>More filters (anything in the report)</p>
              <div className="mt-1 flex flex-wrap items-end gap-2">
                <select aria-label="Filter on" className={`${field} w-auto`} value={cond.field} onChange={(e) => setCond((c) => ({ ...c, field: e.target.value }))} data-testid="mr-cond-field">
                  <option value="">Choose what to filter on…</option>
                  {condFields.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                </select>
                <select aria-label="How" className={`${field} w-auto`} value={cond.op} onChange={(e) => setCond((c) => ({ ...c, op: e.target.value as ConditionOp }))} data-testid="mr-cond-op">
                  {(["contains", "is", "atLeast", "atMost"] as const).map((op) => <option key={op} value={op}>{CONDITION_OP_LABEL[op]}</option>)}
                </select>
                <input aria-label="Value" className={`${field} w-48`} value={cond.value} placeholder="e.g. Kigali, S3, 20" onChange={(e) => setCond((c) => ({ ...c, value: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCondition(); } }} data-testid="mr-cond-value" />
                <button type="button" className={secondary} disabled={!cond.field || !cond.value.trim()} onClick={addCondition} data-testid="mr-cond-add">Add filter</button>
              </div>
              {(filters.conditions ?? []).length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {(filters.conditions ?? []).map((c, i) => (
                    <li key={`${c.field}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
                      {conditionText(c, condLabel)}
                      <button type="button" aria-label={`Remove filter ${conditionText(c, condLabel)}`} onClick={() => removeCondition(i)} className="rounded-full p-0.5 hover:bg-brand/20"><X className="h-3 w-3" /></button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-1 text-xs text-gray-600">Text filters ignore capitals; &ldquo;at least&rdquo; / &ldquo;at most&rdquo; use numbers (a question or total without a mark never matches). A student must meet every filter.</p>
            </div>
          </section>

          {/* 3. Student information / report columns */}
          <section className="mb-5 rounded-xl border border-gray-100 bg-white p-4 shadow-sm" aria-label="Student information and report columns" data-testid="mr-columns">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <p className={label}>3. Student information / report columns</p>
              <div className="flex flex-wrap items-end gap-2">
                <div><label className={label} htmlFor="mr-template">Saved layout</label>
                  <select id="mr-template" className={field} value={templateId} onChange={(e) => applyTemplate(o.templates?.find((t) => t.id === e.target.value))} data-testid="mr-template">
                    <option value="">— none —</option>{(o.templates ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select></div>
                <button type="button" className={secondary} onClick={() => { const n = askName(""); if (n) saveTemplate.mutate({ name: n }); }} data-testid="mr-save-new">Save as new layout</button>
                {currentTemplate?.canEdit && <button type="button" className={secondary} onClick={() => saveTemplate.mutate({ name: currentTemplate.name, id: currentTemplate.id })} data-testid="mr-save">Save changes</button>}
                {currentTemplate && <button type="button" className={secondary} onClick={() => { const n = askName(`Copy of ${currentTemplate.name}`); if (n) saveTemplate.mutate({ name: n }); }}>Duplicate</button>}
                {currentTemplate?.canEdit && <button type="button" className={secondary} onClick={() => { if (window.confirm(`Delete the layout "${currentTemplate.name}"?`)) deleteTemplate.mutate(currentTemplate.id); }}>Delete</button>}
                <button type="button" className={secondary} onClick={() => { setColumns(base.data.defaultColumns); setShowStatus(true); setShowDetails(false); setTailOpts(TAIL_DEFAULTS); setTemplateId(""); }} data-testid="mr-restore">Restore default</button>
              </div>
            </div>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-xs text-gray-600">Available (tick to add)</p>
                <ul className="mt-1 grid grid-cols-2 gap-1">
                  {allColumns.map((c) => (
                    <li key={c.key}><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={columns.includes(c.key)} onChange={() => setColumns((x) => toggleColumn(x, c.key))} />{c.label}</label></li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs text-gray-600">In the report, in this order</p>
                <ol className="mt-1 space-y-1" data-testid="mr-chosen">
                  {columns.map((k, i) => (
                    <li key={k} className="flex items-center justify-between rounded-lg border border-gray-200 px-2 py-1 text-sm">
                      <span>{i + 1}. {colLabel(k)}</span>
                      <span className="flex gap-1">
                        <button type="button" aria-label={`Move ${colLabel(k)} up`} onClick={() => setColumns((x) => moveColumn(x, k, -1))} className="rounded p-1 hover:bg-gray-100"><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Move ${colLabel(k)} down`} onClick={() => setColumns((x) => moveColumn(x, k, 1))} className="rounded p-1 hover:bg-gray-100"><ArrowDown className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Remove ${colLabel(k)}`} onClick={() => setColumns((x) => toggleColumn(x, k))} className="rounded p-1 hover:bg-gray-100"><X className="h-4 w-4" /></button>
                      </span>
                    </li>
                  ))}
                  {columns.length === 0 && <li className="text-sm text-gray-600">No student information: rows are only numbered.</li>}
                </ol>
                <div className="mt-3 flex flex-wrap gap-4 text-sm">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={showStatus} onChange={(e) => setShowStatus(e.target.checked)} />Show each question&apos;s marking state</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={showDetails} onChange={(e) => setShowDetails(e.target.checked)} />Show marking details (proposed and final)</label>
                </div>
                <p className="mt-3 text-xs text-gray-600">After the total, in this order</p>
                <div className="mt-1 flex flex-wrap gap-4 text-sm" data-testid="mr-tail-options">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={tailOpts.showCheating} onChange={(e) => setTailOpts((x) => ({ ...x, showCheating: e.target.checked }))} />Suspected to Cheat</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={tailOpts.showCheatingNote} onChange={(e) => setTailOpts((x) => ({ ...x, showCheatingNote: e.target.checked }))} data-testid="mr-show-note" />Its note</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={tailOpts.showCamp} onChange={(e) => setTailOpts((x) => ({ ...x, showCamp: e.target.checked }))} />Coming to Camp</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={tailOpts.showPaper} onChange={(e) => setTailOpts((x) => ({ ...x, showPaper: e.target.checked }))} />Submitted Paper (Open paper)</label>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Preview and export */}
          {!request ? <p className="text-sm text-gray-600">Choose at least one test to see the preview.</p> : report.isPending ? <LoadingBlock /> : report.isError ? <ErrorState error={report.error} title="Couldn't build the report" onRetry={() => report.refetch()} /> : r && (
            <section aria-label="Preview" data-testid="mr-preview">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">{r.header.programme.name} — {r.header.tests.map((t) => t.title).join("; ")}</h2>
                  <p className="text-sm text-gray-600">Level: {[...new Set(r.header.tests.map((t) => t.level).filter(Boolean))].join(", ") || DASH} · Examination period: {kigaliDate(r.header.period.from)} – {kigaliDate(r.header.period.to)} · {r.summary.submitted} submitted · {r.summary.fullyMarked} fully marked · {r.summary.awaiting} awaiting · {r.summary.schools} schools</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className={primary} disabled={exportFile.isPending} onClick={() => exportFile.mutate({ format: "xlsx" })} data-testid="mr-export-xlsx">Export Excel</button>
                  <button type="button" className={secondary} disabled={exportFile.isPending} onClick={() => exportFile.mutate({ format: "pdf" })} data-testid="mr-export-pdf">Export PDF</button>
                </div>
              </div>
              <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                {/* Owner 2026-12-01 (screenshot with lines drawn between the columns): a line between every column, easier to follow. */}
                <table className="min-w-full text-sm [&>thead>tr>th]:border-r [&>thead>tr>th]:border-white/25 [&>thead>tr>th:last-child]:border-r-0 [&>tbody>tr>td]:border-r [&>tbody>tr>td]:border-gray-200 [&>tbody>tr>td:last-child]:border-r-0" data-testid="mr-table">
                  <thead className="bg-brand text-white">
                    <tr>
                      {r.columns.length === 0 && <th className="px-3 py-2 text-left">#</th>}
                      {r.columns.map((c) => <th key={c.key} className="whitespace-nowrap px-3 py-2 text-left">{c.label}</th>)}
                      {r.questions.map((q) => <th key={q.order} className="whitespace-nowrap px-3 py-2 text-right">{q.label}</th>)}
                      <th className="px-3 py-2 text-left">Progress</th>
                      <th className="whitespace-nowrap px-3 py-2 text-right">Total ({r.summary.maxTotal})</th>
                      {r.tail.map((t) => <th key={t.key} className="whitespace-nowrap px-3 py-2 text-left">{t.label}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {r.rows.map((row, ri) => (
                      <Fragment key={row.submissionId}>
                        <tr data-testid={`mr-row-${row.paperCode}`}>
                          {r.columns.length === 0 && <td className="px-3 py-2 text-gray-600">{(r.meta.page - 1) * r.meta.limit + ri + 1}</td>}
                          {r.columns.map((c) => <td key={c.key} className="whitespace-nowrap px-3 py-2">{c.key === "submittedAt" && row.info[c.key] ? kigaliDate(row.info[c.key]!) : infoText(row.info[c.key])}</td>)}
                          {row.cells.map((cell, i) => (
                            <td key={i} className="px-3 py-2 text-right align-top">
                              {audience === "coach" && cell.state === "APPROVED" && cell.approved !== null ? (
                                <button type="button" className="font-semibold text-brand underline decoration-dotted underline-offset-2" title="Change this mark"
                                  onClick={() => setProposing({ row, q: i + 1 })} data-testid={`mr-propose-${row.paperCode}-q${i + 1}`}>{cell.text}</button>
                              ) : <span className="font-semibold">{cell.text}</span>}
                              {/* Owner 2026-11-30: no "Approved" label under an approved mark; other states keep theirs. */}
                              {showStatus && cell.state !== "APPROVED" && <span className={`mt-1 block whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold ${STATE_BADGE[cell.state] ?? ""}`}>{cell.stateLabel}</span>}
                            </td>
                          ))}
                          <td className="whitespace-nowrap px-3 py-2 text-xs">
                            {row.progressLabel}
                            <span className="mt-1 flex gap-2">
                              {showDetails && row.details && <button type="button" className="font-semibold text-brand underline" onClick={() => setOpenRow(openRow === row.submissionId ? null : row.submissionId)}>Details</button>}
                              <button type="button" className="font-semibold text-brand underline" onClick={() => exportFile.mutate({ format: "pdf", submissionId: row.submissionId })}>Student PDF</button>
                              {/* Owner 2026-12-01: also papers with marking in progress (marks given are dropped, kept in the history; the dialog warns). Not fully marked ones only. */}
                              {row.progress !== "COMPLETE" && <button type="button" className="font-semibold text-brand underline" title="In the wrong subject or level? Move it to the right test. Marks already given are dropped (kept in the history)." onClick={() => setMoving(row)} data-testid={`mr-move-${row.paperCode}`}>Move paper</button>}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right font-bold">{row.totalText}</td>
                          {r.tail.map((t) => (
                            <td key={t.key} className="whitespace-nowrap px-3 py-2 text-left">
                              {t.key === "suspectedCheating" && (
                                <button type="button" onClick={() => setFlagsFor(row)} data-testid={`mr-cheat-${row.paperCode}`} aria-label={`Suspected to Cheat for ${row.paperCode}: ${row.flags.cheatingLabel}. Change`}
                                  className={`rounded px-2 py-0.5 text-xs font-semibold underline-offset-2 hover:underline ${row.flags.suspectedCheating === "YES" ? "bg-rose-100 text-rose-900" : "text-gray-800"}`}>{row.flags.cheatingLabel}</button>
                              )}
                              {t.key === "cheatingNote" && <span className="block max-w-xs whitespace-normal text-xs text-gray-700">{row.flags.cheatingNote || DASH}</span>}
                              {t.key === "comingToCamp" && (
                                <button type="button" onClick={() => setFlagsFor(row)} data-testid={`mr-camp-${row.paperCode}`} aria-label={`Coming to Camp for ${row.paperCode}: ${row.flags.campLabel}. Change`}
                                  className={`rounded px-2 py-0.5 text-xs font-semibold underline-offset-2 hover:underline ${row.flags.comingToCamp === "YES" ? "bg-brand/10 text-brand" : "text-gray-800"}`}>{row.flags.campLabel}</button>
                              )}
                              {t.key === "submittedPaper" && (
                                <button type="button" className="text-xs font-semibold text-brand underline" onClick={() => setPaperOf({ testId: row.testId, submissionId: row.submissionId })} data-testid={`mr-paper-${row.paperCode}`}>Open paper</button>
                              )}
                            </td>
                          ))}
                        </tr>
                        {openRow === row.submissionId && row.details && (
                          <tr><td colSpan={Math.max(r.columns.length, 1) + r.questions.length + 2 + r.tail.length} className="bg-gray-50 px-3 py-2">
                            <table className="text-xs">
                              <thead><tr className="text-left text-gray-600"><th className="pr-4">Question</th><th className="pr-4">First (proposed)</th><th className="pr-4">Second (proposed)</th><th className="pr-4">Head Coach</th><th className="pr-4">Final approved</th></tr></thead>
                              <tbody>{row.details.map((d) => (
                                <tr key={d.order}>
                                  <td className="pr-4">Q{d.order}</td>
                                  <td className="pr-4">{d.first ? `${markText(d.first.marks)} by ${d.first.by ?? DASH}` : DASH}</td>
                                  <td className="pr-4">{d.second ? `${markText(d.second.marks)} by ${d.second.by ?? DASH}` : DASH}</td>
                                  <td className="pr-4">{d.headCoach ? `${d.headCoach.how}: ${markText(d.headCoach.marks)} (${d.headCoach.by ?? DASH})` : DASH}</td>
                                  <td className="pr-4 font-semibold">{markText(d.final)}</td>
                                </tr>
                              ))}</tbody>
                            </table>
                          </td></tr>
                        )}
                      </Fragment>
                    ))}
                    {r.rows.length === 0 && <tr><td colSpan={Math.max(r.columns.length, 1) + r.questions.length + 2 + r.tail.length} className="px-3 py-6 text-center text-gray-600">No student matches these filters.</td></tr>}
                  </tbody>
                </table>
              </div>
              {r.meta.totalPages > 1 && (
                <div className="mt-2 flex items-center justify-end gap-2 text-sm">
                  <button type="button" className={secondary} disabled={page <= 1} onClick={() => setPage((x) => x - 1)}>Previous</button>
                  <span>Page {r.meta.page} of {r.meta.totalPages} ({r.meta.total} students)</span>
                  <button type="button" className={secondary} disabled={page >= r.meta.totalPages} onClick={() => setPage((x) => x + 1)}>Next</button>
                </div>
              )}

              <h3 className="mt-6 text-base font-bold text-gray-900">Question analysis</h3>
              <p className="text-xs text-gray-600">{r.summary.population}</p>
              <div className="mt-2 overflow-x-auto rounded-xl border border-gray-200 bg-white">
                <table className="min-w-full text-sm" data-testid="mr-analysis">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-600"><tr>
                    {["Question", "Max", "Submitted", "Approved", "Awaiting", "Average", "Highest", "Lowest", "Zero", "Full marks"].map((h) => <th key={h} className="px-3 py-2 text-left">{h}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {r.analysis.map((a) => (
                      <tr key={a.order}>
                        <td className="px-3 py-2"><span className="font-semibold">Q{a.order}</span> <span className="text-gray-600">{a.prompt}</span></td>
                        <td className="px-3 py-2">{a.maxMarks}</td><td className="px-3 py-2">{a.submitted}</td><td className="px-3 py-2">{a.approved}</td><td className="px-3 py-2">{a.awaiting}</td>
                        <td className="px-3 py-2">{markText(a.average)}</td><td className="px-3 py-2">{markText(a.highest)}</td><td className="px-3 py-2">{markText(a.lowest)}</td>
                        <td className="px-3 py-2">{a.zeroCount}{a.zeroPercent !== null && ` (${a.zeroPercent}%)`}</td>
                        <td className="px-3 py-2">{a.fullCount}{a.fullPercent !== null && ` (${a.fullPercent}%)`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3" data-testid="mr-summary">
                {[{ title: "Official totals (fully marked)", rows: r.summary.distribution.map((d) => [d.band, String(d.students)]) },
                  { title: "By school", rows: r.summary.bySchool.map((g) => [g.group, `${g.students} · ${g.fullyMarked} marked · avg ${markText(g.averageTotal)}`]) },
                  { title: "By level", rows: r.summary.byLevel.map((g) => [g.group, `${g.students} · ${g.fullyMarked} marked · avg ${markText(g.averageTotal)}`]) },
                  { title: "Suspected to Cheat", rows: r.summary.suspectedCheating.map((x) => [x.label, String(x.students)]) },
                  { title: "Coming to Camp", rows: r.summary.comingToCamp.map((x) => [x.label, String(x.students)]) }].map((box) => (
                  <SummaryBox key={box.title} title={box.title} rows={box.rows} />
                ))}
              </div>
            </section>
          )}
        </>
      ))}
      {flagsFor && (
        <PaperFlagsDialog paperCode={flagsFor.paperCode} queryKey={["marks-report", "flags", flagsFor.submissionId]}
          load={() => marksReportsApi.flags(flagsFor.submissionId)} save={(c) => marksReportsApi.setFlags(flagsFor.submissionId, c)}
          onClose={() => setFlagsFor(null)} onSaved={() => { void qc.invalidateQueries({ queryKey: ["marks-report", "report"] }); }} />
      )}
      {paperOf && <ReportPaperDialog testId={paperOf.testId} submissionId={paperOf.submissionId} audience={audience} onClose={() => setPaperOf(null)} />}
      {moving && (adminMove ? (
        <ReassignDialog testId={moving.testId} submissionId={moving.submissionId} onClose={() => setMoving(null)}
          onDone={() => { setMoving(null); setNotice({ tone: "success", text: `The paper of ${moving.info.fullName ?? "this student"} was moved.` }); void qc.invalidateQueries({ queryKey: ["marks-report"] }); }} />
      ) : (
        <MovePaperDialog code={moving.paperCode} refName="q1" onClose={() => setMoving(null)}
          onMoved={(message) => { setMoving(null); setNotice({ tone: "success", text: message }); void qc.invalidateQueries({ queryKey: ["marks-report"] }); }} />
      ))}
      {proposing && report.data && (
        <ChangeMarkDialog submissionId={proposing.row.submissionId} student={proposing.row.info.fullName ?? "this student"} question={proposing.q}
          maxMarks={report.data.questions[proposing.q - 1]?.maxMarks ?? 0} current={proposing.row.cells[proposing.q - 1]?.approved ?? 0}
          onClose={() => setProposing(null)}
          onDone={(text) => { setProposing(null); setNotice({ tone: "success", text }); void qc.invalidateQueries({ queryKey: ["marks-report"] }); }} />
      )}
    </PageFrame>
  );
}

/** One summary box (e.g. "By school"), 15 rows at a time (owner 2026-12-23). */
function SummaryBox({ title, rows }: { title: string; rows: string[][] }) {
  const { pageRows, pager } = usePagedRows(rows);
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-3 shadow-sm">
      <p className="text-sm font-bold text-gray-900">{title}</p>
      <ul className="mt-2 space-y-1 text-sm">{pageRows.map(([k, v]) => <li key={k} className="flex justify-between gap-2"><span>{k}</span><span className="text-gray-700">{v}</span></li>)}</ul>
      <Pagination {...pager} />
    </div>
  );
}
