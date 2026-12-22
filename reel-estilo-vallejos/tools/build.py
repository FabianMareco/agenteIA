#!/usr/bin/env python3
"""Genera index.html y compositions/*.html para la versión vertical y horizontal."""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

FORMATS = {
    "vertical": dict(
        W=1080, H=1920,
        panel=dict(left=0, top=740, w=1080, h=1180),
        text=dict(left=120, top=300, w=760, h=410),
        big=180, name=132, line=52, sub=40, quote=80, small=32,
        end_panel=dict(left=0, top=1300, w=1080, h=620),
        end_text=dict(left=120, top=300, w=650, h=960),
    ),
    "horizontal": dict(
        W=1920, H=1080,
        panel=dict(left=0, top=0, w=1060, h=1080),
        text=dict(left=1140, top=200, w=600, h=680),
        big=170, name=132, line=46, sub=34, quote=104, small=28,
        end_panel=dict(left=0, top=0, w=700, h=1080),
        end_text=dict(left=780, top=150, w=950, h=780),
    ),
}

# escenas: id, inicio, duración
SCENES = [
    ("hook", 0.0, 3.3),
    ("hoy", 3.3, 2.7),
    ("principios", 6.0, 7.2),
    ("cuerpo", 13.2, 2.4),
    ("cecilia", 15.6, 6.0),
    ("repertorio", 21.6, 4.4),
    ("cita", 26.0, 4.0),
    ("cierre", 30.0, 6.5),
]
TOTAL = 36.5

# Ajustes de encuadre por clip: object-position "x% y%" por formato
POS = {
    "archivo": {"vertical": "34% 50%", "horizontal": "36% 50%"},
    "hoy": {"vertical": "38% 50%", "horizontal": "40% 50%"},
    "fijar": {"vertical": "56% 50%", "horizontal": "54% 50%"},
    "transitar": {"vertical": "42% 50%", "horizontal": "44% 50%"},
    "cortar": {"vertical": "50% 52%", "horizontal": "50% 46%"},
    "cuerpo": {"vertical": "44% 50%", "horizontal": "46% 50%"},
    "cec1": {"vertical": "38% 50%", "horizontal": "40% 50%"},
    "cec2": {"vertical": "52% 50%", "horizontal": "50% 50%"},
    "rep": {"vertical": "48% 50%", "horizontal": "48% 50%"},
    "fin": {"vertical": "50% 50%", "horizontal": "50% 50%"},
}


def box(b):
    return f"left:{b['left']}px;top:{b['top']}px;width:{b['w']}px;height:{b['h']}px;"


def words(text, cls="w"):
    return " ".join(f'<span class="{cls}">{t}</span>' for t in text.split(" "))


def letters(text, cls="l"):
    out = []
    for ch in text:
        out.append(" " if ch == " " else f'<span class="{cls}">{ch}</span>')
    return "".join(out)


def video(sid, vid, src, start, dur, mstart, pos, z=1):
    return (
        f'<div id="{sid}-wrap-{vid}" class="wrap" data-layout-allow-overflow style="z-index:{z}">'
        f'<video id="{sid}-{vid}" class="clip vid" data-start="{start}" data-duration="{dur}" '
        f'data-media-start="{mstart}" data-track-index="0" data-hf-media-start-basis="local" muted playsinline src="assets/{src}" '
        f'style="object-position:{pos}"></video></div>'
    )


BASE_CSS = """
#root{position:absolute;inset:0;background:var(--color-ground);overflow:hidden;color:var(--color-ink);}
.panel{position:absolute;overflow:hidden;background:#000;}
.wrap{position:absolute;inset:0;}
.vid{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;}
.txt{position:absolute;display:flex;flex-direction:column;justify-content:flex-end;gap:14px;}
.big{font-family:'League Gothic';text-transform:uppercase;letter-spacing:0.01em;line-height:0.92;}
.line{font-family:'Oswald';font-weight:400;line-height:1.2;}
.quote{font-family:'EB Garamond';font-style:italic;line-height:1.15;}
.acc{color:var(--color-accent);}
.w,.l{display:inline-block;}
.mono{font-family:'IBM Plex Mono';font-weight:500;letter-spacing:0.08em;text-transform:uppercase;}
.lbar{position:absolute;left:0;right:0;height:10%;background:#000;z-index:5;}
.telon{position:absolute;inset:0;background:radial-gradient(ellipse 70% 55% at 50% 18%,rgba(255,196,150,0.13),transparent 70%),repeating-linear-gradient(90deg,rgba(0,0,0,0.26) 0px,rgba(255,255,255,0.035) 48px,rgba(0,0,0,0.26) 96px),var(--color-bordo);}
"""


