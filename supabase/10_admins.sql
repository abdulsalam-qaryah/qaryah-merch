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
