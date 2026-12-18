const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const code = fs.readFileSync(path.join(__dirname,"../dist/felicity-bms-card.js"),"utf8");
const registry = new Map();
class TestRoot {
  listeners = {};
  fields = new Map();
  addEventListener(name,handler) { this.listeners[name]=handler; }
  getElementById(id) {
    if (!this.fields.has(id)) this.fields.set(id,{});
    return this.fields.get(id);
  }
  querySelectorAll() { return this.inputs; }
  set innerHTML(html) {
    this.html=html;
    this.inputs=Array.from(html.matchAll(/<input type="(\w+)" name="(\w+)"(?: value="([^"]*)")?/g),
      ([,type,name,value])=>({type,name,value:value||""}));
  }
  get innerHTML() { return this.html; }
  edit(name,value,event="input") {
    const target=this.inputs.find(i=>i.name===name && (["text","range","checkbox"].includes(i.type) || i.value===value));
    assert.ok(target,"Expected input "+name+" "+value);
    if(target.type==="checkbox") target.checked=value==="true";
    else target.value=value;
    this.listeners[event]({target});
  }
}
const context = vm.createContext({
  HTMLElement: class extends EventTarget { attachShadow() { this.shadowRoot = new TestRoot(); } },
  CustomEvent,
  document:{createElement:tag=>new (registry.get(tag))()},
  customElements: {get:tag=>registry.get(tag), define:(tag,klass)=>registry.set(tag,klass)},
  window: {},
});
vm.runInContext(code,context);
vm.runInContext(code,context); // Loading twice must not redefine the custom element.
const Card = registry.get("felicity-bms-card");
function battery(address, online=true, gateway_id="a") {
  return {state:"2026-12-16T19:15:00+00:00",attributes:{
    felicity_bms_card:true,gateway_id,address,online,voltage:28.430,soc:75,cycles:address===1?11:14,
    cells:[3.544,3.524,3.531,3.533,3.530,3.539,3.546,3.550],
    temperatures:[20.1,21.2,22.3,23.4],
  }};
}
function render(states,config={},locale="en") {
  const card = new Card();
  card.setConfig({type:"custom:felicity-bms-card",...config});
  card.hass = {states,locale:{language:locale},config:{time_zone:"Europe/Kyiv"}};
  return card;
}
function makeEditor(config={}) {
  const editor=Card.getConfigElement();
  const changes=[];
  editor.addEventListener("config-changed",event=>{
    assert.equal(event.bubbles,true);
    assert.equal(event.composed,true);
    changes.push(event.detail.config);
    editor.setConfig(event.detail.config);
  });
  editor.setConfig({type:"custom:felicity-bms-card",...config});
  editor.hass={language:"ru",states:{"sensor.a":battery(1),"sensor.b":battery(2),"sensor.other":{state:"8"}}};
  return {editor,root:editor.shadowRoot,changes};
}
test("version remains in the header without the provisional footer",()=>{
  for(const lang of ["ru","uk","en"]) {
    const html=render({}, {title:"My BMS"},lang).shadowRoot.innerHTML;
    assert.match(html,/<header><h2>My BMS<\/h2><span class="version">v1\.0\.10-alpha\.6<\/span><\/header>/);
    assert.doesNotMatch(html,/class="note"|provisional|попередні|предварительные/);
  }
});
test("visual editor preserves YAML, numeric columns, original grid choice and localized labels",()=>{
  const {editor,root,changes}=makeEditor({columns:"2",cell_bars:"yes",extra:{keep:true}});
  assert.match(root.innerHTML,/Заголовок карточки/);
  assert.equal(root.getElementById("columns").hidden,true);
  assert.equal(changes.length,0);
  root.edit("title","My <BMS>");
  root.edit("layout","vertical");
  root.edit("cell_bars","false");
  assert.equal(root.getElementById("columns").hidden,false);
  assert.equal(root.inputs.find(i=>i.name==="columns" && i.checked).value,"2");
  root.edit("columns","1");
  const config=changes.at(-1);
  assert.deepEqual({...config},{type:"custom:felicity-bms-card",title:"My <BMS>",columns:1,
    layout:"vertical",cell_bars:false,extra:{keep:true}});
  assert.match(render({},config).shadowRoot.innerHTML,/My &lt;BMS&gt;.*grid vertical.*--case-cols:1/s);
  editor.hass={language:"uk"};
  assert.match(root.innerHTML,/Заголовок картки/);
  assert.equal(root.inputs.find(i=>i.name==="title").value,"My <BMS>");
  root.edit("title","");
  assert.ok(!("title" in changes.at(-1)));
});
test("voltage scale selector is localized, only visible for bars, and remembers the choice",()=>{
  const {editor,root,changes}=makeEditor({columns:2});
  const selected=()=>root.inputs.find(i=>i.name==="bar_scale" && i.checked).value;
  assert.equal(root.getElementById("bar_scale").hidden,true);
  root.edit("cell_bars","true");
  assert.equal(root.getElementById("bar_scale").hidden,false);
  assert.match(root.innerHTML,/Шкала напряжения.*Относительная.*Абсолютная/s);
  assert.equal(selected(),"relative");
  root.edit("bar_scale","absolute");
  assert.deepEqual({...changes.at(-1)},{type:"custom:felicity-bms-card",columns:2,cell_bars:true,bar_scale:"absolute"});
  root.edit("cell_bars","false");
  assert.equal(root.getElementById("bar_scale").hidden,true);
  assert.equal(root.getElementById("columns").hidden,false);
  assert.doesNotMatch(render({},changes.at(-1)).shadowRoot.innerHTML,/0–4 V|class="bars"/);
  root.edit("cell_bars","true");
  editor.hass={language:"uk"};
  assert.match(root.innerHTML,/Шкала напруги.*Відносна.*Абсолютна/s);
  assert.equal(selected(),"absolute");
  editor.hass={language:"en"};
  assert.match(root.innerHTML,/Voltage scale.*Relative.*Absolute/s);
  root.edit("bar_scale","relative");
  assert.equal(changes.at(-1).bar_scale,"relative");
});