def scene(sid, dur, F, body, script, extra_css="", variables=None):
    var_attr = ""
    if variables:
        var_attr = " data-composition-variables='" + json.dumps(variables, ensure_ascii=False) + "'"
    return f"""<template>
  <style>
{BASE_CSS}
#{sid}-panel{{{box(F['panel'])}}}
#{sid}-txt{{{box(F['text'])}}}
{extra_css}
  </style>
  <div id="root" data-composition-id="{sid}" data-width="{F['W']}" data-height="{F['H']}"{var_attr}>
{body}
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
{script}
    window.__timelines["{sid}"] = tl;
  </script>
</template>
"""


def settle(sel, t):
    return f'    tl.fromTo("{sel}", {{ scale: 1.12 }}, {{ scale: 1, duration: 0.45, ease: "expo.out" }}, {t});\n'


def words_in(sel, t, stagger=0.08):
    return (f'    tl.fromTo("{sel}", {{ opacity: 0, filter: "blur(6px)" }}, '
            f'{{ opacity: 1, filter: "blur(0px)", duration: 0.14, ease: "power4.out", stagger: {stagger} }}, {t});\n')


def words_out(sel, t):
    return (f'    tl.to("{sel}", {{ opacity: 0, filter: "blur(8px)", duration: 0.16, ease: "power3.in", stagger: 0.03 }}, {t});\n')


def letters_in(sel, t):
    return (f'    tl.fromTo("{sel}", {{ opacity: 0.0, filter: "blur(4px)" }}, '
            f'{{ opacity: 1, filter: "blur(0px)", duration: 0.2, ease: "power2.out", stagger: 0.045 }}, {t});\n')


def slam(sel, t):
    return (f'    tl.fromTo("{sel}", {{ opacity: 0, scale: 1.18, filter: "blur(10px)" }}, '
            f'{{ opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.16, ease: "expo.out", transformOrigin: "0% 100%" }}, {t});\n')


def grey_to_ink(sel, t):
    return (f'    tl.fromTo("{sel}", {{ color: "rgba(242,232,216,0.18)" }}, '
            f'{{ color: "rgba(242,232,216,1)", duration: 0.12, ease: "none", stagger: 0.1 }}, {t});\n')


