import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Badge, Card, Empty, ErrorNote, PageHeader, Spinner } from "../shared/components/ui";
import GradeTable from "./GradeTable";
import { useMyLoad } from "./useFacultyData";

export default function Gradebook() {
  const [params, setParams] = useSearchParams();
  const { term, assignments, loading, error, reload } = useMyLoad();
  const [id, setId] = useState(params.get("a") ?? "");
  useEffect(() => { if (!id && assignments[0]) setId(assignments[0].id); }, [assignments, id]);
  const a = assignments.find((x) => x.id === id);

  return (
    <>
      <PageHeader crumbs={["Faculty Portal", "Gradebook"]} title="Gradebook" subtitle="Enter, validate and submit grades for your assigned sections." />
      <ErrorNote message={error} />
      {loading ? <Spinner /> : !a ? <Card><Empty title="No classes assigned yet" hint="Grades appear here once the department assigns your teaching load." /></Card> : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">{term ? `${term.semester.replace("Semester", "Sem")} · ${term.academic_year}` : "—"}</span>
            <select className="input w-auto" value={id} onChange={(e) => { setId(e.target.value); setParams({ a: e.target.value }); }} aria-label="Choose class">
              {assignments.map((x) => <option key={x.id} value={x.id}>{x.subject.code} – {x.subject.title} · {x.section.name}</option>)}
            </select>
            <span className="ml-auto">{a.final_status === "submitted" ? <Badge tone="green">Final submission complete</Badge> : <Badge tone="amber">Final submission pending</Badge>}</span>
          </div>
          <GradeTable key={a.id} assignment={a} full onChanged={reload} />
        </div>
      )}
    </>
  );
}
