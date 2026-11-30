const fs = require('fs');
const path = require('path');
const D = require('docx');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, Header, Footer,
  AlignmentType, WidthType, BorderStyle, ShadingType, PageNumber, LevelFormat, VerticalAlign,
  TableLayoutType, PageBreak,
} = D;

const REPO = path.resolve(__dirname, '../..');
const OUT = process.argv[2] || path.join(REPO, 'docs/دليل_نقل_النظام_لقسم_IT.docx');
const RED = 'AC1F23', RED2 = '7A1318', CREAM = 'F2EDD9', CREAM2 = 'FBF8F0', YEL = 'E7B13A', INK = '2B2B2B', MUTED = '6B6259';
const FONT = 'Arial';
const CS_FONT = process.env.CS_FONT || FONT; // للـ PDF: CS_FONT='Noto Sans Arabic'
const W = 9638; // A4 text width with 1134 margins (11906 - 2*1134)

const logo = fs.readFileSync(path.join(REPO, 'brand/qaryah-logo.png'));

// ---------- helpers ----------
function runs(text, o = {}) {
  // **bold** and `code` inline markup
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(seg(text.slice(last, m.index), o));
    const t = m[0];
    if (t.startsWith('**')) out.push(seg(t.slice(2, -2), { ...o, bold: true }));
    else out.push(new TextRun({ text: t.slice(1, -1), font: 'Consolas', size: (o.size || 22) - 2, color: RED2, rightToLeft: false }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(seg(text.slice(last), o));
  return out;
}
function seg(text, o) {
  return new TextRun({ text, font: { ascii: FONT, cs: CS_FONT, hAnsi: FONT }, size: o.size || 22, sizeComplexScript: o.size || 22,
    bold: o.bold, boldComplexScript: o.bold, color: o.color || INK, rightToLeft: true });
}
const P = (text, o = {}) => new Paragraph({ bidirectional: true, alignment: o.align || AlignmentType.START,
  spacing: { after: o.after ?? 120, before: o.before ?? 0, line: 300 }, keepNext: o.keepNext,
  children: runs(text, o) });
const H1 = (text) => new Paragraph({ bidirectional: true, heading: D.HeadingLevel.HEADING_1, keepNext: true,
  border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: YEL, space: 4 } },
  children: [seg(text, { size: 30, bold: true, color: RED })] });
const H2 = (text) => new Paragraph({ bidirectional: true, heading: D.HeadingLevel.HEADING_2, keepNext: true,
  children: [seg(text, { size: 25, bold: true, color: RED2 })] });
const B = (text, lvl = 0) => new Paragraph({ bidirectional: true, numbering: { reference: 'bul', level: lvl },
  spacing: { after: 80, line: 290 }, children: runs(text) });
let numInst = 0;
function steps(items) {
  const ref = 'num' + (numInst++);
  numRefs.push(ref);
  return items.map((t) => new Paragraph({ bidirectional: true, numbering: { reference: ref, level: 0 },
    spacing: { after: 80, line: 290 }, children: runs(t) }));
}
const numRefs = [];
function code(lines) {
  return lines.map((l, i) => new Paragraph({ bidirectional: false, alignment: AlignmentType.LEFT,
    shading: { type: ShadingType.CLEAR, fill: 'F4F1E8', color: 'auto' },
    indent: { left: 200, right: 200 },
    spacing: { before: i === 0 ? 60 : 0, after: i === lines.length - 1 ? 140 : 0, line: 260 },
    children: [new TextRun({ text: l || ' ', font: 'Consolas', size: 18, color: '3A2A1A' })] }));
}
function note(text, kind = 'info') {
  const fill = kind === 'warn' ? 'FBEAEA' : 'FDF6E3';
  const bar = kind === 'warn' ? RED : YEL;
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], visuallyRightToLeft: true,
    rows: [new TableRow({ children: [new TableCell({ width: { size: W, type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, fill, color: 'auto' },
      margins: { top: 100, bottom: 100, left: 180, right: 180 },
      borders: { top: none, bottom: none, left: none, right: { style: BorderStyle.SINGLE, size: 24, color: bar } },
      children: [P(text, { after: 0 })] })] })] });
}
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const thin = { style: BorderStyle.SINGLE, size: 4, color: 'D9CFB8' };
function table(head, rows, widths, o = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  const mk = (cells, isHead, zebra) => new TableRow({ tableHeader: isHead, cantSplit: true, children: cells.map((c, i) =>
    new TableCell({ width: { size: widths[i], type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER,
      shading: { type: ShadingType.CLEAR, fill: isHead ? RED : (zebra ? CREAM2 : 'FFFFFF'), color: 'auto' },
      margins: { top: 70, bottom: 70, left: 110, right: 110 },
      borders: { top: thin, bottom: thin, left: thin, right: thin },
      children: String(c).split('\n').map((line) => P(line, { after: 0, size: o.size || 20, bold: isHead || (o.boldFirst && i === 0), color: isHead ? 'FFFFFF' : INK })) })) });
  return new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths, visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    rows: [mk(head, true), ...rows.map((r, i) => mk(r, false, i % 2 === 1))] });
}
const gap = (n = 120) => new Paragraph({ spacing: { after: n }, children: [] });

// ---------- letterhead ----------
const header = new Header({ children: [
  new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W / 2, W / 2], visuallyRightToLeft: true,
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: [new TableRow({ children: [
      new TableCell({ width: { size: W / 2, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER,
        borders: { top: none, bottom: none, left: none, right: none },
        children: [new Paragraph({ bidirectional: true, alignment: AlignmentType.START, children: [
          new ImageRun({ type: 'png', data: logo, transformation: { width: 118, height: Math.round(118 * 1114 / 2067) },
            altText: { title: 'شعار القرية', description: 'شعار شركة القرية', name: 'logo' } })] })] }),
      new TableCell({ width: { size: W / 2, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER,
        borders: { top: none, bottom: none, left: none, right: none },
        children: [
          new Paragraph({ bidirectional: true, alignment: AlignmentType.END, spacing: { after: 0 }, children: [seg('شركة القرية', { size: 22, bold: true, color: RED })] }),
          new Paragraph({ bidirectional: true, alignment: AlignmentType.END, spacing: { after: 0 }, children: [seg('قسم البيض – الرياض', { size: 18, color: MUTED })] }),
          new Paragraph({ bidirectional: true, alignment: AlignmentType.END, spacing: { after: 0 }, children: [seg('مستند داخلي – سري', { size: 16, color: RED2, bold: true })] }),
        ] }),
    ] })] }),
  new Paragraph({ spacing: { before: 80, after: 0 }, border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: RED, space: 1 } }, children: [] }),
  new Paragraph({ spacing: { after: 200 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: YEL, space: 1 } }, children: [] }),
] });

