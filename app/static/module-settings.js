let moduleSettingsData=null;
let managedPlanningCenter=false;
let startupBoards=[];
let modulePositionTeams=[];
let moduleMicRows=[];
let monitorCatalogs={};
const moduleFallbackTimezones=["UTC","America/Anchorage","America/Chicago","America/Denver","America/Los_Angeles","America/New_York","America/Phoenix","Asia/Dubai","Asia/Jerusalem","Asia/Tokyo","Australia/Sydney","Europe/Berlin","Europe/London","Europe/Paris","Pacific/Auckland","Pacific/Honolulu"];

const settingAt=path=>path.split(".").reduce((value,key)=>value?.[key],moduleSettingsData);
function setSetting(path,value){const keys=path.split(".");let target=moduleSettingsData;keys.slice(0,-1).forEach(key=>target=target[key]??={});target[keys.at(-1)]=value}
const checked=path=>settingAt(path)?"checked":"";
const field=(label,path,options={})=>`<label>${escapeHtml(label)}${options.hint?` <span class="hint">${escapeHtml(options.hint)}</span>`:""}<input data-setting="${escapeHtml(path)}" type="${options.type||"text"}" ${options.type==="number"?`inputmode="numeric" ${options.min!=null?`min="${options.min}"`:""} ${options.max!=null?`max="${options.max}"`:""} ${options.step?`step="${options.step}"`:""}`:""} value="${options.secret?"":escapeHtml(settingAt(path)??options.fallback??"")}" ${options.placeholder?`placeholder="${escapeHtml(options.placeholder)}"`:""}></label>`;
const toggle=(label,path)=>`<label class="module-switch"><input data-setting="${escapeHtml(path)}" type="checkbox" ${checked(path)}><span aria-hidden="true"></span><strong>${escapeHtml(label)}</strong></label>`;
const consoleFamilies=[["x32","X32 / M32"],["wing","WING"],["avantis","Avantis"],["dlive","dLive"],["sq","SQ"],["yamaha","Yamaha CL / QL / TF"]];
const consolePorts={x32:10023,wing:2223,avantis:51325,dlive:51325,sq:51325,yamaha:49280};
function extraConsoleMarkup(row){
  return `<div class="monitor-config-row" data-extra-console="${escapeHtml(row.id)}">
    <label>Name<input data-console-field="name" value="${escapeHtml(row.name||"")}"></label>
    <label>Console family<select data-console-field="model">${consoleFamilies.map(([value,label])=>`<option value="${value}" ${row.model===value?"selected":""}>${label}</option>`).join("")}</select></label>
    <label>IP address<input data-console-field="host" value="${escapeHtml(row.host||"")}"></label>
    <label>Port<input type="number" min="1" max="65535" data-console-field="port" value="${Number(row.port)||10023}"></label>
    <label>MIDI channel<input type="number" min="1" max="16" data-console-field="midi_channel" value="${Number(row.midi_channel)||1}"></label>
    <button class="button secondary" type="button" data-remove-console>Remove</button>
  </div>`;
}
function collectExtraConsoles(root){
  const list=root.querySelector("[data-extra-consoles]");
  if(!list)return;
  setSetting("behringer.consoles",[...list.querySelectorAll("[data-extra-console]")].map(row=>{
    const entry={id:row.dataset.extraConsole};
    row.querySelectorAll("[data-console-field]").forEach(input=>{
      entry[input.dataset.consoleField]=input.type==="number"?Number(input.value):input.value.trim();
    });
    return entry;
  }));
}
function monitorConsoleOptions(selected){
  const rows=[{id:"default",name:settingAt("behringer.name")||"Default console"},...(settingAt("behringer.consoles")||[]).filter(row=>["x32","wing"].includes(row.model))];
  if(selected&&!rows.some(row=>row.id===selected))rows.push({id:selected,name:"Unavailable console"});
  return rows.map(row=>`<option value="${escapeHtml(row.id)}" ${row.id===(selected||"default")?"selected":""}>${escapeHtml(row.name||row.id)}</option>`).join("");
}
const selectField=(label,path,options)=>`<label>${escapeHtml(label)}<select data-setting="${escapeHtml(path)}">${options.map(([value,text])=>`<option value="${escapeHtml(value)}" ${String(settingAt(path)??"")===String(value)?"selected":""}>${escapeHtml(text)}</option>`).join("")}</select></label>`;

function browserTimezones(){try{return typeof Intl.supportedValuesOf==="function"?Intl.supportedValuesOf("timeZone"):[]}catch(error){return[]}}
function timezoneOptions(){const current=settingAt("timezone")||"America/New_York",zones=[...new Set(["UTC",...moduleFallbackTimezones,...browserTimezones(),current])].sort();return zones.map(zone=>`<option value="${escapeHtml(zone)}" ${zone===current?"selected":""}>${escapeHtml(zone.replaceAll("_"," "))}</option>`).join("")}

async function ensureModuleSettings(){
  if(moduleSettingsData)return moduleSettingsData;
  const [settings,boards]=await Promise.all([api("/api/settings"),api("/api/dashboards")]);
  startupBoards=boards.items||[];
  moduleSettingsData=settings;
  renderCoreSettings();
  return moduleSettingsData;
}

