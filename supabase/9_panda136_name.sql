-- بنده 136: الاسم والحي «الجزيرة» بدل «الفيحاء» حسب رسالة المدير (30 نوفمبر 2026). آمن لإعادة التشغيل.
update public.docs set data = data || $j${"name": "الجزيرة", "area": "الجزيرة", "sourceRef": "تعديل خطوط 30 نوفمبر 2026 · كان اسمه الفيحاء"}$j$::jsonb, updated_at = now()
where collection = 'branches' and id = 'panda-136';

-- تحقق: select data->>'name', data->>'area', data->>'regionId' from public.docs where collection='branches' and id='panda-136';
