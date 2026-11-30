import { useState } from "react";
import { Plus } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { employmentLabel } from "../shared/lib/format";
import { Avatar, Badge, Button, Card, Empty, ErrorNote, PageHeader, Pagination, Spinner } from "../shared/components/ui";
import CreateFacultyModal from "./CreateFacultyModal";
import { GRADE_BADGE, useDeptData } from "./useDeptData";

const PAGE = 8;

export default function FacultyDirectory() {
  const d = useDeptData();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [emp, setEmp] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);

  const list = d.faculty.filter((f) => (f.full_name + f.employee_id + f.email).toLowerCase().includes(q.toLowerCase()) && (!emp || f.employment === emp));
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const p = Math.min(page, pages);

  return (
    <>
      <PageHeader crumbs={["Administration", "Faculty directory"]} title="Faculty directory" subtitle="All CCIS faculty records. Only the secretary can issue new accounts."
        actions={<Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add faculty account</Button>} />
      <ErrorNote message={d.error} />
      <Card>
        <div className="flex flex-wrap gap-3 p-5">
          <input className="input max-w-sm" placeholder="Search by name, employee ID or email…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <select className="input w-auto" value={emp} onChange={(e) => { setEmp(e.target.value); setPage(1); }} aria-label="Employment filter"><option value="">All employment</option><option value="full_time">Full-Time</option><option value="part_time">Part-Time</option></select>
        </div>
        {d.loading ? <Spinner /> : list.length === 0 ? <Empty title="No faculty found" hint="Click “Add faculty account” to create one." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
            <thead><tr className="border-y border-slate-200 bg-slate-50 text-left text-[11px] font-medium tracking-wide text-slate-500">{["FACULTY", "EMPLOYEE ID", "EMPLOYMENT", "LOAD", "GRADE SUBMISSION", "STATUS", ""].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}</tr></thead>
            <tbody>{list.slice((p - 1) * PAGE, p * PAGE).map((f) => { const g = GRADE_BADGE[d.gradeState(f.id)]; return (
              <tr key={f.id} className="border-b border-slate-100">
                <td className="px-5 py-3"><div className="flex items-center gap-3"><Avatar name={f.full_name} url={f.avatar_url} /><div><p className="font-semibold text-ink">{f.full_name}</p><p className="text-xs text-slate-500">{f.email}</p></div></div></td>
                <td className="px-5 py-3 text-slate-500">{f.employee_id}</td>
                <td className="px-5 py-3"><Badge tone={f.employment === "full_time" ? "blue" : "purple"}>{employmentLabel(f.employment)}</Badge></td>
                <td className="px-5 py-3 text-slate-500">{d.byFaculty(f.id).length} sections · {d.studentsOf(f.id)} students</td>
                <td className="px-5 py-3"><Badge tone={g.tone}>{g.label}</Badge></td>
                <td className="px-5 py-3">{f.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Deactivated</Badge>}{f.must_change_password && <Badge tone="amber" className="ml-1">Awaiting first login</Badge>}</td>
                <td className="px-5 py-3"><div className="flex gap-2"><Button variant="primary" onClick={() => nav(`/secretary/loads?faculty=${f.id}`)}>Assign load</Button><Button onClick={() => nav(`/secretary/grades?faculty=${f.id}`)}>View Roster</Button></div></td>
              </tr>); })}</tbody></table></div>
        )}
        <div className="flex items-center justify-between px-5 py-4 text-xs text-slate-500"><span>Showing {list.length ? (p - 1) * PAGE + 1 : 0}–{Math.min(p * PAGE, list.length)} of {list.length} faculty</span><Pagination page={p} pages={pages} onPage={setPage} /></div>
      </Card>
      {open && <CreateFacultyModal onClose={() => setOpen(false)} onCreated={d.reload} />}
    </>
  );
}
