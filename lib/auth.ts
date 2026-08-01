import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const SESSION_COOKIE = process.env.SESSION_COOKIE_NAME ?? "freelancer_session";

export async function isAuthenticated() {
  const password = process.env.APP_PASSWORD;
  if (!password) return true;
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value === "ok";
}

export async function requireAuth() {
  if (!(await isAuthenticated())) {
    redirect("/login");
  }
}
