import {routeStats} from './trip.js';
const $ = id => document.getElementById(id);
const errorText = error => error instanceof Error ? error.message : String(error);
const canvas = $('map');
const ctx = canvas.getContext('2d');
let route = null, timer = null, shared = false;
const maxPoints = 12000;

function readGpx(xml) {
  const doc = new DOMParser().parseFromString(xml,'application/xml');
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'gpx') {
    throw new Error('Choose a valid GPX file.');
  }
  const segments = Array.from(doc.getElementsByTagNameNS('*','trkseg'))
    .map(seg => Array.from(seg.getElementsByTagNameNS('*','trkpt'))).filter(seg => seg.length);
  const nodes = segments.length ? segments[0] : Array.from(doc.getElementsByTagNameNS('*','rtept'));
  const points = nodes.map(node => {
    const lat = node.getAttribute('lat'), lon = node.getAttribute('lon');
    const elevation = node.getElementsByTagNameNS('*','ele')[0]?.textContent?.trim();
    return {lat:lat?.trim() ? Number(lat) : NaN, lon:lon?.trim() ? Number(lon) : NaN,
      ...(elevation && Number.isFinite(Number(elevation)) ? {ele:Number(elevation)} : {})};
  });
  return {points, marks:[], name:segments.length > 1 ? 'Imported GPX · first track segment' : 'Imported GPX'};
}

function validRoute(value) {
  return value && typeof value.name === 'string' && value.name.length <= 150 &&
    Array.isArray(value.points) && value.points.length >= 2 && value.points.length <= maxPoints &&
    value.points.every(p => p && Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 &&
      Number.isFinite(p.lon) && Math.abs(p.lon) <= 180 && (p.ele === undefined || Number.isFinite(p.ele))) &&
    Array.isArray(value.marks) && value.marks.length <= 50 && value.marks.every(mark => mark &&
      Number.isInteger(mark.index) && mark.index >= 0 && mark.index < value.points.length &&
      typeof mark.text === 'string' && mark.text.length <= 160);
}

function stop() {
  clearInterval(timer);
  timer = null;
  $('play').textContent = 'Play';
}

function setRoute(value, fromLink = false) {
  if (!validRoute(value)) throw new Error('Use a GPX track with 2–12,000 valid points.');
  stop();
  route = value;
  shared = fromLink;
  $('position').max = route.points.length-1;
  $('position').value = 0;
  for (const id of ['position','play','share','remix']) $(id).disabled = false;
  $('mark').disabled = $('add-mark').disabled = shared;
  $('route-source').textContent = route.name + ' · simulated GPS playback';
  $('share-url').hidden = true;
  $('share-status').textContent = shared ? 'Shared replay. Select Remix to add Roadmarks to your copy.' : '';
  const {distance, ascent} = routeStats(route.points);
  $('stats').textContent = distance.toFixed(1) + ' km along GPX' +
    (ascent === null ? ' · elevation unavailable' : ' · ' + Math.round(ascent) + ' m ascent');
  renderMarks();
  draw();
}

