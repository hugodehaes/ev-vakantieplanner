/* EV Vakantieplanner testversie 2
   Route: OSRM · Geocoding/stations/servicegebieden: OpenStreetMap
*/
const $ = id => document.getElementById(id);
let map, routeLayer, markersLayer, currentPosition = null, lastDestination = "";
const OVERPASS = "https://overpass-api.de/api/interpreter";

function setStatus(message, error=false){
  const el=$("status"); el.textContent=message; el.classList.toggle("error",error);
}
function initMap(){
  map=L.map("map").setView([52.1,5.1],7);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{
    maxZoom:19, attribution:'&copy; OpenStreetMap-bijdragers'
  }).addTo(map);
  markersLayer=L.layerGroup().addTo(map);
}
function kmBetween(a,b){
  const R=6371, rad=x=>x*Math.PI/180;
  const dLat=rad(b.lat-a.lat),dLon=rad(b.lon-a.lon);
  const x=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;
  return 2*R*Math.asin(Math.sqrt(x));
}
function pointSegmentDistance(p,a,b){
  const lat0=(p.lat+a.lat+b.lat)/3*Math.PI/180;
  const kx=111.32*Math.cos(lat0), ky=110.574;
  const ax=(a.lon-p.lon)*kx, ay=(a.lat-p.lat)*ky;
  const bx=(b.lon-p.lon)*kx, by=(b.lat-p.lat)*ky;
  const dx=bx-ax,dy=by-ay,den=dx*dx+dy*dy;
  const t=den?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/den)):0;
  return Math.hypot(ax+t*dx,ay+t*dy);
}
function routePosition(point, coords){
  let best=Infinity, along=0, walked=0;
  for(let i=1;i<coords.length;i++){
    const a=coords[i-1],b=coords[i],seg=kmBetween(a,b);
    const d=pointSegmentDistance(point,a,b);
    if(d<best){best=d;along=walked+seg*0.5;}
    walked+=seg;
  }
  return {distance:best,along};
}
function sampleRoute(coords, spacingKm=24){
  const samples=[coords[0]];let walked=0,next=spacingKm;
  for(let i=1;i<coords.length;i++){
    const a=coords[i-1],b=coords[i],d=kmBetween(a,b);
    while(walked+d>=next && samples.length<90){
      const f=(next-walked)/d;
      samples.push({lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f});
      next+=spacingKm;
    }
    walked+=d;
  }
  samples.push(coords[coords.length-1]);
  return samples;
}
async function fetchJson(url, options={}, timeout=25000){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{
    const response=await fetch(url,{...options,signal:controller.signal});
    if(!response.ok) throw new Error(`Serverfout (${response.status})`);
    return await response.json();
  }finally{clearTimeout(timer);}
}
async function getGps(){
  if(!navigator.geolocation) throw new Error("Deze browser ondersteunt geen GPS-locatie.");
  return new Promise((resolve,reject)=>{
    navigator.geolocation.getCurrentPosition(
      p=>resolve({lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy}),
      e=>reject(new Error(e.code===1?"Locatietoestemming geweigerd. Sta locatie toe in Chrome.":e.code===2?"Je locatie kon niet worden bepaald. Controleer GPS.":"GPS-aanvraag duurde te lang.")),
      {enableHighAccuracy:true,timeout:20000,maximumAge:30000}
    );
  });
}
async function geocodeDestination(q){
  const url="https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q="+encodeURIComponent(q);
  const data=await fetchJson(url,{},18000);
  if(!data.length) throw new Error("Bestemming niet gevonden. Probeer een plaatsnaam of volledig adres.");
  return {lat:Number(data[0].lat),lon:Number(data[0].lon),name:data[0].display_name};
}
async function getRoute(start,end){
  const url=`https://router.project-osrm.org/route/v1/driving/${start.lon},${start.lat};${end.lon},${end.lat}?overview=full&geometries=geojson&steps=false`;
  const data=await fetchJson(url,{},30000);
  if(data.code!=="Ok"||!data.routes?.length) throw new Error("Er kon geen autoroute worden berekend tussen je GPS-positie en bestemming.");
  const r=data.routes[0];
  return {coords:r.geometry.coordinates.map(c=>({lat:c[1],lon:c[0]})),km:r.distance/1000};
}
function osmCenter(el){
  if(el.lat!=null&&el.lon!=null)return {lat:el.lat,lon:el.lon};
  if(el.center)return {lat:el.center.lat,lon:el.center.lon};
  return null;
}
function tagsText(tags){
  return [tags.name,tags.brand,tags.operator,tags.network].filter(Boolean).join(" ");
}
function networkName(tags){
  const s=tagsText(tags).toLowerCase();
  if(s.includes("fastned"))return "Fastned";
  if(s.includes("ionity"))return "IONITY";
  if(s.includes("tesla"))return "Tesla";
  if(s.includes("allego"))return "Allego";
  if(s.includes("shell"))return "Shell Recharge";
  if(s.includes("enbw"))return "EnBW";
  if(s.includes("aral"))return "Aral pulse";
  return tags.operator||tags.brand||"Other / onbekend";
}
function powerKw(tags){
  const raw=tags["charging_station:output"]||tags.maxpower||tags.power||tags["socket:output"];
  if(!raw)return null;
  const m=String(raw).match(/([\d.]+)\s*(kW|MW)?/i); if(!m)return null;
  let v=Number(m[1]);if((m[2]||"").toLowerCase()==="mw")v*=1000;
  return v>0?v:null;
}
function stallsCount(tags){
  const raw=tags.capacity||tags["charging_station:capacity"]||tags["socket:ccs"]||tags["socket:type2"];
  if(!raw)return null;
  const n=Number(String(raw).match(/\d+/)?.[0]);return Number.isFinite(n)&&n>0?n:null;
}
function serviceLabel(station,services){
  const direct=(station.tags.location||station.tags.description||"").toLowerCase();
  const named=tagsText(station.tags).toLowerCase();
  if(/rastst.tte|raststätte/.test(direct+" "+named))return "Raststätte";
  if(/autohof/.test(direct+" "+named))return "Autohof";
  let best=null,dist=Infinity;
  for(const s of services){
    const d=kmBetween(station.point,s.point);
    if(d<dist){dist=d;best=s;}
  }
  if(best&&dist<=0.5){
    const st=best.tags,txt=tagsText(st).toLowerCase();
    if(/rastst.tte|raststätte/.test(txt))return "Raststätte";
    if(/autohof/.test(txt))return "Autohof";
    return "Bij servicegebied"+(st.name?`: ${st.name}`:"");
  }
  return "Niet vastgesteld";
}
async function queryStations(routeCoords){
  const samples=sampleRoute(routeCoords);
  const clauses=[];
  for(const p of samples){
    const lat=p.lat.toFixed(5),lon=p.lon.toFixed(5);
    clauses.push(`nwr(around:2000,${lat},${lon})[amenity=charging_station];`);
    clauses.push(`nwr(around:2000,${lat},${lon})[highway=services];`);
    clauses.push(`nwr(around:2000,${lat},${lon})[name~"Raststätte|Autohof",i];`);
  }
  const query=`[out:json][timeout:60];(${clauses.join("")});out center tags;`;
  const data=await fetchJson(OVERPASS,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:"data="+encodeURIComponent(query)},75000);
  const stations=[],services=[],seen=new Set();
  for(const el of data.elements||[]){
    const point=osmCenter(el);if(!point)continue;
    const key=`${el.type}/${el.id}`;
    if(seen.has(key))continue;seen.add(key);
    const tags=el.tags||{};
    if(tags.amenity==="charging_station")stations.push({id:key,point,tags});
    else if(tags.highway==="services"||/rastst.tte|raststätte|autohof/i.test(tags.name||""))services.push({id:key,point,tags});
  }
  return {stations,services};
}
function chooseStations(stations,range){
  if(!stations.length)return [];
  const sorted=[...stations].sort((a,b)=>a.along-b.along);
  let target=0,best=Infinity;
  sorted.forEach((s,i)=>{const d=Math.abs(s.along-range);if(d<best){best=d;target=i;}});
  const chosen=[{...sorted[target],role:"Rond je actieradius"}];
  if(target>0)chosen.push({...sorted[target-1],role:"Eerder alternatief"});
  if(target<sorted.length-1)chosen.push({...sorted[target+1],role:"Volgend alternatief"});
  // Fill up to three with closest not-yet-selected stations when one side is unavailable.
  for(const s of [...sorted].sort((a,b)=>Math.abs(a.along-range)-Math.abs(b.along-range))){
    if(chosen.length>=3)break;
    if(!chosen.some(x=>x.id===s.id))chosen.push({...s,role:"Extra alternatief"});
  }
  return chosen.slice(0,3);
}
function renderStationCards(stations){
  const root=$("cards");root.innerHTML="";
  $("resultCount").textContent=stations.length?`${stations.length} advieslocatie(s)`:"Geen geschikte laadstations gevonden";
  if(!stations.length){root.innerHTML='<div class="empty">Geen laadstations gevonden binnen 2 km van de route die aan je filters voldoen. Verlaag eventueel het minimumvermogen of probeer een andere route.</div>';return;}
  stations.forEach((s,i)=>{
    const power=s.kw==null?"Onbekend":`${Math.round(s.kw)} kW`;
    const plugs=s.stalls==null?"Onbekend":s.stalls;
    const name=s.tags.name||s.network;
    const amenities=[];
    if(s.tags.toilets==="yes"||s.tags.amenity==="toilets")amenities.push("Toilet");
    if(s.tags.amenity==="restaurant"||s.tags.restaurant==="yes")amenities.push("Restaurant");
    if(s.tags.cafe==="yes"||s.tags.amenity==="cafe")amenities.push("Koffie");
    const amenitiesText=amenities.length?amenities.join(", "):"Voorzieningen niet volledig bekend";
    const card=document.createElement("article");card.className="station-card";
    card.innerHTML=`<div class="role">${s.role}</div><h3></h3><div class="muted"></div><div class="station-meta"></div><button class="secondary">Toon op kaart</button><button class="primary">Navigeer met Google Maps</button>`;
    card.querySelector("h3").textContent=name;
    card.querySelector(".muted").textContent=`${s.network} · ${s.routeKm.toFixed(1)} km vanaf huidige positie langs route`;
    card.querySelector(".station-meta").textContent=`Afstand tot route: ${s.distance.toFixed(2)} km (max. 2 km) · Vermogen: ${power} · Laadpunten: ${plugs} · Ligging: ${s.service} · Voorzieningen: ${amenitiesText}`;
    card.querySelectorAll("button")[0].addEventListener("click",()=>{map.setView([s.point.lat,s.point.lon],14);s.marker?.openPopup();});
    card.querySelectorAll("button")[1].addEventListener("click",()=>window.open(`https://www.google.com/maps/dir/?api=1&destination=${s.point.lat},${s.point.lon}&travelmode=driving`,"_blank","noopener"));
    root.appendChild(card);
  });
}
async function planRoute(){
  const destination=$("destination").value.trim();
  const range=Math.max(1,Number($("range").value)||1);
  if(!destination){setStatus("Vul eerst je bestemming in.",true);return;}
  $("planBtn").disabled=true;$("refreshBtn").disabled=true;
  $("cards").innerHTML='<div class="empty">Route en laadstations worden opgehaald…</div>';
  try{
    setStatus("1/4 GPS-locatie bepalen…");
    currentPosition=await getGps();
    setStatus("2/4 Bestemming opzoeken…");
    const end=await geocodeDestination(destination);
    setStatus("3/4 Route berekenen…");
    const route=await getRoute(currentPosition,end);
    if(routeLayer)map.removeLayer(routeLayer);
    markersLayer.clearLayers();
    routeLayer=L.polyline(route.coords.map(p=>[p.lat,p.lon]),{color:"#168675",weight:5,opacity:.85}).addTo(map);
    L.circleMarker([currentPosition.lat,currentPosition.lon],{radius:7,color:"#fff",weight:2,fillColor:"#2367c9",fillOpacity:1}).addTo(markersLayer).bindPopup("Je actuele GPS-positie");
    map.fitBounds(routeLayer.getBounds(),{padding:[25,25]});
    setStatus("4/4 Laadstations binnen 2 km van de route zoeken… Dit kan even duren.");
    const found=await queryStations(route.coords);
    const minPower=Number($("minPower").value)||0,minStalls=Number($("minStalls").value)||0,network=$("network").value;
    const candidates=found.stations.map(s=>{
      const pos=routePosition(s.point,route.coords);
      const kw=powerKw(s.tags),stalls=stallsCount(s.tags);
      return {...s,along:pos.along,distance:pos.distance,kw,stalls,network:networkName(s.tags)};
    }).filter(s=>s.distance<=2.0)
      .filter(s=>kwFilter(s.kw,minPower))
      .filter(s=>stallsFilter(s.stalls,minStalls))
      .filter(s=>network==="all"||(network==="Other"?s.network==="Other / onbekend":s.network.toLowerCase()===network.toLowerCase()));
    candidates.forEach(s=>s.service=serviceLabel(s,found.services));
    const selected=chooseStations(candidates,range);
    selected.forEach((s,i)=>{
      const marker=L.marker([s.point.lat,s.point.lon]).addTo(markersLayer);
      marker.bindPopup(`<strong>${escapeHtml(s.tags.name||s.network)}</strong><br>${escapeHtml(s.role)}<br>${s.routeKm?.toFixed?.(1)||s.along.toFixed(1)} km langs route`);
      s.marker=marker;s.routeKm=s.along;
    });
    renderStationCards(selected);
    $("refreshBtn").disabled=false;
    const accuracy=currentPosition.accuracy?` (GPS-nauwkeurigheid circa ${Math.round(currentPosition.accuracy)} m)`:"";
    setStatus(`Klaar. Route: ${route.km.toFixed(0)} km. ${selected.length} laadadvieslocatie(s) gevonden.${accuracy}`);
    lastDestination=destination;
  }catch(err){
    console.error(err);
    setStatus(err.name==="AbortError"?"Een gegevensbron reageerde niet op tijd. Probeer het opnieuw.":(err.message||"Er ging iets mis bij het plannen."),true);
    $("cards").innerHTML='<div class="empty">Er is geen laadadvies opgebouwd. Controleer je internetverbinding en GPS-toestemming en probeer opnieuw.</div>';
  }finally{$("planBtn").disabled=false;$("refreshBtn").disabled=false;}
}
function kwFilter(value,min){return min<=0||value==null||value>=min;}
function stallsFilter(value,min){return min<=0||value==null||value>=min;}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

$("planBtn").addEventListener("click",planRoute);
$("refreshBtn").addEventListener("click",()=>{
  if(lastDestination)$("destination").value=lastDestination;
  planRoute();
});
initMap();
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(e=>console.warn("Service worker niet geregistreerd",e)));
}
