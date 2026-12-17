/* =============================================================
   «معاً نقرأ» — بيانات المنهج التعليمي
   تعليم قراءة اللغة العربية للأطفال من الصفر إلى الإتقان
   ============================================================= */

/* أرقام عربية-هندية */
const AR_DIGITS = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

/* إزالة التشكيل والتطويل (للنطق وللبناء) */
const stripTashkeel = (s) => s.replace(/[\u064B-\u0652\u0670\u0640]/g, '');

/* تحويل الأرقام إلى صيغة مقروءة (بسيط) */
const AR_WORDS = {
  0: 'صفر', 1: 'واحد', 2: 'اثنان', 3: 'ثلاثة', 4: 'أربعة', 5: 'خمسة', 6: 'ستة',
  7: 'سبعة', 8: 'ثمانية', 9: 'تسعة', 10: 'عشرة', 11: 'أحد عشر', 12: 'اثنا عشر',
  13: 'ثلاثة عشر', 14: 'أربعة عشر', 15: 'خمسة عشر', 16: 'ستة عشر', 17: 'سبعة عشر',
  18: 'ثمانية عشر', 19: 'تسعة عشر', 20: 'عشرون', 28: 'ثمانية وعشرون',
};

/* مواضع الحرف */
const POSITIONS = [
  { key: 'iso', name: 'منفصل', hint: 'مفردًا، إذا لم يكن قبله ولا بعده حرف' },
  { key: 'init', name: 'في أول الكلمة', hint: 'يتصل بما بعده' },
  { key: 'med', name: 'في وسط الكلمة', hint: 'يتصل بما قبله وما بعده' },
  { key: 'fin', name: 'في آخر الكلمة', hint: 'يتصل بما قبله فقط' },
];

