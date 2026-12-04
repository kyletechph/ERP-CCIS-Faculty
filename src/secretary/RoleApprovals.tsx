import { useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { supabase } from "../shared/lib/supabase";
import { useAsync } from "../shared/lib/hooks";
import { must } from "../shared/lib/supabase";
import { employmentLabel } from "../shared/lib/format";
import type { Profile } from "../shared/types";
import { Avatar, Badge, Card, ErrorNote, PageHeader, Spinner, useConfirm } from "../shared/components/ui";

/** Account access control: activate / deactivate accounts and set the role. */
export default function RoleApprovals() {
  const { profile } = useAuth();
  const { data, loading, error, reload } = useAsync<Profile[]>(async () => must(await supabase.from("profiles").select("*").order("role").order("full_name")) as Profile[], []);
  const [err, setErr] = useState("");
  const { confirm, dialog } = useConfirm();

  async function update(id: string, patch: Partial<Profile>) {
    setErr("");
    const { error } = await supabase.from("profiles").update(patch).eq("id", id);
    if (error) setErr(error.message); else reload();
  }

  return (
    <>
      <PageHeader crumbs={["Administration", "Role approvals"]} title="Role approvals" subtitle="Control who can sign in and what they can access." />
      <div className="mb-3 space-y-2"><ErrorNote message={error} /><ErrorNote message={err} /></div>
      <Card>
        {loading ? <Spinner /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">{["Account", "Employee ID", "Employment", "Role", "Access"].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}</tr></thead>
            <tbody>{(data ?? []).map((p) => { const me = p.id === profile?.id; return (
              <tr key={p.id} className="border-b border-slate-100">
                <td className="px-5 py-3"><div className="flex items-center gap-3"><Avatar name={p.full_name} url={p.avatar_url} /><div><p className="font-semibold text-ink">{p.full_name}{me && <Badge tone="blue" className="ml-2">You</Badge>}</p><p className="text-xs text-slate-500">{p.email}</p></div></div></td>
                <td className="px-5 py-3 text-slate-500">{p.employee_id}</td><td className="px-5 py-3">{employmentLabel(p.employment)}</td>
                <td className="px-5 py-3"><select className="input w-auto py-1.5" disabled={me} value={p.role} onChange={async (e) => { const next = e.target.value as Profile["role"]; if (await confirm({ title: "Change account role", message: `Change ${p.full_name} to ${next}?`, confirmLabel: "Change role" })) update(p.id, { role: next }); }} aria-label={`Role for ${p.full_name}`}><option value="faculty">Faculty</option><option value="secretary">Secretary</option></select></td>
                <td className="px-5 py-3"><button disabled={me} onClick={async () => { const verb = p.is_active ? "Deactivate" : "Reactivate"; if (await confirm({ title: `${verb} account`, message: `${verb} ${p.full_name}?`, confirmLabel: verb, danger: p.is_active })) update(p.id, { is_active: !p.is_active }); }} className={`rounded-full px-3 py-1 text-xs font-medium disabled:opacity-40 ${p.is_active ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{p.is_active ? "Active" : "Deactivated"}</button></td>
              </tr>); })}</tbody></table></div>
        )}
      </Card>
      {dialog}
    </>
  );
}
