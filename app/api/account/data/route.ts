import { accountHandler } from "@/lib/user-auth";
export const dynamic = "force-dynamic";
export const PUT = (request: Request) => accountHandler(request, "data");