const footer = new Footer({ children: [
  new Paragraph({ spacing: { after: 60 }, border: { top: { style: BorderStyle.SINGLE, size: 6, color: YEL, space: 4 } }, children: [] }),
  new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W * 0.7, W * 0.3], visuallyRightToLeft: true,
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: [new TableRow({ children: [
      new TableCell({ width: { size: W * 0.7, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, fill: RED, color: 'auto' },
        margins: { top: 60, bottom: 60, left: 140, right: 140 }, borders: { top: none, bottom: none, left: none, right: none },
        children: [new Paragraph({ bidirectional: true, children: [seg('شركة القرية · الرياض · المملكة العربية السعودية', { size: 16, color: 'FFFFFF', bold: true })] })] }),
      new TableCell({ width: { size: W * 0.3, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, fill: RED2, color: 'auto' },
        margins: { top: 60, bottom: 60, left: 140, right: 140 }, borders: { top: none, bottom: none, left: none, right: none },
        children: [new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, children: [
          seg('صفحة ', { size: 16, color: 'FFFFFF' }),
          new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: 'FFFFFF' }),
          seg(' من ', { size: 16, color: 'FFFFFF' }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: 'FFFFFF' }),
        ] })] }),
    ] })] }),
] });

// ---------- content ----------
const C = [];
C.push(new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, spacing: { before: 120, after: 60 },
  children: [seg('دليل نقل نظام «متابعة المنسقين» وملفاته', { size: 40, bold: true, color: RED })] }));
C.push(new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, spacing: { after: 240 },
  children: [seg('من قسم البيض إلى قسم تقنية المعلومات', { size: 26, color: RED2 })] }));

C.push(table(['البند', 'التفاصيل'], [
  ['الموضوع', 'تسليم تطبيق «متابعة المنسقين – القرية» وكامل بياناته وملفاته لقسم تقنية المعلومات'],
  ['من', 'مدير قسم البيض'],
  ['إلى', 'مدير قسم تقنية المعلومات'],
  ['التاريخ', '30 نوفمبر 2026م'],
  ['الرقم المرجعي', '……………………………'],
  ['إصدار التطبيق', 'الإصدار 23'],
  ['التصنيف', 'داخلي – سري (يحتوي على تفاصيل وصول وبيانات موظفين)'],
], [2400, W - 2400], { boldFirst: true }));
C.push(gap(200));

C.push(P('السلام عليكم ورحمة الله وبركاته،', { bold: true }));
C.push(P('نرفق لكم دليل نقل نظام متابعة المنسقين (المارشندايزر) الخاص بقسم البيض، متضمناً حصر مكونات النظام وبياناته، والخطوات التفصيلية لنقل ملكية المستودع البرمجي على GitHub وقاعدة البيانات على Supabase إلى حسابات الشركة لديكم، مع توضيح سبب كل خطوة وأثرها على المستخدمين ومن ينفذها، ودليل حل المشاكل، وإجراءات الأمان والتحقق، ومحضر التسليم والاستلام. ونظراً لتوفر اشتراك GitHub لدى قسمكم، بُنيت الخطوات على نقل المستودع إلى منظمة الشركة وجعله خاصاً، مع ربط التطبيق برابط دائم على نطاق الشركة.'));

// ---- executive summary ----
C.push(H1('ملخص النقاط الرئيسية'));
C.push(table(['#', 'النقطة', 'التوضيح'], [
  ['1', 'البيانات آمنة طوال النقل', 'كل البيانات في Supabase، ونقل المشروع بين المنظمات لا يحذف ولا يغيّر أي بيانات أو حسابات. ومع ذلك تُؤخذ نسخة كاملة قبل أي خطوة.'],
  ['2', 'رابط التطبيق سيتغير', 'الرابط الحالي مرتبط بالحساب الشخصي لمدير القسم على GitHub. يُستبدل برابط دائم على نطاق الشركة (مقترح: merch.qaryah.sa) لا يتغير مستقبلاً مهما تغيّر الحساب المالك.'],
  ['3', 'حذف التطبيق وإعادة تثبيته إلزامي على كل جوال', 'جميع المستخدمين بلا استثناء (المنسقون والمشرفون والمدير) يجب أن يحذفوا أيقونة التطبيق الحالية ويثبّتوه من الرابط الجديد ويسجلوا الدخول من جديد. التفاصيل والأسباب في القسم 5.'],
  ['4', 'المستودع يصبح خاصاً', 'الكود والملفات لا تعود متاحة للعموم، مع بقاء التطبيق يعمل للمنسقين.'],
  ['5', 'الترقية لخطة Supabase Pro', 'الخطة المجانية الحالية توقف النظام بعد 7 أيام دون استخدام، ولا توفر نسخاً احتياطية يومية.'],
  ['6', 'تغيير كلمات المرور والمفاتيح', 'كلمة مرور قاعدة البيانات، والمفاتيح السرية، وكلمة مرور حساب المدير في التطبيق، لأنها كانت لدى أفراد.'],
  ['7', 'جلسة تسليم واحدة', 'مدير القسم ينفّذ نقل Supabase ونقل GitHub في جلسة واحدة (ساعة تقريباً)، وبعدها يتولى IT كل شيء دون الرجوع إليه في أي أمر تقني (القسم 3).'],
  ['8', 'المدة والتوقيت', 'الجلسة مساءً بعد الدوام، والرابط الجديد يعمل في نفس المساء، ومتابعة إعادة التثبيت خلال 3 أيام.'],
], [500, 2900, 6238], { boldFirst: false }));

// 1
C.push(H1('1. نبذة عن النظام'));
C.push(P('تطبيق ويب يُثبَّت على الجوال (PWA) لمتابعة منسقي العرض في 257 فرعاً في الرياض موزعة على 5 مناطق. يغطي: الزيارات اليومية وصور الرفوف، والحضور واللبس الرسمي، وطلبات الشراء، والشاحنات والرحلات، وأسعار المنافسين، والحوافز. الواجهة عربية مع ترجمة أردية.'));
C.push(P('**الأدوار:** منسق، ومشرف (يرى المنسقين المعيّنين تحته فقط)، ومدير.'));
C.push(P('**ما معنى PWA؟** التطبيق ليس من App Store أو Google Play، بل صفحة ويب تُضاف إلى الشاشة الرئيسية للجوال فتظهر بأيقونة وتفتح بملء الشاشة كتطبيق عادي. هذه الأيقونة مرتبطة برابط محدد، وهذا سبب إلزامية إعادة التثبيت عند تغيير الرابط.'));
C.push(H2('البنية التقنية'));
C.push(table(['الطبقة', 'التقنية', 'الموقع الحالي'], [
  ['الواجهة', 'ملفات ثابتة: index.html و runtime.js و config.js و sw.js', 'GitHub Pages من فرع main (الجذر)'],
  ['الدخول', 'Supabase Auth. اسم المستخدم يتحول داخلياً إلى username@merch.qaryah.sa', 'Supabase'],
  ['البيانات', 'PostgreSQL: جدول واحد public.docs مع سياسات RLS، وتحديث مباشر Realtime', 'Supabase – ap-south-1'],
  ['الصور', 'Supabase Storage – حاوية photos', 'Supabase'],
  ['الذكاء الاصطناعي', 'Edge Function باسم shelf-ai تستدعي Claude API (غير مفعّل حالياً)', 'Supabase'],
], [1700, 4638, 3300]));

