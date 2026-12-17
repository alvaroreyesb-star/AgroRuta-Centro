// Datos ficticios simulados (Zona Centro de Chile)
const nodos = [
  { id: "planta", nombre: "Planta Base AgroIndustrial (Simulada)", tipo: "Planta", comuna: "Molina", rubro: "Procesamiento agroindustrial", moneda: "CLP", lat: -35.114, lng: -71.282 },
  { id: "prov1", nombre: "Proveedor Envases Centro", tipo: "Proveedor", comuna: "Curicó", rubro: "Envases y tambores", moneda: "USD", lat: -34.983, lng: -71.239 },
  { id: "prov2", nombre: "Proveedor Químicos CIP", tipo: "Proveedor", comuna: "Talca", rubro: "Insumos de limpieza", moneda: "UF", lat: -35.426, lng: -71.655 },
  { id: "prov3", nombre: "Proveedor Energía Maule", tipo: "Proveedor", comuna: "San Javier", rubro: "Combustible y energía", moneda: "CLP", lat: -35.595, lng: -71.733 },
  { id: "cli1", nombre: "Centro Distribución Sur", tipo: "Cliente", comuna: "Chillán", rubro: "Distribuidor mayorista", moneda: "CLP", lat: -36.606, lng: -72.103 },
  { id: "cli2", nombre: "Retail Zona Centro", tipo: "Cliente", comuna: "Rancagua", rubro: "Supermercados", moneda: "CLP", lat: -34.170, lng: -70.744 },
  { id: "cli3", nombre: "Exportadora Puerto", tipo: "Cliente", comuna: "San Antonio", rubro: "Despacho exportación", moneda: "USD", lat: -33.593, lng: -71.621 }
];

const colores = { Planta: "#0f2c59", Proveedor: "#1b6b50", Cliente: "#d97706" };
let dolarActual = 950; // Respaldo en caso de fallo de API
let map;
let marcadoresLayer;
let rutaLinea = null;

// Inicializar Mapa Leaflet
function initMapa() {
  map = L.map("map").setView([-35.2, -71.4], 7);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);
  marcadoresLayer = L.layerGroup().addTo(map);
  renderNodos("Todos");
}

function renderNodos(filtro) {
  marcadoresLayer.clearLayers();
  const tbody = document.getElementById("tabla-nodos");
  tbody.innerHTML = "";

  const filtrados = filtro === "Todos" ? nodos : nodos.filter(n => n.tipo === filtro);

  filtrados.forEach(n => {
    const marker = L.circleMarker([n.lat, n.lng], {
      radius: 9,
      fillColor: colores[n.tipo],
      color: "#fff",
      weight: 2,
      fillOpacity: 0.9
    }).bindPopup(`<strong>${n.nombre}</strong><br>${n.tipo} · ${n.comuna}<br>Moneda: ${n.moneda}`);
    marker.addTo(marcadoresLayer);

    tbody.innerHTML += `
      <tr>
        <td>${n.nombre}</td>
        <td>${n.tipo}</td>
        <td>${n.comuna}</td>
        <td>${n.rubro}</td>
        <td>${n.moneda}</td>
      </tr>`;
  });
}

// Poblar selectores de calculadora
function initSelectores() {
  const sOrigen = document.getElementById("origen");
  const sDestino = document.getElementById("destino");
  nodos.forEach(n => {
    sOrigen.innerHTML += `<option value="${n.id}">${n.nombre} (${n.comuna})</option>`;
    sDestino.innerHTML += `<option value="${n.id}">${n.nombre} (${n.comuna})</option>`;
  });
  sOrigen.value = "planta";
  sDestino.value = "cli3";
}

// Formato moneda CLP
const fmtCLP = val => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(val);
const fmtFecha = iso => iso ? new Date(iso).toLocaleDateString("es-CL") : "--";

// Consulta API mindicador.cl
async function cargarIndicadores() {
  const status = document.getElementById("api-status");
  status.textContent = "Consultando mindicador.cl...";
  try {
    const res = await fetch("https://mindicador.cl/api");
    if (!res.ok) throw new Error("Respuesta no válida de mindicador.cl");
    const data = await res.json();

    dolarActual = data.dolar.valor;
    document.getElementById("kpi-dolar").textContent = fmtCLP(data.dolar.valor);
    document.getElementById("kpi-dolar-fecha").textContent = `Fecha: ${fmtFecha(data.dolar.fecha)}`;

    document.getElementById("kpi-uf").textContent = fmtCLP(data.uf.valor);
    document.getElementById("kpi-uf-fecha").textContent = `Fecha: ${fmtFecha(data.uf.fecha)}`;

    document.getElementById("kpi-ipc").textContent = `${data.ipc.valor}%`;
    document.getElementById("kpi-ipc-fecha").textContent = `Fecha: ${fmtFecha(data.ipc.fecha)}`;

    status.textContent = "Indicadores actualizados desde mindicador.cl/api.";
    status.style.color = "#1b6b50";
  } catch (err) {
    document.getElementById("kpi-dolar").textContent = fmtCLP(dolarActual) + "*";
    document.getElementById("kpi-uf").textContent = "No disponible";
    document.getElementById("kpi-ipc").textContent = "No disponible";
    status.textContent = "Error al conectar con mindicador.cl. Usando dólar de respaldo (*) para simulación.";
    status.style.color = "#b91c1c";
  }
}

