# مصر — رحلة بالتمرير

موقع تعريفي بصري (scrollytelling) عن مصر، مكتوب بـHTML وCSS وJavaScript فقط، بلا مكتبات ولا خطوة بناء.
الواجهة عربية من اليمين إلى اليسار، ومبنية للهاتف أولًا، وتُحترم فيها إعدادات تقليل الحركة في النظام.

**التشغيل:** افتح `index.html` مباشرة، أو `python3 -m http.server` داخل المجلد. لا يحتاج خادمًا خاصًا.

---

## 1. بنية الملفات

```
index.html              كل المحتوى في صفحة واحدة
assets/css/fonts.css    @font-face للخطوط المحلية (مع unicode-range لكل مجموعة)
assets/css/site.css     كل التنسيقات: رموز، شبكة، فصول، حركة
assets/js/site.js       محرك التمرير (~5 ك.ب)
assets/fonts/           Amiri + IBM Plex Sans Arabic + IBM Plex Mono (woff2، مستضافة محليًا)
assets/img/             ثماني صور، لكل صورة مقاسان (طولي للهاتف، عرضي للشاشة) وحجمان لكل مقاس
```

---

## 2. كيف تعمل الحركة

### 2.1 محرك واحد بدل مستمعات كثيرة

كل الحركة تمر عبر دالة واحدة تعمل داخل `requestAnimationFrame`، ولا يعمل شيء خارجها:

```js
const onScroll = () => {
  if (pending) return;      // إطار واحد لكل حدث تمرير
  pending = true;
  requestAnimationFrame(paint);
};
```

عند التحميل (وعند تغيير حجم النافذة) تُقاس مواضع الفصول مرة واحدة وتُحفظ: أعلى كل فصل، وارتفاعه ناقص الشاشة.
داخل `paint` لا تُقرأ أي أبعاد من الصفحة — القراءة الوحيدة هي `scrollY` — لذلك لا يحدث *layout thrashing*:
لا يتغير التصميم ثم يُقرأ ثم يتغير مرة أخرى في نفس الإطار.

كل فصل يُحوَّل إلى نسبة تقدّم من ٠ إلى ١:

```js
const p = (y - chapter.top) / chapter.span;   // 0 عند بداية التثبيت، 1 عند نهايته
```

ثم تُطبَّق النسبة على ثلاث طبقات فقط: الصورة، حجاب التعتيم، والنصوص.

### 2.2 التثبيت بـ`position: sticky` لا بخطف التمرير

كل فصل ارتفاعه ١٩٠–٢١٠ من ارتفاع الشاشة، وداخله مسرح `position: sticky` بطول شاشة واحدة.
النتيجة: الصفحة تتمرّر طبيعيًا (لا `preventDefault`، ولا تمرير مزيّف)، لكن الصورة تبقى ثابتة على الشاشة
بينما تمرّ النصوص — وهو ما يجعل الحركة تبدو سينمائية. التثبيت نفسه ينفّذه المتصفح على خيط التكوين،
فلا يكلّف الجافاسكريبت شيئًا.

### 2.3 حركة الكاميرا: تحريك وتحجيم فقط

```js
const ty = (0.5 - q) * 7.5;      // إزاحة رأسية بسيطة (parallax)
const sc = 1.07 - 0.07 * q;      // تحجيم بطيء من 1.07 إلى 1.00
media.style.transform = `translate3d(0, ${ty}%, 0) scale(${sc})`;
```

الصورة داخل حاوية `inset: -9% -6%` — أكبر من المسرح — حتى لا تظهر حواف فارغة أثناء الإزاحة.
لا تُحرَّك أبدًا خصائص تُجبر المتصفح على إعادة التصميم (`top`، `height`، `margin`)، ولا تُستخدم
`filter: blur()` أو `backdrop-filter` على مساحات كبيرة: هذه هي الأسباب الأولى للتقطيع على أندرويد متوسط.

### 2.4 الانتقال بين الفصول: ذوبان عبر الأسود

فوق كل صورة طبقتان:

- `.ch__veil` — تدرّج ثابت يضمن قراءة النص فوق أي صورة (لا يتغير).
- `.ch__shade` — لون أسود صافٍ، تتغير شفافيته من ١ إلى ٠ ثم إلى ١ مع تقدّم الفصل.

```js
const open = smooth(0.02, 0.24, q) * (1 - smooth(0.8, 0.99, q));
shade.style.opacity = 1 - open;
```

فيبدو كل فصل كأنه يظهر من العتمة ويعود إليها، بدل قطع مفاجئ بين صورتين. الفصل التالي يبدأ أسود بالكامل،
ثم تتضح صورته — وهذا هو "القطع" السينمائي.

### 2.5 ظهور النصوص سطرًا سطرًا — ولماذا لا تُقسَّم الحروف