/* الحروف الثمانية والعشرون */
const LETTERS = [
  { ch: 'ا', name: 'ألف',  word: 'أَب',        emoji: '👨', meaning: 'وَالِدُكَ',   noJoin: true,
    forms: { iso: 'ا', init: 'ا', med: 'ـا', fin: 'ـا' }, ctx: { init: 'أَب 👨', iso: 'أَحَد ⭐' } },
  { ch: 'ب', name: 'باء',  word: 'بَاب',       emoji: '🚪', meaning: 'نَدْخُلُ مِنْهُ', forms: { iso: 'ب', init: 'بـ', med: 'ـبـ', fin: 'ـب' },
    ctx: { init: 'بَاب 🚪', med: 'صَباح 🌅', fin: 'كَلْب 🐕' } },
  { ch: 'ت', name: 'تاء',  word: 'تُفّاح',     emoji: '🍎', meaning: 'فاكِهَةٌ حُلوّة', forms: { iso: 'ت', init: 'تـ', med: 'ـتـ', fin: 'ـت' },
    ctx: { init: 'تُفّاح 🍎', med: 'كَتَبَ ✍️', fin: 'بَيْت 🏠' } },
  { ch: 'ث', name: 'ثناء', word: 'ثَعْلَب',    emoji: '🦊', meaning: 'حَيَوانٌ ذَكِيّ', forms: { iso: 'ث', init: 'ثـ', med: 'ـثـ', fin: 'ـث' },
    ctx: { init: 'ثَعْلَب 🦊' } },
  { ch: 'ج', name: 'جيم',  word: 'جَمَل',      emoji: '🐫', meaning: 'يَحْمِلُ الأثقال', forms: { iso: 'ج', init: 'جـ', med: 'ـجـ', fin: 'ـج' },
    ctx: { init: 'جَمَل 🐫' } },
  { ch: 'ح', name: 'حاء',  word: 'حِصان',      emoji: '🐴', meaning: 'يَركبُه النّاس', forms: { iso: 'ح', init: 'حـ', med: 'ـحـ', fin: 'ـح' },
    ctx: { init: 'حِصان 🐴', med: 'سَحَاب ☁️' } },
  { ch: 'خ', name: 'خاء',  word: 'خُروف',      emoji: '🐑', meaning: 'حَيَوانٌ مُفْتَحِر', forms: { iso: 'خ', init: 'خـ', med: 'ـخـ', fin: 'ـخ' },
    ctx: { init: 'خُروف 🐑' } },
  { ch: 'د', name: 'دال',  word: 'دُبّ',        emoji: '🐻', meaning: 'حَيَوانٌ قَوِيّ', noJoin: true,
    forms: { iso: 'د', init: 'دـ', med: 'ـدـ', fin: 'ـد' }, ctx: { init: 'دُبّ 🐻', med: 'مَدْرَسَة 🏫', fin: 'وَلَد 👦' } },
  { ch: 'ذ', name: 'ذال',  word: 'ذِئْب',      emoji: '🐺', meaning: 'حَيَوانٌ مُفْتَرِس', noJoin: true,
    forms: { iso: 'ذ', init: 'ذـ', med: 'ـذـ', fin: 'ـذ' }, ctx: { init: 'ذِئْب 🐺' } },
  { ch: 'ر', name: 'راء',  word: 'رَجُل',      emoji: '👨', meaning: 'إِنْسانٌ كَبير', noJoin: true,
    forms: { iso: 'ر', init: 'رـ', med: 'ـرـ', fin: 'ـر' }, ctx: { init: 'رَجُل 👨', med: 'مَدْرَسَة 🏫', fin: 'بَحْر 🌊' } },
  { ch: 'ز', name: 'زاي',  word: 'زَهْرَة',     emoji: '🌸', meaning: 'تُزَيِّنُ البُسْتان', noJoin: true,
    forms: { iso: 'ز', init: 'زـ', med: 'ـزـ', fin: 'ـز' }, ctx: { init: 'زَهْرَة 🌸' } },
  { ch: 'س', name: 'سين',  word: 'سَمَك',      emoji: '🐟', meaning: 'يَعيشُ في الماء', forms: { iso: 'س', init: 'سـ', med: 'ـسـ', fin: 'ـس' },
    ctx: { init: 'سَمَك 🐟', med: 'مَسْجِد 🕌', fin: 'فَرَس 🐴' } },
  { ch: 'ش', name: 'شين',  word: 'شَمْس',      emoji: '☀️', meaning: 'تُشْرِقُ نَهارًا', forms: { iso: 'ش', init: 'شـ', med: 'ـشـ', fin: 'ـش' },
    ctx: { init: 'شَمْس ☀️', med: 'مَشْكَلَة 🧩' } },
  { ch: 'ص', name: 'صاد',  word: 'صَقْر',      emoji: '🦅', meaning: 'يَطيرُ عاليًا', forms: { iso: 'ص', init: 'صـ', med: 'ـصـ', fin: 'ـص' },
    ctx: { init: 'صَقْر 🦅', med: 'مِصْبَاح 🔦' } },
  { ch: 'ض', name: 'ضاد',  word: 'ضِفْدَع',    emoji: '🐸', meaning: 'يَقْفِزُ في الماء', forms: { iso: 'ض', init: 'ضـ', med: 'ـضـ', fin: 'ـض' },
    ctx: { init: 'ضِفْدَع 🐸', med: 'فَضَاء 🌌' } },
  { ch: 'ط', name: 'طاء',  word: 'طَائِر',     emoji: '🐦', meaning: 'يَصِدِّقُ صَوْتَهُ', forms: { iso: 'ط', init: 'طـ', med: 'ـطـ', fin: 'ـط' },
    ctx: { init: 'طَائِر 🐦', med: 'مَطَر 🌧️' } },
  { ch: 'ظ', name: 'ظاء',  word: 'ظَبَى',      emoji: '🦌', meaning: 'حَيَوانٌ رَشيِق', forms: { iso: 'ظ', init: 'ظـ', med: 'ـظـ', fin: 'ـظ' },
    ctx: { init: 'ظَبَى 🦌' } },
  { ch: 'ع', name: 'عين',  word: 'عِصْفُور',    emoji: '🐤', meaning: 'صَغيرٌ يُغَرِّد', forms: { iso: 'ع', init: 'عـ', med: 'ـعـ', fin: 'ـع' },
    ctx: { init: 'عِصْفُور 🐤', med: 'سَعَادَة 😊', fin: 'ضِفْدَع 🐸' } },
  { ch: 'غ', name: 'غين',  word: 'غَيْم',       emoji: '☁️', meaning: 'سَحابٌ أبيض', forms: { iso: 'غ', init: 'غـ', med: 'ـغـ', fin: 'ـغ' },
    ctx: { init: 'غَيْم ☁️', med: 'مُغامَرَة 🗺️' } },
  { ch: 'ف', name: 'فاء',  word: 'فِيل',        emoji: '🐘', meaning: 'أَكبَرُ الحَيَوانات', forms: { iso: 'ف', init: 'فـ', med: 'ـفـ', fin: 'ـف' },
    ctx: { init: 'فِيل 🐘', med: 'ضِفْدَع 🐸', fin: 'خُروف 🐑' } },
  { ch: 'ق', name: 'قاف',  word: 'قَلَم',       emoji: '✏️', meaning: 'نَكْتُبُ بِهِ', forms: { iso: 'ق', init: 'قـ', med: 'ـقـ', fin: 'ـق' },
    ctx: { init: 'قَلَم ✏️', med: 'عَقْرَب 🕷️', fin: 'بَرَق ⚡' } },
  { ch: 'ك', name: 'كاف',  word: 'كِتاب',      emoji: '📖', meaning: 'فيهِ الكَلام', forms: { iso: 'ك', init: 'كـ', med: 'ـكـ', fin: 'ـك' },
    ctx: { init: 'كِتاب 📖', med: 'مَكْتَبَة 🏛️', fin: 'سَمَك 🐟' } },
  { ch: 'ل', name: 'لام',  word: 'لَيْمون',     emoji: '🍋', meaning: 'حامِضٌ ولَذيذ', forms: { iso: 'ل', init: 'لـ', med: 'ـلـ', fin: 'ـل' },
    ctx: { init: 'لَيْمون 🍋', med: 'مَدْرَسَة 🏫', fin: 'قَلَم ✏️' } },
  { ch: 'م', name: 'ميم',  word: 'مَدْرَسَة',   emoji: '🏫', meaning: 'مَكانُ التَّعَلُّم', forms: { iso: 'م', init: 'مـ', med: 'ـمـ', fin: 'ـم' },
    ctx: { init: 'مَدْرَسَة 🏫', med: 'عَمَل 🛠️', fin: 'جَمَل 🐫' } },
  { ch: 'ن', name: 'نون',  word: 'نَجْمَة',     emoji: '⭐', meaning: 'نُؤَمِّلُها لَيْلاً', forms: { iso: 'ن', init: 'نـ', med: 'ـنـ', fin: 'ـن' },
    ctx: { init: 'نَجْمَة ⭐', med: 'صَنْدَوْق 📦', fin: 'مَكَان 📍' } },
  { ch: 'ه', name: 'هاء',  word: 'هِلَال',      emoji: '🌙', meaning: 'يَقولُه النّاسُ للمَلالِد', forms: { iso: 'ه', init: 'هـ', med: 'ـهـ', fin: 'ـه' },
    ctx: { init: 'هِلَال 🌙', med: 'سَهْل ⭐', fin: 'وَجْه 👤' } },
  { ch: 'و', name: 'واو',  word: 'وَلَد',       emoji: '👦', meaning: 'صَغيرٌ يَكبُر', noJoin: true,
    forms: { iso: 'و', init: 'وـ', med: 'ـوـ', fin: 'ـو' }, ctx: { init: 'وَلَد 👦', med: 'فَوْق ⬆️' } },
  { ch: 'ي', name: 'ياء',  word: 'يَد',         emoji: '✋', meaning: 'نُمْسِكُ بِها الأشياء', forms: { iso: 'ي', init: 'يـ', med: 'ـيـ', fin: 'ـي' },
    ctx: { init: 'يَد ✋', med: 'صَيْف 🏖️' } },
];

