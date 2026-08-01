"use client";

import { Dialog, DialogContent, DialogTitle } from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const shortcuts = [
  ["/", "Focus search"],
  ["n", "Quick add proposal"],
  ["g d", "Dashboard"],
  ["g p", "Proposals"],
  ["g c", "Clients"],
  ["?", "Shortcut sheet"]
] as const;

export function KeyboardShortcuts() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const gPressed = useRef(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
      if (event.key === "/") {
        event.preventDefault();
        document.querySelector<HTMLInputElement>("[data-global-search]")?.focus();
      }
      if (event.key === "n") {
        event.preventDefault();
        document.querySelector<HTMLButtonElement>("[data-quick-add]")?.click();
      }
      if (event.key === "?") {
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === "g") {
        gPressed.current = true;
        window.setTimeout(() => {
          gPressed.current = false;
        }, 900);
        return;
      }
      if (gPressed.current && event.key === "d") router.push("/");
      if (gPressed.current && event.key === "p") router.push("/proposals");
      if (gPressed.current && event.key === "c") router.push("/clients");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className={cn("fixed left-1/2 top-1/2 z-50 w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-lg border bg-card p-4 shadow-xl")}>
        <DialogTitle className="mb-3 text-sm font-semibold">Keyboard Shortcuts</DialogTitle>
        <div className="grid gap-2">
          {shortcuts.map(([keys, label]) => (
            <div key={keys} className="flex items-center justify-between gap-4 text-sm">
              <span className="text-muted-foreground">{label}</span>
              <kbd className="rounded-sm border bg-muted px-2 py-1 font-mono text-xs">{keys}</kbd>
            </div>
          ))}
        </div>
        <Button className="mt-4 w-full" variant="outline" onClick={() => setOpen(false)}>Close</Button>
      </DialogContent>
    </Dialog>
  );
}
