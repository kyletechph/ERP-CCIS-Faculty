import { useState } from "react";
import { Empty, ErrorNote, PageHeader, Spinner, Card } from "../shared/components/ui";
import NoticeCard from "./NoticeCard";
import { useDeptData } from "./useDeptData";

export default function AbsenceNotices() {
  const d = useDeptData();
  const [tab, setTab] = useState<"pending" | "acknowledged">("pending");
  const list = d.notices.filter((n) => n.status === tab);
  return (
    <>
      <PageHeader crumbs={["Administration", "Absence & notices"]} title="Absence & notices" subtitle="Acknowledge faculty notices and notify affected sections." />
      <ErrorNote message={d.error} />
      <div className="mb-4 flex gap-2">{(["pending", "acknowledged"] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === t ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>{t === "pending" ? "Needs acknowledgment" : "Acknowledged"}</button>)}</div>
      {d.loading ? <Spinner /> : list.length === 0 ? <Card><Empty title="Nothing here" hint="New faculty notices appear in this inbox." /></Card> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{list.map((n) => <NoticeCard key={n.id} r={n} onChanged={d.reloadNotices} />)}</div>
      )}
    </>
  );
}