/* الحركات */
const HARAKAT = [
  { mark: 'َ', name: 'الفتحة',  ex: 'بَ',  exWord: 'كِتَاب', desc: 'صَوتٌ مُفْتوحٌ يُنقَد مِن أعلى الحَرَكَة', color: '#e8590c' },
  { mark: 'ِ', name: 'الكسرة',  ex: 'بِ',  exWord: 'حِصان', desc: 'صَوتٌ مِن أسفَل الحَرَكَة', color: '#1c7ed6' },
  { mark: 'ُ', name: 'الضَمّة',  ex: 'بُ',  exWord: 'عِصْفُور', desc: 'صَوتٌ مُدَوَّرٌ مِن فَوْق الحَرَكَة', color: '#2f9e44' },
  { mark: 'ْ', name: 'السُّكون', ex: 'بْ',  exWord: 'جَمَل', desc: 'حَرَكَةٌ غائِبَة: نُنطِقُ الحَرْفَ بِلا تَشْكيل', color: '#7048e8' },
  { mark: 'ّ', name: 'الشَّدّة', ex: 'جَدّ', exWord: 'لُغَة', desc: 'تَقْوِيَةُ الحَرَكَة: نُنطِقُها مَرَّتَيْن', color: '#c2255c' },
];

/* كلمات صغيرة */
const WORDS = [
  { w: 'بَحْر',   e: '🌊', m: 'ماءٌ وَاسِع' },
  { w: 'فِيل',    e: '🐘', m: 'حَيَوانٌ كَبِير' },
  { w: 'سَمَك',   e: '🐟', m: 'يَعيشُ في الماء' },
  { w: 'قَمَر',   e: '🌙', m: 'يُضِيءُ اللَّيْل' },
  { w: 'كَلْب',   e: '🐕', m: 'حَيَوانٌ أَليف' },
  { w: 'نَهْر',   e: '🏞️', m: 'ماءٌ يَجْرِي' },
  { w: 'شَمْس',   e: '☀️', m: 'تُشْرِقُ نَهارًا' },
  { w: 'وَرْدَة',  e: '🌹', m: 'زَهْرَةٌ جَميلَة' },
  { w: 'جَبَل',   e: '⛰️', m: 'مَكانٌ مُرْتَفِع' },
  { w: 'حِصَان',  e: '🐴', m: 'يَركبُه النّاس' },
  { w: 'صَقْر',   e: '🦅', m: 'يَطيرُ عاليًا' },
  { w: 'عَمَل',   e: '🛠️', m: 'نَعملُ به' },
  { w: 'طَائِر',  e: '🐦', m: 'يُغَرِّدُ في الصَّباح' },
  { w: 'ظَبَى',   e: '🦌', m: 'حَيَوانٌ رَشيِق' },
  { w: 'عَسَل',   e: '🍯', m: 'طَعامُ النَّحْل' },
  { w: 'غَيْم',   e: '☁️', m: 'سَحابٌ أَبيض' },
  { w: 'قَلَم',   e: '✏️', m: 'نَكْتُبُ بِهِ' },
  { w: 'مَدْرَسَة', e: '🏫', m: 'مَكانُ التَّعَلُّم' },
  { w: 'نَجْمَة',  e: '⭐', m: 'نُؤَمِّلُها لَيْلاً' },
  { w: 'وَلَد',   e: '👦', m: 'صَغيرٌ يَكبُر' },
  { w: 'تُفّاح',  e: '🍎', m: 'فاكِهَةٌ حُلوّة' },
  { w: 'بَاب',    e: '🚪', m: 'نَدْخُلُ مِنْهُ' },
  { w: 'دُبّ',    e: '🐻', m: 'حَيَوانٌ قَوِيّ' },
  { w: 'خُروف',  e: '🐑', m: 'حَيَوانٌ صَغير' },
  { w: 'زَهْرَة',  e: '🌸', m: 'تُزَيِّنُ البُسْتان' },
  { w: 'ثَعْلَب',  e: '🦊', m: 'ذَكِيٌّ وخَبير' },
  { w: 'جَمَل',   e: '🐫', m: 'يَحْمِلُ الأثقال' },
  { w: 'رَجُل',   e: '👨', m: 'إِنْسانٌ كَبير' },
  { w: 'ضِفْدَع',  e: '🐸', m: 'يَقْفِزُ في الماء' },
  { w: 'لَيْمون',  e: '🍋', m: 'حامِضٌ ولَذيذ' },
  { w: 'كِتَاب',  e: '📖', m: 'فيهِ الكَلام' },
  { w: 'يَد',     e: '✋', m: 'نُمْسِكُ بِها الأشياء' },
  { w: 'فَوْق',   e: '⬆️', m: 'في العُلوّ' },
  { w: 'صَيْف',   e: '🏖️', m: 'فَصْلٌ حَارّ' },
];

/* كلمات مبسّطة (بلا تشكيل) تُستخدَم في «بناء الكلمة» */
const SIMPLE_WORDS = WORDS.map((w) => ({ w: w.w, plain: stripTashkeel(w.w), e: w.e, m: w.m }));

/* المدود (أ، و، ي) */
const MADD = [
  {
    key: 'ا', name: 'المَدّ بالألف', mark: 'ا', color: '#e8590c',
    rule: 'ألفٌ ساكنةٌ يَسبقُها حَرَكَةٌ فَتَتَمَدَّدُ الصَّوْت',
    words: [
      { w: 'بَاب', e: '🚪', m: 'نَدْخُلُ مِنْهُ' },
      { w: 'جَال', e: '🧳', m: 'سَافَرَ بِهِ' },
      { w: 'حَجَر', e: '🪨', m: 'مِنَ الأرض' },
      { w: 'سَامِي', e: '🧒', m: 'اسْمُ وَلَد' },
      { w: 'نَار', e: '🔥', m: 'تُضِيءُ البيت' },
    ],
  },
  {
    key: 'و', name: 'المَدّ بالواو', mark: 'و', color: '#2f9e44',
    rule: 'واوٌ ساكنةٌ يَسبقُها ضَمَّةٌ فَتَتَمَدَّدُ الصَّوْت',
    words: [
      { w: 'نُور', e: '💡', m: 'يُضيءُ البيت' },
      { w: 'عُصْفُور', e: '🐤', m: 'صَغيرٌ يُغَرِّد' },
      { w: 'وَلَد', e: '👦', m: 'صَغيرٌ يَكبُر' },
      { w: 'فُول', e: '🫘', m: 'طَعامٌ مَفْلُوح' },
      { w: 'سُور', e: '🧱', m: 'حائطٌ يَحْمِي' },
    ],
  },
  {
    key: 'ي', name: 'المَدّ بالياء', mark: 'ي', color: '#1c7ed6',
    rule: 'ياءٌ ساكنةٌ يَسبقُها كَسْرَةٌ فَتَتَمَدَّدُ الصَّوْت',
    words: [
      { w: 'كَبِير', e: '🐘', m: 'أَكْمَلُ الصَّغير' },
      { w: 'مِفْتاح', e: '🔑', m: 'نَفْتَحُ بِهِ' },
      { w: 'قَلِيل', e: '🤏', m: 'لَيْسَ كَثيرًا' },
      { w: 'فَرِيق', e: '⚽', m: 'يَلْعَبُ مَعَهُ' },
      { w: 'سَعِيد', e: '😄', m: 'فَرِحٌ جَمِيل' },
    ],
  },
];