function renderCoreSettings(){
  const server=moduleSettingsData.server||{};
  const httpsReady=Boolean(server.https_enabled&&server.ssl_certfile&&server.ssl_keyfile);
  document.querySelector("#core-settings-fields").innerHTML=`
    <fieldset><legend>Church</legend>${field("Church name","organization_name")}<label>Timezone<select data-setting="timezone">${timezoneOptions()}</select></label>${toggle("Use demonstration data","demo_mode")}</fieldset>
    <fieldset><legend>Unassigned position icon</legend>
      <label>Upload a placeholder image<input type="file" accept="image/png,image/jpeg,image/webp" data-placeholder-upload></label>
      <p class="hint">Used on photo cards for unassigned positions. PNG, JPEG, or WebP up to 1 MB.</p>
      <div data-placeholder-preview></div>
    </fieldset>
    <fieldset><legend>Startup display (Mac and Windows)</legend>
      ${toggle("Open a board fullscreen at launch","server.mac_startup_enabled")}
      ${selectField("Board to open","server.mac_startup_board",[["","Desktop controls"],...startupBoards.map(board=>[board.slug,board.name])])}
      ${field("Monitor","server.mac_startup_monitor",{type:"number",min:1,fallback:1,hint:"1 is the primary display. Other displays are numbered from left to right."})}
    </fieldset>
    <fieldset><legend>Web server</legend><div class="module-form-columns">${field("Dashboard and setup port","server.port",{type:"number",min:1,max:65535,fallback:8040})}${field("Volunteer workspace port","server.producer_port",{type:"number",min:1,max:65535,fallback:80})}</div>${toggle("Use a separate volunteer workspace port","server.producer_port_enabled")}<div class="https-setup-card ${httpsReady?"ready":""}"><div><strong>${httpsReady?"HTTPS is configured":"Secure ChurchBoard with HTTPS"}</strong><p>${httpsReady?"ChurchBoard manages the local certificate automatically.":"Create and trust a certificate for this Mac. No certificate paths are required."}</p></div><button class="button ${httpsReady?"secondary":""}" type="button" data-setup-https>${httpsReady?"Renew certificate":"Set up HTTPS"}</button></div><p class="hint">Restart ChurchBoard after changing ports or setting up HTTPS. Phones and other computers must also trust ChurchBoard’s local certificate authority.</p></fieldset>`;
  renderPlaceholderPreview();
}

function renderPlaceholderPreview(){
  const root=document.querySelector("[data-placeholder-preview]");
  const image=settingAt("unassigned_icon");
  root.innerHTML=image?`<img class="core-placeholder-preview" src="${escapeHtml(image)}" alt="Placeholder preview"><button class="button secondary" type="button" data-remove-placeholder>Remove image</button>`:"";

}

function collectSettings(root){
  collectExtraConsoles(root);
  root.querySelectorAll("[data-setting]").forEach(input=>{
    if(input.closest("[data-pco-mode][hidden]"))return;
    let value=input.type==="checkbox"?input.checked:input.value;
    if(input.type==="number")value=Number(value);
    setSetting(input.dataset.setting,value);
  });
  const planningCenterMethod=root.querySelector("[data-pco-method]");
  if(planningCenterMethod)setSetting("planning_center.auth_mode",planningCenterMethod.value==="pat"?"pat":"oauth");
  const partyLines=root.querySelector("[data-party-lines]");
  if(partyLines)setSetting("intercom.party_lines",partyLines.value.split("\n").map(name=>name.trim()).filter(Boolean).map((name,index)=>({id:name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||`line-${index+1}`,name})));
  const serviceTypes=root.querySelectorAll("[data-service-type]");
  if(serviceTypes.length)setSetting("planning_center.service_type_ids",[...serviceTypes].filter(input=>input.checked).map(input=>input.value));
  const positionBuses=root.querySelectorAll("[data-position-bus-row]");
  if(root.querySelector("[data-position-bus-list]"))setSetting("behringer.position_buses",[...positionBuses].map(row=>({position_key:row.querySelector("[data-position-key]").value,console_id:row.querySelector("[data-monitor-console]").value,bus:Number(row.querySelector("[data-bus-number]").value)})).filter(row=>row.position_key&&row.bus>0));
  if(root.querySelector("[data-monitor-channel-list]")){
    const rows=[...root.querySelectorAll("[data-monitor-source]")].map(row=>({
      id:row.dataset.monitorSource,
      label:row.querySelector("[data-source-label]").value.trim(),
      inputs:Object.fromEntries([...row.querySelectorAll("[data-source-console]")]
        .filter(input=>input.value).map(input=>[input.dataset.sourceConsole,Number(input.value)])),
    }));
    setSetting("behringer.monitor_sources",rows.filter(row=>row.label||Object.keys(row.inputs).length));
  }
}

function cleanSettingsPayload(){
  const payload=structuredClone(moduleSettingsData);
  for(const [section,names] of Object.entries({planning_center:["secret_configured","oauth_connected","oauth_connection_type","oauth_client_secret_configured"],prodmesh_rta:["engine_status"],restream:["client_secret_configured","access_token_configured"],obs:["password_configured"],lighting:["password_configured"],intercom:["api_key_configured","api_secret_configured","server_status","server_ports"]}))for(const name of names)delete payload[section]?.[name];
  return payload;
}

async function saveModuleSettings(root,status,message="Saved"){
  collectSettings(root);
  status.textContent="Saving…";
  moduleSettingsData=await api("/api/settings",{method:"PUT",body:JSON.stringify(cleanSettingsPayload())});
  status.textContent=message;
  renderCoreSettings();
  return moduleSettingsData;
}