// 2
C.push(H1('2. ما يُسلَّم'));
C.push(table(['المكوّن', 'الموقع الحالي', 'الإجراء'], [
  ['المستودع البرمجي (296 ملفاً)', 'مستودع عام على حساب شخصي:\ngithub.com/abdulsalam-qaryah/qaryah-merch', 'نقل إلى منظمة الشركة وجعله خاصاً'],
  ['رابط التطبيق', 'abdulsalam-qaryah.github.io/qaryah-merch', 'استبداله بالرابط الدائم merch.qaryah.sa'],
  ['قاعدة البيانات والحسابات والصور', 'مشروع Supabase باسم qaryah-merch\nحساب شخصي، الخطة المجانية', 'نقل إلى منظمة الشركة في Supabase والترقية إلى Pro'],
  ['نسخة كاملة من البيانات', 'تُستخرج بسكربت التصدير', 'تسليمها في موقع تخزين محمي لدى IT'],
  ['التوثيق', 'داخل المستودع: docs/ و دليل_النشر.md و CLAUDE.md', 'ينتقل مع المستودع'],
  ['ملفات الهوية', 'brand/ و icons/', 'تنتقل مع المستودع'],
  ['النسخة التجريبية على Claude', 'claude.ai (Artifact)', 'لا تُنقل؛ لا تحتوي تقارير فعلية، وتُوقف بعد التسليم'],
], [2700, 3938, 3000]));

C.push(H2('البيانات المحفوظة في جدول docs'));
C.push(table(['المجموعة', 'المحتوى', 'الحساسية'], [
  ['settings', 'الإعدادات: المنتجات، الدوام والحوافز، فتح الفروع، الإصدار', 'عادية'],
  ['regions / branches', '5 مناطق و257 فرعاً: البراند، رقم العميل، المنسق، أيام الزيارة', 'تجارية'],
  ['profiles', 'الاسم، الجوال، الرقم الوظيفي، المدينة، اسم المستخدم', 'بيانات شخصية'],
  ['roles', 'الاعتماد، الدور، كود الموظف، المشرف، الدوام الخاص', 'عادية'],
  ['reports', 'التقارير اليومية والزيارات وصور الدوام مع الوقت والموقع', 'تتضمن مواقع GPS'],
  ['reviews', 'مراجعة اللبس والأعذار', 'شؤون موظفين'],
  ['pos / trips / trucks', 'طلبات الشراء، الرحلات، الشاحنات', 'تجارية'],
  ['followups / notifs', 'المتابعات والإشعارات', 'عادية'],
  ['pricewatch', 'تحدي أسعار المنافسين', 'تجارية'],
  ['empnotes', 'ملاحظات المدير عن الموظفين', 'سرية – للمدير فقط'],
], [2300, 5038, 2300]));
C.push(gap(80));
C.push(P('إضافة إلى ذلك: جدولا `admins` و `admin_usernames` للصلاحيات، وحسابات الدخول في `auth.users` (كلمات المرور مشفّرة ولا يمكن لأحد قراءتها)، وصور حاوية `photos`.'));

// 3 manager one-time
C.push(H1('3. المطلوب من مدير القسم: مرة واحدة فقط'));
C.push(P('صُمم هذا الدليل بحيث **لا يحتاج قسم تقنية المعلومات الرجوع لمدير القسم بعد جلسة التسليم في أي أمر تقني**. كل ما يتطلب حساب مدير القسم الشخصي محصور في الخطوات التالية، وتُنفَّذ كلها في جلسة واحدة مدتها ساعة تقريباً:'));
C.push(table(['#', 'الإجراء', 'لماذا يحتاج مدير القسم تحديداً'], [
  ['1', 'نقل مشروع Supabase إلى منظمة الشركة', 'المشروع مسجّل على حسابه الشخصي، ولا يمكن لغيره نقله'],
  ['2', 'نقل مستودع GitHub إلى منظمة الشركة', 'المستودع على حسابه الشخصي'],
  ['3', 'إيقاف النسخة التجريبية على Claude', 'على حسابه في Claude، ولا علاقة لـ IT بها'],
  ['4', 'توقيع محضر التسليم', ''],
], [500, 4638, 4500]));
C.push(gap(80));
C.push(P('**بعد ذلك يتولى IT كل شيء دون الرجوع لمدير القسم:** النسخ الاحتياطي، والرابط الدائم، والأمان، وكلمات المرور، وحسابات المدير، وإبلاغ المستخدمين ومتابعتهم، والتحقق، والتشغيل والصيانة، وحل المشاكل (القسم 9). كل المعلومات اللازمة موجودة في هذا الدليل وفي المستودع.'));
C.push(note('ما يبقى لمدير القسم بعد التسليم هو استخدام التطبيق كمدير للقسم فقط (اعتماد الموظفين، الفروع، المنتجات، الحوافز)، وهي أعمال تشغيلية داخل التطبيق وليست أعمالاً تقنية.', 'info'));

// 4 IT prerequisites
C.push(H1('4. ما يجهزه IT قبل جلسة التسليم'));
C.push(...steps([
  '**منظمة GitHub للشركة** ضمن الاشتراك الحالي، ومنح حساب مدير القسم صلاحية إنشاء مستودعات فيها مؤقتاً (شرط يفرضه GitHub لقبول النقل).',
  '**منظمة Supabase للشركة**، وإضافة مدير القسم عضواً (Owner) فيها مؤقتاً، مع وسيلة دفع لخطة Pro.',
  '**سجل DNS مسبقاً:** CNAME باسم `merch` في نطاق qaryah.sa يشير إلى `<اسم-منظمة-GitHub>.github.io`. إنشاؤه قبل الجلسة يجعل الرابط الجديد يعمل في نفس المساء.',
  '**جهاز عليه Python 3.8 أو أحدث و Git** لتشغيل سكربت التصدير.',
  '**موقع تخزين محمي** لحفظ ملف التصدير الكامل.',
  '**موعد الجلسة:** بعد نهاية دوام المنسقين (بعد الساعة 3:00 عصراً)، ويُفضل مساء الخميس.',
]));

