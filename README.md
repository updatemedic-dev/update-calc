# Update Calc — calculadora médica (iPhone + Android)

App de bolsillo con **50 cálculos clínicos** (escalas, scores y fórmulas), cada uno con
interpretación y referencia bibliográfica. Versión actualizada del concepto de *MedCalc Pro*:
mismo modelo de uso (buscador, favoritos, unidades SI/US, marcado de valores implausibles,
referencias enlazadas), con las ecuaciones vigentes en 2026.

## Qué es técnicamente

Una **PWA** — un solo código que se instala como app nativa en iPhone y Android y funciona
sin conexión. Sin dependencias, sin build, sin tienda de aplicaciones.

```
update-calc/
├── index.html            estructura
├── styles.css            tema oscuro clínico
├── app.js                motor único de render (formularios + resultado)
├── calcs.js              los 50 cálculos, como datos
├── sw.js                 service worker (offline)
├── manifest.webmanifest  instalación
├── icons/                icono SVG + PNG (generate-icons.js los regenera)
└── test-calcs.js         pruebas de las fórmulas contra valores publicados
```

Agregar un cálculo = agregar un objeto en `calcs.js`. La interfaz no se toca.

## Uso

```bash
node test-calcs.js
```

Para verlo en el navegador (o en el teléfono, en la misma red Wi-Fi):

```bash
python3 -m http.server 4500 --directory "/Users/osvaldocampos/Desktop/ANTI PRUEBA/update-calc"
```

- **Android / Chrome:** aparece el botón "Instalar en el teléfono".
- **iPhone / Safari:** Compartir → *Agregar a pantalla de inicio*.

Para instalarla de verdad en el teléfono hace falta servirla por **HTTPS** (GitHub Pages,
Netlify o el propio hosting de Update) — igual que se hizo con `full-code-pro`.

## Qué incluye

| Área | Cálculos |
|---|---|
| Reanimación y urgencias | Glasgow, qSOFA, NEWS2, SOFA, índice de shock, PAM, reanimación en quemados (ABA 2 mL + Parkland), superficie quemada, infusión µg/kg/min ⇄ mL/h, déficit de bicarbonato |
| Cardiología | CHA₂DS₂-VASc, HAS-BLED, HEART, TIMI, QTc (Bazett / Fridericia / Framingham) |
| Respiratorio y TEV | Wells TEP, PERC, Wells TVP, sPESI, CURB-65, PaO₂/FiO₂ + SpO₂/FiO₂, gradiente A-a, STOP-BANG |
| Nefrología y medio interno | CKD-EPI 2021 sin raza, Cockcroft-Gault, FeNa, FeUrea, anion gap + delta-delta, gap osmolar, sodio corregido, Adrogué-Madias, déficit de agua libre, calcio corregido, Winter |
| Digestivo y hepatología | MELD 3.0, Child-Pugh, Glasgow-Blatchford, Alvarado |
| Neurología | NIHSS, ABCD² |
| Infectología y hematología | SIRS, Centor/McIsaac, 4Ts |
| Pediatría y obstetricia | Peso y dosis pediátricas de emergencia, Apgar |
| Fármacos y dosis | Equivalencia de opioides (MME, CDC 2022), goteo IV |
| General | IMC, superficie corporal, peso predicho ARDSNet + volumen corriente |

Lo "actualizado" respecto de la app de 2010: **CKD-EPI 2021** sin coeficiente racial,
**MELD 3.0** (sexo y albúmina), **SpO₂/FiO₂** de la definición global de SDRA 2024,
reanimación del quemado con la fórmula **ABA de 2 mL**, MME según **CDC 2022** y
**NEWS2** en lugar de las escalas de alerta antiguas.

## Límites conocidos

- Regla de los nueve sólo con proporciones de adulto (en < 15 años usar Lund-Browder).
- NEWS2 implementa la escala SpO₂ 1; la escala 2 (hipercapnia crónica) no está.
- Sin base de datos de pacientes: la app guarda favoritos y los últimos valores ingresados
  por cálculo, nada más. No almacena datos identificables.

> Herramienta de apoyo a la decisión clínica. No reemplaza el juicio profesional.
> Verificar siempre las dosis antes de administrar.