function planningCenterMarkup(){
  const pc=moduleSettingsData.planning_center||{},selected=new Set((pc.service_type_ids||[]).map(String));
  const serviceTypes=(pc.service_types||[]).map(item=>`<label class="check"><input data-service-type type="checkbox" value="${escapeHtml(item.id)}" ${selected.has(String(item.id))?"checked":""}> ${escapeHtml(item.name)}</label>`).join("")||'<p class="hint">Save and test the connection to load service types.</p>';
  const activeMethod=pc.auth_mode==="pat"?"pat":pc.oauth_connection_type;
  const method=activeMethod||"shared";
  const disconnect='<button class="button secondary" type="button" data-disconnect-pco>Disconnect OAuth</button>';
  return `${toggle("Enable Planning Center","planning_center.enabled")}
    <label>Connection method<select data-pco-method>
      <option value="shared" ${method==="shared"?"selected":""}>OAuth (recommended)</option>
      <option value="pat" ${method==="pat"?"selected":""}>Personal access token (legacy)</option>
      <option value="custom" ${method==="custom"?"selected":""}>Use your own OAuth (developer only)</option>
    </select></label>
    <div data-pco-mode="shared" ${method==="shared"?"":"hidden"}>
      <p class="hint">OAuth is Planning Center’s preferred method for integrations like ChurchBoard. Click Connect Planning Center, sign in with an account that can access your Services plans, and approve access. Then save and test the connection to load your service types.</p>
      ${managedPlanningCenter?`<button class="button" type="button" data-connect-managed-pco>${activeMethod==="shared"?"Reconnect Planning Center":"Connect Planning Center"}</button>`:'<p class="hint">Shared OAuth is unavailable on this installation.</p>'}
      ${activeMethod==="shared"?disconnect:""}
    </div>
    <div data-pco-mode="pat" ${method==="pat"?"":"hidden"}>
      <p class="hint">ChurchBoard is phasing out personal access token support. If you already use a token, switch to OAuth when you’re ready to migrate.</p>
      ${field("Application ID","planning_center.application_id")}
      ${field("Personal access token secret","planning_center.secret",{type:"password",secret:true,placeholder:"Leave blank to keep the saved secret"})}
    </div>
    <div data-pco-mode="custom" ${method==="custom"?"":"hidden"}>
      <p class="hint">Register your own OAuth app in the Planning Center developer portal and add the exact callback URL below. Enter your app’s Client ID and any required Client Secret, then connect from this same ChurchBoard address.</p>
      <label>Callback URL<input readonly value="${escapeHtml(location.origin)}/api/integrations/planning-center/callback"></label>
      ${field("OAuth Client ID","planning_center.oauth_client_id")}
      ${field("OAuth Client Secret","planning_center.oauth_client_secret",{type:"password",secret:true,hint:"Required for confidential OAuth apps. Leave blank for a public app."})}
      <button class="button secondary" type="button" data-connect-pco>${activeMethod==="custom"?"Reconnect Planning Center":"Connect with Planning Center"}</button>
      ${activeMethod==="custom"?disconnect:""}
    </div>
    <div class="module-inline-actions"><button class="button secondary" type="button" data-module-test="planning-center">Save &amp; test connection</button></div>
    <h4>Service types ChurchBoard may activate</h4><div class="service-types">${serviceTypes}</div><div class="module-form-columns three">${field("Open days before","planning_center.open_days_before",{type:"number",min:0,max:30})}${field("Open hours before","planning_center.open_hours_before",{type:"number",min:0,max:48})}${field("Close hours after","planning_center.close_hours_after",{type:"number",min:0,max:48})}</div>`;
}

