# LaminPlattform — دليل الكمبيوتر | Guide Ordinateur

---

# العربية

## 1) التثبيت والتشغيل
1. شغّل الملف `LaminPlattform-Setup-1.0.0.exe`. التثبيت بنقرة واحدة بدون أسئلة، ثم يفتح البرنامج تلقائياً.
2. إذا ظهرت شاشة زرقاء "Windows protected your PC" فاضغط **More info** ثم **Run anyway**. هذا طبيعي لأن الملف غير موقَّع رقمياً.
3. يُنشأ اختصار على سطح المكتب وفي قائمة ابدأ. يفتح البرنامج بنافذة كاملة، ولا يعمل إلا نسخة واحدة منه في نفس الوقت.

## 2) أول استخدام
- افتح **الإعدادات** وأدخل اسم المحل والهاتف والعنوان وعبارة أسفل الفاتورة، ثم **حفظ**.
- افتح **المنتجات والمخزون** وأضف منتجاتك.
- زر **Français / العربية** أعلى الشاشة يبدّل اللغة والاتجاه، ويتذكر البرنامج اختيارك.

## 3) إضافة المنتجات
1. في **المنتجات والمخزون** اضغط **＋ إضافة منتج جديد**.
2. أدخل الاسم والعلامة التجارية والفئة.
3. لكل لون أو حجم أدخل سطراً: التسمية، الباركود، التكلفة، السعر، المخزون، الحد الأدنى. زر **＋ نسخة أخرى** يضيف سطراً.
4. اضغط **Enter** للانتقال للحقل التالي. للباركود: اضغط داخل حقل الباركود ثم امسح المنتج بالقارئ.
5. **حفظ**.
- **تعديل** يغيّر الاسم والسعر والباركود وغيرها. السعر الجديد يطبَّق على المبيعات القادمة فقط.
- **＋ نسخة** يضيف لوناً أو حجماً جديداً لمنتج موجود.
- **حذف** (داخل نافذة التعديل) يخفي النسخة، وتبقى مبيعاتها السابقة في التقارير، ويتحرر الباركود لإعادة استعماله.
- **تعديل المخزون**: اكتب `+10` أو `-2` ثم اضغط ✓ أو Enter.
- الصفوف الصفراء وشارة الرقم على التبويب تنبّه إلى مخزون وصل للحد الأدنى.

## 4) البيع اليومي
1. في شاشة **البيع**: **امسح الباركود** بالقارئ (يضيف المنتج فوراً)، أو اكتب جزءاً من الاسم ثم **Enter**، أو اختر من القائمة بالضغط عليها.
2. عدّل الكمية بـ − و + أو بالكتابة، والخصم بالمبلغ أو بالنسبة %.
3. اختر **نقداً** واكتب المبلغ المدفوع (أو **بالضبط**) فيظهر **الباقي**، أو اختر **بطاقة**.
4. **إتمام البيع (F9)**. يظهر الباقي في بطاقة خضراء، ويمكنك **طباعة الفاتورة**.
- اختصارات: **F2** للذهاب إلى حقل البحث، **F9** لإتمام البيع، **Esc** لمسح الحقل.
- أي رقم تمسحه يذهب تلقائياً إلى حقل الباركود.

## 5) التقارير والإرجاع
- افتح **التقارير**، واختر **التاريخ**: عدد المبيعات والمبلغ والربح وقائمة الفواتير.
- لإرجاع فاتورة اضغط **إرجاع** ثم أكّد. يعود المخزون تلقائياً وتخرج الفاتورة من الحساب.

## 6) مكان حفظ البيانات
كل بياناتك في ملف واحد على جهازك، ولا تحتاج إنترنت. المسار الدقيق يظهر في **الإعدادات ← مكان حفظ البيانات**، والزر **فتح مجلد البيانات** يفتحه مباشرة. عادةً: `C:\Users\<اسمك>\AppData\Roaming\laminplattform`.

## 7) النسخ الاحتياطي والاسترجاع
- **تلقائي:** نسخة كل يوم في المجلد `backups` (آخر 14 نسخة).
- **يدوي:** **الإعدادات ← حفظ نسخة احتياطية الآن**، واختر المكان (يفضَّل فلاشة أو قرص خارجي). افعل هذا أسبوعياً على الأقل.
- **استرجاع:** **الإعدادات ← استرجاع من نسخة احتياطية**، اختر الملف (`.db`) وأكّد. يحفظ البرنامج نسخة أمان من بياناتك الحالية قبل الاسترجاع، ثم يُعاد تشغيله ببيانات النسخة.
- **نقل البرنامج لجهاز آخر:** ثبّته هناك، ثم استرجع آخر نسخة احتياطية.

## 8) تحديث النسخة دون فقدان البيانات
1. احفظ نسخة احتياطية يدوية أولاً.
2. شغّل ملف التثبيت الجديد فوق القديم، ولا تحذف شيئاً.
3. بياناتك في مجلد منفصل، لا يمسّه التحديث ولا إلغاء التثبيت.

## 9) حلول سريعة
- **القارئ لا يكتب شيئاً:** اضغط **F2** أو داخل حقل الباركود. القارئ يجب أن يعمل بوضع لوحة المفاتيح (USB HID) وينهي بـ Enter.
- **المنتج غير موجود:** تأكد أن الباركود مسجَّل في **المنتجات** بنفس الأرقام.
- **المخزون غير كافٍ:** صحّح الكمية من **تعديل المخزون** في صفحة المنتجات.
- **الباركود مستعمل من قبل:** باركود واحد لكل نسخة. ابحث عن المنتج الذي يستعمله.
- **سعر خاطئ:** **المنتجات ← تعديل**.
- **الفاتورة لا تُطبع:** تأكد من الطابعة الافتراضية في Windows. عرض الورق 72 مم.
- **البرنامج لا يفتح:** أغلقه من مدير المهام (Task Manager) ثم أعد فتحه. إن استمرت المشكلة فاضغط **Ctrl+Shift+I** وصوّر الشاشة للدعم الفني.
- **ضاعت أو تضررت البيانات:** **الإعدادات ← استرجاع** واختر آخر نسخة من مجلد `backups`.