test("manual selection sends only complete distinct pairs, then clears both IDs in automatic mode",()=>{
  const {editor,root,changes}=makeEditor();
  assert.equal(root.getElementById("sensors").hidden,true);
  root.edit("source","manual");
  const choices=root.getElementById("polls").innerHTML;
  assert.match(choices,/sensor\.a.*sensor\.b/);
  assert.doesNotMatch(choices,/sensor\.other/);
  root.edit("battery_1","sensor.b");
  root.edit("battery_2","sensor.b");
  assert.equal(root.getElementById("error").hidden,false);
  root.edit("battery_2","sensor.other");
  assert.equal(changes.length,0);
  root.edit("battery_2","sensor.a");
  assert.equal(changes.length,1);
  assert.equal(root.getElementById("error").hidden,true);
  assert.deepEqual({...changes[0]},{type:"custom:felicity-bms-card",battery_1:"sensor.b",battery_2:"sensor.a"});
  editor.hass={states:{}};
  root.edit("battery_1","sensor.offline");
  assert.equal(changes.length,1);
  root.edit("battery_1","sensor.offline","change");
  assert.equal(changes[1].battery_1,"sensor.offline");
  root.edit("source","auto");
  assert.deepEqual({...changes.at(-1)},{type:"custom:felicity-bms-card"});
  assert.equal(root.getElementById("sensors").hidden,true);
});
test("auto discovery, 16 cells, 8 temperatures and precise voltage",()=>{
  const card = render({"sensor.b":battery(2),"sensor.a":battery(1)});
  const html=card.shadowRoot.innerHTML;
  assert.equal((html.match(/class="cell"/g)||[]).length,16);
  assert.equal((html.match(/class="temp"/g)||[]).length,8);
  assert.match(html,/28\.430/);
  assert.match(html,/3\.530/);
  assert.match(html,/21:15:00/);
  assert.ok(html.indexOf("Battery 1")<html.indexOf("Battery 2"));
  assert.equal(context.window.customCards.length,1);
});
test("offline hides stale readings and retains the last successful time",()=>{
  const card=render({"sensor.a":battery(1,false),"sensor.b":battery(2)});
  const html=card.shadowRoot.innerHTML;
  assert.equal((html.match(/28\.430/g)||[]).length,1);
  assert.equal((html.match(/21:15:00/g)||[]).length,2);
  assert.match(html,/Offline/);
  card.hass={states:{"sensor.a":battery(1,false),"sensor.b":{...battery(2),state:"unavailable"}},language:"en",config:{time_zone:"Europe/Kyiv"}};
  assert.doesNotMatch(card.shadowRoot.innerHTML,/28\.430/);
});
test("localized decimal precision, escaped title, null measurements",()=>{
  const b=battery(1);b.attributes.cells[0]=null;b.attributes.temperatures[0]=null;
  const card=render({"sensor.a":b,"sensor.b":battery(2)}, {title:"<script>unsafe</script>"},"ru");
  const html=card.shadowRoot.innerHTML;
  assert.match(html,/28,430/);assert.match(html,/&lt;script&gt;unsafe/);
  assert.match(html,/— °C/);assert.doesNotMatch(html,/<script>/);
});
test("multiple gateways require explicit selection; missing and invalid config",()=>{
  const states={"sensor.a":battery(1),"sensor.b":battery(2,true,"other")};
  assert.match(render(states).shadowRoot.innerHTML,/Multiple gateways/);
  assert.equal((render(states,{battery_1:"sensor.a",battery_2:"sensor.b"}).shadowRoot.innerHTML.match(/class="cell"/g)||[]).length,16);
  assert.throws(()=>render(states,{battery_1:"sensor.a"}));
  assert.throws(()=>render(states,{battery_1:"sensor.a",battery_2:"sensor.a"}));
});