function moduleConfigurationMarkup(module){
  const id=module.id;
  if(id==="planning-center")return planningCenterMarkup();
  if(id==="propresenter")return `${toggle("Enable ProPresenter","propresenter.enabled")}<div class="module-form-columns">${field("Computer address","propresenter.host",{placeholder:"192.168.1.50"})}${field("Network API port","propresenter.port",{type:"number",min:1,max:65535})}</div><p class="hint">Enable Network in ProPresenter Settings. Slide-control permissions remain a page/widget choice.</p>`;
  if(id==="proclaim")return `${toggle("Enable Faithlife Proclaim","proclaim.enabled")}<div class="module-form-columns">${field("Proclaim computer address","proclaim.host",{placeholder:"127.0.0.1"})}${field("App Command port","proclaim.port",{type:"number",min:1,max:65535,fallback:52195})}</div>${field("Remote password","proclaim.password",{type:"password",secret:true,placeholder:"Not needed when Proclaim is on this computer"})}${toggle("Move Planning Center service timing with Proclaim items","proclaim.planning_center_control")}${field("Proclaim NDI source name","proclaim.ndi_source_name",{placeholder:"Optional — accurate rendered preview"})}<div class="module-inline-actions"><button class="button secondary" type="button" data-module-test="proclaim">Save &amp; test Proclaim</button></div><p class="hint">In Proclaim, open Settings → Remote and enable the local server. The supported port is 52195. For rendered slides, enable an NDI output and enter its exact source name.</p>`;
  if(id==="services-live-bridge")return `${toggle("Let a presentation app drive Planning Center Services LIVE","planning_center.live_from_propresenter.enabled")}${selectField("Presentation app to follow","planning_center.live_from_propresenter.source",[["propresenter","ProPresenter"],["proclaim","Faithlife Proclaim"]])}${toggle("Automatically take control when needed","planning_center.live_from_propresenter.auto_take_control")}${toggle("Prefer song items for title matching","planning_center.live_from_propresenter.songs_only")}${toggle("Allow moving LIVE backward","planning_center.live_from_propresenter.allow_previous")}<div class="module-form-columns">${selectField("Fallback title matching","planning_center.live_from_propresenter.match_mode",[["exact","Exact title"],["flexible","Smart title"]])}${field("Presentation stable for (seconds)","planning_center.live_from_propresenter.stable_seconds",{type:"number",min:0,max:30,step:"0.5"})}</div><p class="hint">Choose the presentation application that is actually running the service. This prevents an idle second integration from moving the order of service.</p>`;
  if(id==="mics")return wirelessMarkup();
  if(id==="open-sound-meter")return `${toggle("Enable Open Sound Meter","open_sound_meter.enabled")}${toggle("Generate downloadable SPL reports","open_sound_meter.reports_enabled")}<div class="module-form-columns">${selectField("Report weighting","open_sound_meter.report_weighting",[...["A","B","C","Z"].map(value=>[value,`${value}-weighted`])])}${selectField("Report response","open_sound_meter.report_response",[["Fast","Fast"],["Slow","Slow"]])}</div>${field("Preferred measurement source ID","open_sound_meter.source_id",{hint:"optional"})}<div class="module-inline-actions"><button class="button secondary" type="button" data-module-test="osm">Save &amp; test OSM</button></div>`;
  if(id==="prodmesh-rta"){const status=moduleSettingsData.prodmesh_rta?.engine_status||{},embedded=String(moduleSettingsData.prodmesh_rta?.mode||"embedded")==="embedded";return `${toggle("Enable ProdMesh RTA","prodmesh_rta.enabled")}${toggle("Store per-service audio history in Producer","prodmesh_rta.reports_enabled")}${selectField("Where the analyzer runs","prodmesh_rta.mode",[["embedded","Inside ChurchBoard — no other installation"],["remote","Another ProdMesh computer"]])}<div class="module-form-columns"><label data-prodmesh-remote-host ${embedded?"hidden":""}>ProdMesh computer address<input data-setting="prodmesh_rta.host" value="${escapeHtml(settingAt("prodmesh_rta.host")||"")}" placeholder="192.168.1.75"></label>${field("Analyzer API port","prodmesh_rta.port",{type:"number",min:1,max:65535,fallback:8517})}</div><div class="module-inline-actions"><button class="button secondary" type="button" data-module-test="prodmesh">Save &amp; test</button><button class="button secondary" type="button" data-prodmesh-open ${embedded?"":"hidden"}>Open audio &amp; calibration settings</button><button class="button secondary" type="button" data-prodmesh-restart ${embedded?"":"hidden"}>Restart analyzer</button></div><p class="module-server-status">${embedded?escapeHtml(status.running?"Embedded analyzer is running":status.available?"Embedded analyzer will start when enabled":status.error||"Embedded analyzer is included with packaged ChurchBoard builds"):"ChurchBoard will connect to the ProdMesh API on another computer."}</p><p class="hint">Embedded mode includes and supervises ProdMesh Remote RTA. On first use, allow microphone access and select the input or interface channel in its audio settings.</p>`;}
  if(id==="behringer-mixer"){const behringer=moduleSettingsData.behringer||{};return `${toggle("Enable console integration","behringer.enabled")}${field("Primary console name","behringer.name",{placeholder:"Main console"})}${selectField("Console family","behringer.model",[["x32","X32 / M32"],["wing","WING / WING Compact / WING Rack"],["avantis","Allen & Heath Avantis"],["dlive","Allen & Heath dLive"],["sq","Allen & Heath SQ-5 / SQ-6 / SQ-7"],["yamaha","Yamaha CL / QL / TF (read only)"]])}<div class="module-form-columns">${field("Console IP address","behringer.host",{placeholder:"192.168.1.70"})}${field("Console port","behringer.port",{type:"number",min:1,max:65535,fallback:10023})}</div><div class="module-inline-actions"><button class="button secondary" type="button" data-module-test="behringer">Save &amp; test console</button></div><p class="hint">X32/M32 normally uses UDP 10023. WING normally uses UDP 2223. Use a trusted, wired production network.</p>${field("Base MIDI channel (A&H only)","behringer.midi_channel",{type:"number",min:1,max:16,fallback:1})}<p class="hint">A&H uses TCP 51325 (dLive Surface: 51328); Avantis/dLive base channels 1–12, SQ 1–16. Yamaha uses TCP 49280 and is read only. Avantis levels and mutes remain unknown until the desk reports a change. Personal sends are available for X32/M32 and WING.</p><h4>Additional audio consoles</h4><div data-extra-consoles>${(behringer.consoles||[]).map(extraConsoleMarkup).join("")}</div><button class="button secondary" type="button" data-add-console>Add console</button><p class="hint">Save a new console before assigning buses or inputs to it. Personal sends support X32/M32 and WING.</p><h4>Personal in-ear mixes</h4><p class="hint">Pair each Planning Center position with the bus or aux that feeds that person’s monitor mix.</p><div class="module-inline-actions"><button class="button secondary" type="button" data-add-position-bus>＋ Pair a position and mix</button></div><div class="monitor-config-list" data-position-bus-list>${(behringer.position_buses||[]).map(positionBusMarkup).join("")||'<p class="empty monitor-config-empty">No positions paired yet.</p>'}</div><h4>Shared in-ear sources</h4><p class="hint">Name each source once, then choose its input on each console. Saved mixes follow the person by source, even when their position changes.</p><div class="module-inline-actions"><button class="button secondary" type="button" data-add-monitor-channel>＋ Add shared source</button></div><div class="monitor-config-list" data-monitor-channel-list>${monitorSources().map(monitorSourceMarkup).join("")||'<p class="empty monitor-config-empty">No channels exposed yet.</p>'}</div><p class="hint">Volunteers linked to Planning Center can click their scheduled card in Producer and adjust only the sends feeding their assigned mix.</p>`}
  if(id==="showxpress-lighting")return `${toggle("Enable ShowXpress / TLC control","lighting.enabled")}<div class="module-form-columns">${field("Lighting computer address","lighting.host",{placeholder:"192.168.1.80"})}${field("External App port","lighting.port",{type:"number",min:1,max:65535,fallback:7348})}</div>${field("External App password","lighting.password",{type:"password",secret:true,placeholder:"Leave blank to keep the saved password"})}<div class="module-inline-actions"><button class="button secondary" type="button" data-module-test="lighting">Save &amp; read buttons</button></div>`;
  if(id==="restream")return `${toggle("Enable Restream monitoring","restream.enabled")}${field("Client ID","restream.client_id")}${field("Client Secret","restream.client_secret",{type:"password",secret:true,placeholder:"Leave blank to keep the saved secret"})}<p class="hint">OAuth callback: <code>${escapeHtml(location.origin)}/api/integrations/restream/callback</code></p><div class="module-inline-actions"><button class="button secondary" type="button" data-module-test="restream">Save &amp; test</button><button class="button secondary" type="button" data-module-connect="restream">Save &amp; connect account</button></div>`;
  if(id==="obs-studio")return `${toggle("Enable OBS Studio monitoring","obs.enabled")}<div class="module-form-columns">${field("Computer address","obs.host",{placeholder:"127.0.0.1"})}${field("WebSocket port","obs.port",{type:"number",min:1,max:65535})}</div>${field("WebSocket password","obs.password",{type:"password",secret:true,placeholder:"Leave blank to keep the saved password"})}${field("Dropped-frame warning threshold (%)","obs.dropped_frames_threshold",{type:"number",min:0,max:100,step:"0.1"})}${field("Optional preview image URL","obs.preview_url",{type:"url"})}`;
  if(id==="ndi-video")return `${toggle("Enable NDI source discovery and previews","ndi.enabled")}${field("NDI SDK or runtime location","ndi.runtime_directory",{hint:"optional — standard folders are detected automatically"})}<div class="module-inline-actions"><button class="button secondary" type="button" data-module-test="ndi">Save &amp; find NDI sources</button></div><p class="hint"><a href="https://ndi.video/for-developers/ndi-sdk/download/" target="_blank" rel="noreferrer">Download the official NDI SDK</a>, install it in the default folder, restart ChurchBoard, then run the source check.</p>`;
  if(id==="webcam-video")return '<p>USB cameras are selected separately for each camera widget, so each board can show a different source. Camera permission is requested only when you click the find-cameras button in the board editor.</p><a class="button secondary" href="/desktop">Choose a board</a>';
  if(id==="producer-intercom"){const intercom=moduleSettingsData.intercom||{},ports=intercom.server_ports||{};return `${toggle("Enable the ChurchBoard-hosted intercom","intercom.enabled")}<label>Party lines <span class="hint">one name per line</span><textarea data-party-lines rows="5">${escapeHtml((intercom.party_lines||[{name:"Production"}]).map(line=>line.name).join("\n"))}</textarea></label><p class="module-server-status">${escapeHtml(intercom.server_status||"ChurchBoard starts the audio engine after you save.")}</p><p class="hint">Default ports are signaling 7880, TCP 7881, and UDP 7882. If another application is using them, ChurchBoard automatically selects a free set${ports.signal?` (currently ${ports.signal}/${ports.tcp}/${ports.udp})`:""}.</p>`}
  if(id==="producer")return '<p>Accounts, roles, checklists, resources, and campuses are managed in the Producer workspace.</p><a class="button secondary" href="/producer">Open Producer</a>';
  if(id==="livestream-monitor")return '<p>Each page can monitor different destinations. Configure Facebook, YouTube, BoxCast, Resi, or Restream from the Livestream Status widget in that page’s editor.</p><a class="button secondary" href="/desktop">Choose a board</a>';
  if(id==="churchboard-core")return '<p>Core page layout settings are managed per board. Church and server settings remain at the top of this setup page.</p><a class="button secondary" href="/desktop">Manage boards</a>';
  return '<p class="muted">This module has no global settings. Its options are configured on the page or widget where it is used.</p>';
}

