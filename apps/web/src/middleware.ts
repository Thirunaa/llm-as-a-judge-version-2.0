import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

// Use only the Edge-safe config here — no Prisma, no bcrypt
export default NextAuth(authConfig).auth;

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.png$).*)"],
};