// 5 timeline + phases
C.push(H1('5. الجدول الزمني وخطوات النقل'));
C.push(table(['التوقيت', 'المرحلة', 'المنفّذ', 'أثرها على المستخدمين'], [
  ['قبل الجلسة', 'تجهيز المتطلبات (القسم 4)', 'IT', 'لا أثر'],
  ['جلسة التسليم', 'المرحلة 1: نقل Supabase', 'مدير القسم', 'لا أثر'],
  ['جلسة التسليم', 'المرحلة 2: النسخة الاحتياطية الكاملة', 'IT', 'لا أثر'],
  ['جلسة التسليم', 'المرحلة 3: نقل GitHub', 'مدير القسم', 'الرابط القديم يتوقف'],
  ['نفس المساء', 'المرحلة 4: تفعيل الرابط الدائم وجعل المستودع خاصاً', 'IT', 'الرابط الجديد يعمل'],
  ['نفس المساء', 'المرحلة 5: إرسال رسالة إعادة التثبيت', 'IT عبر المشرفين', 'إلزامي – 5 دقائق لكل مستخدم'],
  ['الأيام 1 – 3', 'المرحلة 6: متابعة من لم يُعِد التثبيت', 'IT والمشرفون', ''],
  ['خلال الأسبوع', 'المرحلة 7 و8: الأمان والتحقق', 'IT', 'لا أثر'],
], [1800, 4238, 1800, 1800]));

C.push(H2('المرحلة 1: نقل مشروع Supabase (مدير القسم)'));
C.push(P('**السبب:** قاعدة البيانات والحسابات والصور حالياً على حساب شخصي بالخطة المجانية. النقل يجعل الملكية والفوترة والصلاحيات لدى IT، ويعطي IT صلاحية كاملة لتنفيذ باقي الخطوات بنفسه.'));
C.push(...steps([
  'مدير القسم: supabase.com ← مشروع qaryah-merch ← Project Settings ← General ← **Transfer project** ← اختيار منظمة الشركة ← تأكيد.',
  'IT يتأكد أن المشروع ظهر في منظمته، ويرقّيه فوراً إلى **خطة Pro**: الخطة المجانية توقف المشروع بعد 7 أيام دون استخدام (مثلاً في إجازة العيد)، ولا توفر نسخاً احتياطية يومية.',
]));
C.push(note('النقل لا يغيّر رابط المشروع ولا المفتاح العام (publishable) الموجود في config.js، فيستمر التطبيق بالعمل دون أي تعديل. المفتاح العام مصمم ليكون علنياً، والحماية مفروضة بسياسات قاعدة البيانات.', 'info'));

C.push(H2('المرحلة 2: النسخة الاحتياطية الكاملة (IT)'));
C.push(P('**السبب:** نسخة كاملة مستقلة من البيانات والصور لدى IT قبل أي تغيير آخر، للاسترجاع عند أي طارئ، وهي جزء من التسليم نفسه.'));
C.push(...steps([
  'IT ينشئ مفتاحاً سرياً جديداً: Project Settings ← API Keys ← Secret keys ← Create. (لا يُحفظ في أي ملف ولا في المستودع.)',
  'يشغّل سكربت التصدير `tools/export_all.py` من جهازه:',
]));
C.push(...code([
  'git clone https://github.com/abdulsalam-qaryah/qaryah-merch.git',
  'cd qaryah-merch',
  'export SUPABASE_URL="https://qvnnwnniajujjpcggbfq.supabase.co"',
  'export SUPABASE_SECRET_KEY="<secret key>"',
  'python3 tools/export_all.py',
]));
C.push(P('**ناتج السكربت** (مجلد وملف zip باسم `qaryah-merch-export-<التاريخ>`):'));
C.push(table(['الملف', 'المحتوى'], [
  ['docs_full.json', 'جدول docs كاملاً كما هو'],
  ['collections/*.json و *.csv', 'كل مجموعة على حدة؛ ملفات CSV تُفتح بالعربية في Excel'],
  ['app_backup_format.json', 'بصيغة النسخة الاحتياطية للتطبيق، قابلة للاسترجاع من الإعدادات'],
  ['admins.json', 'جدولا admins و admin_usernames'],
  ['auth_users.json و .csv', 'الحسابات: المعرّف واسم المستخدم وتاريخ الإنشاء وآخر دخول، بدون كلمات المرور'],
  ['photos/', 'جميع الصور بمساراتها الأصلية'],
  ['manifest.json', 'الأعداد وبصمة SHA-256 لكل ملف للتحقق من اكتمال التسليم'],
], [3200, W - 3200]));
C.push(gap(80));
C.push(P('**التحقق:** مطابقة الأعداد في `manifest.json` مع Supabase ← Table Editor ← docs (أو بالأمر التالي في SQL Editor):'));
C.push(...code(['select collection, count(*) from public.docs group by collection order by 1;']));
C.push(P('**نسخة قاعدة البيانات الكاملة (اختياري):** تشمل كلمات المرور المشفّرة وسياسات الصلاحيات، ولا تشمل ملفات الصور:'));
C.push(...code(['pg_dump "<connection string>" --schema=public --schema=auth --schema=storage -Fc -f qaryah-merch.dump']));
C.push(note('السكربت اختُبر على بيئة تحاكي Supabase ولم يُختبر على المشروع الفعلي؛ لذا مطابقة الأعداد إلزامية. لو انقطع التشغيل، إعادته تكمل الصور من حيث توقفت. ملف التصدير يحتوي بيانات شخصية ومواقع وملاحظات سرية: لا يُرسل عبر البريد أو تطبيقات المراسلة.', 'warn'));

C.push(H2('المرحلة 3: نقل مستودع GitHub (مدير القسم)'));
C.push(P('**السبب:** الكود والملفات ونظام النشر على حساب شخصي. النقل يجعلها ملكاً للشركة، ويسمح بجعل المستودع خاصاً بحكم اشتراك GitHub لدى IT.'));
C.push(...steps([
  'مدير القسم: صفحة المستودع ← Settings ← General ← Danger Zone ← **Transfer ownership** ← كتابة اسم منظمة الشركة ← تأكيد.',
  'IT يتأكد أن المستودع ظهر في المنظمة. من هذه اللحظة يتوقف الرابط القديم `abdulsalam-qaryah.github.io/qaryah-merch`، لأن GitHub لا يحوّل روابط Pages بعد النقل.',
]));
C.push(P('**بانتهاء هذه المرحلة تنتهي مهام مدير القسم التقنية.**', { bold: true, color: RED }));

