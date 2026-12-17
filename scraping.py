import requests
from bs4 import BeautifulSoup
import json
import csv

url = "https://books.toscrape.com/"
response = requests.get(url, timeout=10)
response.raise_for_status()

soup = BeautifulSoup(response.text, "html.parser")
productos = []

# Extraemos los primeros 12 registros como muestra estructurada
for item in soup.select("article.product_pod")[:12]:
    titulo = item.h3.a["title"]
    precio_texto = item.select_one("p.price_color").text.strip()
    # Limpiamos símbolo de moneda para dejar valor numérico
    precio_num = float(precio_texto.replace("£", "").replace("Â", ""))
    disponibilidad = item.select_one("p.instock.availability").text.strip()
    
    productos.append({
        "item_catalogo": titulo,
        "precio_referencia_origen": precio_num,
        "disponibilidad": disponibilidad,
        "fuente": url
    })

# Guardar en JSON (para usar en la app o evidencia)
with open("libros.json", "w", encoding="utf-8") as f:
    json.dump(productos, f, ensure_ascii=False, indent=2)

# Guardar en CSV (respaldo tabular)
with open("libros.csv", "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=["item_catalogo", "precio_referencia_origen", "disponibilidad", "fuente"])
    writer.writeheader()
    writer.writerows(productos)

print("Extracción completada: 12 registros guardados en libros.json y libros.csv")
```[cite: 75, 100]

**Recordatorio rápido al guardar:**
1. En el Bloc de notas, ve a **Archivo → Guardar como**.
2. En **Tipo**, selecciona **Todos los archivos**.
3. En **Nombre**, escribe exactamente **`scraping.py`** y guarda dentro de tu carpeta `AgroRuta-Centro`.