// Consulta API Open-Meteo (Clima zona Talca/Molina)
async function cargarClima() {
  try {
    const url = "https://api.open-meteo.com/v1/forecast?latitude=-35.426&longitude=-71.655&current=temperature_2m,precipitation&daily=precipitation_probability_max&timezone=America%2FSantiago";
    const res = await fetch(url);
    if (!res.ok) throw new Error("Error Open-Meteo");
    const data = await res.json();

    const temp = data.current.temperature_2m;
    const probLluvia = data.daily.precipitation_probability_max[0];
    document.getElementById("kpi-clima").textContent = `${temp} °C`;
    document.getElementById("kpi-clima-detalle").textContent = `Prob. lluvia hoy: ${probLluvia}%`;
  } catch {
    document.getElementById("kpi-clima").textContent = "N/D";
    document.getElementById("kpi-clima-detalle").textContent = "Sin conexión a Open-Meteo";
  }
}

// Fórmula de Haversine (distancia en km)
function distanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Calcular flete y sensibilidad
document.getElementById("form-flete").addEventListener("submit", e => {
  e.preventDefault();
  const errorBox = document.getElementById("error-flete");
  const resBox = document.getElementById("resultado-flete");
  errorBox.classList.add("hidden");

  const idOrigen = document.getElementById("origen").value;
  const idDestino = document.getElementById("destino").value;
  const costoFijo = Number(document.getElementById("costo-fijo").value);
  const tarifaKm = Number(document.getElementById("tarifa-km").value);
  const pctUsd = Number(document.getElementById("pct-usd").value) / 100;

  if (idOrigen === idDestino) {
    errorBox.textContent = "El origen y el destino deben ser distintos.";
    errorBox.classList.remove("hidden");
    resBox.classList.add("hidden");
    return;
  }
  if (costoFijo < 0 || tarifaKm < 0 || pctUsd < 0 || pctUsd > 1) {
    errorBox.textContent = "Revisa que los valores ingresados sean válidos (sin negativos).";
    errorBox.classList.remove("hidden");
    resBox.classList.add("hidden");
    return;
  }

  const orig = nodos.find(n => n.id === idOrigen);
  const dest = nodos.find(n => n.id === idDestino);
  const km = distanciaKm(orig.lat, orig.lng, dest.lat, dest.lng);
  const costoBase = costoFijo + (km * tarifaKm);

  document.getElementById("res-distancia").textContent = `${km.toFixed(1)} km`;
  document.getElementById("res-costo").textContent = fmtCLP(costoBase);

  // Dibujar línea en el mapa
  if (rutaLinea) map.removeLayer(rutaLinea);
  rutaLinea = L.polyline([[orig.lat, orig.lng], [dest.lat, dest.lng]], { color: "#0f2c59", weight: 3, dashArray: "6,6" }).addTo(map);
  map.fitBounds(rutaLinea.getBounds(), { padding: [30, 30] });

  // Tabla sensibilidad dólar
  const escenarios = [
    { nombre: "Dólar -10%", factor: -0.10 },
    { nombre: "Dólar Actual", factor: 0 },
    { nombre: "Dólar +10%", factor: 0.10 }
  ];
  const tbody = document.getElementById("tabla-sensibilidad");
  tbody.innerHTML = "";
  escenarios.forEach(esc => {
    const usdEsc = dolarActual * (1 + esc.factor);
    const costoEsc = costoBase * (1 + pctUsd * esc.factor);
    tbody.innerHTML += `
      <tr>
        <td>${esc.nombre}</td>
        <td>${fmtCLP(usdEsc)}</td>
        <td><strong>${fmtCLP(costoEsc)}</strong></td>
      </tr>`;
  });

  resBox.classList.remove("hidden");
});

document.getElementById("filtro-tipo").addEventListener("change", e => renderNodos(e.target.value));
document.getElementById("btn-actualizar-api").addEventListener("click", cargarIndicadores);
// Animación suave Scroll Reveal para cada sección
function initScrollReveal() {
  const secciones = document.querySelectorAll(".panel");
  secciones.forEach(sec => sec.classList.add("reveal"));

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("active");
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  secciones.forEach(sec => observer.observe(sec));
}

initScrollReveal();

// Inicio
initMapa();
initSelectores();
cargarIndicadores();
cargarClima();
