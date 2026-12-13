-- ============================================================
-- تحديث قاعدة البيانات الكامل لآخر إصدار (يجمع 3 و4 و5 و6 و7 و10 و11)
-- لقاعدة فيها 1_schema.sql و2_branches.sql فقط، أو أي إصدار بعدها.
-- امسح التبويب كامل، الصق هذا الملف كامل، واضغط Run. آمن لو تكرر.
-- ============================================================

create or replace function public.is_supervisor() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.docs
    where collection = 'roles' and id = auth.uid()::text
      and coalesce((data->>'approved')::boolean, false) and data->>'role' = 'supervisor'
  );
$$;
grant execute on function public.is_supervisor() to authenticated;

-- هل الفرع مربوط بالمستخدم الحالي؟

create or replace function public.open_branches() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (data->>'openBranches')::boolean from public.docs
                   where collection = 'settings' and id = 'access'), true);
$$;
grant execute on function public.open_branches() to authenticated;

create or replace function public.my_branch(bid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.open_branches() or exists (
    select 1 from public.docs
    where collection = 'branches' and id = bid and data->>'merchUid' = auth.uid()::text
  );
$$;
grant execute on function public.my_branch(text) to authenticated;

create or replace function public.my_trip(stops jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from jsonb_array_elements(coalesce(stops, '[]'::jsonb)) s
    where public.my_branch(s->>'branchId')
  );
$$;
grant execute on function public.my_trip(jsonb) to authenticated;

-- ---------- القراءة ----------

drop policy if exists docs_select on public.docs;
create policy docs_select on public.docs for select to authenticated using (
  (collection <> 'empnotes' or public.is_admin())
  and (
    public.is_supervisor()
    or collection = 'settings'
    or (collection in ('profiles', 'roles') and (id = auth.uid()::text or public.is_approved()))
    or (public.is_approved() and (
         collection in ('regions', 'trucks', 'pricewatch')
      or (collection = 'branches' and (data->>'merchUid' = auth.uid()::text or public.open_branches()))
      or (collection in ('reports', 'followups', 'reviews') and data->>'uid' = auth.uid()::text)
      or (collection = 'notifs' and data->>'to' = auth.uid()::text)
      or (collection = 'pos' and (data->>'createdBy' = auth.uid()::text or public.my_branch(data->>'branchId')))
      or (collection = 'trips' and (public.my_trip(data->'stops') or data->>'driverUid' = auth.uid()::text))
    ))
  )
);

drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated with check (
  public.is_admin()
  or (collection = 'profiles' and id = auth.uid()::text)
  or (public.is_approved() and collection = 'reports' and data->>'uid' = auth.uid()::text)
  or (public.is_supervisor() and collection in ('followups', 'pos', 'trips', 'reviews', 'notifs'))
  or (public.is_approved() and collection = 'pos' and public.my_branch(data->>'branchId')
      and coalesce(data->>'status', 'pending') in ('pending', 'delivered', 'partial'))
  or (public.is_approved() and collection = 'pricewatch' and data->>'uid' = auth.uid()::text
      and public.my_branch(data->>'branchId'))
);

-- ---------- التعديل ----------
-- ملاحظة: upsert على براند مقفول يحتاج صلاحية تعديل، فيُرفض للمندوب = القفل.

drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated using (
  public.is_admin()
  or (collection = 'profiles' and id = auth.uid()::text)
  or (public.is_approved() and collection = 'reports' and data->>'uid' = auth.uid()::text)
  or (public.is_supervisor() and collection in ('reports', 'followups', 'pos', 'trips', 'reviews', 'notifs'))
  or (public.is_approved() and collection = 'pos' and public.my_branch(data->>'branchId'))
  or (public.is_approved() and collection = 'trips' and (public.my_trip(data->'stops') or data->>'driverUid' = auth.uid()::text))
  or (public.is_approved() and collection = 'notifs' and data->>'to' = auth.uid()::text)
) with check (
  public.is_admin()
  or (collection = 'profiles' and id = auth.uid()::text)
  or (public.is_approved() and collection = 'reports' and data->>'uid' = auth.uid()::text)
  or (public.is_supervisor() and collection in ('reports', 'followups', 'pos', 'trips', 'reviews', 'notifs'))
  or (public.is_approved() and collection = 'pos' and public.my_branch(data->>'branchId')
      and coalesce(data->>'status', 'pending') in ('pending', 'delivered', 'partial'))
  or (public.is_approved() and collection = 'trips' and (public.my_trip(data->'stops') or data->>'driverUid' = auth.uid()::text))
  or (public.is_approved() and collection = 'notifs' and data->>'to' = auth.uid()::text)
);

drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated using (
  public.is_admin()
  or (public.is_approved() and collection = 'reports' and data->>'uid' = auth.uid()::text)
  or (public.is_supervisor() and collection in ('followups', 'pos', 'trips', 'reviews', 'notifs'))
  or (public.is_approved() and collection = 'pos' and public.my_branch(data->>'branchId')
      and coalesce(data->>'status', 'pending') in ('pending', 'returned'))
);

create index if not exists docs_pricewatch_date_idx on public.docs ((data->>'date')) where collection = 'pricewatch';
create index if not exists docs_notifs_to_idx on public.docs ((data->>'to')) where collection = 'notifs';
create index if not exists docs_notifs_date_idx on public.docs ((data->>'date')) where collection = 'notifs';
create index if not exists docs_branches_merch_idx on public.docs ((data->>'merchUid')) where collection = 'branches';
create index if not exists docs_reviews_date_idx on public.docs ((data->>'date')) where collection = 'reviews';

-- ===== 10_admins.sql =====
-- v28: المدير يعيّن موظف «مدير نظام» أو يشيل الصلاحية من صفحة «الفريق والحسابات».
-- مدير النظام = صف في public.admins (نفس صلاحيات المدير بالكامل). آمن لإعادة التشغيل.

-- قائمة مدراء النظام (للمدراء فقط، غيرهم تطلع لهم فاضية)
create or replace function public.list_admins() returns setof uuid
language sql stable security definer set search_path = public as $$
  select user_id from public.admins where public.is_admin();
$$;

-- تعيين أو إلغاء: المدير فقط. ما يقدر يشيل نفسه ولا آخر مدير.
create or replace function public.set_admin(target uuid, make boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if not exists (select 1 from auth.users where id = target) then raise exception 'no_user' using errcode = 'P0002'; end if;
  if make then
    insert into public.admins(user_id) values (target) on conflict do nothing;
  else
    if target = auth.uid() then raise exception 'self' using errcode = '22023'; end if;
    if (select count(*) from public.admins where user_id <> target) < 1 then raise exception 'last_admin' using errcode = '22023'; end if;
    delete from public.admins where user_id = target;
  end if;
end $$;

revoke all on function public.list_admins() from public, anon;
revoke all on function public.set_admin(uuid, boolean) from public, anon;
grant execute on function public.list_admins() to authenticated;
grant execute on function public.set_admin(uuid, boolean) to authenticated;

-- تحقق: select * from public.admins;

-- ============================================================
-- الإصدار 30: دور «مندوب» (roles.role = 'rep')
-- شغّله مرة وحدة من: SQL Editor ← New query ← Run (آمن لو تكرر). يحتاج upgrade_all.sql (أو 3 إلى 7) قبله.
--
-- المندوب يشوف:
--   - طلبات الشراء اللي يرفعها المنسقين المرتبطين فيه (roles.coordUids)، حتى لو الفروع مقفلة.
--   - كل التقارير والمتابعات (عشان صفحة «مشاكل الفروع» فيها مشاكل كل المنسقين).
--   - كل الفروع (أسماء الفروع في الطلبات والمشاكل).
-- ويحدّث حالة متابعة المشاكل (followups) مثل المدير.
-- ============================================================

create or replace function public.is_rep() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.docs
    where collection = 'roles' and id = auth.uid()::text
      and coalesce((data->>'approved')::boolean, false) and data->>'role' = 'rep'
  );
$$;
grant execute on function public.is_rep() to authenticated;

-- هل المنسق coord مرتبط بالمندوب الحالي؟
create or replace function public.rep_of(coord text) returns boolean
language sql stable security definer set search_path = public as $$
  select coord is not null and exists (
    select 1 from public.docs
    where collection = 'roles' and id = auth.uid()::text
      and coalesce((data->>'approved')::boolean, false) and data->>'role' = 'rep'
      and jsonb_typeof(data->'coordUids') = 'array' and (data->'coordUids') ? coord
  );
$$;
grant execute on function public.rep_of(text) to authenticated;

drop policy if exists docs_select on public.docs;
create policy docs_select on public.docs for select to authenticated using (
  (collection <> 'empnotes' or public.is_admin())
  and (
    public.is_supervisor()
    or collection = 'settings'
    or (collection in ('profiles', 'roles') and (id = auth.uid()::text or public.is_approved()))
    or (public.is_rep() and (
         collection in ('reports', 'followups', 'branches')
      or (collection = 'pos' and public.rep_of(data->>'createdBy'))
    ))
    or (public.is_approved() and (
         collection in ('regions', 'trucks', 'pricewatch')
      or (collection = 'branches' and (data->>'merchUid' = auth.uid()::text or public.open_branches()))
      or (collection in ('reports', 'followups', 'reviews') and data->>'uid' = auth.uid()::text)
      or (collection = 'notifs' and data->>'to' = auth.uid()::text)
      or (collection = 'pos' and (data->>'createdBy' = auth.uid()::text or public.my_branch(data->>'branchId')))
      or (collection = 'trips' and (public.my_trip(data->'stops') or data->>'driverUid' = auth.uid()::text))
    ))
  )
);

-- الإصدار 30.1: المندوب يحدّث حالة متابعة المشاكل (مفتوحة / قيد المعالجة / مغلقة) مع ملاحظة، مثل المدير.
-- سياسات إضافية (تنضم بـ OR للسياسات الموجودة)، والمندوب يكتب باسمه فقط (data.by).
drop policy if exists docs_rep_fu_insert on public.docs;
create policy docs_rep_fu_insert on public.docs for insert to authenticated with check (
  public.is_rep() and collection = 'followups' and data->>'by' = auth.uid()::text
);
drop policy if exists docs_rep_fu_update on public.docs;
create policy docs_rep_fu_update on public.docs for update to authenticated
  using (public.is_rep() and collection = 'followups')
  with check (public.is_rep() and collection = 'followups' and data->>'by' = auth.uid()::text);

-- تحقق (من حساب المندوب في التطبيق، أو هنا يطلع false لأنك مو مسجّل كمندوب):
-- select public.is_rep();