function hydrateModuleMics(){
  const shure=moduleSettingsData.shure||{},sennheiser=moduleSettingsData.sennheiser||{};
  moduleMicRows=[...(moduleSettingsData.mics?.manual_devices||[]).map(mic=>({...mic,manufacturer:"manual"})),...(shure.mics||[]).map(mic=>({...mic,manufacturer:String(mic.model||"").toLowerCase()==="slxd"?"shure-slxd":"shure"})),...(sennheiser.mics||[]).map(mic=>({...mic,manufacturer:mic.model==="ew-g4"?"sennheiser-g4":"sennheiser"}))];
}
function modulePositionOptions(selected=""){return '<option value="">Unassigned</option>'+modulePositionTeams.map(team=>`<optgroup label="${escapeHtml(team.name)}">${(team.positions||[]).map(position=>`<option value="${escapeHtml(position.key)}" ${position.key===selected?"selected":""}>${escapeHtml(position.name)}</option>`).join("")}</optgroup>`).join("")}
function monitorConsoles(){
  return [{id:"default",name:settingAt("behringer.name")||"Default console",model:settingAt("behringer.model")||"x32"},
    ...(settingAt("behringer.consoles")||[])].filter(row=>["x32","wing"].includes(row.model));
}
function monitorSources(){
  return settingAt("behringer.monitor_sources")??(settingAt("behringer.monitor_channels")||[]).map(row=>{
    const console=row.console_id||"default";
    return {id:`legacy-${console}-${row.number}`,label:row.label||`Input ${row.number}`,inputs:{[console]:row.number}};
  });
}
function sourceInputOptions(console,selected){
  const names=new Map((monitorCatalogs[console.id]?.channels||[]).map(row=>[Number(row.number),row.name]));
  const count=Math.max(console.model==="wing"?48:32,Number(selected)||0);
  const numbers=Array.from({length:count},(_,index)=>index+1);
  return '<option value="">Not connected</option>'+numbers.map(number=>
    `<option value="${number}" ${number===Number(selected)?"selected":""}>${number}${names.get(number)?` · ${escapeHtml(names.get(number))}`:""}</option>`).join("");
}
function monitorSourceMarkup(row){
  const consoles=monitorConsoles();
  for(const id of Object.keys(row.inputs||{})){
    if(!consoles.some(console=>console.id===id))consoles.push({id,name:"Unavailable console",model:"x32"});
  }
  return `<div class="monitor-source-row" data-monitor-source="${escapeHtml(row.id)}">
    <label>Source name<input data-source-label value="${escapeHtml(row.label||"")}" placeholder="Lead vocal"></label>
    ${consoles.map(console=>`<label>${escapeHtml(console.name||console.id)} input<select data-source-console="${escapeHtml(console.id)}">${sourceInputOptions(console,row.inputs?.[console.id])}</select></label>`).join("")}
    <button class="button secondary" type="button" data-delete-monitor-row>Remove source</button>
  </div>`;
}
function positionBusMarkup(row={}){return `<div class="monitor-config-row" data-position-bus-row><label>Planning Center position<select data-position-key>${modulePositionOptions(row.position_key||"")}</select></label><label>Console<select data-monitor-console>${monitorConsoleOptions(row.console_id)}</select></label><label>Bus number<input data-bus-number type="number" min="1" value="${Number(row.bus)||1}"></label><button class="icon-button danger" type="button" data-delete-monitor-row aria-label="Remove position pairing">×</button></div>`}
function wirelessMarkup(){hydrateModuleMics();return `${toggle("Use Planning Center for positions","mics.use_planning_center_positions")}<p class="hint">Turn this off to display every configured microphone directly. Planning Center names and photos take priority when this is on.</p>${toggle("Enable Shure QLX-D / ULX-D / SLX-D","shure.enabled")}${toggle("Enable Sennheiser EW-DX / EW G4","sennheiser.enabled")}<div class="module-inline-actions"><button class="button secondary" type="button" data-add-module-mic>＋ Add mic or IEM pack</button></div><div class="module-mic-manager">${moduleMicRows.map(moduleMicMarkup).join("")||'<div class="empty-row"><strong>No microphones configured</strong><span>Add a receiver channel when you are ready.</span></div>'}</div>`}
function moduleMicMarkup(mic){const photo=String(mic.default_photo||"");return `<div class="module-mic-row" data-module-mic="${escapeHtml(mic.id)}"><label>Name<input data-mic-field="name" value="${escapeHtml(mic.name||"")}" placeholder="Red"></label><label>Device type<select data-mic-field="manufacturer"><option value="manual" ${mic.manufacturer==="manual"?"selected":""}>Manual mic / IEM pack (no monitoring)</option><option value="shure" ${mic.manufacturer==="shure"?"selected":""}>Shure QLX-D / ULX-D</option><option value="shure-slxd" ${mic.manufacturer==="shure-slxd"?"selected":""}>Shure SLX-D</option><option value="sennheiser" ${mic.manufacturer==="sennheiser"?"selected":""}>Sennheiser EW-DX</option><option value="sennheiser-g4" ${mic.manufacturer==="sennheiser-g4"?"selected":""}>Sennheiser EW 300–500 G4</option></select></label><label ${mic.manufacturer==="manual"?"hidden":""}>IP address<input data-mic-field="host" value="${escapeHtml(mic.host||"")}" placeholder="192.168.1.60"></label><label ${mic.manufacturer==="manual"?"hidden":""}>Channel<input data-mic-field="channel" type="number" min="1" max="8" value="${Number(mic.channel)||1}"></label><label>Planning Center position<select data-mic-field="position_key">${modulePositionOptions(mic.position_key||"")}</select></label><label class="module-mic-photo"><span>Default photo</span><span class="module-mic-photo-picker">${photo?`<img src="${escapeHtml(photo)}" alt="">`:`<span class="module-mic-photo-empty">No photo</span>`}<input type="file" data-mic-photo accept="image/png,image/jpeg,image/webp"><b>${photo?"Change":"Upload"}</b></span>${photo?'<button type="button" data-remove-mic-photo>Remove</button>':""}</label><button class="icon-button danger" type="button" data-delete-module-mic aria-label="Delete microphone">×</button></div>`}