function assertEmptyPanels(html) {
  assert.equal((html.match(/class="pack offline"/g)||[]).length,2);
  assert.equal((html.match(/class="voltage">—/g)||[]).length,2);
  assert.equal((html.match(/SOC<\/span>— %/g)||[]).length,2);
  assert.equal((html.match(/class="cell-value">—/g)||[]).length,16);
  assert.equal((html.match(/<strong>— °C<\/strong>/g)||[]).length,8);
  // Serial, cycles and last poll for each battery.
  assert.equal((html.match(/<strong>—<\/strong>/g)||[]).length,6);
  assert.doesNotMatch(html,/aria-valuenow=|NaN|undefined|No BMS data yet/);
}

test("cold start renders both empty panels before any BMS entities exist",()=>{
  const card = new Card();
  card.setConfig({type:"custom:felicity-bms-card"});
  assertEmptyPanels(card.shadowRoot.innerHTML);
  card.hass={language:"ru",states:{"sensor.other":{state:"123"}}};
  assertEmptyPanels(card.shadowRoot.innerHTML);
  assert.match(card.shadowRoot.innerHTML,/Аккумулятор 1.*Нет связи.*Аккумулятор 2.*Нет связи/s);
  assertEmptyPanels(render(undefined,{battery_1:"sensor.a",battery_2:"sensor.b"}).shadowRoot.innerHTML);
});

test("BMS 2 can arrive first, disappear and recover without changing slots",()=>{
  const card=render({});
  const a=battery(1), b=battery(2);
  card.hass={states:{"sensor.b":b}};
  const panels=card.shadowRoot.innerHTML.split('<section class="pack ').slice(1);
  assert.match(panels[0],/Battery 1.*Offline.*class="voltage">—/s);
  assert.match(panels[1],/Battery 2.*Online.*class="voltage">28\.430/s);
  card.hass={states:{"sensor.a":a,"sensor.b":b}};
  assert.equal((card.shadowRoot.innerHTML.match(/28\.430/g)||[]).length,2);
  card.hass={states:{"sensor.a":a}};
  assert.equal((card.shadowRoot.innerHTML.match(/28\.430/g)||[]).length,1);
  card.hass={states:{}};
  assertEmptyPanels(card.shadowRoot.innerHTML);
  b.attributes.soc=0;
  b.attributes.temperatures[0]=0;
  card.hass={states:{"sensor.b":b}};
  assert.match(card.shadowRoot.innerHTML,/Battery 2.*SOC<\/span>0 %.*0\.0 °C/s);
});

test("invalid poll state hides stale attributes and preserves non-default addresses",()=>{
  const a=battery(7), b=battery(12);
  a.state="unknown"; b.state="unavailable";
  const card=render({"sensor.a":a,"sensor.b":b});
  assertEmptyPanels(card.shadowRoot.innerHTML);
  card.hass={states:{}};
  assertEmptyPanels(card.shadowRoot.innerHTML);
  assert.match(card.shadowRoot.innerHTML,/Battery 7.*Battery 12/s);
});

