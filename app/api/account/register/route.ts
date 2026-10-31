import { accountHandler } from "@/lib/user-auth";
export const dynamic = "force-dynamic";
export const POST = (request: Request) => accountHandler(request, "register");
