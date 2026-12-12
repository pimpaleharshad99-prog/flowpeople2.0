import 'dotenv/config';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;

if (!url || !anonKey || (!serviceKey && (!adminEmail || !adminPassword))) {
  console.error('Missing required env vars for test-vault-suite');
  process.exit(1);
}

const anon = createClient(url, anonKey, { auth: { persistSession: false } });
const admin = createClient(url, anonKey, { auth: { persistSession: false } });
const serviceAdmin = serviceKey
  ? createClient(url, serviceKey, { auth: { persistSession: false } })
  : null;

const results = [];
const record = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}${detail ? ` (${detail})` : ''}`);
};

let createdCategoryId = null;
let createdPublicResId = null;
let createdDraftResId = null;
let createdPathId = null;
let createdLessonId = null;
let tempAdminUserId = null;

try {
  // 1. Anon reads public categories
  const { data: cats, error: catsErr } = await anon.from('vault_categories').select('*');
  assert.equal(catsErr, null);
  assert.ok(cats.length >= 7, `Expected >= 7 seeded categories, got ${cats.length}`);
  record('Anon reads seeded vault_categories', true, `${cats.length} rows`);

  // 2. Anon cannot read vault_profiles
  const { data: profiles } = await anon.from('vault_profiles').select('*');
  assert.equal(profiles?.length ?? 0, 0);
  record('Anon blocked from vault_profiles', true);

  // 3. Anon cannot insert into vault_resources or vault_categories
  const { error: anonInsertResErr } = await anon.from('vault_resources').insert({
    title: 'Hack',
    slug: 'hack-' + Date.now(),
    status: 'published',
    visibility: 'public',
  });
  assert.ok(anonInsertResErr, 'Anon insert into vault_resources must fail');
  record('Anon blocked from inserting vault_resources', true);

  const { error: anonInsertCatErr } = await anon
    .from('vault_categories')
    .insert({ name: 'HackCat', slug: 'hack-cat-' + Date.now() });
  assert.ok(anonInsertCatErr, 'Anon insert into vault_categories must fail');
  record('Anon blocked from inserting vault_categories', true);

  // 4. Sign in as Vault Admin (fallback to temporary service-provisioned admin if personal password changed)
  let authData = null;
  if (adminEmail && adminPassword) {
    const attempt = await admin.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    });
    if (!attempt.error && attempt.data?.user?.id) {
      authData = attempt.data;
    }
  }

  if (!authData?.user?.id && serviceAdmin) {
    const tempEmail = `vault-test-${Date.now()}@fluxora.local`;
    const tempPass = `Vt!${Date.now()}Aa9`;
    const { data: created, error: createErr } = await serviceAdmin.auth.admin.createUser({
      email: tempEmail,
      password: tempPass,
      email_confirm: true,
    });
    assert.equal(createErr, null);
    tempAdminUserId = created.user.id;
    const { error: profInsertErr } = await serviceAdmin.from('vault_profiles').insert({
      id: tempAdminUserId,
      full_name: 'Temp Test Admin',
      email: tempEmail,
      role: 'admin',
      is_active: true,
    });
    assert.equal(profInsertErr, null);
    const attempt = await admin.auth.signInWithPassword({ email: tempEmail, password: tempPass });
    assert.equal(attempt.error, null);
    authData = attempt.data;
  }

  assert.ok(authData?.user?.id, 'Vault Admin sign-in failed');
  record('Vault Admin login via Supabase Auth', true);

  // 5. Admin profile active check
  const { data: myProfile, error: profErr } = await admin
    .from('vault_profiles')
    .select('*')
    .eq('id', authData.user.id)
    .single();
  assert.equal(profErr, null);
  assert.equal(myProfile.is_active, true);
  record('Vault Admin profile verified', true, myProfile.role);

  // 6. Admin CRUD: Category
  const slugSuffix = Date.now();
  const { data: newCat, error: newCatErr } = await admin
    .from('vault_categories')
    .insert({ name: `Test Cat ${slugSuffix}`, slug: `test-cat-${slugSuffix}`, sort_order: 99 })
    .select()
    .single();
  assert.equal(newCatErr, null);
  createdCategoryId = newCat.id;
  record('Admin creates category', true);

  // 7. Admin creates published public resource & draft private resource
  const pubSlug = `test-pub-${slugSuffix}`;
  const draftSlug = `test-draft-${slugSuffix}`;

  const { data: pubRes, error: pubErr } = await admin
    .from('vault_resources')
    .insert({
      title: 'Test Public Guide',
      slug: pubSlug,
      description: 'Automated test resource',
      category_id: createdCategoryId,
      resource_type: 'pdf_guide',
      source_type: 'external_drive',
      source_url: 'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjK',
      preview_url: 'https://drive.google.com/file/d/1AbCdEfGhIjK/preview',
      status: 'published',
      visibility: 'public',
      is_featured: true,
    })
    .select()
    .single();
  assert.equal(pubErr, null);
  createdPublicResId = pubRes.id;

  const { data: draftRes, error: draftErr } = await admin
    .from('vault_resources')
    .insert({
      title: 'Test Draft Private',
      slug: draftSlug,
      status: 'draft',
      visibility: 'private',
    })
    .select()
    .single();
  assert.equal(draftErr, null);
  createdDraftResId = draftRes.id;
  record('Admin creates public and draft/private resources', true);

  // 8. Anon visibility check: sees public, blocked from draft/private
  const { data: anonPub } = await anon
    .from('vault_resources')
    .select('*')
    .eq('slug', pubSlug);
  assert.equal(anonPub?.length, 1);

  const { data: anonDraft } = await anon
    .from('vault_resources')
    .select('*')
    .eq('slug', draftSlug);
  assert.equal(anonDraft?.length ?? 0, 0);
  record('RLS enforces public vs draft/private visibility', true);

  // 9. Anon cannot update or delete admin-created resource
  const { data: anonDel } = await anon
    .from('vault_resources')
    .delete()
    .eq('id', createdPublicResId)
    .select();
  assert.equal(anonDel?.length ?? 0, 0);
  record('Anon blocked from deleting vault_resources', true);

  // 10. Public event tracking RPC
  const { error: rpcErr } = await anon.rpc('track_vault_event', {
    p_event_type: 'view',
    p_resource_id: createdPublicResId,
    p_lesson_id: null,
  });
  assert.equal(rpcErr, null);
  const { data: updatedPub } = await admin
    .from('vault_resources')
    .select('views_count')
    .eq('id', createdPublicResId)
    .single();
  assert.equal(updatedPub.views_count, 1);
  record('track_vault_event increments views_count safely', true);

  // 11. Admin creates Learning Path & Lesson
  const { data: path, error: pathErr } = await admin
    .from('vault_learning_paths')
    .insert({
      title: 'Test Path',
      slug: `test-path-${slugSuffix}`,
      difficulty: 'Beginner',
      status: 'published',
    })
    .select()
    .single();
  assert.equal(pathErr, null);
  createdPathId = path.id;

  const { data: lesson, error: lessonErr } = await admin
    .from('vault_lessons')
    .insert({
      title: 'Test Lesson',
      slug: `test-lesson-${slugSuffix}`,
      learning_path_id: createdPathId,
      pdf_resource_id: createdPublicResId,
      lesson_type: 'article',
      difficulty: 'Beginner',
      estimated_minutes: 5,
      status: 'published',
      content: 'Step 1: Verify.',
    })
    .select()
    .single();
  assert.equal(lessonErr, null);
  createdLessonId = lesson.id;
  record('Admin creates learning path and lesson', true);
} finally {
  // Cleanup test records
  if (createdLessonId) await admin.from('vault_lessons').delete().eq('id', createdLessonId);
  if (createdPathId) await admin.from('vault_learning_paths').delete().eq('id', createdPathId);
  if (createdPublicResId) await admin.from('vault_resources').delete().eq('id', createdPublicResId);
  if (createdDraftResId) await admin.from('vault_resources').delete().eq('id', createdDraftResId);
  if (createdCategoryId) await admin.from('vault_categories').delete().eq('id', createdCategoryId);
  if (tempAdminUserId && serviceAdmin) {
    await serviceAdmin.from('vault_profiles').delete().eq('id', tempAdminUserId);
    await serviceAdmin.auth.admin.deleteUser(tempAdminUserId);
  }
}

const failed = results.filter((r) => !r.ok);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) process.exit(1);
