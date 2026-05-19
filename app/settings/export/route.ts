import { NextResponse } from 'next/server';

import { findProfileDataExport } from '@/lib/auth/data-export-repository';
import { requireCurrentProfile } from '@/lib/auth/profile-runtime';

/**
 * Streams the current user's Patriviz data as a JSON attachment.
 *
 * @returns JSON export response for the authenticated profile.
 */
export async function GET(): Promise<NextResponse> {
  const currentProfile = await requireCurrentProfile();
  const exportData = await findProfileDataExport({
    profileId: currentProfile.profile.id,
    userId: currentProfile.userId,
  });

  if (!exportData) {
    return NextResponse.json(
      { message: 'Données introuvables.' },
      { status: 404 },
    );
  }

  const exportedAt = new Date();
  const filename = `patriviz-export-${exportedAt.toISOString().slice(0, 10)}.json`;

  return new NextResponse(JSON.stringify(exportData, null, 2), {
    headers: {
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}
