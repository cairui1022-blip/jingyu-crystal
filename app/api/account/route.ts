import { accountHandler } from "@/lib/user-auth";
export const dynamic = "force-dynamic";
export const GET = (request: Request) => accountHandler(request, "get");
