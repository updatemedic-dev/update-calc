# Update Calc — distribución en App Store y Play Store

Estado al 29 de julio de 2026. Todo lo que se podía dejar hecho sin tu cuenta de Apple está hecho.

---

## 1. Qué está listo y qué falta

| | Estado |
|---|---|
| Proyecto iOS nativo (Capacitor 8, Swift Package Manager) | ✅ `ios/` — compila (`BUILD SUCCEEDED`) y corre en el simulador |
| Proyecto Android nativo | ✅ `android/` |
| Bundle ID | ✅ `com.updatecapacitacion.updatecalc` (iOS y Android) |
| Icono de app, todos los tamaños | ✅ 13 iOS + 136 Android, generados desde `assets/icon.png` |
| Icono de tienda 1024×1024 sin canal alfa | ✅ `assets/icon.png` |
| Pantalla de inicio (claro y oscuro) | ✅ |
| Capturas 6.9" y iPad 13" en resolución exacta | ✅ `app-store/screenshots/` (4 + 4) |
| Política de privacidad publicada | ✅ https://updatemedic-dev.github.io/update-calc/privacidad.html |
| Cumplimiento de exportación (sin cifrado) | ✅ `ITSAppUsesNonExemptEncryption = false` en `Info.plist` |
| Versión | ✅ 1.0 (build 1) |
| **Cuenta Apple Developer y firma** | ❌ **sólo tú** — requiere tu Apple ID y tu contraseña |
| **Subir a App Store Connect** | ❌ **sólo tú** |

Yo no puedo hacer los dos últimos: exigen credenciales de Apple, y no manejo contraseñas
ni certificados de firma.

---

## 2. Antes de abrir Xcode: un comando con `sudo`

Xcode 26.6 está instalado pero no seleccionado, y eso bloquea parte de las herramientas.
Necesita tu contraseña, así que lo tienes que correr tú:

```bash
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
```

---

## 3. Requisitos de Apple

1. **Apple Developer Program** — USD 99 al año, en https://developer.apple.com/programs/.
   - Como **persona natural**: basta tu Apple ID y un documento de identidad. El nombre del
     desarrollador que verá el público será tu nombre legal.
   - Como **empresa** (recomendado si quieres que diga «Update Capacitación»): necesitas un
     número **D-U-N-S** de Dun & Bradstreet para el RUT de la empresa. Es gratis pero tarda
     entre 5 y 14 días hábiles. **Pídelo primero si vas por esta vía.**
2. La aprobación de la cuenta tarda entre 24 y 48 horas después del pago.

---

## 4. Compilar y subir

```bash
cd "/Users/osvaldocampos/Desktop/ANTI PRUEBA/update-calc"
npm run ios
```

Ese comando corre las pruebas, reconstruye `www/`, sincroniza Capacitor y abre Xcode.

En Xcode:

1. Selecciona el target **App** → pestaña **Signing & Capabilities**.
2. Marca **Automatically manage signing** y elige tu **Team**. Xcode registra solo el
   Bundle ID `com.updatecapacitacion.updatecalc` en tu cuenta.
3. Barra superior: destino **Any iOS Device (arm64)**.
4. Menú **Product → Archive**.
5. Cuando termine, en el Organizer: **Distribute App → App Store Connect → Upload**.

La compilación aparece en App Store Connect entre 15 y 60 minutos después.

---

## 5. Metadatos para App Store Connect

Copia y pega.

**Nombre:** `Update Calc`
*(30 caracteres máx. Si estuviera tomado, la alternativa es `Update Calc — Clínica`.)*

**Subtítulo:** `Calculadora médica clínica` *(26 de 30 caracteres)*

**Categoría principal:** Medicina · **Secundaria:** Educación

**Idioma principal:** Español (México) o Español (España) — App Store Connect no ofrece
Español (Chile) como idioma de ficha.

**Descripción:**

```
Update Calc reúne 50 escalas, scores y fórmulas clínicas de uso diario en urgencias,
cuidados críticos y medicina interna. Cada resultado viene con su interpretación y con
la referencia bibliográfica de la que proviene.

Funciona completamente sin conexión: en el box de reanimación, en la ambulancia o en un
pasillo sin señal, la app responde igual.

QUÉ INCLUYE

Reanimación y urgencias: Glasgow, qSOFA, NEWS2, SOFA, índice de shock, presión arterial
media, reanimación del quemado, superficie quemada, infusiones en µg/kg/min y déficit de
bicarbonato.
Cardiología: CHA2DS2-VASc, HAS-BLED, HEART, TIMI y QT corregido por tres métodos.
Respiratorio y tromboembolismo: Wells, PERC, sPESI, CURB-65, PaO2/FiO2 con la definición
global de SDRA 2024, gradiente alvéolo-arterial y STOP-BANG.
Nefrología y medio interno: CKD-EPI 2021 sin coeficiente racial, Cockcroft-Gault, excreción
fraccional de sodio y urea, anion gap con delta-delta, gap osmolar, Adrogué-Madias y déficit
de agua libre.
Digestivo: MELD 3.0, Child-Pugh, Glasgow-Blatchford y Alvarado.
Neurología: NIHSS y ABCD2.
Pediatría: peso estimado y dosis críticas de emergencia. Obstetricia: Apgar.
Fármacos: equivalencia de opioides en miligramos de morfina (CDC 2022) y goteo intravenoso.

CÓMO ESTÁ PENSADA

- Buscador y filtros por especialidad.
- Favoritos: marca con la estrella los cálculos que usas y quedan siempre arriba.
- Unidades intercambiables: mg/dL o µmol/L, mg/dL o mmol/L.
- Los valores fuera de rango fisiológico se marcan en rojo.
- Interpretación clínica en cada resultado, no sólo el número.
- Referencia con enlace a la publicación original.
- Modo claro y oscuro automáticos.
- Sin registro, sin publicidad, sin recopilación de datos.

Herramienta de apoyo a la decisión clínica. No reemplaza el juicio profesional ni la
evaluación directa del paciente. Verifique siempre las dosis antes de administrar.

Desarrollada por Update Capacitación, Viña del Mar, Chile.
```

