"use client";

import { Upload } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type ImportPreviewRow = {
  row: number;
  action: "create" | "update" | "reject";
  errors: string[];
};

type ImportResponse = {
  ok: boolean;
  preview: ImportPreviewRow[];
  committed?: boolean;
};

export function CsvImporter() {
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<ImportPreviewRow[]>([]);
  const [pending, startTransition] = useTransition();

  async function run(confirm: boolean) {
    const response = await fetch("/api/import", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ csv, confirm })
    });
    const json = await response.json() as ImportResponse;
    setPreview(json.preview);
  }

  return (
    <div id="import" className="grid gap-3">
      <Textarea value={csv} onChange={(event) => setCsv(event.target.value)} placeholder="Paste CSV content here" />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={pending || !csv} onClick={() => startTransition(() => void run(false))}>
          <Upload className="h-4 w-4" />
          Dry run
        </Button>
        <Button type="button" disabled={pending || preview.some((row) => row.action === "reject") || preview.length === 0} onClick={() => startTransition(() => void run(true))}>Confirm import</Button>
      </div>
      {preview.length > 0 ? (
        <div className="max-h-72 overflow-auto rounded-md border">
          {preview.map((row) => (
            <div key={row.row} className="flex items-center justify-between gap-3 border-b px-3 py-2 text-sm last:border-b-0">
              <span>Row {row.row}</span>
              <span>{row.action}</span>
              <span className="text-destructive">{row.errors.join(", ")}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