test("a missing manual sensor does not duplicate the other battery's label",()=>{
  const card=render({"sensor.b":battery(2)},{battery_1:"sensor.b",battery_2:"sensor.a"});
  assert.match(card.shadowRoot.innerHTML,/Battery 2.*Online.*Battery 1.*Offline/s);
  card.hass={states:{"sensor.a":battery(1)}};
  assert.match(card.shadowRoot.innerHTML,/Battery 2.*Offline.*Battery 1.*Online/s);
});

test("individual cycle counters, true zero and missing/offline values",()=>{
  const a=battery(1),b=battery(2);
  let html=render({"sensor.a":a,"sensor.b":b}).shadowRoot.innerHTML;
  assert.match(html,/<span>Charge cycles<\/span><strong>11<\/strong>/);
  assert.match(html,/<span>Charge cycles<\/span><strong>14<\/strong>/);
  a.attributes.cycles=0;
  b.attributes.online=false;
  html=render({"sensor.a":a,"sensor.b":b},{}, "ru").shadowRoot.innerHTML;
  assert.match(html,/<span>Циклы зарядки<\/span><strong>0<\/strong>/);
  assert.match(html,/<span>Циклы зарядки<\/span><strong>—<\/strong>/);
  b.attributes.online=true;delete b.attributes.cycles;
  html=render({"sensor.a":a,"sensor.b":b}).shadowRoot.innerHTML;
  assert.match(html,/<span>Charge cycles<\/span><strong>—<\/strong>/);
});

test("serial and cycles stay paired by battery, including manual order and updates",()=>{
  const a=battery(1), b=battery(2);
  a.attributes.serial_number="001234567890123456";
  b.attributes.serial_number="99999999999999999999";
  const states={"sensor.a":a,"sensor.b":b};
  const card=render(states,{battery_1:"sensor.b",battery_2:"sensor.a"},"ru");
  const panels=card.shadowRoot.innerHTML.split('<section class="pack ').slice(1);
  assert.match(panels[0],/Аккумулятор 2.*Серийный номер<\/span><strong>99999999999999999999<\/strong>.*Циклы зарядки<\/span><strong>14<\/strong>/s);
  assert.match(panels[1],/Аккумулятор 1.*001234567890123456.*Циклы зарядки<\/span><strong>11<\/strong>/s);
  a.attributes.serial_number="001234567890123457";
  card.hass={states,language:"ru"};
  assert.match(card.shadowRoot.innerHTML,/001234567890123457/);
  b.attributes.online=false;
  card.hass={states,language:"uk"};
  assert.match(card.shadowRoot.innerHTML,/Серійний номер<\/span><strong>—<\/strong>/);
  assert.doesNotMatch(card.shadowRoot.innerHTML,/99999999999999999999/);
});

test("absent serial is a dash and serial text is escaped",()=>{
  const b=battery(2);
  b.attributes.serial_number="<b>unsafe</b>";
  const html=render({"sensor.a":battery(1),"sensor.b":b}).shadowRoot.innerHTML;
  assert.match(html,/Serial number<\/span><strong>—<\/strong>/);
  assert.match(html,/&lt;b&gt;unsafe&lt;\/b&gt;/);
  assert.doesNotMatch(html,/<b>unsafe/);
});