**Palabras clave** *(100 caracteres máx, sin repetir las del nombre ni el subtítulo)*:

```
scores,escalas,urgencias,enfermeria,NEWS2,SOFA,Glasgow,dosis,MELD,creatinina,triage,UCI
```

**URL de soporte:** `https://updatemedic-dev.github.io/update-calc/`
**URL de política de privacidad:** `https://updatemedic-dev.github.io/update-calc/privacidad.html`
**Copyright:** `2026 Update Capacitación`

**Novedades de la versión (1.0):** `Primera versión.`

---

## 6. Privacidad y clasificación

**Privacidad (App Privacy):** responde **«No se recopilan datos» / Data Not Collected**.
Es exacto: los favoritos y los últimos valores se guardan sólo en el dispositivo y nunca
se transmiten. No hay analítica, ni publicidad, ni SDK de terceros.

Los frameworks de Capacitor ya incluyen su propio `PrivacyInfo.xcprivacy` declarando cero
seguimiento y cero APIs de motivo requerido, y el código de la app no usa ninguna, así que
no hace falta agregar un manifiesto de privacidad adicional al target.

**Clasificación por edad:** en el cuestionario, «Información médica o sobre tratamientos»
→ responde **Frecuente o intensa**. El resultado es **17+**. Es lo correcto para una
calculadora con dosis de fármacos, y es lo que usan las apps clínicas equivalentes. No
intentes bajarlo: un 4+ con dosis pediátricas es motivo de rechazo.

---

## 7. Notas para el revisor — léelo, es donde se juega la aprobación

Pega esto en **App Review Information → Notes**:

```
Update Calc es una herramienta de referencia para profesionales de la salud, desarrollada
por Update Capacitación (Viña del Mar, Chile), institución dedicada a la formación en
emergencias médicas y reanimación.

Todos los cálculos implementan ecuaciones y escalas publicadas y validadas en literatura
médica revisada por pares. Cada uno muestra dentro de la app la referencia bibliográfica
exacta con enlace a la publicación original en PubMed (por ejemplo: CKD-EPI 2021, NEJM;
MELD 3.0, Gastroenterology; NEWS2, Royal College of Physicians).

La app no diagnostica, no toma decisiones automáticas y no se conecta a ningún servidor.
Muestra el resultado de la fórmula junto con su interpretación publicada, y advierte de
forma permanente que no reemplaza el juicio clínico y que las dosis deben verificarse
antes de administrarse.

No requiere cuenta ni credenciales para la revisión: todas las funciones están disponibles
al abrir la app.
```

**El riesgo real:** la guía 1.4.1 de App Review dice que las apps que calculan dosis de
medicamentos deben provenir del fabricante del fármaco, un hospital, una universidad, una
aseguradora de salud «u otra entidad aprobada». Update Calc incluye dosis (adrenalina
pediátrica, amiodarona, Parkland, infusiones, equivalencia de opioides), así que puede
recibir revisión reforzada.

Cómo reducir el riesgo, en orden:

1. Publica con la cuenta de **empresa** a nombre de Update Capacitación, no a nombre
   personal. Que el desarrollador sea una institución de formación en salud es justamente
   el argumento de la guía 1.4.1.
2. Ten a mano, por si Apple lo pide en la mensajería de revisión, el respaldo de la empresa
   (RUT, giro, resolución SENCE como OTEC, sitio web institucional).
3. Si aun así rechazan por 1.4.1, la salida rápida es publicar una versión sin las salidas
   de dosis: los mismos 50 cálculos sirven igual mostrando sólo el puntaje y su
   interpretación. En `calcs.js` eso es quitar el bloque `extra` de `ped-peso`, `parkland`,
   `infusion`, `bicarbonato`, `opioides` y `goteo` — el motor no se toca.

---

## 8. Play Store (Android)

El proyecto Android ya está listo en `android/`. Diferencias con Apple:

- Cuenta de Google Play Console: USD 25, pago único.
- Necesita un **keystore de firma** propio. Créalo una vez y guárdalo con respaldo:
  perderlo significa no poder volver a actualizar la app nunca.
- Se sube un **Android App Bundle (.aab)**: en Android Studio, *Build → Generate Signed Bundle*.
- Play exige además una **declaración de seguridad de datos** (equivalente a la de Apple:
  no se recopilan datos) y un gráfico destacado de 1024×500.
- Las cuentas de desarrollador personales creadas después de 2023 requieren 12 testers
  durante 14 días antes de poder publicar en producción. Una cuenta de organización no.

```bash
npm run android      # pruebas + build + sync + abre Android Studio
```

---

## 9. Al actualizar la app

```bash
npm run sync                     # pruebas, reconstruye www/, sincroniza iOS y Android
npm run assets                   # sólo si cambió el icono
```

Sube `MARKETING_VERSION` (1.0 → 1.1) y `CURRENT_PROJECT_VERSION` (1 → 2) en Xcode, o
`versionName`/`versionCode` en `android/app/build.gradle`. Apple rechaza subir dos veces
el mismo número de build.
