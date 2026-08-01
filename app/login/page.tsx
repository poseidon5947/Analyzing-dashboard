import { LockKeyhole } from "lucide-react";
import { loginAction } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-sm items-center">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LockKeyhole className="h-4 w-4" />
            Sign in
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form action={loginAction} className="grid gap-3">
            <Input name="password" type="password" placeholder="APP_PASSWORD" autoFocus />
            {params.error ? <p className="text-sm text-destructive">Password did not match.</p> : null}
            <Button type="submit">Continue</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