C.push(H2('المرحلة 4: الرابط الدائم والمستودع الخاص (IT)'));
C.push(P('**السبب:** ربط التطبيق برابط على نطاق الشركة يجعله ثابتاً لا يتغير مستقبلاً مهما تغيّر الحساب المالك، فلا يحتاج المستخدمون لإعادة التثبيت مرة أخرى.'));
C.push(...steps([
  'Settings ← Pages: Source = Deploy from a branch، Branch = `main`، Folder = `/ (root)` ← Save.',
  'Settings ← Pages ← Custom domain = `merch.qaryah.sa` ← Save (يُنشئ GitHub ملف `CNAME` في جذر المستودع؛ لا يُحذف).',
  'بعد إصدار الشهادة (من دقائق إلى ساعة): تفعيل **Enforce HTTPS**.',
  'Settings ← General ← Change visibility ← **Private**. اشتراك GitHub (Team أو Enterprise) يسمح بتشغيل Pages من مستودع خاص.',
  'توثيق النطاق: Organization Settings ← Pages ← Add a domain، لمنع استخدامه من حسابات أخرى.',
  '**حماية الفرع** `main`: Settings ← Branches ← Add rule (منع الحذف والدفع القسري، واشتراط مراجعة حسب سياسة IT).',
  'إزالة صلاحية مدير القسم من المنظمتين (GitHub و Supabase) أو تقليلها حسب سياسة IT.',
  'التحقق: فتح `https://merch.qaryah.sa` يُظهر شاشة دخول التطبيق بشعار القرية.',
]));
C.push(note('مستودع خاص لا يعني موقعاً خاصاً: موقع GitHub Pages يبقى متاحاً للعموم، وهذا مطلوب لأن المنسقين يدخلون بأسماء مستخدمين في التطبيق وليس لهم حسابات GitHub. لا تفعّلوا خيار «Private Pages» في Enterprise، لأنه يمنع المنسقين من فتح التطبيق.', 'warn'));
C.push(P('**تنظيف سجل المستودع (موصى به):** المستودع كان عاماً ويحتوي في مجلد `data/` ملف الفروع الأصلي وأرقام العملاء وأسماء المنسقين. جعله خاصاً لا يحذف الملفات من سجل التعديلات. يُحفظ المجلد في موقع داخلي، ثم:'));
C.push(...code([
  'git clone --mirror https://github.com/<org>/qaryah-merch.git',
  'cd qaryah-merch.git',
  'git filter-repo --path data/ --invert-paths',
  'git push --force --mirror',
]));
C.push(P('يلزم إعادة استنساخ المستودع لدى كل من يعمل عليه بعد التنظيف.', { color: MUTED, size: 20 }));

C.push(H2('المرحلة 5 و6: إعادة التثبيت لدى المستخدمين (IT عبر المشرفين)'));
C.push(P('ترسل رسالة إعادة التثبيت (القسم 6) في نفس المساء لمجموعة واتساب القسم أو عبر المشرفين، ثم يُتابع من لم يكمل بقائمة يستخرجها IT. التفاصيل الكاملة في **القسم 6**.'));

C.push(H2('المرحلة 7: الأمان (IT)'));
C.push(...steps([
  '**كلمة مرور قاعدة البيانات:** Project Settings ← Database ← Reset database password.',
  '**المفاتيح السرية:** إلغاء أي مفتاح سري قديم (Project Settings ← API Keys)، والإبقاء على مفتاح IT فقط. المفتاح العام في `config.js` لا يحتاج تغيير.',
  '**حساب مدير لـ IT:** يُضاف اسم المستخدم إلى `admin_usernames`، ثم يسجّل IT به من شاشة «إنشاء حساب» في التطبيق فيصبح مديراً تلقائياً.',
  '**كلمة مرور حساب مدير القسم:** الحالية مبنية على اسم الشركة والسنة وسبق تداولها. IT يعيّن كلمة قوية بأمر SQL ويسلّمها لمدير القسم شخصياً (التطبيق لا يحتوي شاشة تغيير كلمة المرور).',
  '**عدم حفظ أي سر في المستودع:** لا مفتاح سري ولا كلمة مرور قاعدة بيانات ولا مفتاح Anthropic.',
]));
C.push(...code([
  "insert into public.admin_usernames(username) values ('it_admin') on conflict do nothing;",
  '',
  "update auth.users set encrypted_password = extensions.crypt('<new strong password>', extensions.gen_salt('bf'))",
  "where email = 'admin@merch.qaryah.sa';",
]));

C.push(H2('المرحلة 8: التحقق (IT)'));
C.push(table(['#', 'الاختبار', 'النتيجة المتوقعة', '✓'], [
  ['1', 'فتح https://merch.qaryah.sa', 'تظهر شاشة الدخول بشعار القرية وقفل HTTPS', '☐'],
  ['2', 'دخول حساب it_admin', 'لوحة المتابعة وأعداد الفروع 257', '☐'],
  ['3', 'دخول منسق وتسجيل زيارة مع صورة', 'يُحفظ التقرير وتظهر الصورة', '☐'],
  ['4', 'ظهور التقرير لدى المدير مباشرة', 'يظهر دون تحديث الصفحة', '☐'],
  ['5', 'دخول مشرف', 'يرى المنسقين المعيّنين تحته فقط', '☐'],
  ['6', 'تثبيت التطبيق على آيفون وأندرويد', 'أيقونة القرية ويفتح بملء الشاشة', '☐'],
  ['7', 'الإعدادات ← تنزيل نسخة احتياطية', 'ملف JSON بأعداد مطابقة للتصدير', '☐'],
  ['8', 'فتح المستودع من حساب خارج المنظمة', 'يظهر «404» (خاص)، بينما التطبيق يعمل', '☐'],
], [500, 3700, 4438, 1000]));

C.push(H2('خطة الرجوع'));
C.push(...[
  'البيانات لا تتأثر بنقل GitHub ولا بتغيير الرابط، لأنها في Supabase.',
  'إذا تأخر النطاق الخاص: يعمل التطبيق مؤقتاً على `https://<org>.github.io/qaryah-merch/` بإزالة Custom domain من Settings ← Pages، حتى يُصلح DNS. (لا يُرسل هذا الرابط للمستخدمين تجنباً لإعادة تثبيت ثانية.)',
  'إذا تعطّل Supabase: يُراجع دعم Supabase. ملف التصدير ونسخة pg_dump يكفيان لإعادة البناء على مشروع جديد باستخدام ملفات `supabase/*.sql`، مع تحديث `config.js`.',
].map((t) => B(t)));

