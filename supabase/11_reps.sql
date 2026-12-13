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