/* الحروف الناقصة */
const MISSING = [
  {
    key: 'ء', name: 'الهَمْزَة', color: '#c2255c', rule: 'حَرْفٌ يُنطَقُ هَمْزًا في أَوَّلِ الكَلِمَةِ وَفي آخِرِها',
    words: [
      { w: 'أَسَد', e: '🦁', m: 'مَلِكُ الغاب' },
      { w: 'سُؤال', e: '❓', m: 'نَسْأَلُ بِهِ' },
      { w: 'ماء', e: '💧', m: 'سَائلٌ شَفّاف' },
      { w: 'هَواء', e: '💨', m: 'ما حَوْلَنا' },
      { w: 'أَزْرَق', e: '🔵', m: 'لَوْنُ السَّماء' },
    ],
  },
  {
    key: 'ة', name: 'التّاء المَربُوطَة', color: '#0f766e', rule: 'تَاءٌ مَربُوطَةٌ تَقْبَلُ نُقُطتَيْنِ فَوْقَها',
    words: [
      { w: 'وَرْدَة', e: '🌹', m: 'زَهْرَةٌ جَميلَة' },
      { w: 'شَجَرَة', e: '🌳', m: 'نَباتٌ طَويل' },
      { w: 'مَدْرَسَة', e: '🏫', m: 'مَكانُ التَّعَلُّم' },
      { w: 'حُفْظَة', e: '🎒', m: 'نَحْفَظُ فيها' },
      { w: 'قِمَّة', e: '🏔️', m: 'أَعْلى الجَبَل' },
    ],
  },
  {
    key: 'ى', name: 'الأَلف المَقْصُورَة', color: '#7048e8', rule: 'ألفٌ مَقْصُورَةٌ تُنطَقُ ياءً هَانِئَةً وَبلا نُقُط',
    words: [
      { w: 'كَبِير', e: '🐘', m: 'أَكْمَلُ الصَّغير' },
      { w: 'صَغِير', e: '🐣', m: 'أَصْغَرُ الكِبار' },
      { w: 'حَسَن', e: '👍', m: 'جَمِيلٌ وَمُحْسَن' },
      { w: 'عَلِي', e: '🕌', m: 'اسْمٌ جَمِيل' },
      { w: 'سَعِيد', e: '😄', m: 'فَرِحٌ جَمِيل' },
    ],
  },
];

/* جمل قصيرة */
const SENTENCES = [
  { t: 'ذَهَبَ الوَلَدُ إلى المَدْرَسَةِ.', m: 'الولد ذهب إلى المدرسة.' },
  { t: 'أَكَلَ الطِّفْلُ تُفّاحَةً كَبيرَةً.', m: 'الطفل أكل تفاحة كبيرة.' },
  { t: 'شَرِبَتِ البَنْتُ حَليبًا.', m: 'البنت شربت حليبًا.' },
  { t: 'طَلَعَ الشَّمْسُ فَوْقَ الجَبَلِ.', m: 'طلعت الشمس فوق الجبل.' },
  { t: 'كَتَبَ الطِّفْلُ كِتابًا جَميلًا.', m: 'الطفل كتب كتابًا جميلًا.' },
  { t: 'أَحَبَّ الوَلَدُ أُمَّهُ.', m: 'أحب الولد أمه.' },
  { t: 'جَلَسَتِ البَنْتُ عَلى الكُرْسِيِّ.', m: 'جلست البنت على الكرسي.' },
  { t: 'أَخَذَتِ البَنْتُ كِتابًا مِنَ المُكْتَبَةِ.', m: 'أخذت البنت كتابًا من المكتبة.' },
  { t: 'أَشْرَقَتِ الشَّمْسُ بِالصَّباحِ.', m: 'أشرقت الشمس في الصباح.' },
  { t: 'فَازَ الوَلَدُ بِالجائِزَةِ.', m: 'فاز الولد بالجائزة.' },
  { t: 'رَأَى الطِّفْلُ القَمَرَ مِنَ النّافِذَةِ.', m: 'رأى الطفل القمر من النافذة.' },
  { t: 'اللُّغَةُ العَرَبِيَّةُ جَميلَةٌ.', m: 'اللغة العربية جميلة.' },
];