// 6 reinstall
C.push(H1('6. حذف التطبيق وإعادة تثبيته: إلزامي لجميع المستخدمين'));
C.push(note('كل من ثبّت التطبيق على جواله يجب أن يحذف الأيقونة الحالية، ويثبّت التطبيق من الرابط الجديد https://merch.qaryah.sa، ويسجّل الدخول من جديد. هذا يشمل جميع المنسقين والمشرفين ومدير القسم وأي جوال أو جهاز تجربة، دون استثناء.', 'warn'));
C.push(gap(60));

C.push(H2('لماذا الحذف وإعادة التثبيت إلزامي؟'));
C.push(...steps([
  '**الأيقونة مرتبطة بالرابط القديم:** تطبيق PWA يُحفظ على الجوال برابطه. الأيقونة الحالية تفتح دائماً `abdulsalam-qaryah.github.io/qaryah-merch` ولا تتحدث تلقائياً لرابط جديد.',
  '**الرابط القديم سيتوقف نهائياً:** بعد نقل المستودع (المرحلة 3) يتوقف الرابط القديم، والأيقونة القديمة ستفتح صفحة خطأ «404» بدل التطبيق.',
  '**تسجيل الدخول مرتبط بالرابط:** الجوال يحفظ جلسة الدخول وإعداد اللغة (العربية أو الأردو) لكل رابط على حدة، فالرابط الجديد يتطلب تسجيل دخول جديد واختيار اللغة مرة أخرى.',
  '**النسخة المخزنة قديمة:** التطبيق يحفظ نسخة من ملفاته على الجوال لفتحه بسرعة. إبقاء الأيقونة القديمة يُبقي نسخة قديمة قد تعرض بيانات غير محدثة أو تسبب أخطاء، والحذف يزيلها.',
  '**تجنب الخلط:** وجود أيقونتين على الجوال يجعل المنسق يفتح القديمة بالخطأ وقت الزيارة فلا يستطيع تسجيلها.',
]));

C.push(H2('ما الذي لا يتغير؟'));
C.push(...[
  'اسم المستخدم وكلمة المرور كما هما.',
  'جميع التقارير والزيارات والصور والنقاط والطلبات محفوظة كما هي، لأنها في قاعدة البيانات وليست على الجوال.',
  'حذف الأيقونة لا يحذف أي بيانات.',
].map((t) => B(t)));
C.push(note('تنبيه للمنسق: إذا كان لديه تقرير لم يُرسل بعد، يرسله قبل الجلسة. لذلك تتم الجلسة بعد نهاية الدوام، وتصل الرسالة في نفس المساء ليثبّت الجميع التطبيق قبل دوام اليوم التالي.', 'info'));

C.push(H2('خطوات آيفون (Safari)'));
C.push(...steps([
  'الضغط المطوّل على أيقونة «منسقين القرية» ← **حذف التطبيق** ← **حذف**.',
  'فتح متصفح **Safari** (وليس Chrome أو واتساب) وكتابة `merch.qaryah.sa`.',
  'زر المشاركة ⬆️ أسفل الشاشة ← **إضافة إلى الشاشة الرئيسية** ← **إضافة**.',
  'فتح التطبيق من الأيقونة الجديدة ← تسجيل الدخول بنفس اسم المستخدم وكلمة المرور.',
  'السماح بالكاميرا والموقع عند الطلب، لأنها مطلوبة لصور الدوام والزيارات.',
]));
C.push(H2('خطوات أندرويد (Chrome)'));
C.push(...steps([
  'الضغط المطوّل على أيقونة «منسقين القرية» ← **إلغاء التثبيت** أو **إزالة**.',
  'فتح متصفح **Chrome** وكتابة `merch.qaryah.sa`.',
  'القائمة ⋮ أعلى الشاشة ← **تثبيت التطبيق** أو **إضافة إلى الشاشة الرئيسية** ← **تثبيت**.',
  'فتح التطبيق من الأيقونة الجديدة ← تسجيل الدخول بنفس اسم المستخدم وكلمة المرور.',
  'السماح بالكاميرا والموقع عند الطلب.',
]));
C.push(P('**التأكد من نجاح التثبيت:** من داخل التطبيق ← حسابي ← أسفل الصفحة يظهر «إصدار التطبيق 23» أو أحدث. وعند فتح الرابط في المتصفح يظهر `merch.qaryah.sa` في شريط العنوان.'));

C.push(H2('متابعة من أكمل إعادة التثبيت'));
C.push(P('كل من ثبّت التطبيق من الرابط الجديد سيضطر لتسجيل الدخول، فيتحدث وقت «آخر دخول» لحسابه. يستخرج IT قائمة من لم يسجل دخولاً منذ تاريخ التفعيل ويرسلها لمدير القسم للمتابعة المباشرة:'));
C.push(...code([
  "select split_part(u.email,'@',1) as username, p.data->>'name' as name, p.data->>'phone' as phone, u.last_sign_in_at",
  'from auth.users u left join public.docs p on p.collection = \'profiles\' and p.id = u.id::text',
  "where u.last_sign_in_at is null or u.last_sign_in_at < 'YYYY-MM-DD'",
  'order by u.last_sign_in_at nulls first;',
]));
C.push(P('**المسؤولية:** IT يرسل القائمة للمشرفين كل صباح خلال الأيام الثلاثة الأولى، وكل مشرف يتابع فريقه مباشرة حتى تفرغ القائمة. لا حاجة للرجوع لمدير القسم.'));

C.push(H2('نص الرسالة للمستخدمين (عربي وأردو)'));
C.push(note('تنبيه مهم لجميع منسقي ومشرفي قسم البيض: تم نقل تطبيق «منسقين القرية» إلى رابط الشركة الرسمي. المطلوب اليوم بعد نهاية الدوام: 1) أرسل أي تقرير مفتوح. 2) احذف أيقونة التطبيق الحالية من جوالك. 3) افتح الرابط https://merch.qaryah.sa من Safari في الآيفون أو Chrome في الأندرويد. 4) أضفه للشاشة الرئيسية. 5) سجّل دخولك بنفس اسم المستخدم وكلمة المرور. بياناتك ونقاطك محفوظة ولن تتأثر. الأيقونة القديمة توقفت عن العمل. لأي مشكلة تواصل مع مشرفك.', 'info'));
C.push(gap(80));
C.push(new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], visuallyRightToLeft: true,
  rows: [new TableRow({ children: [new TableCell({ width: { size: W, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, fill: 'FDF6E3', color: 'auto' },
    margins: { top: 100, bottom: 100, left: 180, right: 180 },
    borders: { top: none, bottom: none, left: none, right: { style: BorderStyle.SINGLE, size: 24, color: YEL } },
    children: [P('اہم اطلاع: «منسقین القریہ» ایپ کمپنی کے نئے لنک پر منتقل ہو گئی ہے۔ آج ڈیوٹی ختم ہونے کے بعد: 1) کوئی کھلی رپورٹ ہو تو بھیج دیں۔ 2) موبائل سے پرانی ایپ کا آئیکن ڈیلیٹ کریں۔ 3) آئی فون میں Safari یا اینڈرائیڈ میں Chrome سے https://merch.qaryah.sa کھولیں۔ 4) ہوم اسکرین پر شامل کریں۔ 5) وہی یوزر نیم اور پاس ورڈ سے لاگ ان کریں۔ آپ کا ڈیٹا اور پوائنٹس محفوظ ہیں۔ پرانا آئیکن اب کام نہیں کرتا۔ کسی مسئلے کی صورت میں اپنے سپروائزر سے رابطہ کریں۔', { after: 0 })] })] })] }));

