"""Genera docs/presentacion/TraceCore.pptx (python-pptx). Uso: python docs/presentacion/generar.py"""
import os, tempfile
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION
from PIL import Image

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CAP = os.path.join(RAIZ, "docs", "evidencias", "capturas")
ARQ = os.path.join(RAIZ, "docs", "architecture")
TMP = tempfile.mkdtemp()
ACENTO = RGBColor(0x1D, 0x5F, 0xE8)
TINTA = RGBColor(0x0F, 0x17, 0x2A)
GRIS = RGBColor(0x55, 0x60, 0x70)
CLARO = RGBColor(0xEE, 0xF3, 0xFD)
BORDE = RGBColor(0xC9, 0xD3, 0xE6)
BLANCO = RGBColor(255, 255, 255)
FUENTE = "Calibri"

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
vacio = prs.slide_layouts[6]


def texto(s, x, y, w, h, t, size=20, color=TINTA, bold=False, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP):
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = Inches(0.05)
    tf.margin_top = tf.margin_bottom = Inches(0.02)
    lineas = t if isinstance(t, list) else [t]
    for i, l in enumerate(lineas):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        r = p.add_run()
        r.text = l
        r.font.size, r.font.bold, r.font.name = Pt(size), bold, FUENTE
        r.font.color.rgb = color
    return tb


def caja(s, x, y, w, h, fill=CLARO, line=BORDE, forma=MSO_SHAPE.ROUNDED_RECTANGLE):
    sh = s.shapes.add_shape(forma, Inches(x), Inches(y), Inches(w), Inches(h))
    if forma == MSO_SHAPE.ROUNDED_RECTANGLE:
        sh.adjustments[0] = 0.06
    sh.fill.solid(); sh.fill.fore_color.rgb = fill
    if line is None: sh.line.fill.background()
    else: sh.line.color.rgb = line; sh.line.width = Pt(1)
    sh.shadow.inherit = False
    return sh


def etiqueta(s, x, y, w, h, t, size=18, fill=ACENTO, color=BLANCO, bold=True):
    sh = caja(s, x, y, w, h, fill=fill, line=None)
    tf = sh.text_frame; tf.word_wrap = True; tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.margin_left = tf.margin_right = Inches(0.06); tf.margin_top = tf.margin_bottom = Inches(0.02)
    lineas = t if isinstance(t, list) else [t]
    for i, l in enumerate(lineas):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = PP_ALIGN.CENTER
        r = p.add_run(); r.text = l
        r.font.size, r.font.bold, r.font.name = Pt(size), bold, FUENTE
        r.font.color.rgb = color
    return sh


def lamina(titulo, n, notas):
    s = prs.slides.add_slide(vacio)
    s.background.fill.solid(); s.background.fill.fore_color.rgb = BLANCO
    barra = caja(s, 0, 0, 0.18, 7.5, fill=ACENTO, line=None, forma=MSO_SHAPE.RECTANGLE)
    texto(s, 0.55, 0.28, 11.5, 0.8, titulo, 38, TINTA, True)
    texto(s, 12.0, 0.4, 1.0, 0.5, f"{n}/5", 18, GRIS, align=PP_ALIGN.RIGHT)
    s.notes_slide.notes_text_frame.text = notas
    return s


def foto(s, ruta, x, y, h=None, w=None, recorte=None, borde=True):
    im = Image.open(ruta).convert("RGB")
    if recorte:
        im = im.crop(recorte)
        ruta = os.path.join(TMP, os.path.basename(ruta) + ".png"); im.save(ruta)
    ar = im.width / im.height
    if h: w = h * ar
    else: h = w / ar
    p = s.shapes.add_picture(ruta, Inches(x), Inches(y), Inches(w), Inches(h))
    if borde: p.line.color.rgb = BORDE; p.line.width = Pt(1.25)
    return w, h


# ---------- 1 ----------
s = lamina("TraceCore: la mercancía, visible de origen a entrega", 1,
"""TraceCore resuelve un problema simple: el cliente no sabe dónde está su mercancía y las fallas se detectan cuando el daño ya está hecho. Nuestro resultado: cada punto de control registra el estado con un escaneo, se valida solo y el cliente lo ve en un mapa en menos de un minuto.
Tenemos tres usuarios. El operador escanea el QR en el celular y sabe al instante si el dato es incoherente. El cliente sigue su envío en el mapa y en la línea de tiempo. El supervisor recibe alertas, mira dashboards y exporta informes.
Estas capturas son reales, generadas automáticamente contra la API con datos del seed, no maquetas.""")
texto(s, 0.55, 1.1, 12.2, 1.0,
      "Cada punto de control registra un escaneo, el sistema lo valida y el cliente lo ve en el mapa; si algo no cuadra, hay alerta.",
      24, GRIS)
