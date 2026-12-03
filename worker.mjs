function json(body, status = 200) {
  return Response.json(body, {status, headers: {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

export async function workspace(request, db) {
  const owner = request.headers.get('oai-authenticated-user-id');
  if (!owner) return json({error:'Sign in to open your account.'},401);
  if (request.method === 'GET') {
    await db.prepare('INSERT INTO workspaces(owner) VALUES (?) ON CONFLICT(owner) DO NOTHING').bind(owner).run();
    const row = await db.prepare('SELECT records,revision FROM workspaces WHERE owner=?').bind(owner).first();
    return json({records:JSON.parse(row.records),revision:row.revision,email:request.headers.get('oai-authenticated-user-email')});
  }
  if (request.method !== 'PUT') return json({error:'Unsupported method.'},405);
  if (request.headers.get('origin') !== new URL(request.url).origin) return json({error:'Origin mismatch.'},403);
  const body = await request.text();
  if (new TextEncoder().encode(body).length > 1500000) return json({error:'Workspace exceeds the 1.5 MB cloud limit. Export a copy before reducing it.'},413);
  let data;
  try { data=JSON.parse(body); } catch { return json({error:'Invalid JSON.'},400); }
  const strings=['id','vendor','date','type','category','status'];
  if (!data || !Number.isSafeInteger(data.revision) || !Array.isArray(data.records) || !data.records.every(r => r && strings.every(k=>typeof r[k]==='string') && Number.isFinite(r.amount) && ['flow','notes','createdAt','dueDate'].every(k=>r[k]==null || typeof r[k]==='string'))) return json({error:'Invalid record format.'},422);
  const result = await db.prepare('UPDATE workspaces SET records=?,revision=revision+1 WHERE owner=? AND revision=?').bind(JSON.stringify(data.records),owner,data.revision).run();
  return result.meta.changes ? json({revision:data.revision+1}) : json({error:'Another session changed this workspace. Export your edits, then reload.'},409);
}
