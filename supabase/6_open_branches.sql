-- ============================================================
-- الإصدار 20: وضع الإطلاق، كل الفروع مفتوحة لكل المنسقين
-- شغّله مرة وحدة من: SQL Editor ← New query ← Run (آمن لو تكرر). يحتاج upgrade_v16.sql (أو 3 و4 و5) قبله.
--
-- المفتاح: settings/access.openBranches (المدير يغيّره من الإعدادات في التطبيق).
-- مفتوح (أو ما انحفظ للحين): كل منسق يشوف كل الفروع، ويسجل طلب شراء أو تحدي أسعار في أي فرع.
-- مقفل: كل منسق على فروعه المربوطة فيه فقط (مثل الإصدار 14).
-- ============================================================

create or replace function public.open_branches() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (data->>'openBranches')::boolean from public.docs
                   where collection = 'settings' and id = 'access'), true);
$$;
grant execute on function public.open_branches() to authenticated;

-- my_branch تستخدمها سياسات طلبات الشراء والرحلات والتحدي: في الوضع المفتوح كل فرع يعتبر فرعه
create or replace function public.my_branch(bid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.open_branches() or exists (
    select 1 from public.docs
    where collection = 'branches' and id = bid and data->>'merchUid' = auth.uid()::text
  );
$$;
grant execute on function public.my_branch(text) to authenticated;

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
      or (collection = 'trips' and public.my_trip(data->'stops'))
    ))
  )
);
