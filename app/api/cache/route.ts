/**
 * Cache management API Route (for development/testing)
 *
 * DELETE /api/cache?extensionId=xxx - Clear cache for an extension
 */

import { NextRequest, NextResponse } from "next/server";
import { deleteCachedAnalysis } from "@/lib/cache";
import { parseExtensionInput } from "@/lib/extensionId";

export async function DELETE(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const extensionInput = searchParams.get("extensionId");

  if (!extensionInput) {
    return NextResponse.json(
      { success: false, error: "Missing extensionId parameter" },
      { status: 400 }
    );
  }

  const parseResult = parseExtensionInput(extensionInput);
  if (!parseResult.success) {
    return NextResponse.json(
      { success: false, error: parseResult.error },
      { status: 400 }
    );
  }

  await deleteCachedAnalysis(parseResult.extensionId);

  return NextResponse.json({
    success: true,
    message: `Cache cleared for extension ${parseResult.extensionId}`,
  });
}

