# Felicity BMS Card

Поточна стабільна версія: `v1.0.11`. Рекомендована інтеграція: `v1.0.11`.

Картка Lovelace для інтеграції [Felicity BMS](https://github.com/tgps-robo/felicity_bms). Показує дві батареї одного шлюзу: напругу кожної з 8 комірок, напругу батареї, струм (А), розрахунковий залишок заряду (А·год), SOC, серійний номер, лічильник циклів заряджання, температури та час останнього успішного опитування.

Публікується окремим репозиторієм, тому картку можна оновлювати через Маркетплейс/HACS незалежно від інтеграції.

![Вид за замовчуванням](docs/default.jpg)

![Стовпці напруги комірок](docs/bars.jpg)

![Вертикальна розкладка](docs/vertical.jpg)

![Стовпці у темній темі](docs/bars-dark.jpg)

<!-- ha-marketplace:exclude-start -->
## Встановлення

Через Маркетплейс Home Assistant (з 2026.11) або HACS:

1. Додайте кастомний репозиторій `https://github.com/tgps-robo/felicity-bms-card`.
2. Встановіть **Felicity BMS Card** (тип Dashboard/plugin). Ресурс `/local/community/felicity-bms-card/felicity-bms-card.js` реєструється автоматично.
3. Перезавантажте сторінку браузера.

Або вручну: завантажте `felicity-bms-card.js` з релізу, покладіть у `/config/www/` та зареєструйте `/local/felicity-bms-card.js` як JavaScript module.

Не реєструйте дві копії картки одночасно: вбудовану в інтеграцію (`/felicity_bms/felicity-bms-card.js`) та цю.

## Живий приклад

Відкрийте `preview.html` із репозиторію у браузері. У прикладі працює той самий редактор, що й у Home Assistant. Можна перемикати тему й імітувати втрату зв’язку з кожною батареєю окремо.
<!-- ha-marketplace:exclude-end -->

## Вимоги

Налаштована інтеграція `felicity_bms`. Картка читає два діагностичні сенсор «Останнє успішне опитування» (Last successful poll) — автовибір одного шлюзу або ручний через `battery_1`/`battery_2`. Не вимикайте ці сенсори: вони є джерелом живих даних картки.

## Налаштування картки

У режимі редагування панелі відкрийте налаштування **Felicity BMS**. У візуальному редакторі можна змінити заголовок, розташування акумуляторів та спосіб відображення напруги. Для сітки виберіть кількість стовпців. Для діаграми відкрийте **Напруга комірок → Діаграма → Шкала напруги**. Картка запам’ятовує обидва налаштування під час перемикання.

Для одного шлюзу залиште автоматичний вибір. Для ручного вибору вкажіть два різні датчики останнього успішного опитування зі списку або введіть їхні ID. Обидва датчики застосовуються разом. Повернення в автоматичний режим прибирає обидва ID з налаштувань.

Номер завантаженої версії картки видно праворуч від заголовка. Чинні налаштування YAML залишаються сумісними.

```yaml
type: custom:felicity-bms-card
title: Felicity Solar
layout: horizontal   # horizontal | vertical
width: 800           # необов’язково: 300–2000 px або auto
columns: 4           # 1 | 2 | 4
cell_bars: false     # true | false
bar_scale: relative  # relative | absolute
battery_1: sensor.your_first_last_poll   # необов'язково
battery_2: sensor.your_second_last_poll  # необов'язково
```

- `width` — повзунок 300–2000 px із прапорцем «Автоматична ширина» (YAML: число або `auto`). Зміни одразу застосовуються до попереднього перегляду: широкі картки масштабуються до розміру редактора. У звичайній вкладці **Sections** картка на всю ширину єдиної секції може розширитися у вільний простір вкладки (включно із секцією з заголовком та іншими рядами на всю ширину). Аналогічно працює одна картка у Masonry. За наявності сусідніх секцій/вузьких карток або у вкладених контейнерах ширина обмежена доступним місцем; для великої картки використовуйте широку секцію або Panel. На малих екранах ширина автоматично обмежується шириною вкладки.
- `layout` — розташування двох панелей батарей: `horizontal` (типове) — поруч, `vertical` — одна під одною. Розкладка застосовується незалежно від ширини картки; на вузькій панелі адаптується лише вміст кожної батареї (сітка може зменшити число стовпців, діаграма прокручується горизонтально).
- `columns` — число стовпчиків у сітці комірок кожної батареї: `4` (типове, два рядки по 4), `2` (чотири рядки по 2), `1` (вісім рядків по 1).
- `cell_bars: true` вмикає діаграму з 8 стовпчиків для кожного акумулятора. Червоний позначає найвищу напругу в акумуляторі, синій — найнижчу, фіолетовий — решту. За рівних напруг усі стовпчики фіолетові.
- `bar_scale: relative` — відносна шкала за замовчуванням. Для кожного акумулятора мінімальна напруга займає 50% висоти, максимальна — 100%. За рівних напруг усі стовпчики займають 70%.
- `bar_scale: absolute` — спільна шкала 0–4 В для обох акумуляторів. Наприклад, 3,2 В займають 80% висоти. За межами шкали обмежується лише висота стовпчика. Числове значення напруги зберігається.
- `battery_1`/`battery_2` — ручний вибір сенсорів, коли автовибір неоднозначний (кілька шлюзів).

Струм відображається між напругою пакета та SOC з одним десятковим знаком і знаком зчитаного значення (А). Якщо атрибут `current` відсутній у знімку останнього опитування, картка знаходить сенсор струму інтеграції за ID пристрою кожної батареї, незалежно від назви сенсора. При невизначеному, недоступному або неоднозначному джерелі відображається «—», а справжній 0 — як 0,0 А. Напрямок і масштаб струму залежать від інтеграції; картка їх не переінтерпретує.

Картка лише відображає телеметрію і не надсилає команд до BMS. До першої відповіді BMS панелі показують статус «Немає зв'язку» та прочерки; справжні нулі відображаються як нулі.

## Версії

Окрема картка може мати іншу версію, ніж інтеграція. Оновлення картки окремо не вимагає оновлення інтеграції, якщо не змінюються атрибути сенсорів.

## Перевірка

```sh
node --test tests/card.test.cjs
```

MIT.

---

## English

A Lovelace card for the [Felicity BMS](https://github.com/tgps-robo/felicity_bms) integration. Shows two batteries of one gateway: all 8 cell voltages, pack voltage, current (A), SOC, serial number, charge-cycle counter, temperatures and the last successful poll time.

It is published as a separate repository, so the card can be updated through the Home Assistant Marketplace / HACS independently from the integration.

Open the card editor to change the title, battery layout, cell grid or bar chart, grid columns, and automatic or manual battery selection. Manual selection requires two different last-poll sensors. The loaded card version appears in the header. Existing YAML settings still work.

- `width: 800` (optional) — desired width (300–2000 px, or `auto`), controlled by a live slider and an automatic-width checkbox. The editor scales wide previews to fit. A full-width card in a lone Sections section (including a heading and other full-width rows), or a single Masonry card, can expand into unused view space; adjacent sections/narrow cards and nested containers retain their assigned width. Use a wide section or Panel for additional space.
- `layout: horizontal | vertical` — panel arrangement (side by side / stacked), honored at all card widths. Only the contents of a narrow panel adapt.
- `columns: 1 | 2 | 4` — number of columns in each battery's cell grid.
- `cell_bars: true` displays eight bars per battery. Red marks the highest voltage, blue the lowest, and purple the rest.
- `bar_scale: relative` (default) maps each battery’s lowest and highest cell voltages to 50% and 100% height. Equal readings use 70%.
- `bar_scale: absolute` uses a shared 0–4 V scale. A 3.2 V cell fills 80% of either chart. Only bar height is capped.
- `battery_1` / `battery_2` — manual sensor selection when auto-discovery is ambiguous.

Battery current is shown between pack voltage and SOC (one decimal place). The card uses the snapshot current attribute when available, or the current entity on the same Felicity BMS registry device. Missing or ambiguous readings show a dash. The reported sign is preserved.

The card only displays telemetry; it never sends commands to the BMS. MIT.

## Розрахунковий залишок заряду

У рядку показників праворуч від струму відображається **залишок = підтверджена повна ємність × SOC / 100** у А·год з двома десятковими знаками. Чотири значення (напруга, струм, залишок, SOC) розташовані рівномірно; у вузьких панелях вони переходять у два рядки (струм і залишок залишаються поруч). Джерело ємності: атрибут `capacity_estimated` у сенсорі останнього опитування або сумісна сутність того самого пристрою. Якщо значення недоступне, відображається «—».