function collectWireless(){
  const ids=new Set();
  for(const mic of moduleMicRows){if(!String(mic.name||"").trim()||(mic.manufacturer!=="manual"&&!String(mic.host||"").trim()))throw new Error("Every microphone needs a name and receiver IP address");const key=mic.manufacturer==="manual"?mic.id:`${mic.manufacturer}:${mic.host}:${mic.channel}`;if(ids.has(key))throw new Error(`Receiver ${mic.host} channel ${mic.channel} is listed more than once`);ids.add(key)}
  moduleSettingsData.mics={...(moduleSettingsData.mics||{}),manual_devices:moduleMicRows.filter(mic=>mic.manufacturer==="manual").map(mic=>({id:mic.id,name:mic.name,position_key:mic.position_key,default_photo:mic.default_photo||""}))};
  const map={};moduleMicRows.forEach(mic=>{if(mic.position_key&&mic.manufacturer!=="manual")map[mic.position_key]=mic.id});moduleSettingsData.position_mic_map=map;
  moduleSettingsData.shure={...(moduleSettingsData.shure||{}),receivers:[],mics:moduleMicRows.filter(mic=>!["sennheiser","sennheiser-g4","manual"].includes(mic.manufacturer)).map(({manufacturer,...mic})=>({...mic,port:2202,channel:Number(mic.channel)||1,model:manufacturer==="shure-slxd"?"slxd":"qlx-ulx"}))};
  moduleSettingsData.sennheiser={...(moduleSettingsData.sennheiser||{}),receivers:[],mics:moduleMicRows.filter(mic=>["sennheiser","sennheiser-g4"].includes(mic.manufacturer)).map(({manufacturer,...mic})=>({...mic,model:manufacturer==="sennheiser-g4"?"ew-g4":"ew-dx",port:manufacturer==="sennheiser-g4"?53212:45,channel:manufacturer==="sennheiser-g4"?1:Number(mic.channel)||1}))};
}

async function openModuleSettings(module){
  await ensureModuleSettings();
  if(module.id==="planning-center"){
    try{managedPlanningCenter=(await api("/api/integrations/planning-center/managed")).available}
    catch(error){managedPlanningCenter=false}
  }
  if(["mics","behringer-mixer"].includes(module.id))try{modulePositionTeams=(await api("/api/integrations/planning-center/catalog")).items||[]}catch(error){modulePositionTeams=[]}
  if(module.id==="behringer-mixer"){
    const consoles=monitorConsoles().filter(row=>row.id==="default"?settingAt("behringer.host"):(settingAt("behringer.consoles")||[]).some(item=>item.id===row.id&&item.host));
    monitorCatalogs=Object.fromEntries(await Promise.all(consoles.map(async console=>{
      try{return [console.id,await api(`/api/integrations/behringer/catalog?console_id=${encodeURIComponent(console.id)}`)]}
      catch(error){return [console.id,{channels:[]}]}
    })));
  }
  const root=document.querySelector("#module-configuration"),status=document.querySelector("#module-configuration-status");status.textContent="";root.innerHTML=`<div class="module-config-form" data-config-module="${escapeHtml(module.id)}">${moduleConfigurationMarkup(module)}${!["producer","livestream-monitor","churchboard-core"].includes(module.id)?'<div class="module-config-save"><button class="button" type="button" data-save-module-settings>Save module settings</button></div>':""}</div>`;
}

