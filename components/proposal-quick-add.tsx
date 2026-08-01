"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import * as Dialog from "@radix-ui/react-dialog";
import { Plus, X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { createQuickProposalAction } from "@/app/proposals/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { proposalQuickAddSchema } from "@/lib/validation";

const formSchema = proposalQuickAddSchema.extend({
  sentAt: z.string().min(1)
});

type QuickAddForm = z.input<typeof formSchema>;

export function ProposalQuickAdd() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const form = useForm<QuickAddForm>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      jobUrl: "",
      title: "",
      category: "Web Apps",
      skills: "Next.js, React",
      budgetType: "FIXED",
      experienceLevel: "INTERMEDIATE",
      memberEmail: "",
      bidType: "FIXED",
      sentAt: new Date().toISOString().slice(0, 16)
    }
  });

  useEffect(() => {
    function handler() {
      setOpen(true);
    }
    window.addEventListener("open-quick-add", handler);
    return () => window.removeEventListener("open-quick-add", handler);
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button data-quick-add size="sm">
          <Plus className="h-4 w-4" />
          Quick add
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[88vh] w-[min(92vw,720px)] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-lg border bg-card p-4 shadow-xl">
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="font-semibold">Quick Add Proposal</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon"><X className="h-4 w-4" /></Button>
            </Dialog.Close>
          </div>
          <form
            action={(formData) => {
              startTransition(async () => {
                await createQuickProposalAction(formData);
              });
            }}
            className="grid gap-3 md:grid-cols-2"
          >
            <Field label="Job URL" error={form.formState.errors.jobUrl?.message}>
              <Input {...form.register("jobUrl")} name="jobUrl" placeholder="https://..." />
            </Field>
            <Field label="Member email" error={form.formState.errors.memberEmail?.message}>
              <Input {...form.register("memberEmail")} name="memberEmail" placeholder="maya@example.com" />
            </Field>
            <Field label="Title" error={form.formState.errors.title?.message}>
              <Input {...form.register("title")} name="title" />
            </Field>
            <Field label="Category">
              <Input {...form.register("category")} name="category" />
            </Field>
            <Field label="Skills">
              <Input {...form.register("skills")} name="skills" />
            </Field>
            <Field label="Experience">
              <select {...form.register("experienceLevel")} name="experienceLevel" className="h-9 rounded-md border bg-background px-3 text-sm">
                <option value="ENTRY">Entry</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="EXPERT">Expert</option>
              </select>
            </Field>
            <Field label="Budget type">
              <select {...form.register("budgetType")} name="budgetType" className="h-9 rounded-md border bg-background px-3 text-sm">
                <option value="FIXED">Fixed</option>
                <option value="HOURLY">Hourly</option>
                <option value="UNKNOWN">Unknown</option>
              </select>
            </Field>
            <Field label="Bid type">
              <select {...form.register("bidType")} name="bidType" className="h-9 rounded-md border bg-background px-3 text-sm">
                <option value="FIXED">Fixed</option>
                <option value="HOURLY">Hourly</option>
              </select>
            </Field>
            <Field label="Budget min">
              <Input {...form.register("budgetMin")} name="budgetMin" type="number" step="0.01" />
            </Field>
            <Field label="Budget max">
              <Input {...form.register("budgetMax")} name="budgetMax" type="number" step="0.01" />
            </Field>
            <Field label="Bid amount" error={form.formState.errors.bidAmount?.message}>
              <Input {...form.register("bidAmount")} name="bidAmount" type="number" step="0.01" />
            </Field>
            <Field label="Connects spent">
              <Input {...form.register("connectsSpent")} name="connectsSpent" type="number" />
            </Field>
            <Field label="Sent at">
              <Input {...form.register("sentAt")} name="sentAt" type="datetime-local" />
            </Field>
            <div className="md:col-span-2">
              <Field label="Cover letter">
                <Textarea {...form.register("coverLetterText")} name="coverLetterText" />
              </Field>
            </div>
            <div className="flex justify-end gap-2 md:col-span-2">
              <Dialog.Close asChild><Button type="button" variant="outline">Cancel</Button></Dialog.Close>
              <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Create proposal"}</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </label>
  );
}
