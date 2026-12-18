/* Felicity BMS dashboard card. No external dependencies. */
(() => {
  "use strict";
  const TAG = "felicity-bms-card";
  const VERSION = "v1.0.10-alpha.7";
  const BAR_MAX_VOLTS = 4;
  const DEFAULT_BAR_SCALE = "relative";
  if (customElements.get(TAG)) return;

  const dict = {
    en: {battery:"Battery", remaining:"Remaining charge", current:"Battery current", serial:"Serial number", online:"Online", offline:"Offline", cells:"Cell voltages",
      cycles:"Charge cycles", temps:"Temperature sensors", poll:"Last successful poll",
      empty:"No temperature channels",
      multiple:"Multiple gateways detected. Specify battery_1 and battery_2 in the card configuration.",
      title:"Card title", width:"Card width (px)", widthAuto:"Automatic width", previewWidth:"Preview at reduced scale", widthHint:"Move the slider to set 300–2000 px. Wide previews are scaled to fit; dashboard width is limited by available space.", widthInvalid:"Choose a width between 300 and 2000 px.", layout:"Battery layout", horizontal:"Side by side", vertical:"Stacked",
      grid:"Grid", bars:"Bar chart", columns:"Grid columns",
      scale:"Voltage scale", relative:"Relative", absolute:"Absolute", relativeLabel:"relative scale", volts:"V",
      source:"Battery selection", auto:"Automatic", manual:"Manual",
      hint:"Choose two different last-poll sensors. Both selections are applied together.",
      invalid:"Select two different Felicity BMS last-poll sensors.",
      legend:"Red — highest cell, blue — lowest, purple — the rest"},
    ru: {battery:"Аккумулятор", remaining:"Остаток заряда", current:"Ток аккумулятора", serial:"Серийный номер", online:"На связи", offline:"Нет связи", cells:"Напряжение ячеек",
      cycles:"Циклы зарядки", temps:"Датчики температуры", poll:"Последний успешный опрос",
      empty:"Нет температурных каналов",
      multiple:"Обнаружено несколько шлюзов. Укажите battery_1 и battery_2 в настройках карточки.",
      title:"Заголовок карточки", width:"Ширина карточки (пиксели)", widthAuto:"Автоматическая ширина", previewWidth:"Предпросмотр в уменьшенном масштабе", widthHint:"Ползунок задаёт 300–2000 пикселей. Широкое превью масштабируется; на панели ширина ограничена свободным местом.", widthInvalid:"Выберите ширину от 300 до 2000 пикселей.", layout:"Расположение аккумуляторов", horizontal:"Рядом", vertical:"Друг под другом",
      grid:"Сетка", bars:"Диаграмма", columns:"Столбцы сетки",
      scale:"Шкала напряжения", relative:"Относительная", absolute:"Абсолютная", relativeLabel:"относительная шкала", volts:"В",
      source:"Выбор аккумуляторов", auto:"Автоматически", manual:"Вручную",
      hint:"Выберите два разных датчика последнего успешного опроса. Оба применятся вместе.",
      invalid:"Укажите два разных датчика последнего опроса Felicity BMS.",
      legend:"Красный — самая высокая ячейка, синий — самая низкая, фиолетовый — остальные"},
    uk: {battery:"Акумулятор", remaining:"Залишок заряду", current:"Струм акумулятора", serial:"Серійний номер", online:"На зв’язку", offline:"Немає зв’язку", cells:"Напруга комірок",
      cycles:"Цикли заряджання", temps:"Датчики температури", poll:"Останнє успішне опитування",
      empty:"Немає температурних каналів",
      multiple:"Виявлено кілька шлюзів. Вкажіть battery_1 і battery_2 у налаштуваннях картки.",
      title:"Заголовок картки", width:"Ширина картки (пікселі)", widthAuto:"Автоматична ширина", previewWidth:"Попередній перегляд у зменшеному масштабі", widthHint:"Повзунок задає 300–2000 пікселів. Широкий попередній перегляд масштабується; на панелі ширина обмежена вільним місцем.", widthInvalid:"Виберіть ширину від 300 до 2000 пікселів.", layout:"Розташування акумуляторів", horizontal:"Поруч", vertical:"Один під одним",
      grid:"Сітка", bars:"Діаграма", columns:"Стовпці сітки",
      scale:"Шкала напруги", relative:"Відносна", absolute:"Абсолютна", relativeLabel:"відносна шкала", volts:"В",
      source:"Вибір акумуляторів", auto:"Автоматично", manual:"Вручну",
      hint:"Виберіть два різні датчики останнього успішного опитування. Обидва застосуються разом.",
      invalid:"Укажіть два різні датчики останнього опитування Felicity BMS.",
      legend:"Червоний — найвища комірка, синій — найнижча, фіолетовий — інші"},
  };

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const numeric = v => typeof v === "number" && Number.isFinite(v);
  const useBars = value => ["true","1","yes"].includes(String(value ?? "").toLowerCase());
  const normalizeWidth = value => {
    if (value == null || value === "" || value === "auto") return null;
    if (typeof value !== "number" && (typeof value !== "string" || !/^\d+$/.test(value.trim()))) {
      throw new Error("width must be auto or an integer between 300 and 2000.");
    }
    const width = Number(value);
    if (!Number.isInteger(width) || width < 300 || width > 2000)
      throw new Error("width must be auto or an integer between 300 and 2000.");
    return width;
  };
  // Masonry caps each native column at 500 px. A lone top-level card may
  // use the surrounding empty space, without changing HA's own layout.
  // Only recognize the known direct card/wrapper hierarchy; never escape
  // stacks, sidebars, or the editor preview.
  function masonrySlot(card) {
    let item = card;
    for (const tag of ["ha-skeleton-overlay","hui-card"]) {
      const parent = item.parentElement;
      if (parent?.localName === tag) item = parent;
      else if (!parent && item.getRootNode?.().host?.localName === tag) item = item.getRootNode().host;
    }
    const column = item.parentElement, columns = column?.parentElement;
    if (!column?.classList.contains("column") || columns?.id !== "columns" ||
        columns.getRootNode().host?.localName !== "hui-masonry-view") return null;
    return {item, columns};
  }

  const parentOf = el => el?.parentElement || el?.getRootNode?.().host;
  function ancestors(el) {
    const result = [];
    for (let node = parentOf(el); node; node = parentOf(node)) result.push(node);
    return result;
  }
  const visible = el => !el.hidden && getComputedStyle(el).display !== "none";
  // Actual HA Sections: custom card -> hui-card -> div.card -> .container
  // in hui-grid-section -> hui-section -> .section -> .content in the view.
  // An empty/default heading is a separate full-width card in HA. Allow
  // headings and full-width rows, but never overlap another section/card.
  function sectionsSlot(card) {
    let item = parentOf(card);
    if (item?.localName === "ha-skeleton-overlay") item = parentOf(item);
    if (item?.localName !== "hui-card") return null;
    const row = parentOf(item), grid = parentOf(row);
    if (!row?.classList.contains("card") || !row.classList.contains("full-width") ||
        !grid?.classList.contains("container")) return null;
    const path = ancestors(grid);
    const sectionGrid = path.find(e=>e.localName==="hui-grid-section");
    const section = path.find(e=>e.localName==="hui-section");
    const view = path.find(e=>e.localName==="hui-sections-view");
    if (!sectionGrid || !section || !view || path.some(e=>e.localName==="hui-card-edit-mode" ||
        e.localName==="hui-section-edit-mode")) return null;
    const content = view.shadowRoot?.querySelector(".content");
    const sectionRow = path.find(e=>e.classList.contains("section") && e.parentElement===content);
    if (!sectionRow) return null;
    return {row, grid, sectionRow, content, view};
  }
  const localeOf = hass => hass?.locale?.language || hass?.language || "en";
  const labels = locale => dict[locale.split("-")[0]] || dict.en;
  const isPoll = ([id,state]) => id.startsWith("sensor.") && state?.attributes?.felicity_bms_card === true;
  const decimal = (v, places, locale) => numeric(v)
    ? new Intl.NumberFormat(locale, {minimumFractionDigits: places, maximumFractionDigits: places}).format(v)
    : "—";
  const pollDate = (v, locale, timezone) => {
    if (!v || ["unknown","unavailable"].includes(v)) return null;
    const d = new Date(v);
    if (!Number.isFinite(d.getTime())) return null;
    const options = {year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit",
      minute:"2-digit", second:"2-digit", hourCycle:"h23"};
    try { return new Intl.DateTimeFormat(locale, {...options, timeZone: timezone}).format(d); }
    catch { return new Intl.DateTimeFormat(locale, options).format(d); }
  };

  // The current integration publishes amperes as a separate sensor. Prefer
  // a snapshot attribute when available, otherwise match the registry device
  // rather than guessing a localized or user-renamed entity ID.
  function batteryCurrent(hass, pollId, pollState) {
    const attrs = pollState?.attributes;
    if (attrs?.felicity_bms_card !== true || attrs.online !== true) return null;
    if (Object.hasOwn(attrs, "current")) return numeric(attrs.current) ? attrs.current : null;
    const device = hass.entities?.[pollId]?.device_id;
    if (!device) return null;
    const candidates = Object.entries(hass.entities).filter(([id, entry]) =>
      id.startsWith("sensor.") && entry?.device_id === device && entry.platform === "felicity_bms" &&
      (entry.translation_key === "current" ||
        (!entry.translation_key && hass.states?.[id]?.attributes?.device_class === "current")));
    if (candidates.length !== 1) return null;
    const sensor = hass.states?.[candidates[0][0]];
    if (typeof sensor?.state !== "string" || !sensor.state.trim() || sensor.attributes?.device_class !== "current") return null;
    const value = Number(sensor.state);
    const factor = {A:1,mA:0.001,kA:1000}[sensor.attributes?.unit_of_measurement];
    return numeric(value) && numeric(factor) && numeric(value * factor) ? value * factor : null;
  }

  // Prefer the live poll snapshot; older integrations can expose the same
  // confirmed capacity through a separate entity on this battery's device.
  function batteryCapacity(hass, pollId, pollState) {
    const attrs = pollState?.attributes;
    if (attrs?.felicity_bms_card !== true || attrs.online !== true) return null;
    if (Object.hasOwn(attrs, "capacity_estimated"))
      return numeric(attrs.capacity_estimated) && attrs.capacity_estimated >= 0
        ? attrs.capacity_estimated : null;
    const device = hass.entities?.[pollId]?.device_id;
    if (!device) return null;
    const candidates = Object.entries(hass.entities).filter(([id, entry]) =>
      id.startsWith("sensor.") && entry?.device_id === device &&
      entry.platform === "felicity_bms" && entry.translation_key === "capacity_estimated");
    if (candidates.length !== 1) return null;
    const sensor = hass.states?.[candidates[0][0]];
    if (!sensor || ["unknown","unavailable"].includes(sensor.state)) return null;
    const value = Number(sensor.state);
    return numeric(value) && value >= 0 &&
      sensor.attributes?.unit_of_measurement === "Ah" ? value : null;
  }

  function resolve(hass, config, known) {
    const states = hass.states || {};
    if (config.battery_1 || config.battery_2) {
      return {ids:[config.battery_1,config.battery_2]};
    }
    const found = Object.entries(states).filter(isPoll);
    const groups = new Map();
    for (const [id,s] of found) {
      const gateway = s.attributes.gateway_id;
      if (!groups.has(gateway)) groups.set(gateway, []);
      groups.get(gateway).push([id,s]);
    }
    if (groups.size > 1) return {error:"multiple"};
    if (!found.length) return {ids:known};
    if (found.length > 2) return {error:"multiple"};
    const ids = found.sort((a,b) => a[1].attributes.address-b[1].attributes.address)
      .map(([id])=>id);
    // Preserve the order of two known sensors if one temporarily disappears.
    if (ids.length === 1 && known?.length === 2 && known.includes(ids[0])) return {ids:known};
    // If BMS 2 answers first at startup, keep the first panel empty.
    if (ids.length === 1 && found[0][1].attributes.address === 2) return {ids:[null,ids[0]]};
    return {ids};
  }

  const css = `
    :host { display:block; min-width:0; color:var(--primary-text-color); font-variant-numeric:tabular-nums; }
    ha-card { display:block; padding:16px; box-sizing:border-box; container-type:inline-size;
      width:min(var(--felicity-requested-width,100%),var(--felicity-available-width,100%));
      margin-inline-start:calc((100% - min(var(--felicity-requested-width,100%),var(--felicity-available-width,100%))) / 2); }
    :host([data-felicity-preview]) ha-card {
      width:var(--felicity-requested-width); margin-inline:auto; zoom:var(--felicity-preview-scale,1);
    }
    .preview-scale { display:none; text-align:center; color:var(--secondary-text-color,#68717d);
      font-size:12px; margin:6px 0; }
    :host([data-felicity-scaled]) .preview-scale { display:block; }
    header { display:flex; align-items:center; justify-content:space-between; gap:6px 12px; flex-wrap:wrap; margin-bottom:15px; }
    h2 { font-size:19px; font-weight:600; margin:0; line-height:1.3; overflow-wrap:anywhere; }
    .version { font-size:11px; line-height:1.6; color:var(--secondary-text-color,#68717d);
      border:1px solid var(--divider-color,#dce2e4); padding:0 7px; border-radius:10px; margin-inline-start:auto; }
    .grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; align-items:start; }
    .grid.vertical { grid-template-columns:minmax(0,1fr); }
    .pack { min-width:0; container-type:inline-size; border:1px solid var(--divider-color, #b9bfc7); border-radius:15px;
      padding:13px; background:var(--card-background-color, #fff); }
    .head { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:5px 8px; }
    h3 { margin:0; font-size:15px; font-weight:650; overflow-wrap:anywhere; }
    .status { display:inline-flex; align-items:center; gap:5px; font-size:11px; color:var(--secondary-text-color,#68717d); white-space:nowrap; }
    .status::before { content:""; width:7px; height:7px; border-radius:100%; background:var(--success-color,#2a9d73); }
    .offline .status::before { background:var(--error-color,#d14d4d); }
    .values { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); align-items:baseline; gap:5px; text-align:center; margin:13px 0 8px; }
    .voltage,.current,.remaining,.soc { font-size:clamp(12px,2.8cqw,17px); font-weight:650; white-space:nowrap; min-width:0; }
    .unit { font-size:12px; color:var(--secondary-text-color,#68717d); font-weight:500; margin-inline-start:3px; }
    .metric-label { font-size:10px; color:var(--secondary-text-color,#68717d); margin-inline-end:5px; font-weight:600; letter-spacing:.06em; }
    .meter { height:8px; border-radius:8px; background:var(--divider-color,#dce2e4); overflow:hidden; margin-bottom:13px; }
    .fill { height:100%; background:var(--success-color,#2a9d73); border-radius:8px; }
    .details { display:grid; gap:6px; margin-bottom:13px; font-size:13px; }
    .details div { display:flex; align-items:baseline; flex-wrap:wrap; gap:2px 8px; overflow-wrap:anywhere; }
    .details span { color:var(--secondary-text-color,#68717d); font-size:11px; }
    .details strong { margin-inline-start:auto; user-select:text; }
    .section-label { margin:0 0 8px; font-size:11px; font-weight:600; color:var(--secondary-text-color,#68717d); }
    .terminal-row { display:flex; justify-content:space-between; padding:0 18px; height:12px; }
    .terminal { width:28px; border:1px solid var(--divider-color,#b9bfc7); border-bottom:0;
      border-radius:5px 5px 0 0; text-align:center; font-size:10px; line-height:12px; color:var(--secondary-text-color,#68717d); background:var(--secondary-background-color,#eef1f4); }
    .case { border:2px solid var(--divider-color,#aeb8c0); border-radius:12px; padding:8px;
      display:grid; grid-template-columns:repeat(var(--case-cols,4),minmax(0,1fr)); gap:5px; background:var(--secondary-background-color,#eff2f4); }
    .cell { min-width:0; position:relative; display:flex; flex-direction:column; align-items:center;
      justify-content:center; gap:4px; min-height:51px; border-radius:7px; border:1px solid var(--divider-color,#cbd4db);
      background:var(--card-background-color,#fff); overflow:hidden; }
    .cell-index { font-size:10px; color:var(--secondary-text-color,#68717d); line-height:1; }
    .cell-value { line-height:1; font-size:clamp(11px,1.8cqw,15px); font-weight:650; letter-spacing:-.035em; white-space:nowrap; }
    .cell-unit { font-size:9px; color:var(--secondary-text-color,#68717d); line-height:1; }
    .bars { display:grid; grid-template-columns:repeat(8,minmax(29px,1fr)); gap:5px; overflow-x:auto;
      border:2px solid var(--divider-color,#aeb8c0); border-radius:12px; padding:8px; background:var(--secondary-background-color,#eff2f4); }
    .bar { min-width:0; display:flex; flex-direction:column; align-items:center; gap:3px; }
    .bar-track { width:100%; height:86px; display:flex; align-items:flex-end; overflow:hidden;
      border-radius:6px; border:1px solid var(--divider-color,#cbd4db); background:var(--card-background-color,#fff); }
    .bar-fill { width:100%; border-radius:0 0 5px 5px; }
    .bar-fill.max { background:var(--error-color,#d14d4d); }
    .bar-fill.min { background:#3b82f6; }
    .bar-fill.mid { background:#8b5cf6; }
    .bar-value { font-size:10px; font-weight:650; line-height:1; white-space:nowrap; overflow:hidden; }
    .bar-index { font-size:10px; color:var(--secondary-text-color,#68717d); line-height:1; }
    .legend { margin-top:8px; font-size:10px; color:var(--secondary-text-color,#68717d); line-height:1.45; }
    .temps { margin-top:13px; }
    .temp-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; }
    .temp { display:flex; align-items:center; justify-content:space-between; gap:4px;
      min-width:0; padding:8px 6px; border-radius:7px; background:var(--secondary-background-color,#eff2f4); }
    .temp label { font-size:10px; color:var(--secondary-text-color,#68717d); }
    .temp strong { font-size:12px; white-space:nowrap; }
    .poll { border-top:1px solid var(--divider-color,#dce2e4); padding-top:10px; margin-top:12px;
      font-size:12px; display:flex; flex-direction:column; gap:4px; overflow-wrap:anywhere; }
    .poll span { font-size:11px; color:var(--secondary-text-color,#68717d); }
    .offline .case,.offline .bars,.offline .temp-grid { opacity:.7; }
    .message { margin:0; padding:10px 0; font-size:13px; color:var(--secondary-text-color,#68717d); line-height:1.45; }
    /* The selected panel arrangement is authoritative at every width.
       Only the contents of each individual panel adapt to its own width. */
    @container (max-width: 270px) {
      .values { grid-template-columns:repeat(2,minmax(0,1fr)); gap:5px 3px; }
      .voltage { grid-area:1 / 1; }
      .soc { grid-area:1 / 2; }
      .current { grid-area:2 / 1; }
      .remaining { grid-area:2 / 2; }
      .voltage,.current,.remaining,.soc { font-size:12px; }
      .temp-grid { grid-template-columns:minmax(0,1fr); }
      .case { grid-template-columns:repeat(min(2,var(--case-cols,4)),minmax(0,1fr)); }
    }
    @container (max-width: 150px) {
      .values .unit,.values .metric-label { display:block; margin:0; }
      .values .voltage,.values .current,.values .remaining,.values .soc { overflow-wrap:anywhere; white-space:normal; }
      .case { grid-template-columns:minmax(0,1fr); }
    }
    @container (max-width: 360px) { .pack { padding:9px; } }
  `;

  class FelicityBmsCard extends HTMLElement {
    constructor() { super(); this.attachShadow({mode:"open"}); }
    connectedCallback() { this._watchWidth(); }
    disconnectedCallback() { this._stopWidthWatch(); }

    _stopWidthWatch() {
      this._widthResize?.disconnect();
      this._widthMutation?.disconnect();
      this._widthResize = this._widthMutation = null;
      if (this._widthWindow) window.removeEventListener("resize",this._widthWindow);
      this._widthWindow = null;
      this.style?.removeProperty("--felicity-available-width");
      this.style?.removeProperty("--felicity-preview-scale");
      this.removeAttribute?.("data-felicity-preview");
      this.removeAttribute?.("data-felicity-scaled");
    }

    _watchWidth() {
      this._stopWidthWatch();
      if (!this.isConnected || !this._config?.width) return;
      // The editor wraps the preview in a narrow grid section, not the
      // actual view. Render the requested width at a reduced scale so every
      // slider position changes the layout without covering the controls.
      const preview = ancestors(this).some(e=>e.localName==="hui-dialog-edit-card");
      const masonry = preview ? null : masonrySlot(this);
      const sections = preview || masonry ? null : sectionsSlot(this);
      if (!preview && !masonry && !sections) return;
      const scope = masonry?.columns || sections?.view || this;
      const update = () => {
        const box = this.getBoundingClientRect();
        if (preview) {
          if (box.width <= 0) return;
          const scale = Math.min(1, box.width / this._config.width);
          this.setAttribute("data-felicity-preview","");
          this.toggleAttribute("data-felicity-scaled",scale < 1);
          const value = String(scale);
          if (this.style.getPropertyValue("--felicity-preview-scale") !== value)
            this.style.setProperty("--felicity-preview-scale",value);
          return;
        }
        const bounds = scope.getBoundingClientRect();
        const center = box.left + box.width / 2;
        const available = Math.floor(2 * Math.min(center-bounds.left, bounds.right-center) - 16);
        let safe;
        if (masonry) {
          const {item,columns} = masonry;
          const cards = Array.from(columns.children).filter(c=>c.classList.contains("column"))
            .flatMap(c=>Array.from(c.children).filter(visible));
          safe = !columns.classList.contains("edit-mode") && !columns.classList.contains("placing") &&
            cards.length===1 && cards[0]===item;
        } else {
          const {row,grid,content,sectionRow} = sections;
          const sectionRows = Array.from(content.children).filter(e=>e.classList.contains("section") && visible(e));
          const cards = Array.from(grid.children).filter(e=>e.classList.contains("card") && visible(e));
          safe = !grid.classList.contains("edit-mode") && !content.classList.contains("edit-mode") &&
            sectionRows.length===1 && sectionRows[0]===sectionRow &&
            cards.includes(row) && cards.every(e=>e.classList.contains("full-width"));
        }
        const wide = safe && box.width > 0 && available > box.width && this._config.width > box.width;
        if (wide) {
          const value = available+"px";
          if (this.style.getPropertyValue("--felicity-available-width") !== value)
            this.style.setProperty("--felicity-available-width",value);
        } else this.style.removeProperty("--felicity-available-width");
      };
      update();
      this._widthResize = new ResizeObserver(update);
      this._widthResize.observe(this);
      if (scope!==this) this._widthResize.observe(scope);
      if (!preview) {
        this._widthMutation = new MutationObserver(update);
        const options = {childList:true,subtree:true,attributes:true,attributeFilter:["hidden","class"]};
        if (masonry) this._widthMutation.observe(masonry.columns,options);
        if (sections) {
          this._widthMutation.observe(sections.grid,options);
          this._widthMutation.observe(sections.content,options);
        }
        const view = masonry?.columns.getRootNode().host || sections.view;
        this._widthMutation.observe(view,{attributes:true,attributeFilter:["style","class","hidden"]});
      }
      this._widthWindow = update;
      window.addEventListener("resize",update);
    }

    static getConfigElement() { return document.createElement(TAG+"-editor"); }
    static getStubConfig() { return {}; }
    setConfig(config) {
      if (Boolean(config.battery_1) !== Boolean(config.battery_2) ||
          (config.battery_1 && config.battery_1 === config.battery_2)) {
        throw new Error("Specify two different battery_1 and battery_2 sensors, or omit both.");
      }
      const layout = config.layout ?? "horizontal";
      if (!["horizontal","vertical"].includes(layout))
        throw new Error("layout must be 'horizontal' or 'vertical'.");
      const columns = Number(config.columns ?? 4);
      if (![1,2,4].includes(columns)) throw new Error("columns must be 1, 2 or 4.");
      const cellBars = useBars(config.cell_bars);
      const width = normalizeWidth(config.width);
      const barScale = config.bar_scale ?? DEFAULT_BAR_SCALE;
      if (!["relative","absolute"].includes(barScale))
        throw new Error("bar_scale must be 'relative' or 'absolute'.");
      this._config = {...config, layout, columns, cellBars, width, barScale};
      this._ids = []; this._addresses = []; this._signature = null; this._render();
      this._watchWidth();
    }
    set hass(hass) { this._hass = hass; this._render(); }
    getCardSize() { return this._config?.layout === "vertical" ? 20 : 10; }
    getGridOptions() { return {columns:12, rows:"auto", min_columns:6}; }

    _render() {
      const hass = this._hass || {}, config = this._config;
      if (!config) return;
      const locale = localeOf(hass);
      const t = labels(locale);
      const result = resolve(hass, config, this._ids);
      const ids = result.ids || [];
      const objects = ids.map(id => id ? hass.states?.[id] : undefined);
      if (ids.length) {
        // Retain labels only, never the previous measurements of a missing entity.
        this._addresses = objects.map((state,i) => state?.attributes?.address ??
          (ids[i] === this._ids[i] ? this._addresses[i] : undefined));
        this._ids = ids;
      }
      const currents = objects.map((state,i) => batteryCurrent(hass,ids[i],state));
      const capacities = objects.map((state,i) => batteryCapacity(hass,ids[i],state));
      const title = config.title || "Felicity BMS";
      const signature = JSON.stringify([title,locale,hass.config?.time_zone,result,currents,capacities,objects.map(s =>
        s ? [s.state,s.attributes] : null)]);
      if (signature === this._signature) return;
      this._signature = signature;
      const gridClass = config.layout === "vertical" ? "grid vertical" : "grid";
      const panels = result.error ? `<p class="message">${esc(t[result.error])}</p>`
        : `<div class="${gridClass}">${[0,1].map(i=>this._panel(objects[i],i,locale,t,hass.config?.time_zone,currents[i],capacities[i])).join("")}</div>`;
      this.shadowRoot.innerHTML = `<style>${css}</style><ha-card style="--felicity-requested-width:${config.width ? config.width+"px" : "100%"}">
        <header><h2>${esc(title)}</h2><span class="version">${VERSION}</span></header>${panels}</ha-card><p class="preview-scale">${t.previewWidth} · ${config.width ?? ""} px</p>`;
    }

    _panel(state, index, locale, t, tz, currentValue, capacityValue) {
      const a = state?.attributes || {};
      const timestamp = a.felicity_bms_card === true ? pollDate(state.state, locale, tz) : null;
      const online = timestamp !== null && a.online === true;
      const voltage = online ? a.voltage : null;
      const current = online && numeric(currentValue) ? currentValue : null;
      const soc = online && numeric(a.soc) && a.soc >= 0 && a.soc <= 100 ? a.soc : null;
      const remaining = soc !== null && numeric(capacityValue) && capacityValue >= 0 ? capacityValue * soc / 100 : null;
      const cycles = online && Number.isInteger(a.cycles) && a.cycles >= 0 ? a.cycles : null;
      const serial = online && typeof a.serial_number === "string" && a.serial_number.trim()
        ? a.serial_number.trim() : "—";
      // Manual configuration may put BMS 2 first, even before BMS 1 responds.
      const fallback = this._addresses[1-index] === index + 1 ? 2 - index : index + 1;
      const address = numeric(this._addresses[index]) ? this._addresses[index] : fallback;
      const cells = Array.from({length:8},(_,i) => online && Array.isArray(a.cells) ? a.cells[i] : null);
      const cfg = this._config;
      const absolute = cfg.barScale === "absolute";
      const scaleLabel = absolute ? `0–${BAR_MAX_VOLTS} ${t.volts}` : t.relativeLabel;
      const valid = cells.filter(numeric);
      const vmax = valid.length ? Math.max(...valid) : null;
      const vmin = valid.length ? Math.min(...valid) : null;
      const span = vmax !== null && vmax > vmin ? vmax - vmin : 0;
      const barsHtml = cells.map((v,i) => {
        let cls = "", height = 0;
        if (numeric(v)) {
          // Absolute heights share a zero baseline. Colors always compare cells within this pack.
          if (absolute) height = Math.min(100, Math.max(0, 100*v/BAR_MAX_VOLTS));
          else height = span ? 50 + 50*(v - vmin)/span : 70;
          cls = span ? (v === vmax ? "max" : v === vmin ? "min" : "mid") : "mid";
          height = Math.round(height*100)/100;
        }
        return `<div class="bar"><div class="bar-track"><div class="bar-fill${cls ? " "+cls : ""}" style="height:${height}%"></div></div><span class="bar-value">${decimal(v,3,locale)}</span><span class="bar-index">C${i+1}</span></div>`;
      }).join("");
      const cellsHtml = cfg.cellBars
        ? `<div class="bars" aria-label="${esc(t.cells)}">${barsHtml}</div><p class="legend">${esc(t.legend)}</p>`
        : `<div class="terminal-row" aria-hidden="true"><span class="terminal">−</span><span class="terminal">+</span></div>
           <div class="case" style="--case-cols:${cfg.columns}">${cells.map((v,i)=>`<div class="cell"><span class="cell-index">C${i+1}</span><span class="cell-value">${decimal(v,3,locale)}</span><span class="cell-unit">V</span></div>`).join("")}</div>`;
      const temperatures = online && Array.isArray(a.temperatures) ? a.temperatures.slice(0,10) : Array(4).fill(null);
      const tempHtml = temperatures.length ? temperatures.map((v,i)=>`<div class="temp"><label>T${i+1}</label><strong>${decimal(v,1,locale)} °C</strong></div>`).join("")
        : `<span class="message">${esc(t.empty)}</span>`;
      return `<section class="pack ${online?"":"offline"}" aria-label="${esc(t.battery)} ${address}">
        <div class="head"><h3>${esc(t.battery)} ${address}</h3><span class="status">${esc(online?t.online:t.offline)}</span></div>
        <div class="values"><span class="voltage">${decimal(voltage,3,locale)}<span class="unit">V</span></span>
          <span class="current" aria-label="${esc(t.current)}" title="${esc(t.current)}">${decimal(current,1,locale)}<span class="unit">A</span></span>
          <span class="remaining" aria-label="${esc(t.remaining)}" title="${esc(t.remaining)}">${decimal(remaining,2,locale)}<span class="unit">Ah</span></span>
          <span class="soc"><span class="metric-label">SOC</span>${decimal(soc,0,locale)} %</span></div>
        <div class="meter" role="meter" aria-label="SOC" aria-valuemin="0" aria-valuemax="100" ${soc===null?'aria-valuetext="—"':`aria-valuenow="${soc}"`}><div class="fill" style="width:${soc??0}%"></div></div>
        <div class="details">
          <div><span>${esc(t.serial)}</span><strong>${esc(serial)}</strong></div>
          <div><span>${esc(t.cycles)}</span><strong>${decimal(cycles,0,locale)}</strong></div>
        </div>
        <div class="section-label">${esc(t.cells)}${cfg.cellBars ? " · "+esc(scaleLabel) : ""}</div>
        ${cellsHtml}
        <div class="temps"><div class="section-label">${esc(t.temps)}</div><div class="temp-grid">${tempHtml}</div></div>
        <div class="poll"><span>${esc(t.poll)}</span><strong>${esc(timestamp || "—")}</strong></div>
      </section>`;
    }
  }
  // Keep the controls mounted while Home Assistant delivers new sensor states.
  class FelicityBmsCardEditor extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({mode:"open"});
      this.shadowRoot.addEventListener("input", ({target}) => {
        if (target.name.startsWith("battery_")) {
          // Keep partial entity IDs local until the user selects or confirms one.
          this._pair[target.name === "battery_1" ? 0 : 1] = target.value.trim();
          if (!this._hass?.states?.[target.value]) {
            this.shadowRoot.getElementById("error").hidden = true;
            return;
          }
        }
        this._change(target);
      });
      this.shadowRoot.addEventListener("change", ({target}) => {
        if (target.name.startsWith("battery_") && target.value !== this._config[target.name]) this._change(target);
      });
    }

    setConfig(config) {
      const previous = this._config;
      this._config = {...config};
      if (!previous || previous.battery_1 !== config.battery_1 || previous.battery_2 !== config.battery_2) {
        this._pair = [config.battery_1 || "", config.battery_2 || ""];
        this._manual = this._pair.some(Boolean);
      }
      this._sync();
    }

    set hass(hass) {
      this._hass = hass;
      this._sync();
    }

    _build(t) {
      const choices = (name, title, options) => `<fieldset id="${name}"><legend>${title}</legend>
        <div class="choices">${options.map(([value,label]) =>
          `<label><input type="radio" name="${name}" value="${value}"><span>${label}</span></label>`
        ).join("")}</div></fieldset>`;
      this.shadowRoot.innerHTML = `<style>
        :host { display:grid; gap:18px; color:var(--primary-text-color); font-size:14px; }
        [hidden] { display:none !important; }
        fieldset,legend { border:none; padding:0; margin:0; min-width:0; }
        legend,.field { font-weight:500; }
        .field { display:grid; min-width:0; gap:6px; }
        input[type=text] { box-sizing:border-box; width:100%; min-width:0; padding:11px 12px; font:inherit;
          color:inherit; border:1px solid var(--divider-color,#acb6bf); border-radius:8px;
          background:var(--card-background-color,#fff); }
        .width-field { display:grid; gap:8px; }
        .width-caption { display:flex; justify-content:space-between; gap:8px; align-items:center; font-weight:500; }
        #width-value { font-variant-numeric:tabular-nums; white-space:nowrap; }
        input[type=range] { width:100%; margin:0; accent-color:var(--primary-color,#039be5); cursor:pointer; min-width:0; }
        .automatic { display:flex; align-items:center; gap:8px; font-weight:400; }
        .automatic input { accent-color:var(--primary-color,#039be5); }
        .choices { display:flex; gap:3px; margin-top:7px; border-radius:10px; padding:3px;
          background:var(--secondary-background-color,#edf1f4); }
        .choices label { display:flex; flex:1; position:relative; }
        .choices input { position:absolute; inset:0; margin:0; opacity:0; width:100%; height:100%; cursor:pointer; }
        .choices span { display:grid; place-items:center; width:100%; min-height:36px; padding:2px 5px;
          border-radius:8px; text-align:center; overflow-wrap:anywhere; color:var(--secondary-text-color,#68717d); }
        .choices input:checked + span { background:var(--card-background-color,#fff); color:var(--primary-text-color);
          font-weight:600; box-shadow:0 1px 3px #0002; }
        input[type=text]:focus,input[type=range]:focus-visible,input[type=checkbox]:focus-visible,.choices input:focus-visible + span { outline:2px solid var(--primary-color,#039be5); }
        #sensors { display:grid; gap:12px; min-width:0; }
        p { margin:0; font-size:13px; line-height:1.4; color:var(--secondary-text-color,#68717d); }
        [role=alert] { color:var(--error-color,#d14d4d); }
      </style>
      <label class="field">${t.title}<input type="text" name="title" placeholder="Felicity BMS"></label>
      <div class="width-field">
        <label class="width-caption" for="width-slider">${t.width}<output id="width-value" for="width-slider"></output></label>
        <input type="range" name="width" id="width-slider" min="300" max="2000" step="1" aria-describedby="width-hint width-error">
        <label class="automatic"><input type="checkbox" name="width_auto">${t.widthAuto}</label>
      </div>
      <p id="width-hint">${t.widthHint}</p>
      <p id="width-error" role="alert" hidden>${t.widthInvalid}</p>
      ${choices("layout",t.layout,[["horizontal",t.horizontal],["vertical",t.vertical]])}
      ${choices("cell_bars",t.cells,[["false",t.grid],["true",t.bars]])}
      ${choices("bar_scale",t.scale,[["relative",t.relative],["absolute",t.absolute]])}
      ${choices("columns",t.columns,[[1,1],[2,2],[4,4]])}
      ${choices("source",t.source,[["auto",t.auto],["manual",t.manual]])}
      <div id="sensors">
        <p>${t.hint}</p>
        ${[1,2].map(i=>`<label class="field">${t.battery} ${i}
          <input type="text" name="battery_${i}" list="polls" placeholder="sensor.…" autocomplete="off" spellcheck="false">
        </label>`).join("")}
        <datalist id="polls"></datalist>
        <p id="error" role="alert" hidden>${t.invalid}</p>
      </div>`;
      this._options = null;
    }

    _sync() {
      const config = this._config;
      if (!config) return;
      const t = labels(localeOf(this._hass));
      if (this._labels !== t) {
        this._labels = t;
        this._build(t);
      }
      const root = this.shadowRoot;
      const values = {
        title:config.title ?? "", width:normalizeWidth(config.width) ?? this._lastWidth ?? 800, layout:config.layout ?? "horizontal", columns:config.columns ?? 4,
        cell_bars:useBars(config.cell_bars), bar_scale:config.bar_scale ?? DEFAULT_BAR_SCALE,
        source:this._manual ? "manual" : "auto",
        battery_1:this._pair[0], battery_2:this._pair[1],
      };
      const automatic = normalizeWidth(config.width)===null;
      if (!automatic) this._lastWidth=values.width;
      for (const input of root.querySelectorAll("input")) {
        const value = String(values[input.name]);
        if (input.type === "checkbox" && input.name === "width_auto") input.checked=automatic;
        else if (input.type === "radio") input.checked = input.value === value;
        else if (input.value !== value) input.value = value;
      }
      root.getElementById("width-value").textContent=automatic ? t.auto : values.width+" px";
      root.getElementById("columns").hidden = values.cell_bars;
      root.getElementById("bar_scale").hidden = !values.cell_bars;
      root.getElementById("sensors").hidden = !this._manual;
      if (!this._manual) return;
      const options = Object.entries(this._hass?.states || {}).filter(isPoll).map(([id,state]) =>
        `<option value="${esc(id)}">${esc(state.attributes.friendly_name || id)}</option>`).join("");
      if (options !== this._options) {
        root.getElementById("polls").innerHTML = options;
        this._options = options;
      }
      root.getElementById("error").hidden = !this._pair.every(Boolean) || this._validPair();
    }

    _validPair() {
      return this._pair[0] !== this._pair[1] && this._pair.every(id => {
        const state = this._hass?.states?.[id];
        return /^sensor\.[a-z0-9_]+$/.test(id) &&
          (!state || state.state === "unavailable" || isPoll([id,state]));
      });
    }

    _change({name,value,checked}) {
      const config = {...this._config};
      if (name === "source") {
        this._manual = value === "manual";
        if (this._manual) return this._sync();
        this._pair = ["",""];
        delete config.battery_1;
        delete config.battery_2;
      } else if (name === "battery_1" || name === "battery_2") {
        // Never send an incomplete pair to the card while picking sensors.
        this._pair[name === "battery_1" ? 0 : 1] = value.trim();
        if (!this._validPair()) return this._sync();
        [config.battery_1,config.battery_2] = this._pair;
      } else if (name === "width_auto") {
        if (checked) delete config.width;
        else config.width=this._lastWidth ?? 800;
      } else if (name === "width") {
        let width;
        try { width = normalizeWidth(value.trim()); }
        catch { this.shadowRoot.getElementById("width-error").hidden = false; return; }
        this.shadowRoot.getElementById("width-error").hidden = true;
        if (width === null) delete config.width;
        else config.width = width;
        if (normalizeWidth(this._config.width)===width) return;
      } else if (name === "title" && !value) {
        delete config.title;
      } else {
        config[name] = name === "columns" ? Number(value) : name === "cell_bars" ? value === "true" : value;
      }
      this._config = config;
      this._sync();
      this.dispatchEvent(new CustomEvent("config-changed", {
        detail:{config}, bubbles:true, composed:true,
      }));
    }
  }

  customElements.define(TAG+"-editor",FelicityBmsCardEditor);
  customElements.define(TAG,FelicityBmsCard);
  window.customCards = window.customCards || [];
  if (!window.customCards.some(card=>card.type===TAG)) window.customCards.push({
    type:TAG, name:"Felicity BMS", description:"Two batteries, serial numbers, charge cycles, cell voltages, current, SOC, temperatures and last poll", preview:true,
  });
})();