function draw() {
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if (!route) return;
  const index = Number($('position').value);
  const scaleLon = Math.cos(route.points[0].lat*Math.PI/180);
  const xs = route.points.map(point => point.lon*scaleLon);
  const ys = route.points.map(point => point.lat);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const scale = Math.min(920/Math.max(x1-x0,0.00001),260/Math.max(y1-y0,0.00001));
  const xy = i => [500+(xs[i]-(x0+x1)/2)*scale,170-(ys[i]-(y0+y1)/2)*scale];
  function line(until, color) {
    ctx.beginPath();
    ctx.moveTo(...xy(0));
    for (let i=1;i<=until;i++) ctx.lineTo(...xy(i));
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  function dot(i,radius,color) {
    const [x,y] = xy(i);
    ctx.beginPath();
    ctx.arc(x,y,radius,0,2*Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }
  line(route.points.length-1,'#698270');
  line(index,'#ff641e');
  for (const mark of route.marks) dot(mark.index,7,'#ffca80');
  dot(index,9,'#ff641e');
  const notes = route.marks.filter(mark => mark.index === index).map(mark => mark.text);
  $('position-info').textContent = notes.length ? 'Roadmark · ' + notes.join(' · ') :
    'Track point ' + (index+1) + ' of ' + route.points.length;
}

function renderMarks() {
  $('marks').replaceChildren(...route.marks.map(mark => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.className = 'secondary';
    button.textContent = 'Point ' + (mark.index+1) + ' · ' + mark.text;
    button.onclick = () => { stop(); $('position').value = mark.index; draw(); };
    item.append(button);
    return item;
  }));
}

$('sample-route').onclick = async () => {
  try {
    const response = await fetch('./sample.gpx');
    if (!response.ok) throw new Error('Sample GPX is unavailable.');
    const value = readGpx(await response.text());
    setRoute({...value,name:'Munich → Walchensee · sample track'});
  } catch(error) { $('share-status').textContent = errorText(error); }
};
$('gpx').onchange = async () => {
  try {
    const file = $('gpx').files[0];
    if (!file) return;
    if (file.size > 2_000_000) throw new Error('Choose a GPX file under 2 MB.');
    setRoute(readGpx(await file.text()));
  } catch(error) { $('share-status').textContent = errorText(error); }
};
$('position').oninput = () => { stop(); draw(); };
$('play').onclick = () => {
  if (timer) return stop();
  if (Number($('position').value) === route.points.length-1) $('position').value = 0;
  $('play').textContent = 'Pause';
  draw();
  timer = setInterval(() => {
    const current = Number($('position').value);
    const stride = Math.max(1,Math.ceil(route.points.length/150));
    const next = Math.min(route.points.length-1,current+stride,
      ...route.marks.filter(mark => mark.index > current).map(mark => mark.index));
    $('position').value = next;
    draw();
    if (next === route.points.length-1 || route.marks.some(mark => mark.index === next)) stop();
  },140);
};
$('mark-form').onsubmit = event => {
  event.preventDefault();
  if (!route || shared) return;
  if (route.marks.length >= 50) { $('share-status').textContent = 'This replay supports up to 50 Roadmarks.'; return; }
  const note = $('mark').value.trim();
  if (!note) return;
  stop();
  route.marks.push({index:Number($('position').value),text:note});
  $('mark').value = '';
  $('share-url').hidden = true;
  renderMarks();
  draw();
};
$('remix').onclick = () => {
  const value = structuredClone(route);
  value.name = ('Remix · ' + value.name).slice(0,150);
  setRoute(value);
  history.replaceState(null,'',location.pathname);
  $('share-status').textContent = 'Remix created with the original Roadmarks.';
};

$('share').onclick = async () => {
  try {
    if (!window.confirm('Include this route’s coordinates and Roadmarks in the share link?')) return;
    const encoded = encodeURIComponent(JSON.stringify(route));
    if (encoded.length > 16000) throw new Error('This track is too long for a portable link. Use a smaller GPX for sharing.');
    $('share-url').value = location.origin + location.pathname + '#replay=' + encoded;
    $('share-url').hidden = false;
    $('share-url').select();
    try {
      await navigator.clipboard.writeText($('share-url').value);
      $('share-status').textContent = 'Replay link copied. The recipient needs the app at the same address.';
    } catch { $('share-status').textContent = 'Copy the selected replay link.'; }
  } catch(error) { $('share-status').textContent = errorText(error); }
};
if (location.hash.startsWith('#replay=')) {
  try {
    if (location.hash.length > 16008) throw new Error('Replay link is too long.');
    setRoute(JSON.parse(decodeURIComponent(location.hash.slice(8))),true);
    $('replay').scrollIntoView();
  } catch { $('share-status').textContent = 'This replay link could not be opened.'; }
}
