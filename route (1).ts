import { NextResponse } from "next/server";
import { loadState } from "@/lib/store";
import { adminView, clientView, currentUser, publicView } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const scope = new URL(req.url).searchParams.get("scope") || "public";
  const state = await loadState();
  if (scope === "public") return NextResponse.json(publicView(state));
  const { user } = await currentUser(state);
  if (!user) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  if (scope === "admin") {
    if (user.role !== "admin" && user.role !== "subadmin") return NextResponse.json({ error: "Admin access only." }, { status: 403 });
    return NextResponse.json({ ...adminView(state), public: publicView(state), me: { id: user.id, name: user.name, email: user.email, role: user.role, permissions: user.permissions } });
  }
  return NextResponse.json({ ...clientView(state, user), public: publicView(state) });
}