for i, (rol, txt) in enumerate([("Operador", "escanea QR + GPS"), ("Cliente", "ve mapa y avisos"), ("Supervisor", "alertas e informes")]):
    x = 0.55 + i * 4.15
    etiqueta(s, x, 2.25, 1.75, 0.5, rol, 20)
    texto(s, x + 1.8, 2.25, 2.3, 0.5, txt, 17, TINTA, anchor=MSO_ANCHOR.MIDDLE)
y0, H = 3.05, 3.7
w1, _ = foto(s, f"{CAP}/2026-12-08-cliente-ux-c3-detalle-de-envio-escritorio.png", 0.55, y0, h=H)
w2, _ = foto(s, f"{CAP}/2026-12-08-supervisor-ux-s1-dashboard-escritorio.png", 0.55 + w1 + 0.25, y0, h=H)
foto(s, f"{CAP}/2026-12-08-operador-ux-o3-registrar-estado-celular.png", 0.55 + w1 + w2 + 0.5, y0, h=H, recorte=(0, 0, 720, 1520))
for x, w, t in [(0.55, w1, "Portal del cliente"), (0.55 + w1 + 0.25, w2, "Panel del supervisor"), (0.55 + w1 + w2 + 0.5, 1.9, "PWA operador")]:
    texto(s, x, y0 + H + 0.03, max(w, 1.9), 0.4, t, 16, GRIS, True)

# ---------- 2 ----------
s = lamina("Arquitectura: original vs final", 2,
"""A la izquierda, la arquitectura de alto nivel que diseñamos al inicio; a la derecha, la que entregamos. La base se respetó: tres usuarios, API Express, PostgreSQL con PostGIS, Leaflet y Chart.js.
Hubo tres cambios clave. Uno: Nodemailer en vez de SendGrid, porque no queríamos cuentas ni claves de terceros y con Mailpit el correo se prueba en CI. Dos: un servidor MCP, para que un asistente de IA consulte envíos, liste alertas y genere informes usando solo la API. Tres: Docker Compose y GitHub Actions con e2e, para que todo levante con un comando y no haya regresiones.""")
w, h = foto(s, f"{ARQ}/arquitectura-original.png", 0.55, 1.45, w=6.0)
foto(s, f"{ARQ}/arquitectura-final.png", 6.78, 1.45, w=6.0)
texto(s, 0.55, 1.1, 6, 0.4, "Original", 20, GRIS, True)
texto(s, 6.78, 1.1, 6, 0.4, "Final", 20, ACENTO, True)
y = 1.45 + h + 0.3
cambios = [("Nodemailer + Mailpit", "en vez de SendGrid", "Sin cuentas ni claves; el correo se prueba en CI"),
           ("Servidor MCP", "nuevo (RF-10)", "Un asistente de IA consulta y genera informes vía API"),
           ("Docker + CI + e2e", "nuevo", "Un comando levanta todo; Playwright evita regresiones")]
for i, (a, b, c) in enumerate(cambios):
    x = 0.55 + i * 4.15
    caja(s, x, y, 3.95, 7.5 - y - 0.3)
    texto(s, x + 0.12, y + 0.08, 3.7, 0.45, a, 22, ACENTO, True)
    texto(s, x + 0.12, y + 0.52, 3.7, 0.35, b, 15, GRIS)
    texto(s, x + 0.12, y + 0.9, 3.7, 0.9, c, 17)

# ---------- 3 ----------
s = lamina("Desarrollo con multiagentes", 3,
"""José dirige: define el producto y aprueba. Pillow orquesta: despacha las issues, vigila CI y fusiona los PR aprobados. Los workers son Claude, Antigravity y OpenCode, cada uno con su área. Dos bots revisan cada PR: QA, criterios de aceptación; Calidad, normas ISO.
Todo es identificable: cada commit lleva la marca agent o human y un pie 'Dirigido por José Avila'; cada PR lleva 'Closes' y el label del agente.
El ciclo va de idea a backlog, desarrollo, revisión, testing, deploy y mejoras; los hallazgos de los bots volvieron al backlog.""")
etiqueta(s, 0.55, 1.2, 2.9, 0.75, ["José Avila", "Director"], 20)
etiqueta(s, 3.9, 1.2, 2.9, 0.75, ["Pillow", "Orquestador"], 20, fill=TINTA)
for i, (n, a) in enumerate([("Claude", "API · reglas · MCP · portal · panel"), ("Antigravity", "PWA operador · UX"), ("OpenCode", "Docker · CI")]):
    x = 7.25 + 0
    yy = 1.0 + i * 0.62
    caja(s, x, yy, 5.55, 0.55, fill=CLARO)
    texto(s, x + 0.1, yy, 1.9, 0.55, n, 18, ACENTO, True, anchor=MSO_ANCHOR.MIDDLE)
    texto(s, x + 1.95, yy, 3.55, 0.55, a, 15, TINTA, anchor=MSO_ANCHOR.MIDDLE)
