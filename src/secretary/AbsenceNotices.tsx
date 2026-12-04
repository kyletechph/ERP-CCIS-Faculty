import { useState } from "react";
import { must, supabase } from "../shared/lib/supabase";
import { useAsync } from "../shared/lib/hooks";
import type { RequestRow, RequestStatus } from "../shared/types";
import { Empty, ErrorNote, PageHeader, Spinner, Card } from "../shared/components/ui";
import NoticeCard from "./NoticeCard";

const TABS: [RequestStatus, string][] = [
  ["pending", "Needs acknowledgment"],
  ["acknowledged", "Acknowledged"],
  ["resolved", "Resolved"],
  ["rejected", "Declined"],
];

export default function AbsenceNotices() {
  const [tab, setTab] = useState<RequestStatus>("pending");
  const { data, loading, error, reload } = useAsync<RequestRow[]>(async () =>
    must(await supabase.from("requests").select("*, faculty:profiles!requests_faculty_id_fkey(full_name, employment), assignment:class_assignments(start_time,end_time,room, subject:subjects(*), section:sections(*))").order("created_at", { ascending: false }).limit(50)) as unknown as RequestRow[], []);
  const list = (data ?? []).filter((n) => n.status === tab);
  return (
    <>
      <PageHeader crumbs={["Administration", "Absence & notices"]} title="Absence & notices" subtitle="Acknowledge, resolve, or decline faculty requests and notices." />
      <ErrorNote message={error} />
      <div className="mb-4 flex flex-wrap gap-2">{TABS.map(([t, l]) => <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === t ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>{l}</button>)}</div>
      {loading ? <Spinner /> : list.length === 0 ? <Card><Empty title="Nothing here" hint="Faculty requests in this status appear here." /></Card> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{list.map((n) => <NoticeCard key={n.id} r={n} onChanged={reload} />)}</div>
      )}
    </>
  );
}
