"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "@/lib/auth";

export async function loginAction(formData: FormData) {
  const password = process.env.APP_PASSWORD;
  if (!password || formData.get("password") === password) {
    const store = await cookies();
    store.set(SESSION_COOKIE, "ok", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
      path: "/"
    });
    redirect("/");
  }
  redirect("/login?error=1");
}
