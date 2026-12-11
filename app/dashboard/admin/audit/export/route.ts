import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getCurrentSession } from '@/lib/auth/session';
import { auditLogsToCsv, listAuditLogs } from '@/lib/audit';

export async function GET(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session || session.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const q = searchParams.get('q')?.trim() || undefined;
  const action = searchParams.get('action') || undefined;
  const entityType = searchParams.get('entityType') || undefined;

  const rows = await listAuditLogs({
    q,
    action,
    entityType,
    page: 1,
    pageSize: 5000,
  });

  const csv = auditLogsToCsv(rows);
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="auditoria-casafarma-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