كل سطر مكتوب يدويًا داخل قناع:

```html
<span class="ln"><span>كلُّ شيء</span></span>
```

القناع `overflow: hidden`، والداخلي ينتقل من `translate3d(0, 112%, 0)` إلى `0`، بتأخير متزايد عبر
`--d` لكل سطر. هذا يعطي إحساس الكتابة دون أي مكتبة.

**مهم:** الحروف العربية متصلة، وتقسيم الكلمة إلى حروف منفصلة يكسر الرسم ويحوّلها إلى حروف معزولة.
لذلك تُحرَّك السطور كوحدة واحدة، ولا تُستخدم أبدًا حركة "حرف بحرف". ولهذا أيضًا لا تُضاف
`letter-spacing` إلى أي نص عربي — تُستخدم فقط في الأرقام والأرقام اللاتينية.

### 2.6 العدّادات

كل رقم يحمل هدفه في `data-to`، ويُنسَّق بـ`Intl.NumberFormat("ar-EG")` فتظهر الأرقام الهندية
بالفاصل العربي: ٦٬٦٥٠ و١٠٫٢٣ و١٤٦٫٦. العدّ يتوقف عند أول ظهور للفصل ولا يعيد نفسه، ويستخدم
`easeOutQuart` ليتوقف الرقم بنعومة بدل أن يقطع.

### 2.7 الخاتمة

إطار الصورة ينكمش ويتحرك أعلى الشاشة بينما يظهر النص تحته — تحويلان فقط
(`scale` و`translate3d`) على عنصر واحد، ثم تُترك الصفحة لتُكمل على الورق.

---

## 3. الأداء

| القرار | السبب |
| --- | --- |
| `transform` و`opacity` فقط | يُنفَّذان على خيط التكوين، بلا إعادة تصميم أو رسم |
| قياس مرة واحدة + `scrollY` فقط داخل الإطار | يمنع *layout thrashing* |
| لا `will-change` دائم على الصور الكبيرة | كل طبقة معلَّمة تعني ذاكرة إضافية؛ ستّ صور بشاشة كاملة تُرهق هاتفًا متوسطًا |
| `contain: paint` على المسرح | يحصر إعادة الرسم داخل الفصل |
| `loading="lazy"` + `decoding="async"` لكل صورة ما عدا الأولى | الصفحة تبدأ بصورتين فقط |
| صور WebP بأربعة أحجام ومقاسين | الهاتف يحمّل ٥٤٠–٨١٠ بكسل (~٦٠–١٦٠ ك.ب)، والشاشة الكبيرة ١٢٨٠–١٩٠٠ |
| قصّ يدوي لكل صورة (طولية للهاتف، عرضية للشاشة) | التركيب يبقى صحيحًا على المقاسين بدل قصّ آلي |
| خطوط woff2 محلية مع `unicode-range` | لا طلب خارجي، ولا وميض نص، والعربي فقط يُحمَّل عند الحاجة |
| `preload` للخطين الأساسيين ولصورة الغلاف | أول شاشة تكتمل بسرعة |
| بلا مكتبات | لا شيء يُحلَّل أو يُنفَّذ قبل أول رسم |

الوزن الكلي للمجلد ~٤ م.ب (كل الأحجام)، لكن ما تحمّله الصفحة فعليًا على هاتف ~٦٠٠ ك.ب للصور + ٢٦٠ ك.ب خطوط.

---

## 4. تقليل الحركة وإمكانية الوصول

- `@media (prefers-reduced-motion: reduce)` تلغي التثبيت والتحريك: يصبح كل فصل بطاقة عادية
  (صورة ثم نص)، وتظهر كل السطور والعدّادات بقيمها النهائية. الجافاسكريبت يقرأ نفس الإعداد
  عبر `matchMedia` ويتوقف عن تشغيل حلقة التمرير أصلًا.
- يعمل الموقع بلا جافاسكريبت: الأصناف `no-js` تُظهر كل المحتوى وتُخفي حجاب التعتيم.
- عناصر `<section>` دلالية، عنوان `h1` واحد، `aria-label` للقائمة، رابط "تجاوز إلى الرحلة"،
  حالات `:focus-visible` واضحة، ونص بديل وصفي لكل صورة.
- النص فوق الصور محمي بتدرّج ثابت + ظل نصي، لا يعتمد على سطوع الصورة.

---

## 5. نظام الخطوط واللون

| الدور | الخط | الاستخدام |
| --- | --- | --- |
| عرض | **Amiri** (خالد حسني، OFL) | العنوان الرئيسي، عناوين الفصول، الاقتباس، الأرقام |
| نص | **IBM Plex Sans Arabic** (IBM، OFL) | كل النصوص التوضيحية والواجهة |
| أرقام لاتينية | **IBM Plex Mono** | أرقام الفصول (01–06)، الترويسة، التذييل |

