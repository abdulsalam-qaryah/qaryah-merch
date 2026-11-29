-- ============================================================
-- الإصدار 15/16: ملاحظات المدير عن الموظفين (empnotes)
-- شغّله مرة وحدة من: SQL Editor ← New query ← Run (آمن لو تكرر). يحتاج 4_privacy_challenge.sql قبله.
--
-- empnotes: يقراها ويكتبها المدير فقط. المشرف والمندوب ما يشوفونها.
-- (الكتابة أصلاً للمدير فقط من 1_schema.sql؛ هذا الملف يقفل القراءة.)
-- ============================================================

drop policy if exists docs_select on public.docs;
create policy docs_select on public.docs for select to authenticated using (
  (collection <> 'empnotes' or public.is_admin())
  and (
    public.is_supervisor()
    or collection = 'settings'
    or (collection in ('profiles', 'roles') and (id = auth.uid()::text or public.is_approved()))
    or (public.is_approved() and (
         collection in ('regions', 'trucks', 'pricewatch')
      or (collection = 'branches' and data->>'merchUid' = auth.uid()::text)
      or (collection in ('reports', 'followups', 'reviews') and data->>'uid' = auth.uid()::text)
      or (collection = 'notifs' and data->>'to' = auth.uid()::text)
      or (collection = 'pos' and (data->>'createdBy' = auth.uid()::text or public.my_branch(data->>'branchId')))
      or (collection = 'trips' and public.my_trip(data->'stops'))
    ))
  )
);