---

# Français

## 1) Installation et lancement
1. Lancez `LaminPlattform-Setup-1.0.0.exe`. L’installation se fait en un clic, sans question, puis le programme s’ouvre.
2. Si un écran bleu « Windows a protégé votre PC » apparaît : **Informations complémentaires** puis **Exécuter quand même**. C’est normal, le fichier n’est pas signé numériquement.
3. Un raccourci est créé sur le bureau et dans le menu Démarrer. Le programme s’ouvre en plein écran et une seule instance peut tourner à la fois.

## 2) Première utilisation
- Ouvrez **Paramètres** : nom du magasin, téléphone, adresse, message de bas de ticket, puis **Enregistrer**.
- Ouvrez **Produits & stock** et ajoutez vos produits.
- Le bouton **Français / العربية** change la langue et le sens de lecture ; le programme s’en souvient.

## 3) Ajouter des produits
1. Dans **Produits & stock**, cliquez sur **＋ Ajouter un produit**.
2. Saisissez le nom, la marque et la catégorie.
3. Pour chaque teinte ou contenance, une ligne : libellé, code-barres, coût, prix, stock, stock minimum. **＋ Autre variante** ajoute une ligne.
4. **Entrée** passe au champ suivant. Pour le code-barres : cliquez dans le champ puis scannez le produit.
5. **Enregistrer**.
- **Modifier** change le nom, le prix, le code-barres, etc. Le nouveau prix ne s’applique qu’aux ventes futures.
- **＋ Variante** ajoute une teinte ou une contenance à un produit existant.
- **Supprimer** (dans la fenêtre de modification) masque la variante ; ses ventes passées restent dans les rapports et le code-barres est libéré.
- **Ajuster le stock** : saisissez `+10` ou `-2`, puis ✓ ou Entrée.
- Les lignes jaunes et le badge sur l’onglet signalent un stock au minimum.

## 4) Vente quotidienne
1. Dans **Caisse** : **scannez le code-barres** (ajout immédiat), ou tapez une partie du nom puis **Entrée**, ou cliquez sur un résultat.
2. Ajustez la quantité avec − et + ou en tapant, et la remise en montant ou en %.
3. Choisissez **Espèces**, saisissez le montant reçu (ou **Exact**) : le **Rendu** s’affiche ; ou choisissez **Carte**.
4. **Encaisser (F9)**. Le rendu apparaît dans un encadré vert ; vous pouvez **Imprimer le ticket**.
- Raccourcis : **F2** champ de recherche, **F9** encaisser, **Échap** effacer le champ.
- Tout code scanné va automatiquement dans le champ code-barres.

## 5) Rapports et remboursements
- Ouvrez **Rapports** et choisissez la **date** : nombre de ventes, chiffre d’affaires, bénéfice et liste des tickets.
- Pour rembourser un ticket : **Rembourser**, puis confirmez. Le stock est remis automatiquement et le ticket sort du calcul.

## 6) Où sont les données ?
Toutes vos données sont dans un seul fichier sur votre ordinateur, sans internet. Le chemin exact est dans **Paramètres → Emplacement des données**, et le bouton **Ouvrir le dossier des données** l’ouvre. En général : `C:\Users\<votre nom>\AppData\Roaming\laminplattform`.

## 7) Sauvegarde et restauration
- **Automatique :** une copie par jour dans le dossier `backups` (les 14 dernières).
- **Manuelle :** **Paramètres → Enregistrer une sauvegarde maintenant**, choisissez l’emplacement (idéalement une clé USB ou un disque externe). Faites-le au moins chaque semaine.
- **Restauration :** **Paramètres → Restaurer depuis une sauvegarde**, choisissez le fichier (`.db`) et confirmez. Le programme garde une copie de sécurité de vos données actuelles avant de restaurer, puis redémarre avec les données de la sauvegarde.
- **Changer d’ordinateur :** installez le programme, puis restaurez la dernière sauvegarde.

## 8) Mettre à jour sans perdre ses données
1. Faites d’abord une sauvegarde manuelle.
2. Lancez le nouvel installateur par-dessus l’ancienne version, sans rien supprimer.
3. Vos données sont dans un dossier séparé que la mise à jour et la désinstallation ne touchent pas.

## 9) Problèmes courants
- **Le lecteur n’écrit rien :** appuyez sur **F2** ou cliquez dans le champ code-barres. Le lecteur doit être en mode clavier (USB HID) et finir par Entrée.
- **Produit introuvable :** vérifiez que le code-barres est enregistré dans **Produits** avec les mêmes chiffres.
- **Stock insuffisant :** corrigez la quantité avec **Ajuster le stock**.
- **Code-barres déjà utilisé :** un seul code-barres par variante. Cherchez le produit qui l’utilise.
- **Prix erroné :** **Produits → Modifier**.
- **Le ticket ne s’imprime pas :** vérifiez l’imprimante par défaut de Windows. Largeur de papier : 72 mm.
- **Le programme ne s’ouvre pas :** fermez-le dans le Gestionnaire des tâches puis rouvrez-le. Si cela persiste, appuyez sur **Ctrl+Maj+I** et envoyez une capture d’écran au support.
- **Données perdues ou abîmées :** **Paramètres → Restaurer** et choisissez la dernière sauvegarde du dossier `backups`.

---

Copyright © 2026 lamin-16