/* نصوص للطلاقة */
const PASSAGES = [
  {
    id: 'p1', title: 'رِحْلَةُ سَامي', level: 'المُسْتَوَى الأَوَّل', emoji: '🌳',
    text: 'ذَهَبَ سَامي مَعَ أَبيهِ إلى الحَقْلِ. أَخَذَ مِفْتاحَهُ ثُمَّ لَعِبَ بِالحِجارَةِ. عادَ سَامي إلى البَيْتِ وَهُوَ سَعِيدٌ.',
    plain: 'ذهب سامي مع أبيه إلى الحقل. أخذ مفتاحه ثم لعب بالحجارة. عاد سامي إلى البيت وهو سعيد.',
    qs: [
      { q: 'إلى أَيْنَ ذَهَبَ سَامي؟', options: ['إلى الحَقْل', 'إلى المَدْرَسَة', 'إلى البُسْتان'], answer: 0 },
      { q: 'ماذا أَخَذَ سَامي مَعَهُ؟', options: ['مِفْتاحَهُ', 'كُتُبَهُ', 'صُورَتَهُ'], answer: 0 },
      { q: 'كَيْفَ كانَ سَامي عِنْدَ العَوْدَة؟', options: ['سَعيدًا', 'حَزينًا', 'مُتْعِبًا'], answer: 0 },
    ],
  },
  {
    id: 'p2', title: 'يَوْمُ سَلْمى', level: 'المُسْتَوَى الثّانِي', emoji: '🏫',
    text: 'في الصَّباحِ تَقُومُ أُمُّ سَلْمى. تَأْكُلُ فُطُورَها ثُمَّ تَذْهَبُ إلى العَمَلِ. تَجْلِسُ سَلْمى فِي الصَّفِّ وَتَقْرَأُ قِصَّةً جَميلَةً.',
    plain: 'في الصباح تقوم أم سلمى. تأكل فطورها ثم تذهب إلى العمل. تجلس سلمى في الصف وتقرأ قصة جميلة.',
    qs: [
      { q: 'مَتى تَقُومُ أُمُّ سَلْمى؟', options: ['في الصَّباحِ', 'في المَساءِ', 'في اللَّيْلِ'], answer: 0 },
      { q: 'ماذا تَقْرَأُ سَلْمى في الصَّفِّ؟', options: ['قِصَّةً جَميلَةً', 'رِسَالَةً', 'لُعْبَةً'], answer: 0 },
      { q: 'أَيْنَ تَجْلِسُ سَلْمى؟', options: ['في الصَّفِّ', 'في المَدْرَسَةِ', 'في السُّوقِ'], answer: 0 },
    ],
  },
  {
    id: 'p3', title: 'رِحْلَةٌ إلى الحَديقَة', level: 'مُسْتَوَى الطلاقة', emoji: '⚽',
    text: 'كانَ يا ما كانَ، في يَوْمٍ جَميلٍ، خَرَجَ الوَلَدُ مَعَ أُمِّهِ إلى الحَديقَةِ. رَأَى أَشْجارًا كَثيرَةً وَأَزْهارًا مُلَوَّنَةً. حَمَلَ مَعَهُ كُرَةً وَقُماشًا، وَلَعِبَ مَعَ أَصْدِقائِهِ حَتَّى المَساءِ. ثُمَّ عادَ إلى البَيْتِ وَهُوَ سَعِيدٌ.',
    plain: 'كان يا ما كان، في يوم جميل، خرج الولد مع أمه إلى الحديقة. رأى أشجارًا كثيرة وأزهارًا ملونة. حمل معه كرة وقماشًا، ولعب مع أصدقائه حتى المساء. ثم عاد إلى البيت وهو سعيد.',
    qs: [
      { q: 'مَعَ مَنْ خَرَجَ الوَلَدُ؟', options: ['مَعَ أُمِّهِ', 'مَعَ أَبيهِ', 'مَعَ صَدِيقِهِ'], answer: 0 },
      { q: 'ماذا حَمَلَ الوَلَدُ مَعَهُ؟', options: ['كُرَةً وَقُماشًا', 'كِتَابًا', 'مِفْتاحَهُ'], answer: 0 },
      { q: 'كَتَبَ النّصُّ عَنْ:', options: ['رِحْلَةٍ جَميلَةٍ', 'مَدْرَسَةٍ', 'مَطَرٍ'], answer: 0 },
    ],
  },
];

