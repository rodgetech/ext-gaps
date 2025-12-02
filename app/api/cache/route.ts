/**
 * Cache management API Route (for development/testing)
 *
 * DELETE /api/cache?extensionId=xxx - Clear cache for an extension
 * DELETE /api/cache?all=true - Clear all cached analyses
 */

import { NextRequest, NextResponse } from "next/server";
import { deleteCachedAnalysis, deleteAllCachedAnalyses } from "@/lib/cache";
import { parseExtensionInput } from "@/lib/extensionId";

export async function DELETE(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const extensionInput = searchParams.get("extensionId");
  const clearAll = searchParams.get("all");

  // Clear all cache
  if (clearAll === "true") {
    const count = await deleteAllCachedAnalyses();
    return NextResponse.json({
      success: true,
      message: `Cleared ${count} cached analyses`,
    });
  }

  // Clear specific extension cache
  if (!extensionInput) {
    return NextResponse.json(
      { success: false, error: "Missing extensionId parameter. Use ?extensionId=xxx or ?all=true" },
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