for xa in (3.5, 6.85):
    f = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(xa), Inches(1.45), Inches(0.35), Inches(0.28))
    f.fill.solid(); f.fill.fore_color.rgb = GRIS; f.line.fill.background()
etiqueta(s, 0.55, 2.25, 2.9, 0.6, "Bot QA · criterios", 17, fill=CLARO, color=TINTA)
etiqueta(s, 3.9, 2.25, 2.9, 0.6, "Bot Calidad · ISO", 17, fill=CLARO, color=TINTA)
texto(s, 0.55, 3.0, 6.3, 0.4, "Cada commit y PR se identifica:", 18, GRIS, True)
caja(s, 0.55, 3.45, 6.25, 1.35, fill=TINTA, line=None)
texto(s, 0.7, 3.5, 6.0, 1.45, ["feat(api): motor de reglas [agent:claude]",
                               "Por: Agente Claude (modelo) · Dirigido por: José Avila",
                               "PR: «Closes #n» + label agente:claude"], 15, BLANCO)
texto(s, 7.25, 3.0, 5.6, 0.4, "Todo se rastrea a una issue", 18, GRIS, True)
texto(s, 7.25, 3.45, 5.6, 1.6, ["Marcas: [agent:claude] [agent:antigravity]", "[agent:opencode] [agent:pillow] [human]"], 17)
ciclo = ["Idea", "Backlog", "Desarrollo", "Review", "Testing", "Deploy", "Mejoras"]
texto(s, 0.55, 5.3, 6, 0.4, "Ciclo de trabajo", 18, GRIS, True)
for i, c in enumerate(ciclo):
    f = s.shapes.add_shape(MSO_SHAPE.CHEVRON if i else MSO_SHAPE.PENTAGON, Inches(0.55 + i * 1.7), Inches(5.85), Inches(1.75), Inches(0.85))
    f.fill.solid(); f.fill.fore_color.rgb = ACENTO if i not in (3,) else TINTA; f.line.color.rgb = BLANCO; f.shadow.inherit = False
    tf = f.text_frame; tf.margin_left = Inches(0.05); tf.margin_right = Inches(0.0); tf.word_wrap = False; tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER
    r = p.add_run(); r.text = c; r.font.size = Pt(14); r.font.bold = True; r.font.name = FUENTE; r.font.color.rgb = BLANCO