// 7 ops
C.push(H1('7. التشغيل والصيانة بعد التسليم'));
C.push(table(['المهمة', 'الطريقة'], [
  ['تعديل الواجهة', 'المصدر الوحيد claude-artifact/app.html ← تشغيل python3 tools/build_standalone.py لتوليد index.html ← رفع رقم APP_VERSION ← الدفع إلى main'],
  ['تحديث الجوالات', 'تلقائي عند رفع APP_VERSION، دون حاجة لإعادة التثبيت (إعادة التثبيت مطلوبة فقط عند تغيير الرابط)'],
  ['تعديل قاعدة البيانات', 'ملف SQL جديد في supabase/ قابل لإعادة التشغيل، يُنفّذ من SQL Editor'],
  ['موظف جديد', 'يسجّل من التطبيق، ثم يعتمده المدير من «الفريق»'],
  ['نسيان كلمة مرور', 'أمر SQL موضح في دليل_النشر.md'],
  ['إيقاف موظف', 'من «الفريق» ← إيقاف'],
  ['النسخ الاحتياطي', 'يومي تلقائي في خطة Pro، إضافة إلى زر النسخة في الإعدادات (يُنبَّه المدير بعد 7 أيام دون نسخة)'],
], [2400, W - 2400], { boldFirst: true }));

// 8 security
C.push(H1('8. ملاحظات أمنية تحتاج قراراً من IT'));
C.push(table(['#', 'الملاحظة', 'التوصية'], [
  ['1', 'المستودع كان عاماً ويحتوي بيانات الفروع وأسماء المنسقين', 'جعله خاصاً وتنظيف السجل (المرحلة 4)'],
  ['2', 'حاوية الصور عامة: من يملك رابط الصورة يستطيع فتحها، والروابط عشوائية ولا تُعرض إلا داخل التطبيق', 'تحويلها لخاصة مع روابط موقّعة (يتطلب تعديل runtime.js)'],
  ['3', 'تقييد المشرف بفريقه مطبق في الواجهة فقط', 'إضافة سياسة RLS تقيّد المشرف على مستوى قاعدة البيانات'],
  ['4', 'كلمة مرور المدير ضعيفة وسبق تداولها', 'تغييرها فوراً (المرحلة 7)'],
  ['5', 'الحسابات بلا تحقق ثنائي', 'دراسة تفعيل MFA لحسابات المدير'],
], [500, 5038, 4100]));

// 9 troubleshooting
C.push(H1('9. حل المشاكل والأسئلة المتوقعة'));
C.push(P('هذا القسم يغطي ما قد يُطلب من IT بعد التسليم، حتى لا يلزم الرجوع لمدير القسم. أوامر SQL تُنفَّذ من Supabase ← SQL Editor.'));
C.push(table(['المشكلة أو الطلب', 'الحل'], [
  ['الأيقونة تفتح صفحة «404»', 'الأيقونة القديمة. يحذفها ويثبّت من https://merch.qaryah.sa (القسم 6).'],
  ['لا يظهر خيار «إضافة إلى الشاشة الرئيسية» في آيفون', 'فتح الرابط من Safari تحديداً وليس من داخل واتساب أو Chrome.'],
  ['مستخدم نسي كلمة المرور', 'أمر إعادة التعيين أدناه، ثم تسليمه الكلمة الجديدة. اسم المستخدم + @merch.qaryah.sa هو المعرّف الداخلي.'],
  ['مستخدم لا يعرف اسم المستخدم', 'البحث بالاسم أو الجوال في استعلام «بيانات موظف» أدناه.'],
  ['موظف جديد', 'يسجّل من «موظف جديد؟ إنشاء حساب» ثم يعتمده المدير من «الفريق». لا يرى أي بيانات قبل الاعتماد.'],
  ['موظف ترك العمل', 'المدير ← الفريق ← إيقاف. يبقى سجله وتقاريره، ولا يرى أي بيانات.'],
  ['«الكاميرا غير مسموحة» عند صورة الدوام', 'إعدادات الجوال ← Safari أو Chrome ← الكاميرا والموقع ← سماح، ثم إعادة فتح التطبيق.'],
  ['«الصورة ليست جديدة» أو مرفوضة', 'صور الدوام يجب أن تكون من الكاميرا مباشرة وعمرها أقل من 3 دقائق؛ صور الألبوم مرفوضة بقصد.'],
  ['التطبيق لا يعرض آخر تحديث', 'حسابي ← «تحديث الصفحة». التحديثات تصل تلقائياً عند رفع APP_VERSION.'],
  ['التطبيق متوقف لكل المستخدمين', '1) حالة Supabase (status.supabase.com) وصفحة المشروع: هل هو Paused؟ 2) حالة GitHub Pages. 3) صلاحية شهادة HTTPS وسجل DNS.'],
  ['امتلاء التخزين', 'Supabase ← Usage. خطة Pro تشمل 8GB قاعدة بيانات و100GB تخزين. المدير يحذف البيانات القديمة من الإعدادات ← تنظيف البيانات القديمة.'],
  ['إضافة مدير أو مشرف', 'مدير: إضافة اسمه إلى admin_usernames قبل التسجيل. مشرف: المدير ← الفريق ← تعديل البيانات ← الدور = مشرف، وتعيين المنسقين تحته.'],
  ['استرجاع بيانات حُذفت بالخطأ', 'Pro: Database ← Backups (نسخ يومية). أو الإعدادات ← استرجاع من نسخة باستخدام app_backup_format.json.'],
  ['تعديل في التطبيق نفسه', 'claude-artifact/app.html ثم tools/build_standalone.py (القسم 7). التوثيق الكامل للقرارات في docs/سجل_المشروع.md.'],
], [3300, W - 3300]));
C.push(gap(80));
C.push(P('**إعادة تعيين كلمة مرور مستخدم:**'));
C.push(...code([
  "update auth.users set encrypted_password = extensions.crypt('<NewPass2026>', extensions.gen_salt('bf'))",
  "where email = '<username>@merch.qaryah.sa';",
]));
C.push(P('**بيانات موظف بالاسم أو الجوال:**'));
C.push(...code([
  "select p.data->>'username' as username, p.data->>'name' as name, p.data->>'phone' as phone,",
  "       r.data->>'role' as role, r.data->>'code' as code, r.data->>'approved' as approved",
  "from public.docs p left join public.docs r on r.collection = 'roles' and r.id = p.id",
  "where p.collection = 'profiles' and (p.data->>'name' ilike '%<name>%' or p.data->>'phone' like '%<phone>%');",
]));

