-- ============================================================
-- الإصدار 22: سائق الشاحنة هو المنسق
-- شغّله مرة وحدة من: SQL Editor ← New query ← Run (آمن لو تكرر). يحتاج 6_open_branches.sql قبله.
--
-- المنسق المختار سائقاً للرحلة (trips.driverUid) يشوف الرحلة ويحدّث وقفاتها
-- (وصلت الفرع، تم التنزيل) حتى لو فروعها مو مربوطة فيه.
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
      or (collection = 'branches' and (data->>'merchUid' = auth.uid()::text or public.open_branches()))
      or (collection in ('reports', 'followups', 'reviews') and data->>'uid' = auth.uid()::text)
      or (collection = 'notifs' and data->>'to' = auth.uid()::text)
      or (collection = 'pos' and (data->>'createdBy' = auth.uid()::text or public.my_branch(data->>'branchId')))
      or (collection = 'trips' and (public.my_trip(data->'stops') or data->>'driverUid' = auth.uid()::text))
    ))
  )
);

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

-- ---------- الحذف ----------