document.querySelector("#core-settings-fields").addEventListener("click",async event=>{if(!event.target.closest("[data-setup-https]"))return;const button=event.target.closest("[data-setup-https]"),status=document.querySelector("#core-settings-status");button.disabled=true;button.textContent="Setting up…";status.textContent="Creating and trusting a certificate for your Mac account…";try{const result=await api("/api/settings/https/setup",{method:"POST"});moduleSettingsData=result.settings;renderCoreSettings();status.textContent=result.message}catch(error){status.textContent=error.message;button.disabled=false;button.textContent="Try again"}});
document.querySelector("#core-settings-fields").addEventListener("change",async event=>{
  if(!event.target.matches("[data-placeholder-upload]"))return;
  const file=event.target.files?.[0],status=document.querySelector("#core-settings-status");
  if(!file)return;
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>1024*1024){
    status.textContent="Choose a PNG, JPEG, or WebP image up to 1 MB.";
    event.target.value="";
    return;
  }
  const save=document.querySelector("#core-settings-save");
  save.disabled=true;
  try{
    const reader=new FileReader();
    const image=await new Promise((resolve,reject)=>{
      reader.onload=()=>resolve(String(reader.result));
      reader.onerror=()=>reject(reader.error);
      reader.readAsDataURL(file);
    });
    setSetting("unassigned_icon",image);
    renderPlaceholderPreview();
    status.textContent="Image ready. Save Core Settings to apply it.";
  }catch(error){status.textContent="Could not read that image."}
  finally{save.disabled=false;event.target.value=""}
});
document.querySelector("#core-settings-fields").addEventListener("click",event=>{
  if(!event.target.closest("[data-remove-placeholder]"))return;
  setSetting("unassigned_icon","");
  renderPlaceholderPreview();
  document.querySelector("#core-settings-status").textContent="Save Core Settings to remove the image.";
});
document.querySelector("#core-settings-save").addEventListener("click",async()=>{const status=document.querySelector("#core-settings-status");try{await ensureModuleSettings();await saveModuleSettings(document.querySelector("#core-settings-fields"),status,"Core settings saved. Restart ChurchBoard if you changed server options.")}catch(error){status.textContent=error.message}});
document.querySelector("#module-configuration").addEventListener("input",event=>{const row=event.target.closest("[data-module-mic]"),field=event.target.dataset.micField;if(!row||!field)return;const mic=moduleMicRows.find(item=>item.id===row.dataset.moduleMic);if(mic){mic[field]=field==="channel"?Number(event.target.value)||1:event.target.value;if(field==="manufacturer")row.outerHTML=moduleMicMarkup(mic)}});
document.querySelector("#module-configuration").addEventListener("change",event=>{
  if(!event.target.matches("[data-pco-method]"))return;
  for(const panel of event.currentTarget.querySelectorAll("[data-pco-mode]")){
    panel.hidden=panel.dataset.pcoMode!==event.target.value;
  }
});
document.querySelector("#module-configuration").addEventListener("change",event=>{if(event.target.dataset.consoleField==="model"){event.target.closest("[data-extra-console]").querySelector('[data-console-field="port"]').value=consolePorts[event.target.value]}if(event.target.dataset.setting==="prodmesh_rta.mode"){collectSettings(event.currentTarget);openModuleSettings({id:"prodmesh-rta"});return}if(event.target.dataset.setting==="behringer.model"){const port=event.currentTarget.querySelector('[data-setting="behringer.port"]');if(port&&["10023","2223","51325","51328","49280",""] .includes(port.value))port.value=({wing:"2223",avantis:"51325",dlive:"51325",sq:"51325",yamaha:"49280"}[event.target.value]||"10023")}});
document.querySelector("#module-configuration").addEventListener("change",async event=>{if(!event.target.matches("[data-mic-photo]"))return;const row=event.target.closest("[data-module-mic]"),mic=moduleMicRows.find(item=>item.id===row?.dataset.moduleMic),file=event.target.files?.[0];if(!mic||!file)return;if(file.size>3*1024*1024){document.querySelector("#module-configuration-status").textContent="Photos must be 3 MB or smaller.";event.target.value="";return}try{mic.default_photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file)});row.outerHTML=moduleMicMarkup(mic)}catch(error){document.querySelector("#module-configuration-status").textContent="Could not read that photo."}});
async function connectManagedPlanningCenter(status, button){
  const popup=window.open("about:blank","_blank","popup");
  if(!popup)throw new Error("Allow pop-ups for ChurchBoard and try again.");
  button.disabled=true;
  let listener, timeout, closed;
  try{
    const flow=await api("/api/integrations/planning-center/managed/start",{method:"POST"});
    const message=await new Promise((resolve,reject)=>{
      listener=event=>{
        if(event.source===popup&&event.origin===flow.callback_origin&&
           event.data?.type==="churchboard-pco"&&event.data.state===flow.state&&typeof event.data.code==="string")resolve(event.data);
      };
      window.addEventListener("message",listener);
      timeout=setTimeout(()=>reject(new Error("Planning Center sign-in expired.")),600000);
      // Give the queued result from the callback time to arrive before treating a close as cancellation.
      closed=setInterval(()=>{if(popup.closed)setTimeout(()=>reject(new Error("Planning Center sign-in was closed.")),400)},500);
      status.textContent="Complete sign-in in the Planning Center window.";
      popup.location.replace(flow.url);
    });
    const result=await api("/api/integrations/planning-center/managed/finish",{
      method:"POST",body:JSON.stringify({state:message.state,code:message.code}),
    });
    moduleSettingsData=await api("/api/settings");
    await openModuleSettings({id:"planning-center"});
    status.textContent=result.connected?"Planning Center connected. Use Save & test connection to load service types.":"Planning Center sign-in cancelled.";
  }finally{
    window.removeEventListener("message",listener);
    clearTimeout(timeout);
    clearInterval(closed);
    popup.close();
    button.disabled=false;
  }
}
document.querySelector("#module-configuration").addEventListener("click",async event=>{
  const root=event.currentTarget,status=document.querySelector("#module-configuration-status"),form=root.querySelector("[data-config-module]");
  if(event.target.closest("[data-add-module-mic]")){const mic={id:`mic-${Date.now().toString(36)}`,name:`Mic ${moduleMicRows.length+1}`,manufacturer:"shure",host:"",port:2202,channel:1,position_key:""};moduleMicRows.push(mic);const manager=root.querySelector(".module-mic-manager");if(manager.querySelector(".empty-row"))manager.innerHTML="";manager.insertAdjacentHTML("beforeend",moduleMicMarkup(mic));return}
  if(event.target.closest("[data-add-console]")){
    root.querySelector("[data-extra-consoles]").insertAdjacentHTML("beforeend",extraConsoleMarkup({id:crypto.randomUUID(),model:"x32",port:10023}));
    return;
  }
  if(event.target.closest("[data-remove-console]")){
    event.target.closest("[data-extra-console]").remove();
    return;
  }
  if(event.target.closest("[data-add-position-bus]")){const list=root.querySelector("[data-position-bus-list]");list.querySelector(".monitor-config-empty")?.remove();list.insertAdjacentHTML("beforeend",positionBusMarkup());return}
  if(event.target.closest("[data-add-monitor-channel]")){const list=root.querySelector("[data-monitor-channel-list]");list.querySelector(".monitor-config-empty")?.remove();list.insertAdjacentHTML("beforeend",monitorSourceMarkup({id:crypto.randomUUID(),inputs:{}}));return}
  const monitorDelete=event.target.closest("[data-delete-monitor-row]");if(monitorDelete){monitorDelete.closest(".monitor-config-row,.monitor-source-row")?.remove();return}
  const deleteButton=event.target.closest("[data-delete-module-mic]");if(deleteButton){moduleMicRows=moduleMicRows.filter(mic=>mic.id!==deleteButton.closest("[data-module-mic]").dataset.moduleMic);deleteButton.closest("[data-module-mic]").remove();return}
  const removePhoto=event.target.closest("[data-remove-mic-photo]");if(removePhoto){const row=removePhoto.closest("[data-module-mic]"),mic=moduleMicRows.find(item=>item.id===row.dataset.moduleMic);if(mic)mic.default_photo="";row.outerHTML=moduleMicMarkup(mic);return}
  try{
    const managedButton=event.target.closest("[data-connect-managed-pco]");
    if(managedButton){await connectManagedPlanningCenter(status,managedButton);return}
    if(event.target.closest("[data-disconnect-pco]")){
      const result=await api("/api/integrations/planning-center/disconnect",{method:"POST"});
      moduleSettingsData=await api("/api/settings");
      await openModuleSettings({id:"planning-center"});
      status.textContent=result.revoked?"Planning Center OAuth disconnected.":"Disconnected locally. Remove ChurchBoard under Authorized Apps in Planning Center to revoke access.";
      return;
    }
    if(event.target.closest("[data-connect-pco]")){
      const previousMode=settingAt("planning_center.auth_mode");
      const wasEnabled=settingAt("planning_center.enabled");
      collectSettings(root);
      setSetting("planning_center.auth_mode",previousMode||"oauth");
      setSetting("planning_center.enabled",wasEnabled);
      status.textContent="Opening Planning Center…";
      moduleSettingsData=await api("/api/settings",{method:"PUT",body:JSON.stringify(cleanSettingsPayload())});
      const result=await api("/api/integrations/planning-center/connect",{method:"POST"});
      location.assign(result.url);
      return;
    }
    if(event.target.closest("[data-save-module-settings]")){collectSettings(root);if(form.dataset.configModule==="mics")collectWireless();await saveModuleSettings(root,status,"Module settings saved.");await openModuleSettings({id:form.dataset.configModule});status.textContent="Module settings saved.";return}
    if(event.target.closest("[data-prodmesh-open]")){await saveModuleSettings(root,status,"Opening analyzer settings…");const result=await api("/api/integrations/prodmesh-rta/open",{method:"POST"});status.textContent=result.message;return}
    if(event.target.closest("[data-prodmesh-restart]")){await saveModuleSettings(root,status,"Restarting analyzer…");const result=await api("/api/integrations/prodmesh-rta/restart",{method:"POST"});status.textContent=result.message;return}
    const test=event.target.closest("[data-module-test]");if(test){collectSettings(root);if(form.dataset.configModule==="mics")collectWireless();await saveModuleSettings(root,status,"Testing…");const paths={"planning-center":"/api/integrations/planning-center/test",proclaim:"/api/integrations/proclaim/test",osm:"/api/integrations/osm/test",prodmesh:"/api/integrations/prodmesh-rta/test",behringer:"/api/integrations/behringer/test",lighting:"/api/integrations/lighting/buttons",restream:"/api/integrations/restream/test",ndi:"/api/integrations/ndi/sources"},result=await api(paths[test.dataset.moduleTest],{method:["ndi","lighting"].includes(test.dataset.moduleTest)?"GET":"POST"});if(test.dataset.moduleTest==="planning-center"){moduleSettingsData.planning_center.service_types=result.items||[];await saveModuleSettings(root,status,"Connection ready.");await openModuleSettings({id:"planning-center"})}if(test.dataset.moduleTest==="behringer"){await openModuleSettings({id:"behringer-mixer"})}status.textContent=result.message||`${result.count??result.items?.length??0} item${(result.count??result.items?.length)!==1?"s":""} found`;return}
    if(event.target.closest("[data-module-connect=restream]")){await saveModuleSettings(root,status,"Opening Restream…");location.href="/api/integrations/restream/connect"}
  }catch(error){status.textContent=error.message}
});

window.ModuleSettings={open:openModuleSettings,ready:ensureModuleSettings};
ensureModuleSettings().catch(error=>{document.querySelector("#core-settings-status").textContent=error.message});
