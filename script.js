const mapEl = document.getElementById('map');
const locationInput = document.getElementById('locationInput');
const setLocationBtn = document.getElementById('setLocationBtn');
const useGeoBtn = document.getElementById('useGeoBtn');
const captureBtn = document.getElementById('captureBtn');
const capturedFrame = document.getElementById('capturedFrame');
const puzzlePieces = document.getElementById('puzzlePieces');
const puzzleBoard = document.getElementById('puzzleBoard');

let map = L.map('map', { zoomControl: true });
const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);

function setViewByCoords(lat, lon, zoom = 14) {
  map.setView([lat, lon], zoom);
  L.marker([lat, lon]).addTo(map);
}

setLocationBtn.addEventListener('click', async () => {
  const text = locationInput.value.trim();
  if (!text) { alert('Please enter coordinates or address.'); return; }
  const coords = parseCoords(text);
  if (coords) { setViewByCoords(coords.lat, coords.lon); return; }
  try {
    const q = encodeURIComponent(text);
    const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1`);
    const json = await res.json();
    if (!json || !json[0]) { alert('Address not found. Try coordinates (lat,lon) or more precise address.'); return; }
    setViewByCoords(parseFloat(json[0].lat), parseFloat(json[0].lon), 14);
  } catch (e) {
    alert('Geocoding failed. Check network or try coordinates (lat,lon).');
  }
});

useGeoBtn.addEventListener('click', () => {
  if (!navigator.geolocation) { alert('Geolocation not supported in this browser.'); return; }
  navigator.geolocation.getCurrentPosition(pos => {
    const { latitude, longitude } = pos.coords;
    setViewByCoords(latitude, longitude, 14);
  }, err => {
    alert('Failed to get location (permission or unavailable). Enter coordinates or address instead.');
  }, { enableHighAccuracy: true });
});

function parseCoords(text) {
  const parts = text.split(',').map(s => s.trim());
  if (parts.length !== 2) return null;
  const lat = parseFloat(parts[0]);
  const lon = parseFloat(parts[1]);
  if (isNaN(lat) || isNaN(lon)) return null;
  return { lat, lon };
}

captureBtn.addEventListener('click', async () => {
  capturedFrame.innerHTML = '';
  const mapRect = mapEl.getBoundingClientRect();
  const canvas = document.createElement('canvas');
  canvas.width = mapEl.clientWidth;
  canvas.height = mapEl.clientHeight;
  const ctx = canvas.getContext('2d');

  const tiles = Array.from(document.querySelectorAll('.leaflet-tile')).filter(t => t.complete && t.src);
  if (!tiles.length) { alert('No map tiles found yet. Try zooming or wait a moment.'); return; }

  const mapLeft = mapRect.left;
  const mapTop = mapRect.top;

  const drawPromises = tiles.map(imgEl => new Promise((resolve, reject) => {
    try {
      const tileRect = imgEl.getBoundingClientRect();
      const x = Math.round(tileRect.left - mapLeft);
      const y = Math.round(tileRect.top - mapTop);
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => { ctx.drawImage(img, x, y); resolve(true); };
      img.onerror = () => { resolve(false); };
      img.src = imgEl.src;
    } catch (e) {
      resolve(false);
    }
  }));

  const results = await Promise.all(drawPromises);
  if (results.includes(false)) {
    alert('Some tiles could not be drawn due to cross-origin restrictions. Try opening the page via HTTPS or using a tile server that allows CORS.');
  }

  const dataUrl = canvas.toDataURL('image/png');
  const img = new Image();
  img.src = dataUrl;
  img.style.width = '100%';
  img.style.height = '100%';
  capturedFrame.appendChild(img);
  createPuzzle(dataUrl);
});

function createPuzzle(imageSrc) {
  puzzlePieces.innerHTML = '';
  puzzleBoard.innerHTML = '';
  const gridSize = 4;
  const pieceSize = 100;
  for (let i = 0; i < gridSize * gridSize; i++) {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.dataset.index = i;
    slot.addEventListener('dragover', ev => ev.preventDefault());
    slot.addEventListener('drop', slotDrop);
    puzzleBoard.appendChild(slot);
  }

  const pieces = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const idx = y * gridSize + x;
      const piece = document.createElement('div');
      piece.className = 'piece';
      piece.style.backgroundImage = `url(${imageSrc})`;
      piece.style.backgroundPosition = `-${x * pieceSize}px -${y * pieceSize}px`;
      piece.draggable = true;
      piece.id = `piece-${idx}`;
      piece.dataset.correct = idx;
      piece.addEventListener('dragstart', ev => ev.dataTransfer.setData('text/plain', piece.id));
      pieces.push(piece);
    }
  }

  shuffleArray(pieces);
  pieces.forEach(p => puzzlePieces.appendChild(p));
}

function slotDrop(ev) {
  ev.preventDefault();
  const id = ev.dataTransfer.getData('text/plain');
  if (!id) return;
  const piece = document.getElementById(id);
  if (!piece) return;
  const slot = ev.currentTarget;
  if (slot.children.length > 0) return;
  slot.appendChild(piece);
  piece.style.width = '100%';
  piece.style.height = '100%';
  checkSolved();
}

function checkSolved() {
  const slots = Array.from(document.querySelectorAll('.slot'));
  if (slots.some(s => s.children.length === 0)) return;
  const ok = slots.every((s, i) => {
    const p = s.children[0];
    return p && parseInt(p.dataset.correct, 10) === i;
  });
  if (ok) notify('PUZZLE SOLVED YAY!');
}

function notify(msg) {
  if (Notification.permission === 'granted') {
    new Notification(msg);
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(p => {
      if (p === 'granted') new Notification(msg);
      else alert(msg);
    });
  } else alert(msg);
}

function shuffleArray(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}

map.setView([52.2297, 21.0122], 13);