اللون: حبر `#08080a`، ورق `#f1e9da`، لهجة طينية `#c25b33`. لا شيء غير ذلك — اللهجة تُستخدم
في الأرقام والخط الفاصل والمؤشر النشط فقط.

---

## 6. تعديل المحتوى

- **الاسم والسطر التعريفي:** في `index.html`، ابحث عن `يوسف أحمد` (يظهر في الغلاف وفي الخاتمة وفي التذييل).
- **نص أي فصل:** كل فصل `<section class="ch">` ويحتوي على عنوان مقسوم إلى سطور `<span class="ln">`.
  أضف سطرًا جديدًا بنفس النمط، وأعطه تأخيرًا `style="--d: 0.08s"` أكبر من السابق.
- **رقم:** `<span class="num" data-to="6650" data-dec="0">` — `data-dec` لعدد المنازل العشرية.
- **صورة:** استبدل ملفات `assets/img/<name>-{m,d}-{width}.webp` بنفس الأسماء، وحدّث `width`/`height`
  في وسم `img` إن تغيّر المقاس.
- **تحديث ملف CSS أو JS:** ارفع رقم `?v=` في وسوم `<link>` و`<script>` داخل `index.html` حتى لا يعرض
  المتصفح نسخة قديمة من الذاكرة.

---

## 7. المصادر والاعتمادات

| المعلومة | القيمة | المصدر |
| --- | --- | --- |
| طول النيل | ٦٦٥٠ كم | Encyclopaedia Britannica, *Nile River* |
| الهرم الأكبر | ١٤٦٫٦ م أصليًا، ١٣٨٫٥ م اليوم، القاعدة ٢٣٠٫٣٣ م، ٢٫٣ مليون كتلة، حوالي ٢٦٠٠ ق.م | Wikipedia, *Great Pyramid of Giza* |
| قناع توت عنخ آمون | ١٠٫٢٣ كجم، طبقتان من الذهب، ٢٣ قيراطًا، عُثر على المقبرة ١٩٢٢ | Wikipedia, *Mask of Tutankhamun* |
| القاهرة | تأسست ٩٦٩م (الفاطميون)، الأزهر ٩٧٠–٩٧٢ | Wikipedia, *Cairo* |
| أبو سمبل | نُحت حوالي ١٢٦٤ ق.م، حملة اليونسكو ١٩٦٠، ٥٠ دولة، النقل ٦٤ م أعلى و١٨٠ م للداخل، الافتتاح ٢٢ سبتمبر ١٩٦٨ | UNESCO World Heritage Centre, *Working Together: Abu Simbel* |
| مقولة هيرودوت | «مصر هبة النيل» | هيرودوت، *التاريخ*، الكتاب الثاني |

**الصور:** ثماني صور من [Unsplash](https://unsplash.com/license) (رخصة تسمح الاستخدام المجاني مع ذكر
المصوّر). أسماء المصورين وروابطهم في تذييل الصفحة وفي `index.html`.

**الخطوط:** Amiri — خالد حسني؛ IBM Plex Sans Arabic وIBM Plex Mono — IBM. كلها برخصة SIL Open Font License.

---

## 8. Technique summary (English)

A single-page scroll narrative in plain HTML/CSS/JS — no framework, no build step.

- **One rAF loop.** Section offsets are measured once; inside the frame only `scrollY` is read, so no
  layout is invalidated mid-frame. One `requestAnimationFrame` per scroll event.
- **Sticky stages, not scroll-jacking.** Each chapter is a tall section containing a `position: sticky`
  stage; the browser pins it on the compositor while the copy scrolls past.
- **Progress-driven camera.** Per-chapter progress `0→1` maps to a `translate3d` + `scale` pair on the
  image inside an oversized container, so no gaps appear at the edges.
- **Dissolve through black.** A separate shade layer's opacity goes 1 → 0 → 1 across the chapter, so
  chapters emerge from and sink back into black instead of cutting hard.
- **Line masks.** Copy lines are authored by hand and revealed by translating an inner span inside an
  `overflow:hidden` line. Arabic is never split per letter (that breaks the connected script), and
  `letter-spacing` is never applied to Arabic.
- **Counters** use `Intl.NumberFormat("ar-EG")` for Arabic-Indic digits, run once per chapter, eased.
- **Only `transform` and `opacity` animate.** No blur, no `backdrop-filter`, no permanent
  `will-change` on full-screen images; `contain: paint` on each stage.
- **`prefers-reduced-motion`** turns the film into a book: no pinning, no parallax, no counters, all
  content at rest. The site also reads correctly with JavaScript disabled.
- **Art direction per breakpoint:** every photo ships as a portrait crop for phones and a landscape
  crop for desktop, in four widths of WebP.