# ---------- 4 ----------
s = lamina("Cuatro entregables", 4,
"""De la sección Entregar elegimos cuatro. Uno, el repositorio: flujo main, develop y feature, 21 issues cerradas y 23 PR fusionados, cada uno con Closes, criterios de aceptación y revisión de los dos bots. Dos, pruebas automatizadas: 268 unitarias y de integración, 15 e2e con Playwright y una prueba de carga con casi 40 mil solicitudes y cero errores 5xx. Tres, las specs: outcome con requisitos ISO 29148, reglas de negocio, API con OpenAPI y 73 criterios de aceptación con trazabilidad requisito, regla, criterio y prueba. Cuatro, el modelo de datos: 8 tablas en PostgreSQL con PostGIS, con su diagrama entidad-relación.""")
cards = [
    ("a", "Repositorio, issues y PRs", ["23 PR fusionados (#20–#44)", "21 issues cerradas (#1–#19, #38, #43)", "main ← develop ← feature/*"]),
    ("b", "Pruebas automatizadas", ["268 unitarias e integración", "15 e2e Playwright", "Carga: 39 761 solicitudes, 0 × 5xx"]),
    ("c", "Specs con trazabilidad ISO", ["outcome · business-rules · api", "73 AC · 16 BR · RF/RNF (29148)", "RF/RNF → BR → AC → prueba"]),
    ("d", "Modelo de datos", None),
]
for i, (k, t, ls) in enumerate(cards):
    x = 0.55 + (i % 2) * 6.2
    y = 1.3 + (i // 2) * 2.95
    caja(s, x, y, 6.0, 2.75)
    etiqueta(s, x + 0.15, y + 0.15, 0.55, 0.55, k, 22)
    texto(s, x + 0.85, y + 0.15, 5.0, 0.55, t, 24, ACENTO, True, anchor=MSO_ANCHOR.MIDDLE)
    if ls:
        texto(s, x + 0.25, y + 0.9, 5.6, 1.8, ls, 20)
    else:
        texto(s, x + 0.25, y + 0.85, 5.6, 0.4, "8 tablas · PostgreSQL 16 + PostGIS", 20)
        fila = ["usuarios", "rutas", "envios", "eventos", "alertas"]
        for j, n in enumerate(fila):
            bx = x + 0.2 + j * 1.14
            etiqueta(s, bx, y + 1.55, 1.04, 0.5, n, 13, fill=ACENTO if n in ("envios", "eventos", "alertas") else BLANCO, color=BLANCO if n in ("envios", "eventos", "alertas") else TINTA)
        texto(s, x + 0.25, y + 2.15, 5.6, 0.5, "+ puntos_control, ruta_puntos, suscripciones_push", 15, GRIS)

# ---------- 5 ----------
s = lamina("AI Development Log: métricas y lecciones", 5,
"""Todo ocurrió el 8 de diciembre: 156 commits en develop, 112 de Claude, 23 de Pillow que son los merges, 3 de Antigravity y 1 de OpenCode. Hubo 23 PR, 19 revisiones de QA y 32 de Calidad; 18 pidieron cambios y se corrigieron.
Incidente: OpenCode y Antigravity agotaron su límite de uso a mitad de varias issues y Claude tomó el relevo, posible porque el contrato OpenAPI y zod ya existía. Lección: tareas pequeñas y commits tempranos.
Los bots mejoraron el producto: QA halló una carrera en alertas; Calidad, el secreto de ejemplo aceptado en producción y cifras inventadas en el panel.""")
cd = CategoryChartData()
cd.categories = ["Claude", "Pillow (merges)", "Antigravity", "OpenCode"]
cd.add_series("Commits", (112, 23, 3, 1))
gf = s.shapes.add_chart(XL_CHART_TYPE.BAR_CLUSTERED, Inches(0.5), Inches(1.7), Inches(5.6), Inches(2.7), cd)
ch = gf.chart
ch.has_legend = False; ch.has_title = False
ch.plots[0].gap_width = 40
ch.plots[0].has_data_labels = True
dl = ch.plots[0].data_labels; dl.font.size = Pt(16); dl.font.bold = True; dl.position = XL_LABEL_POSITION.OUTSIDE_END
ch.plots[0].series[0].format.fill.solid(); ch.plots[0].series[0].format.fill.fore_color.rgb = ACENTO
ch.category_axis.tick_labels.font.size = Pt(16); ch.category_axis.reverse_order = True
ch.category_axis.format.line.color.rgb = BORDE
ch.value_axis.visible = False; ch.value_axis.has_major_gridlines = False; ch.value_axis.maximum_scale = 135
texto(s, 0.55, 1.2, 5.6, 0.45, "Commits por agente (156 en develop)", 18, GRIS, True)
tiles = [("23", "PR fusionados"), ("19 · 32", "revisiones QA · Calidad"), ("21", "issues cerradas")]
for i, (n, l) in enumerate(tiles):
    x = 0.55 + i * 1.95
    caja(s, x, 4.65, 1.85, 1.55)
    texto(s, x, 4.75, 1.85, 0.7, n, 30, ACENTO, True, PP_ALIGN.CENTER)
    texto(s, x + 0.05, 5.4, 1.75, 0.75, l, 14, GRIS, False, PP_ALIGN.CENTER)
texto(s, 0.55, 6.4, 5.8, 0.5, "18 revisiones pidieron cambios → corregidas", 16, TINTA)
caja(s, 6.5, 1.2, 6.3, 2.6)
texto(s, 6.7, 1.28, 6.0, 0.5, "Límites de uso y relevo", 22, ACENTO, True)
texto(s, 6.7, 1.85, 5.95, 1.9, ["OpenCode y Antigravity se quedaron sin uso a mitad de issue", "Claude tomó el relevo sin rehacer nada: el contrato (OpenAPI + zod) ya existía", "Lección: tareas pequeñas, commits tempranos"], 17)
caja(s, 6.5, 4.0, 6.3, 2.9)
texto(s, 6.7, 4.08, 6.0, 0.5, "Los bots mejoraron el producto", 22, ACENTO, True)
texto(s, 6.7, 4.65, 5.95, 2.2, ["QA: carrera en alertas, BR-07 transaccional", "Calidad: secreto de ejemplo y CORS abierto, cifras inventadas en el panel", "Capturas con API real destaparon el defecto del nombre de usuario (#43)"], 17)

out = os.path.join(RAIZ, "docs", "presentacion", "TraceCore.pptx")
prs.save(out)
print("guardado", out)