/* --------------- المنهج --------------- */
const CURRICULUM = [
  {
    id: 's1', icon: '🔤', title: 'الحُروف', subtitle: 'نَتَعَرَّفُ على الحُروفِ الثَّمانيةِ وَالعِشْرِين',
    desc: 'نبدأُ من الصِّفرِ: كِتابةُ الحَرْفِ، اسْمُهُ، صَوْتُهُ، وشَكْلُهُ في الكَلِمَة.',
    lessons: [
      { id: 's1l1', type: 'gallery', kind: 'letter', title: 'بِطاقاتُ الحُروف', desc: 'تَصفَّحِ الحُروفَ الثَّمانيةَ وَالعِشْرِينَ: الشَّكْلُ وَالاسْمُ وَالصَّوْت.', icon: '🃏' },
      { id: 's1l2', type: 'mcq', gen: 'letterIdentify', count: 10, title: 'أَيُّ حَرْفٍ هذا؟', desc: 'ابْحَثْ عَنِ الحَرْفِ في الكَلِمَةِ وَاخْتَرْهُ.', icon: '🔍' },
      { id: 's1l3', type: 'mcq', gen: 'letterHear', count: 8, title: 'اسْتَمِعْ وَاخْتَرْ', desc: 'سَمِعِ الصَّوْتَ ثُمَّ اخْتَرِ الحَرْفَ المُناسِب.', icon: '👂' },
    ],
  },
  {
    id: 's2', icon: '🧩', title: 'أشْكالُ الحُروف', subtitle: 'مَوَاضِعُ الحَرْفِ الأَرْبَعَة',
    desc: 'الحَرْفُ يُغَيِّرُ شَكْلَهُ حَسَبَ مَوْضِعِهِ: مُنْفَصٌ، أَوَّلٌ، وَسَطٌ، آخِر.',
    lessons: [
      { id: 's2l1', type: 'gallery', kind: 'forms', title: 'المَوَاضِعُ الأَرْبَعَة', desc: 'شاهِدْ كَيْفَ يَتَغَيَّرُ شَكْلُ الحَرْفِ في الكَلِمَة.', icon: '🔄' },
      { id: 's2l2', type: 'mcq', gen: 'letterForms', count: 10, title: 'اخْتَرِ الشَّكْلَ الصَّحيح', desc: 'أَيُّ شَكْلٍ يَخُصُّ الحَرْفَ في المَوْضِعِ المُطْلَب؟', icon: '🪄' },
    ],
  },
  {
    id: 's3', icon: '🗣️', title: 'الحَرَكات', subtitle: 'الفتْحَةُ وَالكَسْرَةُ وَالضَمَّةُ وَالسُّكون',
    desc: 'الحَرَكاتُ هِيَ نَفَسُ الصَّوْتِ في الكَلِمَة. مِنْها يَتشَكَّلُ كُلُّ كَلِمَة.',
    lessons: [
      { id: 's3l1', type: 'gallery', kind: 'harakat', title: 'بِطاقاتُ الحَرَكات', desc: 'تَعَلَّمِ الحَرَكاتِ وَاسْمَها وَصَوْتَها وَمَثَالَها.', icon: '🗣️' },
      { id: 's3l2', type: 'mcq', gen: 'harakatQuiz', count: 10, title: 'أَيُّ حَرَكَةٍ؟', desc: 'شاهِدِ الكَلِمَةَ وَاخْتَرِ الحَرَكَةَ الصَّحيحَة.', icon: '❓' },
    ],
  },
  {
    id: 's4', icon: '🧱', title: 'المَقاطِع', subtitle: 'حَرْفٌ وَحَرَكَةٌ = مَقْطَع',
    desc: 'نَصْنَعُ مَقاطِعَ بِسَيطَة: بَ بِ بُ بْ، ثُمَّ نَدْمِجُها في كَلِمات.',
    lessons: [
      { id: 's4l1', type: 'mcq', gen: 'blendQuiz', count: 12, title: 'صَوْرِ المُقاطِع', desc: 'ادْمِجِ الحَرْفَ وَالحَرَكَةَ لِتَصْنَعَ المَقْطَعَ الصَّحيح.', icon: '🧱' },
      { id: 's4l2', type: 'spelling', kind: 'syllable', title: 'ابْنِ الكَلِمَة', desc: 'رتِّبِ الحُروفَ لِتَصْنَعَ الكَلِمَةَ: بَ + بَ = بَبَب.', icon: '✋' },
    ],
  },
  {
    id: 's5', icon: '🖼️', title: 'كَلِماتٌ صَغيرَة', subtitle: 'مِنْ ثُلاثةٍ إلى خَمْسَةِ حُروف',
    desc: 'نَتَعَرَّفُ عَلى الكَلِماتِ البَسيِطَةِ وَمَعْناها، ثُمَّ نَقْرَأُها وَنَكْتُبُها.',
    lessons: [
      { id: 's5l1', type: 'gallery', kind: 'word', title: 'بِطاقاتُ الكَلِمات', desc: 'كَلِمَةٌ… مَعْناها… وَصَوْتُها.', icon: '🖼️' },
      { id: 's5l2', type: 'mcq', gen: 'wordHear', count: 10, title: 'اسْتَمِعْ لِلْكَلِمَة', desc: 'سَمِعِ الكَلِمَةَ ثُمَّ اخْتَرْها مِنَ الخَيَارَات.', icon: '👂' },
      { id: 's5l3', type: 'mcq', gen: 'wordMeaning', count: 10, title: 'ما مَعْنى الكَلِمَة؟', desc: 'اخْتَرِ المَعْنى المُناسِبَ لِلْكَلِمَة.', icon: '💭' },
      { id: 's5l4', type: 'spelling', kind: 'word', title: 'اكْتُبِ الكَلِمَة', desc: 'ابْنِ الكَلِمَةَ حَرْفاً حَرْفاً.', icon: '✍️' },
    ],
  },
  {
    id: 's6', icon: '📏', title: 'المُدُود', subtitle: 'الألفُ وَالواوُ وَالياء',
    desc: 'عِنْدَ المَدِّ يَمْتَدُّ الصَّوْتُ فَتَصِيرُ الكَلِمَةُ أجْمَلَ وَأوْضَح.',
    lessons: [
      { id: 's6l1', type: 'gallery', kind: 'madd', title: 'بِطاقاتُ المَدّ', desc: 'تَعَلَّمُ مَدّ الألفِ وَالواوِ وَالياء.', icon: '📏' },
      { id: 's6l2', type: 'mcq', gen: 'maddQuiz', count: 10, title: 'أَيُّ مَدٍّ؟', desc: 'حَدِّدِ الحَرْفَ المُمَدَّدَ في الكَلِمَة.', icon: '🔊' },
    ],
  },
  {
    id: 's7', icon: '✳️', title: 'الحُروفُ النّاقِصَة', subtitle: 'ء وَتَةَ وَى',
    desc: 'حُروفٌ تَأْتي في نِهايَةِ الكَلِماتِ وَفي أَوَّلِها.',
    lessons: [
      { id: 's7l1', type: 'gallery', kind: 'missing', title: 'بِطاقاتُ الحُروفِ النّاقِصَة', desc: 'الهمزةُ وَالتاءُ المَربُوطَةُ وَالألفُ المَقْصُورَة.', icon: '✳️' },
      { id: 's7l2', type: 'mcq', gen: 'missingQuiz', count: 10, title: 'أَيُّ حَرْفٍ ناقِص؟', desc: 'اخْتَرِ الحَرْفَ النّاقِصَ في الكَلِمَة.', icon: '🔎' },
    ],
  },
  {
    id: 's8', icon: '📖', title: 'الجُمَل', subtitle: 'نَقْرَأُ جُمَلًا قَصيرَةً',
    desc: 'نَصِلُ مِنَ الكَلِمَةِ إلى الجُمْلَةِ: نَقْرَأُ ونَفْهَمُ المَعْنى.',
    lessons: [
      { id: 's8l1', type: 'passage', kind: 'sentences', title: 'جُمَلٌ قَصيرَة', desc: 'اقْرَأِ الجُمَلَ جِهْرًا ثُمَّ اضْغَطْ «قَرَأْتُها».', icon: '📖' },
      { id: 's8l2', type: 'mcq', gen: 'sentenceQuiz', count: 10, title: 'فَهِمَ الجُمْلَة', desc: 'اخْتَرِ المُعْنى الصَّحيحَ لِلْجُمْلَة.', icon: '🧠' },
    ],
  },
  {
    id: 's9', icon: '🏆', title: 'الإِتْقان', subtitle: 'نُطالِعُ النُّصوصَ بِثِقَة',
    desc: 'الطَّالِعَةُ: نَقْرَأُ نَصًّا كَامِلاً بِخَطًّ سَرِيعٍ وَصَوْتٍ وَاضِح.',
    lessons: [
      { id: 's9l1', type: 'passage', kind: 'texts', title: 'نُصوصٌ للطَّالِعَة', desc: 'نَصٌّ مُفَوَّشٌ بِالحَرَكاتِ ثُمَّ بِلا حَرَكات.', icon: '📜' },
      { id: 's9l2', type: 'exam', title: 'الامْتِحانُ النِّهائِيّ', desc: 'خِتْمامُ الرِّحْلَةِ: أسْئِلَةٌ مِنْ كُلِّ المَراحِل.', icon: '🏅' },
    ],
  },
];