test("vertical layout, cell columns and proportional bars",()=>{
  const states={"sensor.a":battery(1),"sensor.b":battery(2)};
  const html=render(states,{layout:"vertical",columns:2,cell_bars:true}).shadowRoot.innerHTML;
  assert.match(html,/class="grid vertical"/);
  // 8 bars per battery; both fixtures share the same min (3.524) and max (3.550).
  assert.equal((html.match(/class="bar-track"/g)||[]).length,16);
  assert.equal((html.match(/bar-fill max/g)||[]).length,2);
  assert.equal((html.match(/bar-fill min/g)||[]).length,2);
  assert.equal((html.match(/bar-fill mid/g)||[]).length,12);
  assert.equal((html.match(/bar-fill max" style="height:100%"/g)||[]).length,2);
  assert.equal((html.match(/bar-fill min" style="height:50%"/g)||[]).length,2);
  // The middle of the relative scale: (3.546-3.524)/(3.550-3.524).
  assert.match(html,/bar-fill mid" style="height:92\.31%"/);
  assert.doesNotMatch(html,/class="case"|class="cell"|class="terminal-row"/);
  assert.match(html,/Red — highest cell/);
});

test("absolute bars share a zero-based scale across packs and preserve per-pack colors",()=>{
  const a=battery(1), b=battery(2);
  a.attributes.cells=[3.2,3.6,3.4,3.4,3.4,3.4,3.4,3.4];
  b.attributes.cells=[3.2,3,3,3,3,3,3,3];
  const card=render({"sensor.a":a,"sensor.b":b},{cell_bars:true},"ru");
  const original=card.shadowRoot.innerHTML;
  card.setConfig({cell_bars:true,bar_scale:"absolute"});
  const html=card.shadowRoot.innerHTML;
  assert.equal((html.match(/Напряжение ячеек · 0–4 В/g)||[]).length,2);
  assert.match(html,/bar-fill min" style="height:80%"/);
  assert.match(html,/bar-fill max" style="height:80%"/);
  assert.match(html,/bar-fill max" style="height:90%"/);
  assert.equal((html.match(/class="bar-value">3,200/g)||[]).length,2);
  card.setConfig({cell_bars:true,bar_scale:"relative"});
  assert.equal(card.shadowRoot.innerHTML,original);
});

test("absolute bars handle equal voltages, missing data and values outside the display range",()=>{
  const a=battery(1), b=battery(2,false);
  a.attributes.cells=Array(8).fill(3.3);
  const config={cell_bars:true,bar_scale:"absolute"};
  const states={"sensor.a":a,"sensor.b":b};
  let html=render(states,config).shadowRoot.innerHTML;
  assert.equal((html.match(/bar-fill mid" style="height:82\.5%"/g)||[]).length,8);
  assert.equal((html.match(/bar-fill" style="height:0%"/g)||[]).length,8);
  a.attributes.cells=[null,0,4.2,NaN,3.3,3.3,3.3,3.3];
  html=render(states,config).shadowRoot.innerHTML;
  assert.match(html,/bar-fill max" style="height:100%".*class="bar-value">4\.200/s);
  assert.match(html,/bar-fill min" style="height:0%".*class="bar-value">0\.000/s);
  assert.equal((html.match(/class="bar-value">—/g)||[]).length,10);
  assert.doesNotMatch(html,/NaN|undefined/);
  assert.throws(()=>render(states,{cell_bars:true,bar_scale:"invalid"}),/bar_scale/);
});

test("grid mode honors the columns option and defaults",()=>{
  const states={"sensor.a":battery(1),"sensor.b":battery(2)};
  for (const columns of [1,2,4]) {
    const html=render(states,{columns}).shadowRoot.innerHTML;
    assert.equal((html.match(new RegExp(`style="--case-cols:${columns}">`,"g"))||[]).length,2);
    assert.equal((html.match(/class="cell"/g)||[]).length,16);
    assert.doesNotMatch(html,/class="grid vertical"|class="bar-track"/);
  }
  assert.doesNotMatch(render(states).shadowRoot.innerHTML,/style="--case-cols:[12]">/);
});

test("bars: balanced cells, ties and offline batteries",()=>{
  const a=battery(1); a.attributes.cells=[3.4,3.4,3.4,3.4,3.4,3.4,3.4,3.4];
  let html=render({"sensor.a":a,"sensor.b":battery(2)},{cell_bars:true}).shadowRoot.innerHTML;
  const p1=html.split('<section class="pack ')[1];
  assert.doesNotMatch(p1,/bar-fill max|bar-fill min/);
  assert.equal((p1.match(/bar-fill mid/g)||[]).length,8);
  assert.equal((p1.match(/height:70%/g)||[]).length,8);
  const b=battery(2); b.attributes.cells=[3.55,3.52,3.55,3.53,3.53,3.53,3.53,3.53];
  b.attributes.online=false;
  html=render({"sensor.a":a,"sensor.b":b},{cell_bars:true}).shadowRoot.innerHTML;
  const p2=html.split('<section class="pack ')[2];
  assert.doesNotMatch(p2,/bar-fill (max|min|mid)/);
  assert.equal((p2.match(/height:0%/g)||[]).length,8);
  b.attributes.online=true;
  html=render({"sensor.a":a,"sensor.b":b},{cell_bars:true}).shadowRoot.innerHTML;
  const p2b=html.split('<section class="pack ')[2];
  assert.equal((p2b.match(/bar-fill max/g)||[]).length,2);
  assert.equal((p2b.match(/bar-fill min/g)||[]).length,1);
  assert.equal((p2b.match(/bar-fill mid/g)||[]).length,5);
});

test("invalid layout, columns and cell_bars values are rejected",()=>{
  const states={"sensor.a":battery(1),"sensor.b":battery(2)};
  assert.throws(()=>render(states,{layout:"diagonal"}));
  assert.throws(()=>render(states,{columns:3}));
  assert.throws(()=>render(states,{columns:"x"}));
  // Acceptable variants: numeric strings and truthy strings.
  assert.doesNotThrow(()=>render(states,{columns:"2",cell_bars:"true"}));
  const html=render(states,{columns:"2",cell_bars:"true"}).shadowRoot.innerHTML;
  assert.doesNotMatch(html,/style="--case-cols:2">/);
  assert.equal((html.match(/class="bar-track"/g)||[]).length,16);
});

test("explicit horizontal and vertical layouts remain selectable via editor",()=>{
  const states={"sensor.a":battery(1),"sensor.b":battery(2)};
  const {root,changes}=makeEditor({layout:"vertical"});
  const card=render(states,changes.at(-1)||{layout:"vertical"});
  root.edit("layout","horizontal");
  card.setConfig(changes.at(-1));
  assert.match(card.shadowRoot.innerHTML,/<div class="grid">/);
  assert.doesNotMatch(card.shadowRoot.innerHTML,/@container[^{}]*\{\s*\.grid\s*\{/);
  root.edit("layout","vertical");
  card.setConfig(changes.at(-1));
  assert.match(card.shadowRoot.innerHTML,/<div class="grid vertical">/);
});
test("snapshot current appears between voltage and SOC, preserving sign and true zero",()=>{
  const a=battery(1),b=battery(2);
  a.attributes.current=-12.3;b.attributes.current=0;
  const card=render({"sensor.a":a,"sensor.b":b},{},"ru");
  assert.match(card.shadowRoot.innerHTML,/class="voltage">28,430.*class="current"[^>]*>-12,3<span class="unit">A<\/span>.*class="soc"/s);
  assert.match(card.shadowRoot.innerHTML,/class="current"[^>]*>0,0<span class="unit">A/);
  b.attributes.online=false;
  card.hass={language:"ru",states:{"sensor.a":a,"sensor.b":b}};
  assert.match(card.shadowRoot.innerHTML,/class="current"[^>]*>—<span class="unit">A/);
});
test("finds each current entity by registry device, including renamed entities and current-only updates",()=>{
  const a=battery(1),b=battery(2);
  const entry=(device_id,translation_key,platform="felicity_bms")=>({device_id,translation_key,platform});
  const entities={"sensor.a":entry("dev1","last_poll"),"sensor.b":entry("dev2","last_poll"),
    "sensor.xyz":entry("dev1","current"),"sensor.renamed":entry("dev2","current"),
    "sensor.other":entry("dev1","current","other_integration")};
  const amps=(state,unit="A")=>({state,attributes:{device_class:"current",unit_of_measurement:unit}});
  const states={"sensor.a":a,"sensor.b":b,"sensor.xyz":amps("-12.3"),"sensor.renamed":amps("8500","mA"),"sensor.other":amps("99")};
  const card=render(states,{battery_1:"sensor.b",battery_2:"sensor.a"});
  card.hass={states,entities};
  let panels=card.shadowRoot.innerHTML.split('<section class="pack ').slice(1);
  assert.match(panels[0],/Battery 2.*class="current"[^>]*>8\.5</s);
  assert.match(panels[1],/Battery 1.*class="current"[^>]*>-12\.3</s);
  states["sensor.xyz"]=amps("0");
  card.hass={states,entities};
  assert.match(card.shadowRoot.innerHTML,/class="current"[^>]*>0\.0</);
  states["sensor.xyz"]=amps("unavailable");
  card.hass={states,entities};
  assert.match(card.shadowRoot.innerHTML,/Battery 1.*class="current"[^>]*>—</s);
  states["sensor.xyz"]=amps("8");
  entities["sensor.duplicate"]=entry("dev1","current");
  states["sensor.duplicate"]=amps("100");
  card.hass={states,entities};
  assert.match(card.shadowRoot.innerHTML,/Battery 1.*class="current"[^>]*>—</s);
});
test("width editor uses a real slider and sends every valid input immediately",()=>{
  const {root,changes,editor}=makeEditor({width:800});
  assert.match(root.innerHTML,/Ширина карточки/);
  assert.match(root.innerHTML,/type="range" name="width"/);
  assert.doesNotMatch(root.innerHTML,/type="number" name="width"/);
  assert.equal(root.inputs.find(i=>i.name==="width").value,"800");
  root.edit("width","1200");
  assert.equal(changes.at(-1).width,1200);
  assert.equal(root.getElementById("width-value").textContent,"1200 px");
  root.edit("width","1500");
  assert.equal(changes.at(-1).width,1500);
  root.edit("width","2001");
  assert.equal(changes.length,2);
  assert.equal(root.getElementById("width-error").hidden,false);
  root.edit("width","1900");
  assert.equal(root.getElementById("width-error").hidden,true);
  root.edit("width_auto","true");
  assert.ok(!("width" in changes.at(-1)));
  assert.equal(root.getElementById("width-value").textContent,"Автоматически");
  editor.hass={language:"ru"};
  assert.equal(root.inputs.find(i=>i.name==="width").value,"1900");
  root.edit("width_auto","false");
  assert.equal(changes.at(-1).width,1900);
  root.edit("width_auto","true");
  root.edit("width","700");
  assert.equal(changes.at(-1).width,700);
  assert.equal(root.inputs.find(i=>i.name==="width_auto").checked,false);
});
test("width validates YAML and preserves the automatic default",()=>{
  for(const width of [undefined,null,"auto","",300,"800",2000]) {
    const html=render({}, {width}).shadowRoot.innerHTML;
    assert.match(html,new RegExp("--felicity-requested-width:"+ (width && width!=="auto" ? width+"px":"100%")));
  }
  for(const width of [299,2001,400.5,-1,true,"50%","800px","auto; color:red",{},[]])
    assert.throws(()=>render({}, {width}),/width must be/);
});
test("real Chromium: both layouts, five card widths and responsive width setting",{
  skip: !["/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/opt/google/chrome/chrome"].some(p=>fs.existsSync(p))
},()=>{
  const {spawnSync}=require("node:child_process");
  const {pathToFileURL}=require("node:url");
  const chrome=["/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/opt/google/chrome/chrome"].find(p=>fs.existsSync(p));
  const result=spawnSync(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage",
    "--allow-file-access-from-files","--virtual-time-budget=2000","--dump-dom",pathToFileURL(path.join(__dirname,"layout-check.html")).href],
    {encoding:"utf8",timeout:30000});
  assert.equal(result.status,0,result.error?.message||result.stderr);
  const match=result.stdout.match(/<pre id="result">([^<]*)<\/pre>/);
  assert.ok(match?.[1],"Browser did not produce layout results");
  const summary=JSON.parse(match[1]);
  assert.equal(summary.cases,46);
  assert.deepEqual(summary.failures,[]);
});

test("remaining charge is next to current and shows two decimal places",()=>{
  const a=battery(1);
  a.attributes.current=-12.3;
  a.attributes.capacity_estimated=200.01;
  const html=render({"sensor.a":a}).shadowRoot.innerHTML;
  assert.match(html,/class="remaining"[^>]*>150\\.01<span class="unit">Ah<\\/span>/);
  assert.ok(html.indexOf('class="current"') < html.indexOf('class="remaining"'));
  assert.ok(html.indexOf('class="remaining"') < html.indexOf('class="soc"'));
});
test("missing capacity displays dash rather than misleading zero",()=>{
  const html=render({"sensor.a":battery(1)}).shadowRoot.innerHTML;
  assert.match(html,/class="remaining"[^>]*>—<span class="unit">Ah<\\/span>/);
});

test("remaining charge is capacity times SOC and appears after current",()=>{
  const a=battery(1);
  a.attributes.current=12.5;
  a.attributes.capacity_estimated=200;
  const html=render({"sensor.a":a,"sensor.b":battery(2)}).shadowRoot.innerHTML;
  const currentAt=html.indexOf('class="current"');
  const remainingAt=html.indexOf('class="remaining"');
  const socAt=html.indexOf('class="soc"');
  assert.ok(currentAt>=0 && remainingAt>currentAt && socAt>remainingAt);
  assert.match(html.slice(remainingAt),/150[.,]00/);
  assert.match(html.slice(remainingAt),/Ah/);
  assert.match(html,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  a.attributes.capacity_estimated=undefined;
  const missing=render({"sensor.a":a,"sensor.b":battery(2)}).shadowRoot.innerHTML;
  assert.match(missing.slice(missing.indexOf('class="remaining"')),/—/);
});
