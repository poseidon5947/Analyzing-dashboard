import { DatabaseBackup, Plus, Trash2 } from "lucide-react";
import { backupDatabaseAction, createPlatformAction, createTeamMemberAction, createTemplateAction, deletePlatformAction, deleteTeamMemberAction, deleteTemplateAction } from "@/app/settings/actions";
import { CsvImporter } from "@/components/csv-importer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireAuth();
  const params = await searchParams;
  const [members, platforms, templates] = await Promise.all([
    prisma.teamMember.findMany({ orderBy: { name: "asc" } }),
    prisma.platform.findMany({ orderBy: { name: "asc" } }),
    prisma.coverLetterTemplate.findMany({ orderBy: { name: "asc" } })
  ]);
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage local reference data, CSV import/export, and SQLite backups.</p>
      </div>
      {params.error ? <div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">{params.error}</div> : null}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Team Members</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <form action={createTeamMemberAction} className="grid gap-2 md:grid-cols-2">
              <Input name="name" placeholder="Name" required />
              <Input name="email" type="email" placeholder="email@example.com" required />
              <select name="role" className="h-9 rounded-md border bg-background px-3 text-sm">
                <option value="BIDDER">Bidder</option><option value="DEVELOPER">Developer</option><option value="DESIGNER">Designer</option><option value="MANAGER">Manager</option><option value="HYBRID">Hybrid</option>
              </select>
              <Input name="primarySkills" placeholder="React, Sales" required />
              <Input name="hourlyRate" type="number" step="0.01" placeholder="Hourly rate" />
              <Input name="joinedAt" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
              <Textarea name="notes" placeholder="Notes" className="md:col-span-2" />
              <Button className="md:col-span-2"><Plus className="h-4 w-4" /> Add member</Button>
            </form>
            <div className="grid gap-2 text-sm">
              {members.map((member) => (
                <div key={member.id} className="flex items-center justify-between gap-2 rounded-md border p-2">
                  <span>{member.name} {!member.isActive ? <span className="text-muted-foreground">(inactive)</span> : null}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{formatMoney(member.hourlyRate)}</span>
                    <form action={deleteTeamMemberAction}>
                      <input type="hidden" name="id" value={member.id} />
                      <Button type="submit" variant="ghost" size="icon" title="Delete member and their proposal history"><Trash2 className="h-4 w-4" /></Button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Platforms</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <form action={createPlatformAction} className="grid gap-2 md:grid-cols-2">
              <Input name="name" placeholder="Platform name" required defaultValue="Freelancer.com" />
              <Input name="baseUrl" placeholder="https://..." />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="usesConnects" /> Uses connects</label>
              <Input name="connectCostUsd" type="number" step="0.01" placeholder="Connect cost" />
              <Button className="md:col-span-2"><Plus className="h-4 w-4" /> Save platform</Button>
            </form>
            <div className="grid gap-2 text-sm">
              {platforms.map((platform) => (
                <div key={platform.id} className="flex items-center justify-between gap-2 rounded-md border p-2">
                  <span>{platform.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{platform.usesConnects ? "connects" : "no connects"}</span>
                    <form action={deletePlatformAction}>
                      <input type="hidden" name="id" value={platform.id} />
                      <Button type="submit" variant="ghost" size="icon" title="Delete platform and linked history"><Trash2 className="h-4 w-4" /></Button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Cover Letter Templates</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <form action={createTemplateAction} className="grid gap-2">
              <Input name="name" placeholder="Template name" required />
              <select name="teamMemberId" className="h-9 rounded-md border bg-background px-3 text-sm">
                <option value="">Shared</option>
                {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
              </select>
              <Textarea name="body" placeholder="Template body" required />
              <Button><Plus className="h-4 w-4" /> Add template</Button>
            </form>
            <div className="grid gap-2 text-sm">
              {templates.map((template) => (
                <div key={template.id} className="flex items-center justify-between gap-2 rounded-md border p-2">
                  <span>{template.name} {template.isArchived ? <span className="text-muted-foreground">(archived)</span> : null}</span>
                  <form action={deleteTemplateAction}>
                    <input type="hidden" name="id" value={template.id} />
                    <Button type="submit" variant="ghost" size="icon" title="Delete or archive template"><Trash2 className="h-4 w-4" /></Button>
                  </form>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>CSV and Backup</CardTitle></CardHeader>
          <CardContent className="grid gap-4">
            <CsvImporter />
            <form action={backupDatabaseAction}>
              <Button type="submit" variant="outline"><DatabaseBackup className="h-4 w-4" /> Backup SQLite file</Button>
            </form>
            <div className="rounded-md border p-3 text-sm text-muted-foreground">
              Budget bands use default thresholds: under $1k, $1k-$5k, $5k-$10k, $10k+. Stale threshold is 30 days.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