/* --------------- الأوسمة --------------- */
const BADGES = [
  { id: 'b1',  icon: '🔤', name: 'أوَّلُ حَرْف',  desc: 'تَعَرَّفْتَ عَلى الحُروفِ', need: { type: 'letters', n: 1 } },
  { id: 'b2',  icon: '📚', name: 'نِصفُ الحُروف', desc: 'تَعَرَّفْتَ عَلى نِصفِ الحُروف', need: { type: 'letters', n: 14 } },
  { id: 'b3',  icon: '🔡', name: 'كُلُّ الحُروف', desc: 'تَعَرَّفْتَ عَلى كُلِّ الحُروف', need: { type: 'letters', n: 28 } },
  { id: 'b4',  icon: '🖐️', name: 'كَلِمَةٌ واحِدَة', desc: 'بَنَيْتَ أَوَّلَ كَلِمَة', need: { type: 'spelling', n: 1 } },
  { id: 'b5',  icon: '✍️', name: 'كَاتِبٌ صَغير', desc: 'كَتَبْتَ عَشْرَ كَلِمات', need: { type: 'spelling', n: 10 } },
  { id: 'b6',  icon: '🗣️', name: 'مُنْطِقٌ وَاثِق', desc: 'قَرَأْتَ خَمْسَ جُمَلٍ بِصَوْتٍ وَاضِح', need: { type: 'sentences', n: 5 } },
  { id: 'b7',  icon: '📖', name: 'قارِئٌ جَدِيد', desc: 'قَرَأْتَ النُّصوصَ الكَامِلَة', need: { type: 'passages', n: 3 } },
  { id: 'b8',  icon: '⭐', name: 'نَجْمَةٌ واحِدَة', desc: 'جَمَعْتَ نَجْمَةً واحِدَة', need: { type: 'stars', n: 1 } },
  { id: 'b9',  icon: '🌟', name: 'عَشَرُ نُجُوم', desc: 'جَمَعْتَ عَشْرَ نُجُوم', need: { type: 'stars', n: 10 } },
  { id: 'b10', icon: '🏆', name: 'مُتْقِنُ القِراءَة', desc: 'أَكْمَلْتَ المَنْهَجَ كُلَّهُ', need: { type: 'lessons', n: 21 } },
];

/* --------------- مولّدات الأسئلة --------------- */
const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sample = (arr, n) => shuffle(arr).slice(0, n);

/* توليد خيارات مع إجابة صحيحة في موضع عشوائي */
function buildOptions(correct, distractors, render) {
  const opts = shuffle([correct, ...distractors]);
  return { options: opts.map(render || ((x) => x)), answer: opts.indexOf(correct) };
}