def build(fmt):
    F = FORMATS[fmt]
    P = lambda k: POS[k][fmt]
    out = {}

    # 1 HOOK  (CINE: barras de cine + grano/viñeta en el archivo) ---------
    sid = "hook"
    body = f"""    <div id="{sid}-panel" class="panel">
      {video(sid, "v1", "archivo-manuel.mp4", 0, 3.3, 2.2, P("archivo"))}
      <div id="{sid}-lbt" class="lbar" style="top:0;transform-origin:50% 0%"></div>
      <div id="{sid}-lbb" class="lbar" style="bottom:0;transform-origin:50% 100%"></div>
      <div id="{sid}-tag" class="clip mono" data-start="0.4" data-duration="2.9" data-track-index="4" style="position:absolute;left:12%;top:2.4%;z-index:6;font-size:30px;color:var(--color-accent)"><span class="w">● Archivo</span></div>
    </div>
    <div id="{sid}-txt" class="txt">
      <div id="{sid}-a" class="clip line" data-start="0" data-duration="3.3" data-track-index="1" style="font-size:{F['line']}px">{words("Esta clase la creó")}</div>
      <div id="{sid}-b" class="clip big acc" data-start="0.5" data-duration="2.8" data-track-index="2" style="font-size:{F['name']}px">{letters("Manuel")}<br>{letters("Vallejos")}</div>
      <div id="{sid}-c" class="clip line" data-start="0.9" data-duration="2.4" data-track-index="3" style="font-size:{F['small']}px;opacity:0.72">{words("Técnica de la Danza Jazz, UNA", "w")}</div>
    </div>"""
    script = (f'    tl.fromTo(["#{sid}-lbt", "#{sid}-lbb"], {{ scaleY: 0 }}, {{ scaleY: 1, duration: 0.6, ease: "power3.out" }}, 0);\n'
              + words_in(f"#{sid}-a .w", 0.0) + letters_in(f"#{sid}-b .l", 0.5) + words_in(f"#{sid}-c .w", 0.95, 0.05)
              + words_in(f"#{sid}-tag .w", 0.45))
    out[sid] = scene(sid, 3.3, F, body, script)

    # 2 HOY  (PAR: díptico archivo | hoy, los brazos suben juntos) --------
    sid = "hoy"
    L_CARD = "inset(13% 52% 15% 4%)"
    R_CARD = "inset(13% 4% 15% 52%)"
    body = f"""    <div id="{sid}-panel" class="panel" style="background:var(--color-ground)">
      {video(sid, "arch", "archivo-manuel.mp4", 0, 1.6, 4.45, P("archivo"), 2)}{video(sid, "v1", "across.mp4", 0, 2.7, 3.2, P("hoy"), 1)}
      <div id="{sid}-labs" class="clip mono" data-start="0.3" data-duration="1.2" data-track-index="2" style="position:absolute;inset:0;z-index:6;font-size:30px">
        <span class="w" style="position:absolute;left:4%;top:6%;color:var(--color-accent)">● Archivo</span>
        <span class="w" style="position:absolute;left:52%;top:6%">● Hoy</span>
      </div>
    </div>
    <div id="{sid}-txt" class="txt">
      <div id="{sid}-a" class="clip big" data-start="0.12" data-duration="2.58" data-track-index="1" style="font-size:{F['big']}px"><span class="w acc">Hoy</span><br><span class="w">se sigue</span><br><span class="w">bailando</span></div>
    </div>"""
    script = (f'    tl.fromTo("#{sid}-wrap-arch", {{ clipPath: "inset(50% 52% 50% 4%)" }}, {{ clipPath: "{L_CARD}", duration: 0.45, ease: "expo.out" }}, 0);\n'
              f'    tl.fromTo("#{sid}-wrap-v1", {{ clipPath: "inset(50% 4% 50% 52%)" }}, {{ clipPath: "{R_CARD}", duration: 0.45, ease: "expo.out" }}, 0.08);\n'
              + words_in(f"#{sid}-labs .w", 0.3, 0.1)
              + f'    tl.to("#{sid}-labs .w", {{ opacity: 0, duration: 0.15, ease: "power3.in" }}, 1.3);\n'
              f'    tl.to("#{sid}-wrap-arch", {{ xPercent: -55, opacity: 0, duration: 0.3, ease: "power3.in" }}, 1.28);\n'
              f'    tl.to("#{sid}-wrap-v1", {{ clipPath: "inset(0% 0% 0% 0%)", duration: 0.65, ease: "power2.inOut" }}, 1.45);\n'
              f'    tl.fromTo("#{sid}-a", {{ opacity: 0, filter: "blur(8px)" }}, {{ opacity: 1, filter: "blur(0px)", duration: 0.18, ease: "power4.out" }}, 0.12);\n')
    out[sid] = scene(sid, 2.7, F, body, script)

    # 3 PRINCIPIOS  (INTERFAZ: marcas de visor sobre el cuerpo) ----------
    sid = "principios"
    items = [
        ("fijar", "tendu-cambio.mp4", 2.0, "Fijar", "Llegar a cada posición y sostenerla."),
        ("transitar", "diagonal.mp4", 0.2, "Transitar", "De dónde viene, hacia dónde va."),
        ("cortar", "battements-vertical.mp4", 20.6, "Cortar", "Salir de una figura de golpe."),
    ]
    SVG = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible">'
    def brk(d, i):
        return f'<path id="{sid}-br{i}" class="hud-line" d="{d}"/>'
    bx0, by0, bx1, by1 = (36, 42, 74, 98) if fmt == "vertical" else (40, 40, 72, 98)
    s_ = 6
    brackets = "".join([
        brk(f"M{bx0} {by0+s_} L{bx0} {by0} L{bx0+s_*0.7} {by0}", 1),
        brk(f"M{bx1-s_*0.7} {by0} L{bx1} {by0} L{bx1} {by0+s_}", 2),
        brk(f"M{bx1} {by1-s_} L{bx1} {by1} L{bx1-s_*0.7} {by1}", 3),
        brk(f"M{bx0+s_*0.7} {by1} L{bx0} {by1} L{bx0} {by1-s_}", 4),
    ])
    overlays = {
        "fijar": f"""<div id="{sid}-hud-fijar" class="clip hud" data-start="0" data-duration="2.4" data-track-index="2">
          <div id="{sid}-hf-g" class="hud-g">{SVG}{brackets}</svg></div>
          <div id="{sid}-hf-l" class="mono hud-lab" style="left:{bx0}%;top:calc({by0}% - 2.2em)"><span class="w">● Posición fijada</span></div>
        </div>""",
        "transitar": f"""<div id="{sid}-hud-transitar" class="clip hud" data-start="2.4" data-duration="2.4" data-track-index="2">
          <div id="{sid}-ht-svg" class="hud-g">{SVG}<path id="{sid}-ht-p" class="hud-line dash" d="M10 40 C 32 14, 62 14, 88 30"/>
          <circle id="{sid}-ht-a" class="hud-dot" cx="10" cy="40" r="1.1"/><circle id="{sid}-ht-b" class="hud-dot" cx="88" cy="30" r="1.1"/></svg></div>
          <div id="{sid}-ht-la" class="mono hud-lab" style="left:12%;top:34%"><span class="w">Acá</span></div>
          <div id="{sid}-ht-lb" class="mono hud-lab" style="left:66%;top:36%"><span class="w">Allá</span></div>
        </div>""",
        "cortar": f"""<div id="{sid}-hud-cortar" class="clip hud" data-start="4.8" data-duration="2.4" data-track-index="2">
          <div id="{sid}-hc-flash" style="position:absolute;inset:0;background:#fff;opacity:0"></div>
          <div id="{sid}-hc-svg" class="hud-g">{SVG}<path id="{sid}-hc-p" class="hud-line cut" d="M-2 30 L102 46"/></svg></div>
          <div id="{sid}-hc-l" class="mono hud-lab" style="left:6%;top:28%"><span class="w">● Corte</span></div>
        </div>""",
    }
    vids, txts, script = [], [], ""
    for i, (k, src, ms, word, sub) in enumerate(items):
        t0 = round(i * 2.4, 2)
        vids.append(video(sid, k, src, t0, 2.4, ms, P(k), z=i + 1))
        txts.append(
            f'      <div id="{sid}-{k}" class="clip txt-item" data-start="{t0}" data-duration="2.4" data-track-index="1">'
            f'<div class="big w" id="{sid}-{k}-w" style="font-size:{F["big"]}px">{word}<span class="acc">.</span></div>'
            f'<div class="line" id="{sid}-{k}-s" style="font-size:{F["sub"]}px">{words(sub)}</div></div>'
        )
        script += settle(f"#{sid}-wrap-{k}", t0)
        script += slam(f"#{sid}-{k}-w", t0 + 0.02)
        script += words_in(f"#{sid}-{k}-s .w", t0 + 0.3, 0.06)
    # fijar: corchetes se dibujan y "bloquean"
    script += f'    tl.fromTo("#{sid}-telon", {{ clipPath: "inset(0% 0% 100% 0%)" }}, {{ clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: "power3.inOut" }}, 0);\n'
    script += f'    tl.fromTo("#{sid}-hud-fijar .hud-line", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.08, stagger: 0.05 }}, 0.3);\n'
    script += f'    tl.fromTo("#{sid}-hf-g", {{ scale: 1.35 }}, {{ scale: 1, duration: 0.3, ease: "expo.out", transformOrigin: "{(bx0+bx1)/2}% {(by0+by1)/2}%" }}, 0.62);\n'
    script += words_in(f"#{sid}-hf-l .w", 0.8)
    # transitar: el recorrido se dibuja de acá a allá
    script += f'    tl.fromTo("#{sid}-ht-a", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.12 }}, 2.6);\n'
    script += words_in(f"#{sid}-ht-la .w", 2.62)
    script += f'    tl.fromTo("#{sid}-ht-svg", {{ clipPath: "inset(0% 100% 0% 0%)" }}, {{ clipPath: "inset(0% 0% 0% 0%)", duration: 1.0, ease: "power1.inOut" }}, 2.7);\n'
    script += f'    tl.fromTo("#{sid}-ht-b", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.12 }}, 3.65);\n'
    script += words_in(f"#{sid}-ht-lb .w", 3.68)
    # cortar: tajo + destello + sacudón
    script += f'    tl.fromTo("#{sid}-hc-svg", {{ clipPath: "inset(0% 100% 0% 0%)" }}, {{ clipPath: "inset(0% 0% 0% 0%)", duration: 0.1, ease: "power4.in" }}, 5.3);\n'
    script += f'    tl.fromTo("#{sid}-hc-flash", {{ opacity: 0.55 }}, {{ opacity: 0, duration: 0.28, ease: "power2.out", immediateRender: false }}, 5.4);\n'
    script += f'    tl.fromTo("#{sid}-wrap-cortar", {{ x: 18 }}, {{ x: 0, duration: 0.25, ease: "elastic.out(1, 0.4)", immediateRender: false }}, 5.4);\n'
    script += words_in(f"#{sid}-hc-l .w", 5.45)
    body = f'    <div id="{sid}-telon" class="telon"></div>\n' + f"""    <div id="{sid}-panel" class="panel">
      {''.join(vids)}
      {overlays['fijar']}
      {overlays['transitar']}
      {overlays['cortar']}
    </div>
    <div id="{sid}-txt">
{chr(10).join(txts)}
    </div>"""
    css = (f"#{sid}-txt{{position:absolute;{box(F['text'])}}}\n"
           ".txt-item{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:flex-end;gap:14px;}\n"
           ".hud{position:absolute;inset:0;z-index:8;}\n.hud-g{position:absolute;inset:0;}\n"
           ".hud-line{fill:none;stroke:var(--color-accent);stroke-width:6;vector-effect:non-scaling-stroke;stroke-linecap:square;}\n"
           ".hud-line.dash{stroke-width:5;stroke:var(--color-ink);stroke-dasharray:14 12;}\n"
           ".hud-line.cut{stroke:#fff;stroke-width:7;}\n"
           ".hud-dot{fill:var(--color-accent);opacity:0;}\n"
           ".hud-lab{position:absolute;font-size:30px;color:var(--color-ink);white-space:nowrap;}\n.hud-lab .w{background:rgba(70,14,24,0.86);padding:6px 12px;}")
    out[sid] = scene(sid, 7.2, F, body, script, css).replace(f"#{sid}-txt{{{box(F['text'])}}}\n", "", 1)

    # 4 CUERPO -----------------------------------------------------------
    sid = "cuerpo"
    body = f'    <div id="{sid}-telon" class="telon"></div>\n' + f"""    <div id="{sid}-panel" class="panel">
      {video(sid, "v1", "across.mp4", 0, 2.4, 32.0, P("cuerpo"))}
    </div>
    <div id="{sid}-txt" class="txt">
      <div id="{sid}-a" class="clip big" data-start="0" data-duration="2.4" data-track-index="1" style="font-size:{F['big']}px">{words("Poner")}<br>{words("el cuerpo")}</div>
    </div>"""
    script = settle(f"#{sid}-wrap-v1", 0) + grey_to_ink(f"#{sid}-a .w", 0.05)
    out[sid] = scene(sid, 2.4, F, body, script)

    # 5 CECILIA  (CRISTAL: tarjeta de vidrio · SPLIT: archivo | Cecilia) --
    sid = "cecilia"
    if fmt == "vertical":
        gbox = dict(left=110, top=440, w=800, h=470)
        A_HALF, C_HALF, A_GONE = "inset(0% 0% 50% 0%)", "inset(50% 0% 0% 0%)", "inset(0% 0% 100% 0%)"
        div_css = "left:0;right:0;top:50%;height:6px;margin-top:-3px;transform-origin:50% 50%"
        div_from, div_to, div_axis = "scaleX: 0", "scaleX: 1", "yPercent"
        div_move = f"y: {-F['panel']['h'] / 2}"
    else:
        gbox = dict(left=820, top=300, w=880, h=470)
        A_HALF, C_HALF, A_GONE = "inset(0% 50% 0% 0%)", "inset(0% 0% 0% 50%)", "inset(0% 100% 0% 0%)"
        div_css = "top:0;bottom:0;left:50%;width:6px;margin-left:-3px;transform-origin:50% 50%"
        div_from, div_to, div_axis = "scaleY: 0", "scaleY: 1", "xPercent"
        div_move = f"x: {-F['panel']['w'] / 2}"
    body = f'    <div id="{sid}-telon" class="telon"></div>\n' + f"""    <div id="{sid}-panel" class="panel">
      {video(sid, "v1", "cecilia-explica.mp4", 0, 3.0, 25.0, P("cec1"), 1)}{video(sid, "arch", "archivo-manuel.mp4", 3.0, 3.0, 0.2, P("archivo"), 3)}{video(sid, "v2", "cecilia-explica.mp4", 3.0, 3.0, 1.0, P("cec2"), 2)}
      <div id="{sid}-div" class="clip" data-start="3.0" data-duration="3.0" data-track-index="3" style="position:absolute;inset:0;z-index:7">
        <div id="{sid}-divl" style="position:absolute;{div_css};background:var(--color-accent)"></div>
      </div>
    </div>
    <div id="{sid}-glass" class="clip" data-start="0.1" data-duration="2.9" data-track-index="2" style="position:absolute;{box(gbox)};z-index:9">
      <div id="{sid}-gcard" class="glass">
        <div id="{sid}-sheen" class="sheen"></div>
        <div class="big" id="{sid}-name" style="font-size:{F['name']}px">{letters("Cecilia")}<br>{letters("Guterman")}</div>
        <div class="line" id="{sid}-role" style="font-size:{F['line']}px">{words("Discípula directa de Manuel")}</div>
        <div class="line" id="{sid}-cat" style="font-size:{F['sub']}px;opacity:0.85">{words("Cátedra Guterman · Jazz I y II, UNA")}</div>
      </div>
    </div>
    <div id="{sid}-txt2" class="txt">
      <div id="{sid}-b" class="clip big" data-start="3.05" data-duration="2.95" data-track-index="1" style="font-size:{int(F['big'] * 0.6) if fmt == 'vertical' else F['big']}px"><span id="{sid}-b1">{words("Ella lo aprendió")}<br>{words("de él,")}</span><br><span id="{sid}-b2"><span class="w acc">hoy</span> {words("lo transmite.")}</span></div>
    </div>"""
    css = (f"#{sid}-txt2{{{box(F['text'])}}}\n"
           ".glass{position:absolute;inset:0;overflow:hidden;border-radius:30px;padding:40px 44px;display:flex;flex-direction:column;justify-content:center;gap:12px;"
           "opacity:0;background:linear-gradient(135deg,rgba(110,26,40,0.62),rgba(50,10,18,0.5));"
           "backdrop-filter:blur(22px) saturate(1.25);-webkit-backdrop-filter:blur(22px) saturate(1.25);"
           "border:1.5px solid rgba(242,232,216,0.38);box-shadow:inset 0 1.5px 0 rgba(255,255,255,0.35),0 30px 70px rgba(0,0,0,0.45);}\n"
           ".sheen{position:absolute;top:-20%;bottom:-20%;width:28%;left:0;background:linear-gradient(100deg,transparent,rgba(255,255,255,0.22),transparent);pointer-events:none;}")
    script = (f'    tl.fromTo("#{sid}-gcard", {{ opacity: 0, scale: 0.94, y: 40 }}, {{ opacity: 1, scale: 1, y: 0, duration: 0.6, ease: "expo.out" }}, 0.1);\n'
              f'    tl.fromTo("#{sid}-sheen", {{ xPercent: -120 }}, {{ xPercent: 420, duration: 0.9, ease: "power2.inOut" }}, 0.45);\n'
              + letters_in(f"#{sid}-name .l", 0.3) + words_in(f"#{sid}-role .w", 0.7) + words_in(f"#{sid}-cat .w", 0.82, 0.04)
              + f'    tl.to("#{sid}-gcard", {{ opacity: 0, scale: 0.97, filter: "blur(6px)", duration: 0.15, ease: "power3.in" }}, 2.82);\n'
              # split: las dos mitades se abren desde la línea dorada
              + f'    tl.fromTo("#{sid}-divl", {{ {div_from} }}, {{ {div_to}, duration: 0.35, ease: "expo.out" }}, 3.0);\n'
              + f'    tl.fromTo("#{sid}-wrap-arch", {{ clipPath: "{A_GONE}" }}, {{ clipPath: "{A_HALF}", duration: 0.45, ease: "expo.out" }}, 3.05);\n'
              + f'    tl.fromTo("#{sid}-wrap-v2", {{ clipPath: "{C_HALF}" }}, {{ clipPath: "{C_HALF}", duration: 0.01 }}, 3.0);\n'
              + words_in(f"#{sid}-b1 .w", 3.1, 0.1)
              # "hoy lo transmite": la línea barre y Cecilia ocupa todo
              + f'    tl.to("#{sid}-divl", {{ {div_move}, duration: 0.7, ease: "power2.inOut" }}, 4.3);\n'
              + f'    tl.to("#{sid}-wrap-arch", {{ clipPath: "{A_GONE}", duration: 0.7, ease: "power2.inOut" }}, 4.3);\n'
              + f'    tl.to("#{sid}-wrap-v2", {{ clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: "power2.inOut" }}, 4.3);\n'
              + f'    tl.to("#{sid}-divl", {{ opacity: 0, duration: 0.15 }}, 4.95);\n'
              + words_in(f"#{sid}-b2 .w", 4.3, 0.12))
    out[sid] = scene(sid, 6.0, F, body, script, css).replace(f"#{sid}-txt{{{box(F['text'])}}}\n", "", 1)

    # 6 REPERTORIO  (COLLAGE: fotos de las secuencias pegadas con cinta) --
    sid = "repertorio"
    cards = [("p1", 3, 5, -6), ("p2", 50, 2, 5), ("p3", 7, 36, 4), ("p4", 52, 33, -5), ("p5", 2, 64, -3), ("p6", 49, 63, 6)]
    photos = "".join(
        f'<div id="{sid}-{c}" class="photo" style="left:{x}%;top:{y}%;--r:{r}deg"><img src="assets/stills/{c}.jpg" alt=""><i class="tape"></i></div>'
        for (c, x, y, r) in cards)
    body = f'    <div id="{sid}-telon" class="telon"></div>\n' + f"""    <div id="{sid}-panel" class="panel">
      {video(sid, "v1", "across-2.mp4", 0, 4.4, 4.0, P("rep"))}
      <div id="{sid}-col" class="clip" data-start="0" data-duration="2.6" data-track-index="2" style="position:absolute;inset:0;z-index:6" data-layout-allow-overflow data-layout-allow-overlap>
        <div id="{sid}-shade" class="telon"></div>
        {photos}
      </div>
    </div>
    <div id="{sid}-txt" class="txt">
      <div id="{sid}-a" class="clip big" data-start="0.1" data-duration="2.15" data-track-index="1" style="font-size:{int(F['name'] * 0.85)}px">{words("Secuencias")}<br>{words("originales")}<br>{words("de la UNA")}</div>
    </div>
    <div id="{sid}-txt2" class="txt">
      <div id="{sid}-b" class="clip big" data-start="2.3" data-duration="2.1" data-track-index="1" style="font-size:{F['big']}px">{words("Un repertorio")}<br><span class="w acc">puro</span></div>
    </div>"""
    css = (f"#{sid}-txt2{{{box(F['text'])}}}\n"
           ".photo{position:absolute;width:46%;aspect-ratio:16/9;background:#F2E8D8;padding:12px;box-shadow:0 22px 44px rgba(0,0,0,0.5);transform:rotate(var(--r));}\n"
           ".photo img{display:block;width:100%;height:100%;object-fit:cover;}\n"
           ".tape{position:absolute;left:50%;top:-16px;width:34%;height:34px;margin-left:-17%;background:rgba(255,236,168,0.82);border:1px solid rgba(110,91,55,0.2);transform:rotate(-3deg);}")
    ids = ", ".join(f'"#{sid}-{c}"' for c, *_ in cards)
    script = (f'    tl.fromTo("#{sid}-shade", {{ opacity: 0 }}, {{ opacity: 0.82, duration: 0.3, ease: "power2.out" }}, 0.05);\n'
              + "".join(
                  f'    tl.fromTo("#{sid}-{c}", {{ opacity: 0, scale: 1.3, rotation: {r + (8 if r < 0 else -8)} }}, {{ opacity: 1, scale: 1, rotation: {r}, duration: 0.38, ease: "expo.out" }}, {round(0.12 + i * 0.17, 2)});\n'
                  for i, (c, x, y, r) in enumerate(cards))
              + "".join(
                  f'    tl.to("#{sid}-{c}", {{ x: {(-1 if x < 30 else 1) * 700}, y: {-120 + i * 40}, rotation: {r * 4}, duration: 0.35, ease: "power3.in" }}, {round(2.1 + i * 0.03, 2)});\n'
                  for i, (c, x, y, r) in enumerate(cards))
              + f'    tl.to("#{sid}-shade", {{ opacity: 0, duration: 0.3, ease: "power2.in" }}, 2.15);\n'
              + words_in(f"#{sid}-a .w", 0.1, 0.09) + words_out(f"#{sid}-a .w", 2.05)
              + words_in(f"#{sid}-b .w", 2.3, 0.12))
    out[sid] = scene(sid, 4.4, F, body, script, css)

    # 7 CITA -------------------------------------------------------------
    sid = "cita"
    qsize = F["quote"]
    if fmt == "vertical":
        qbox = dict(left=120, top=380, w=780, h=860)
    else:
        qbox = dict(left=240, top=160, w=1440, h=760)
    body = f'    <div id="{sid}-telon" class="telon"></div>\n' + f"""    <div id="{sid}-panel" class="panel">
      {video(sid, "v1", "across-2.mp4", 0, 0.6, 8.4, P("rep"))}
      <div id="{sid}-flood" class="telon" style="z-index:5"></div>
    </div>
    <div id="{sid}-q" style="position:absolute;z-index:10;{box(qbox)};display:flex;flex-direction:column;justify-content:center;gap:36px">
      <div id="{sid}-a" class="clip quote" data-start="0.55" data-duration="3.45" data-track-index="1" style="font-size:{qsize}px">{words("«Enseñarás a volar,")}<br>{words("pero no volarán")}<br>{words("tu vuelo»")}</div>
      <div id="{sid}-b" class="clip line" data-start="1.6" data-duration="2.4" data-track-index="2" style="font-size:{F['sub']}px;opacity:0.8">{words("Manuel Vallejos (1950–2021), en su cuaderno")}</div>
    </div>"""
    css = ""
    script = (f'    tl.fromTo("#{sid}-flood", {{ clipPath: "inset(100% 0% 0% 0%)" }}, {{ clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, ease: "power2.inOut" }}, 0.1);\n'
              + words_in(f"#{sid}-a .w", 0.6, 0.11) + words_in(f"#{sid}-b .w", 1.65, 0.05))
    out[sid] = scene(sid, 4.0, F, body, script, css)

    # 8 CIERRE -----------------------------------------------------------
    sid = "cierre"
    EP, ET = F["end_panel"], F["end_text"]
    variables = [
        {"id": "fecha", "type": "string", "label": "Fecha", "default": "Febrero 2027"},
        {"id": "info", "type": "string", "label": "Aviso", "default": "Próximamente más info"},
        {"id": "cta", "type": "string", "label": "Llamada a la acción", "default": "Sumate a la lista de difusión"},
    ]
    gap = 22 if fmt == "vertical" else 16
    body = f'    <div id="{sid}-telon" class="telon"></div>\n' + f"""    <div id="{sid}-panel" class="panel" style="{box(EP)}">
      {video(sid, "v1", "diagonal.mp4", 0, 6.5, 14.2, P("fin"))}
    </div>
    <div id="{sid}-txt" style="position:absolute;{box(ET)};display:flex;flex-direction:column;justify-content:center;gap:{gap}px">
      <div id="{sid}-kicker" class="clip line" data-start="0.1" data-duration="6.4" data-track-index="1" style="font-size:{F['line']}px">{words("Workshop de danza jazz")}</div>
      <div id="{sid}-title" class="clip big" data-start="0.2" data-duration="6.3" data-track-index="2" style="font-size:{F['name'] + 10}px"><span class="w">Estilo</span><br><span class="w">Vallejos</span></div>
      <div id="{sid}-fecha" class="clip big" data-start="0.9" data-duration="5.6" data-track-index="3" style="font-size:{int(F['name'] * 0.62)}px;margin-top:6px"><span class="w" data-var-text="fecha">Febrero 2027</span></div>
      <div id="{sid}-info" class="clip line" data-start="1.3" data-duration="5.2" data-track-index="4" style="font-size:{F['line']}px;opacity:0.85"><span class="w" data-var-text="info">Próximamente más info</span></div>
      <div id="{sid}-cta" class="clip big acc" data-start="2.6" data-duration="3.9" data-track-index="6" style="font-size:{int(F['big'] * 0.62)}px;margin-top:10px"><span class="cta-in" style="display:block" data-var-text="cta">Sumate a la lista de difusión</span></div>
    </div>"""
    css = f"#{sid}-panel{{{box(EP)}}}"
    p0 = F["panel"]
    script = (
        words_in(f"#{sid}-kicker .w", 0.1)
        + f'    tl.fromTo("#{sid}-title .w", {{ clipPath: "inset(0% 100% 0% 0%)" }}, {{ clipPath: "inset(0% 0% 0% 0%)", duration: 0.5, ease: "expo.out", stagger: 0.12 }}, 0.2);\n'
        + f'    tl.fromTo("#{sid}-fecha .w", {{ clipPath: "inset(0% 100% 0% 0%)" }}, {{ clipPath: "inset(0% 0% 0% 0%)", duration: 0.5, ease: "expo.out" }}, 0.9);\n' + words_in(f"#{sid}-info .w", 1.3)
        + f'    tl.fromTo("#{sid}-cta .cta-in", {{ clipPath: "inset(0% 100% 0% 0%)" }}, {{ clipPath: "inset(0% 0% 0% 0%)", duration: 0.6, ease: "expo.out" }}, 2.6);\n'
    )
    out[sid] = scene(sid, 6.5, F, body, script, css, variables).replace(f"#{sid}-panel{{{box(F['panel'])}}}\n", "", 1).replace(f"#{sid}-txt{{{box(F['text'])}}}\n", "", 1)

    # INDEX --------------------------------------------------------------
    hosts = []
    for (sid, st, du) in SCENES:
        hosts.append(
            f'      <div id="{sid}" data-composition-id="{sid}" data-composition-src="compositions/{sid}.html" '
            f'data-start="{st}" data-duration="{du}" data-track-index="0" data-track-kind="graphics" '
            f'data-width="{F["W"]}" data-height="{F["H"]}"></div>'
        )
    rootvars = [
        {"id": "color-ground", "type": "color", "label": "Fondo", "default": "#15100B"},
        {"id": "color-ink", "type": "color", "label": "Texto", "default": "#F2E8D8"},
        {"id": "color-accent", "type": "color", "label": "Acento", "default": "#D9A441"},
        {"id": "color-bordo", "type": "color", "label": "Telón", "default": "#5E1621"},
    ]
    index = f"""<!doctype html>
<html lang="es" data-composition-variables='{json.dumps(rootvars, ensure_ascii=False)}'>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={F['W']}, height={F['H']}" />
    <script src="assets/vendor/gsap.min.js"></script>
    <style>
      :root {{
        --color-ground: #15100B;
        --color-ink: #F2E8D8;
        --color-accent: #D9A441;
        --color-bordo: #5E1621;
      }}
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ margin: 0; width: {F['W']}px; height: {F['H']}px; overflow: hidden; background: var(--color-ground); }}
      #root {{ position: relative; width: 100%; height: 100%; }}
      #ground {{ position: absolute; inset: 0; background: var(--color-ground); }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL}" data-width="{F['W']}" data-height="{F['H']}">
      <div id="ground"></div>
{chr(10).join(hosts)}
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
"""
    d = os.path.join(ROOT, fmt)
    with open(os.path.join(d, "index.html"), "w") as f:
        f.write(index)
    for sid, html in out.items():
        with open(os.path.join(d, "compositions", f"{sid}.html"), "w") as f:
            f.write(html)


for fmt in FORMATS:
    build(fmt)
print("ok")