C.push(H2('مصادر المعرفة في المستودع'));
C.push(table(['الملف', 'المحتوى'], [
  ['docs/دليل_نقل_النظام_لقسم_IT.docx', 'هذا الدليل'],
  ['docs/تسليم_IT.md', 'نسخة نصية مختصرة من دليل التسليم'],
  ['docs/سجل_المشروع.md', 'تاريخ كل طلب وقرار وإصدار منذ بداية المشروع'],
  ['دليل_النشر.md', 'إعداد النظام من الصفر على Supabase و GitHub'],
  ['CLAUDE.md و README.md', 'هيكل الملفات وقواعد التطوير'],
  ['supabase/*.sql', 'هيكل قاعدة البيانات والصلاحيات، قابلة لإعادة التشغيل؛ upgrade_all.sql يجمع آخر القواعد'],
  ['tools/export_all.py', 'التصدير الكامل'],
], [3600, W - 3600]));

// 10 open
C.push(H1('10. أعمال مفتوحة وقت التسليم'));
C.push(P('هذه أعمال تشغيلية يقوم بها مدير القسم من داخل التطبيق، ولا تخص IT:'));
C.push(...[
  'اعتماد قائمة المنتجات والمنافسين الحقيقية (الحالية افتراضية).',
  'تحديد أيام الزيارة للفروع، ومراجعة الفروع الخمسة المكررة برقم العميل.',
  'اعتماد القيم الافتراضية للدوام والحوافز.',
  'تفعيل قراءة الصور بالذكاء الاصطناعي (اختياري، يتطلب مفتاح Claude API ونشر دالة shelf-ai).',
].map((t) => B(t)));

// 10 sign-off
C.push(new Paragraph({ children: [new PageBreak()] }));
C.push(H1('11. محضر التسليم والاستلام'));
C.push(table(['#', 'البند', 'المسؤول', 'التاريخ', '✓'], [
  ['1', 'تجهيز منظمتي GitHub و Supabase وسجل DNS', 'IT', '', '☐'],
  ['2', 'نقل مشروع Supabase لمنظمة الشركة', 'مدير القسم', '', '☐'],
  ['3', 'الترقية لخطة Pro', 'IT', '', '☐'],
  ['4', 'تشغيل سكربت التصدير ومطابقة الأعداد وحفظ الملف', 'IT', '', '☐'],
  ['5', 'نقل مستودع GitHub لمنظمة الشركة', 'مدير القسم', '', '☐'],
  ['6', 'إيقاف النسخة التجريبية على Claude', 'مدير القسم', '', '☐'],
  ['7', 'تفعيل merch.qaryah.sa و HTTPS وجعل المستودع خاصاً', 'IT', '', '☐'],
  ['8', 'حماية الفرع main وتنظيف السجل من data/', 'IT', '', '☐'],
  ['9', 'إرسال رسالة إعادة التثبيت لجميع المستخدمين', 'IT عبر المشرفين', '', '☐'],
  ['10', 'اكتمال إعادة التثبيت لدى جميع المستخدمين', 'IT والمشرفون', '', '☐'],
  ['11', 'تغيير كلمة مرور قاعدة البيانات وإلغاء المفاتيح القديمة', 'IT', '', '☐'],
  ['12', 'إنشاء حساب it_admin وتعيين كلمة مرور جديدة لمدير القسم', 'IT', '', '☐'],
  ['13', 'إزالة صلاحيات مدير القسم من منظمتي GitHub و Supabase', 'IT', '', '☐'],
  ['14', 'اجتياز اختبارات التحقق الثمانية', 'IT', '', '☐'],
], [500, 4638, 2000, 1700, 800]));
C.push(gap(360));

const sigW = W / 2;
const sigCell = (title) => new TableCell({ width: { size: sigW, type: WidthType.DXA },
  margins: { top: 120, bottom: 120, left: 160, right: 160 },
  borders: { top: { style: BorderStyle.SINGLE, size: 12, color: RED }, bottom: thin, left: thin, right: thin },
  shading: { type: ShadingType.CLEAR, fill: CREAM2, color: 'auto' },
  children: [
    P(title, { bold: true, color: RED, size: 24, after: 200 }),
    P('الاسم: ……………………………………………', { after: 220 }),
    P('المسمى الوظيفي: ………………………………', { after: 220 }),
    P('التوقيع: …………………………………………', { after: 220 }),
    P('التاريخ: ……… / ……… / 2026م', { after: 0 }),
  ] });
C.push(new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [sigW, sigW], visuallyRightToLeft: true,
  rows: [new TableRow({ cantSplit: true, children: [sigCell('المسلِّم: قسم البيض'), sigCell('المستلِم: قسم تقنية المعلومات')] })] }));
C.push(gap(240));
C.push(P('مرفقات: ملف التصدير الكامل (يُسلَّم منفصلاً بشكل محمي)، والمستودع البرمجي بما فيه docs/تسليم_IT.md و دليل_النشر.md و docs/سجل_المشروع.md.', { color: MUTED, size: 20 }));


// ---------- document ----------
const numbering = { config: [
  { reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.START,
    style: { paragraph: { indent: { start: 500, hanging: 280 } }, run: { color: RED } } }] },
  ...numRefs.map((ref) => ({ reference: ref, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START,
    style: { paragraph: { indent: { start: 500, hanging: 360 } }, run: { color: RED, bold: true, font: FONT } } }] })),
] };

const doc = new Document({
  creator: 'قسم البيض – شركة القرية', title: 'دليل نقل نظام متابعة المنسقين إلى قسم تقنية المعلومات',
  styles: {
    default: { document: { run: { font: FONT, size: 22 }, paragraph: { bidirectional: true } },
      heading1: { run: { font: FONT, size: 30, bold: true, color: RED }, paragraph: { spacing: { before: 360, after: 160 }, keepNext: true } },
      heading2: { run: { font: FONT, size: 25, bold: true, color: RED2 }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true } },
    },
  },
  numbering,
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134, header: 500, footer: 400 } },
      bidi: true },
    headers: { default: header }, footers: { default: footer },
    children: C,
  }],
});
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(OUT, b); console.log('wrote', OUT); });