const GENERATORS = {
  /* ١) تعرّف على الحرف من كلمة */
  letterIdentify(n) {
    const qs = [];
    for (const L of sample(LETTERS, n)) {
      const others = sample(LETTERS.filter((x) => x.ch !== L.ch), 3);
      const b = buildOptions(L.ch, others.map((o) => o.ch));
      qs.push({
        prompt: 'أيُّ حَرْفٍ تَبدَأُ بِهِ الكَلِمَةُ؟',
        big: `${L.emoji} ${L.word}`,
        bigClass: 'big-word',
        sub: L.meaning,
        options: b.options.map((o) => `<span class="ar">${o}</span>`),
        answer: b.answer,
        speak: L.word,
        hint: `الكَلِمَةُ تَبْدَأُ بِحَرْفِ «${L.name}»`,
      });
    }
    return qs;
  },

  /* ٢) استمع إلى اسم الحرف واختر */
  letterHear(n) {
    const qs = [];
    for (const L of sample(LETTERS, n)) {
      const others = sample(LETTERS.filter((x) => x.ch !== L.ch), 3);
      const b = buildOptions(L.ch, others.map((o) => o.ch));
      qs.push({
        prompt: 'اسْتَمِعْ ثُمَّ اخْتَرِ الحَرْفَ',
        big: '🔊',
        bigClass: 'big-emoji',
        options: b.options.map((o) => `<span class="ar">${o}</span>`),
        answer: b.answer,
        speak: L.name,
        autoSpeak: true,
        hint: `يُنطَقُ اسْمُهُ: ${L.name}`,
      });
    }
    return qs;
  },

  /* ٣) أشكال الحرف */
  letterForms(n) {
    const qs = [];
    for (const L of sample(LETTERS, n)) {
      const pos = rnd(POSITIONS);
      const correct = L.forms[pos.key];
      const others = sample(LETTERS.filter((x) => x.ch !== L.ch), 3).map((o) => o.forms[pos.key]);
      const b = buildOptions(correct, others);
      const ctx = (L.ctx && L.ctx[pos.key]) || '';
      qs.push({
        prompt: `أَيُّ شَكْلٍ يَخُصُّ حَرْفَ «${L.ch}» حِينَ يَكون ${pos.name}؟`,
        big: ctx || `<span class="ar">${L.ch}</span>`,
        bigClass: ctx ? 'big-word' : 'big-letter',
        options: b.options.map((o) => `<span class="ar">${o}</span>`),
        answer: b.answer,
        speak: L.name,
        hint: pos.hint,
      });
    }
    return qs;
  },

  /* ٤) الحركات */
  harakatQuiz(n) {
    const qs = [];
    const words = [
      { w: 'بَاب', h: 'َ' }, { w: 'كِتَاب', h: 'ِ' }, { w: 'تُفّاح', h: 'ُ' },
      { w: 'جَمَل', h: 'ْ' }, { w: 'حِصان', h: 'ِ' }, { w: 'قَمَر', h: 'َ' },
      { w: 'عُصْفُور', h: 'ُ' }, { w: 'كَلْب', h: 'ْ' }, { w: 'وَلَد', h: 'َ' },
      { w: 'نَجْمَة', h: 'ُ' }, { w: 'بَيْت', h: 'ْ' }, { w: 'شَمْس', h: 'َ' },
    ];
    for (const it of sample(words, n)) {
      const h = HARAKAT.find((x) => x.mark === it.h);
      const others = sample(HARAKAT.filter((x) => x.mark !== it.h), 3);
      const b = buildOptions(h.name, others.map((o) => o.name));
      qs.push({
        prompt: 'ما الحَرَكَةُ في الكَلِمَةِ؟',
        big: `<span class="ar">${it.w}</span>`,
        bigClass: 'big-word',
        options: b.options.map((o) => `<span class="ar">${o}</span>`),
        answer: b.answer,
        speak: it.w,
        hint: `الحَرَكَةُ هِيَ ${h.name}`,
      });
    }
    return qs;
  },

  /* ٥) المقاطع */
  blendQuiz(n) {
    const qs = [];
    const cons = 'بتثجدحخدذرزسشصضطظعغفقكلمنهوي'.split('');
    for (let i = 0; i < n; i++) {
      const c = rnd(cons);
      const h = rnd(HARAKAT.slice(0, 4));
      const correct = c + h.mark;
      const others = sample(HARAKAT.filter((x) => x.mark !== h.mark), 3).map((x) => c + x.mark);
      const b = buildOptions(correct, others);
      qs.push({
        prompt: 'ادْمِجِ الحَرْفَ وَالحَرَكَةَ',
        big: `<span class="ar">${c}</span> <span class="plus">+</span> <span class="ar">${h.mark}</span>`,
        bigClass: 'big-blend',
        options: b.options.map((o) => `<span class="ar">${o}</span>`),
        answer: b.answer,
        speak: c + h.mark,
        hint: `${c} مع ${h.name} تُنطَقُ: ${correct}`,
      });
    }
    return qs;
  },

  /* ٦) استمع إلى الكلمة */
  wordHear(n) {
    const qs = [];
    for (const it of sample(WORDS, n)) {
      const others = sample(WORDS.filter((x) => x.w !== it.w), 3);
      const b = buildOptions(it.w, others.map((o) => o.w));
      qs.push({
        prompt: 'اسْتَمِعْ ثُمَّ اخْتَرِ الكَلِمَة',
        big: '🔊',
        bigClass: 'big-emoji',
        options: b.options.map((o) => `<span class="ar">${o}</span>`),
        answer: b.answer,
        speak: it.w,
        autoSpeak: true,
        hint: `المَعْنى: ${it.m}`,
      });
    }
    return qs;
  },

  /* ٧) معنى الكلمة */
  wordMeaning(n) {
    const qs = [];
    for (const it of sample(WORDS, n)) {
      const others = sample(WORDS.filter((x) => x.w !== it.w), 3);
      const b = buildOptions(it.m, others.map((o) => o.m));
      qs.push({
        prompt: 'ما مَعْنى الكَلِمَة؟',
        big: `<span class="ar">${it.w}</span> ${it.e}`,
        bigClass: 'big-word',
        options: b.options.map((o) => `<span class="ar">${o}</span>`),
        answer: b.answer,
        speak: it.w,
        hint: `${it.e} = ${it.m}`,
      });
    }
    return qs;
  },

  /* ٨) المدود */
  maddQuiz(n) {
    const qs = [];
    const all = MADD.flatMap((m) => m.words.map((w) => ({ ...w, madd: m })));
    for (const it of sample(all, n)) {
      const others = sample(MADD.filter((m) => m.key !== it.madd.key), 2);
      const b = buildOptions(it.madd.name, others.map((o) => o.name));
      qs.push({
        prompt: 'أيُّ مَدٍّ في الكَلِمَة؟',
        big: `<span class="ar">${it.w}</span> ${it.e}`,
        bigClass: 'big-word',
        options: b.options.map((o) => `<span class="ar">${o}</span>`),
        answer: b.answer,
        speak: it.w,
        hint: it.madd.rule,
      });
    }
    return qs;
  },

  /* ٩) الحروف الناقصة */
  missingQuiz(n) {
    const qs = [];
    const all = MISSING.flatMap((m) => m.words.map((w) => ({ ...w, miss: m })));
    for (const it of sample(all, n)) {
      const others = sample(MISSING.filter((m) => m.key !== it.miss.key), 2);
      const b = buildOptions(it.miss.name, others.map((o) => o.name));
      qs.push({
        prompt: 'أيُّ حَرْفٍ ناقِصٍ في الكَلِمَة؟',
        big: `<span class="ar">${it.w}</span> ${it.e}`,
        bigClass: 'big-word',
        options: b.options.map((o) => `<span class="ar">${o}</span>`),
        answer: b.answer,
        speak: it.w,
        hint: it.miss.rule,
      });
    }
    return qs;
  },

  /* ١٠) فهم الجملة */
  sentenceQuiz(n) {
    const qs = [];
    for (const s of sample(SENTENCES, n)) {
      const others = sample(SENTENCES.filter((x) => x.t !== s.t), 3);
      const b = buildOptions(s.m, others.map((o) => o.m));
      qs.push({
        prompt: 'ما مَعْنى الجُمْلَة؟',
        big: `<span class="ar">${s.t}</span>`,
        bigClass: 'big-sentence',
        options: b.options.map((o) => `<span class="ar">${o}</span>`),
        answer: b.answer,
        speak: s.t,
        hint: 'قِرْأِ الجُمْلَةَ بِتَأَنٍّ ثُمَّ اخْتَرِ',
      });
    }
    return qs;
  },
};

/* أسئلة الامتحان النهائي: مزيج من كل المراحل */
function buildFinalExam(n) {
  const gens = ['letterIdentify', 'letterForms', 'harakatQuiz', 'blendQuiz', 'wordHear', 'wordMeaning', 'maddQuiz', 'missingQuiz', 'sentenceQuiz'];
  const all = [];
  gens.forEach((g) => all.push(...GENERATORS[g](3)));
  return shuffle(all).slice(0, n || 20);
}
