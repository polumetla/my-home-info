import { NextResponse, type NextRequest } from "next/server";
import { getResidentAccess } from "@/lib/resident-access.server";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const access = await getResidentAccess();
  if (!access) return NextResponse.json({ error: "Resident access required." }, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const { data: document, error: documentError } = await access.admin
    .from("resident_documents")
    .select("object_path")
    .eq("id", id)
    .maybeSingle();
  if (documentError) throw documentError;
  if (!document) return NextResponse.json({ error: "Document not found." }, { status: 404 });

  const { data, error } = await access.admin.storage
    .from("resident-documents")
    .createSignedUrl(document.object_path, 60);
  if (error) throw error;
  return NextResponse.redirect(data.signedUrl, {
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
