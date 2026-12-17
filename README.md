# Felicity BMS Card

Картка Lovelace для інтеграції [Felicity BMS](https://github.com/tgps-robo/felicity_bms). Показує дві батареї одного шлюзу: напругу кожної з 8 комірок, напругу батареї, SOC, серійний номер, лічильник циклів заряджання, температури та час останнього успішного опитування.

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

У режимі редагування панелі відкрийте налаштування **Felicity BMS**. З версії `v1.0.10-alpha.1` у візуальному редакторі можна змінити заголовок, розташування акумуляторів, спосіб відображення напруги та кількість стовпців сітки. Якщо вибрати діаграму, параметр стовпців зникає, а попередній вибір зберігається для сітки.

Для одного шлюзу залиште автоматичний вибір. Для ручного вибору вкажіть два різні датчики останнього успішного опитування зі списку або введіть їхні ID. Обидва датчики застосовуються разом. Повернення в автоматичний режим прибирає обидва ID з налаштувань.

Номер завантаженої версії картки видно праворуч від заголовка. Чинні налаштування YAML залишаються сумісними.

```yaml
type: custom:felicity-bms-card
title: Felicity Solar
layout: horizontal   # horizontal | vertical
columns: 4           # 1 | 2 | 4
cell_bars: false     # true | false
battery_1: sensor.your_first_last_poll   # необов'язково
battery_2: sensor.your_second_last_poll  # необов'язково
```

- `layout` — розташування двох панелей батарей: `horizontal` (типове) — поруч, `vertical` — одна під одною.
- `columns` — число стовпчиків у сітці комірок кожної батареї: `4` (типове, два рядки по 4), `2` (чотири рядки по 2), `1` (вісім рядків по 1).
- `cell_bars` — замість сітки комірок показує напруги пропорційними стовпчиками відносно найнижчої та найвищої комірки пакета: **червоний** — найвища комірка, **синій** — найнижча, **фіолетовий** — інші. Коли напруги рівні, всі стовпчики однакової висоти й фіолетові. У цьому режимі `columns` не діє — стовпчиків завжди 8, по одному на комірку.
- `battery_1`/`battery_2` — ручний вибір сенсорів, коли автовибір неоднозначний (кілька шлюзів).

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

A Lovelace card for the [Felicity BMS](https://github.com/tgps-robo/felicity_bms) integration. Shows two batteries of one gateway: all 8 cell voltages, pack voltage, SOC, serial number, charge-cycle counter, temperatures and the last successful poll time.

It is published as a separate repository, so the card can be updated through the Home Assistant Marketplace / HACS independently from the integration.

Open the card editor to change the title, battery layout, cell grid or bar chart, grid columns, and automatic or manual battery selection. Manual selection requires two different last-poll sensors. The loaded card version appears in the header. Existing YAML settings still work.

- `layout: horizontal | vertical` — panel arrangement (side by side / stacked).
- `columns: 1 | 2 | 4` — number of columns in each battery's cell grid.
- `cell_bars: true` — render cell voltages as proportional columns relative to the lowest/highest cell: **red** — highest, **blue** — lowest, **purple** — the rest.
- `battery_1` / `battery_2` — manual sensor selection when auto-discovery is ambiguous.

The card only displays telemetry; it never sends commands to the BMS. MIT.
