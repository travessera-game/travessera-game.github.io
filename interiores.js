// Lo que se ve tras los cristales, sin geometría: cada píxel sigue el rayo de la vista por una habitación calculada.
// oficio: 0 general, 1 bar, 2 ropa, 3 alimentación, 4 farmacia, 5 peluquería, 6 despacho, 7 pan, 8 papel y juegos, 9 taller, 10 joyas y zapatos, 11 vacío
export const INTERIOR = /* glsl */`
  uniform float uNoche;
  float azarI(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float cajaI(vec2 p, vec2 c, vec2 m) { vec2 d = abs(p - c) - m; return step(max(d.x, d.y), 0.); }
  float discoI(vec2 p, vec2 c, float r) { return step(length(p - c), r); }
  // Colores de envases, telas y lomos corrientes
  vec3 vivo(float a, float s) {
    a = fract(a) * 9.; vec3 c = a < 1. ? vec3(.80, .78, .72) : a < 2. ? vec3(.62, .09, .06) : a < 3. ? vec3(.80, .52, .10) : a < 4. ? vec3(.08, .17, .36) : a < 5. ? vec3(.13, .30, .14) : a < 6. ? vec3(.30, .17, .09) : a < 7. ? vec3(.10, .10, .11) : a < 8. ? vec3(.52, .60, .62) : vec3(.68, .56, .42);
    return mix(vec3(dot(c, vec3(.33))) * vec3(1.05, 1., .92), c, min(1., s * 1.35));
  }
  // Estantes con género: tam = ancho y alto de cada hueco; lleno = cuánto ocupa
  vec3 estante(vec2 u, vec2 tam, float az, vec3 fondo, vec3 tabla, float s, float lleno) {
    vec2 e = u / tam + 40., k = floor(e), f = fract(e); float a = azarI(k + az * 50.), al = lleno * (.7 + .3 * azarI(k + 9.)); vec3 c = vivo(azarI(k + 4.7), s) * (.35 + .65 * azarI(k + 1.3));
    c = mix(fondo, c * (.75 + .35 * step(.45, f.y / al) * step(f.y / al, .7)), step(.06, f.x) * step(f.x, .94) * step(f.y, al) * step(.08, a)); return mix(c, tabla, step(.93, f.y));
  }
  float persona(vec2 p, float x, float al) { return max(discoI(p, vec2(x, al - .12), .1), max(cajaI(p, vec2(x, al * .67), vec2(.2, al * .17)), cajaI(p, vec2(x, al * .25), vec2(.14, al * .26)))); }
  // a = 1 es tela que recibe sol; 0, luz propia
  vec4 interior(bool tienda, float oficio, float az, vec3 p, vec3 d) {
    float az2 = fract(az * 17.3), az3 = fract(az * 91.7), az4 = fract(az * 213.1); int o = int(oficio + .5);
    if (!tienda && az < .38) { float pliegue = .5 + .5 * sin(p.x * 55. + sin(p.x * 13. + az * 20.) * 2.); vec3 tela = az2 < .6 ? vec3(.62, .60, .55) : mix(vec3(.62, .60, .55), vivo(az3, .5), .35); return vec4(tela * mix(.48, 1., pliegue) * mix(.75, 1., az4), 1.); }
    vec3 L = tienda ? vec3(1.16, 2.64, o == 10 ? 2.2 : 3. + 2. * az4) : vec3(1.7, 2.7, 3.2); d.z = max(d.z, .02);
    float tx = ((d.x > 0. ? L.x : -L.x) - p.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), ty = ((d.y > 0. ? L.y : 0.) - p.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), tz = (L.z - p.z) / d.z, t = min(tx, min(ty, tz));
    vec3 q = p + d * t, c; float hondo = clamp(q.z / L.z, 0., 1.); bool fin = tz <= tx, alto = ty <= tx && ty <= tz; vec2 u = fin ? q.xy : q.zy;
    if (!tienda) { // habitación de vivienda: cuadro, mueble y lámpara
      vec3 pa = mix(vec3(.34, .30, .24), vec3(.30, .32, .33), az2); c = alto ? d.y > 0. ? pa * 1.1 : mix(vec3(.16, .09, .05), vec3(.30, .28, .26), step(.5, az3)) : pa;
      if (!alto) { c = mix(c, vivo(az4, .4) * .3, cajaI(u, vec2(az2 - .3, 1.6), vec2(.38, .28))); c = mix(c, vec3(.10, .06, .035), cajaI(u, vec2(.7 - az3, .45), vec2(.6, .45))); }
      if (az4 > .72) c *= 2.6; return vec4(c * mix(.20, .06, hondo) * mix(1., .12, uNoche) + c * vec3(1.5, 1.05, .6) * step(.52, az4) * uNoche * mix(.85, .5, hondo), 0.); // de noche, la mitad de las casas con luz
    }
    // --- acabados de cada oficio: pared, suelo, luz
    vec3 pa = o == 1 ? mix(vec3(.42, .20, .10), vec3(.13, .24, .20), step(.45, az2)) : o == 2 ? mix(vec3(.70, .66, .60), vec3(.60, .42, .38), step(.7, az2)) : o == 5 ? mix(vec3(.70, .66, .66), vec3(.20, .20, .22), step(.6, az2)) : o == 7 ? vec3(.62, .46, .28) : o == 9 ? vec3(.36, .37, .36) : o == 11 ? vec3(.46, .44, .40) : o == 10 ? mix(vec3(.14, .13, .16), vec3(.58, .54, .48), step(.5, az2)) : o == 0 ? mix(vec3(.60, .52, .42), vivo(az3, .35) * .7, step(.6, az2)) : vec3(.72, .73, .72);
    vec3 pi = o == 1 || o == 7 || o == 8 ? vec3(.24, .13, .07) : o == 9 || o == 11 ? vec3(.24, .235, .225) : az3 > .5 ? vec3(.44, .43, .41) : vec3(.30, .20, .12); float brillo = o == 11 ? .30 : o == 1 ? .62 : o == 9 ? .60 : 1.;
    if (alto) {
      if (d.y > 0.) { c = pa * .8; float foco = o == 1 ? 0. : o == 3 || o == 4 || o == 6 || o == 9 ? step(abs(fract(q.z * .7) - .5), .1) * step(abs(q.x), .75) : discoI(fract(q.xz * 1.3) - .5, vec2(0.), .11); if (o != 11) c += vec3(1.6, 1.5, 1.3) * foco; }
      else { vec2 b = o == 1 && az3 > .5 ? q.xz * 5. : q.xz * vec2(1.6, 1.6); c = o == 1 && az3 > .5 ? mix(vec3(.12), vec3(.62, .60, .55), mod(floor(b.x) + floor(b.y), 2.)) : pi * (.85 + .25 * azarI(floor(o == 1 || o == 7 || o == 8 ? q.xz * vec2(9., .9) : b))); }
    } else {
      c = pa * (.94 + .06 * step(.5, fract(u.y * 5. + u.x * 2.)));
      if (o == 1) { // botellas, pizarra o azulejo
        if (fin) { c = mix(c, estante(u - vec2(0., 1.25), vec2(.085, .36), az, vec3(.10, .06, .04), vec3(.20, .11, .06), .8, .8), cajaI(u, vec2(0., 1.78), vec2(.95, .5))); c = mix(c, vec3(.05, .055, .05), cajaI(u, vec2(-.6 + az4, 2.42), vec2(.4, .16))); }
        else { c = mix(c, vec3(.66, .66, .62) * (.8 + .2 * step(.08, fract(u.x * 7.)) * step(.08, fract(u.y * 7.))), step(u.y, 1.2)); c = mix(c, vivo(azarI(vec2(floor(u.x), az)), .5) * .4, cajaI(vec2(fract(u.x) - .5, u.y), vec2(0., 1.75), vec2(.28, .22))); }
      } else if (o == 2) { // barras con ropa colgada
        float n = u.x * 14. + az * 30., k = floor(n), f = fract(n) - .5, largo = .55 + .25 * azarI(vec2(k, 3.)), fila = u.y > 1.25 ? 2.05 : 1.02; vec3 tela = vivo(azarI(vec2(floor(k / 4.), az)), .55) * (.25 + .7 * azarI(vec2(k, az2)));
        c = mix(c, tela * (.7 + .5 * abs(f)), step(u.y, fila - .06) * step(fila - largo, u.y) * step(abs(f), .42) * step(.12, azarI(vec2(k, 7.)))); c = mix(c, vec3(.55), step(abs(u.y - fila), .015)); if (fin) c = mix(c, vec3(.30, .34, .36), cajaI(u, vec2(.6, 1.1), vec2(.32, .95)));
      } else if (o == 3) c = estante(u, vec2(.13 + .08 * az2, .40), az, vec3(.30), vec3(.62), .75, .82);
      else if (o == 4) { c = mix(c, estante(u - vec2(0., .2), vec2(.10, .27), az, vec3(.66), vec3(.80), .32, .78), step(u.y, 2.1)); if (fin) c = mix(c, vec3(.05, .75, .28) * 1.4, max(cajaI(u, vec2(0., 2.35), vec2(.20, .065)), cajaI(u, vec2(0., 2.35), vec2(.065, .20)))); }
      else if (o == 5) { vec2 e = vec2(fract(u.x * .9 + .1) - .5, u.y); float marco = cajaI(e, vec2(0., 1.5), vec2(.30, .55)), luna = cajaI(e, vec2(0., 1.5), vec2(.27, .52)); c = mix(c, vec3(1.3, 1.2, 1.), marco); c = mix(c, mix(pa * .7, vec3(.52, .56, .58), .5 + .5 * sin((e.x + e.y) * 6.)), luna); c = mix(c, vec3(.16, .11, .08), cajaI(e, vec2(0., .82), vec2(.40, .05))); }
      else if (o == 6) { c = mix(c, mix(vivo(az3, .5) * .5, vec3(.75), step(.5, fract(u.y * 9.)) * .5), cajaI(vec2(fract(u.x * .8) - .5, u.y), vec2(0., 1.6), vec2(.26, .34))); if (!fin) c = mix(c, estante(u, vec2(.07, .38), az, vec3(.55), vec3(.6), .3, .85), step(u.y, 1.15)); }
      else if (o == 7) { vec2 e = u / vec2(.24, .42) + 20., f = fract(e) - vec2(.5, .3); float r = azarI(floor(e) + az), pan = step(length(f * vec2(1., 1.7 + r)), .40); c = mix(vec3(.26, .15, .08), mix(vec3(.62, .34, .12), vec3(.80, .56, .28), r) * (.7 + .6 * f.y + .3 * step(.5, fract(f.x * 5.))), pan * step(u.y, 2.2) * step(.1, r)); c = mix(c, vec3(.36, .22, .12), step(.93, fract(e.y))); }
      else if (o == 8) c = az2 > .4 ? estante(u, vec2(.045, .34), az, vec3(.10, .07, .05), vec3(.32, .20, .12), .6, .84) : estante(u, vec2(.24, .36), az, vec3(.45), vec3(.7), .85, .78);
      else if (o == 9) { c = mix(c, estante(u, vec2(.30, .55), az, vec3(.16), vec3(.35, .12, .06), .45, .7), step(u.y, 1.7) * step(.35, az2)); vec2 e = fract(u * vec2(4., 3.)) - .5; c = mix(c, vec3(.08), step(1.75, u.y) * step(abs(e.x + e.y * .3 * (azarI(floor(u * vec2(4., 3.))) - .5)), .06) * step(abs(e.y), .36)); }
      else if (o == 10) { vec2 e = u / vec2(.42, .40) + 9., f = fract(e) - .5; float r = azarI(floor(e) + az); c = mix(pa * .6, vec3(1.1, 1., .82) * (1. - .8 * length(f)), step(max(abs(f.x), abs(f.y)), .42)); c = mix(c, vivo(r, .4) * .5, step(length((f + vec2(0., .2)) * vec2(1., 1.8)), .24)); }
      else if (o == 11) { c *= .8 + .25 * azarI(floor(u * 2.)); c = mix(c, vec3(.22), step(abs(u.x - .2 - az), .012)); }
      else c = az2 < .5 ? estante(u, vec2(.32, .48), az, pa * .6, pa * .8, .5, .7) : mix(c, vivo(az3 + floor(u.x * 1.2) * .17, .5) * .6, cajaI(vec2(fract(u.x * 1.2) - .5, u.y), vec2(0., 1.55), vec2(.32, .42)));
    }
    // --- planos sueltos: mostrador al fondo, muebles a media sala y escaparate
    float zm = L.z * .62; vec3 m = p + d * ((zm - p.z) / d.z);
    if (m.z < q.z && abs(m.x) < 1.15 && m.y > 0. && m.y < 2.6) {
      float barra = (o == 1 || o == 4 || o == 7 || o == 3 || o == 10 || o == 0 && az3 > .4) ? cajaI(m.xy, vec2(az2 > .5 ? .3 : -.3, .53), vec2(.8, .53)) : 0.;
      if (o != 11 && o != 9 && az4 > .3) c = mix(c, mix(vivo(az2, .35) * .28, vec3(.40, .26, .18), step(1.42, m.y)), persona(m.xy, az2 > .5 ? .4 : -.4, 1.68)); // quien atiende
      if (barra > 0.) c = o == 7 || o == 3 && az3 > .5 ? mix(vec3(.75, .72, .66), vivo(azarI(vec2(floor(m.x * 9.), floor(m.y * 7.))), .5) * .7, step(.5, m.y) * step(m.y, .95)) : (o == 4 ? vec3(.78) : mix(vec3(.24, .14, .08), vec3(.16, .17, .18), step(.5, az4))) * (m.y > 1.01 ? 1.6 : .8 + .2 * step(.1, fract(m.x * 3.)));
      if (o == 6) { c = mix(c, vec3(.50, .40, .28), cajaI(m.xy, vec2(0., .72), vec2(.75, .03))); c = mix(c, vec3(.03, .035, .04), cajaI(m.xy, vec2(.25, 1.0), vec2(.24, .15))); c = mix(c, vec3(.06), max(cajaI(m.xy, vec2(-.68, .35), vec2(.03, .35)), cajaI(m.xy, vec2(.68, .35), vec2(.03, .35)))); }
      if (o == 5) { vec2 e = vec2(abs(m.x) - .5, m.y); c = mix(c, vec3(.05, .05, .055), max(cajaI(e, vec2(0., .58), vec2(.24, .09)), max(cajaI(e, vec2(0., .95), vec2(.20, .28)), cajaI(e, vec2(0., .25), vec2(.04, .25))))); }
    }
    vec3 n = p + d * ((.75 + .3 * az3 - p.z) / d.z);
    if (n.z < q.z && abs(n.x) < 1.12 && n.y > 0. && n.y < 2.6) {
      if (o == 1) { vec2 e = vec2(abs(n.x) - .55, n.y); c = mix(c, vec3(.34, .20, .11), max(cajaI(e, vec2(0., .74), vec2(.32, .02)), cajaI(e, vec2(0., .37), vec2(.03, .37)))); c = mix(c, vec3(.10, .07, .05), max(cajaI(e, vec2(-.38, .45), vec2(.04, .45)), cajaI(e, vec2(.38, .45), vec2(.04, .45)))); c = mix(c, vec3(2.4, 1.7, .8), discoI(e, vec2(0., 1.95), .085)); c = mix(c, vec3(.05), cajaI(e, vec2(0., 2.35), vec2(.006, .32))); }
      if (o == 1) { // clientes sentados en las mesas de la ventana y un camarero de pie con delantal
        for (int i = 0; i < 4; i++) { float k = float(i), z = azarI(vec2(k, az * 77.)); if (z < .28) continue; float x = (i < 2 ? -.55 : .55) + (mod(k, 2.) < .5 ? -.34 : .34); vec2 e = n.xy - vec2(x, 0.); vec3 piel = mix(vec3(.34, .20, .13), vec3(.62, .42, .31), azarI(vec2(z, 3.))), ropa = vivo(z * 7., .5) * .4;
          c = mix(c, ropa, max(cajaI(e, vec2(0., .86), vec2(.15, .27)), cajaI(e, vec2(x > 0. == mod(k, 2.) < .5 ? .1 : -.1, .52), vec2(.2, .08)))); c = mix(c, piel, discoI(e * vec2(1.15, 1.), vec2(0., 1.27), .115)); c = mix(c, vec3(.05, .035, .025) + .12 * step(.7, z), discoI(e * vec2(1.1, 1.), vec2(0., 1.33), .11) * step(1.3, e.y)); }
        vec2 e = n.xy - vec2(az2 * .16 - .08, 0.); c = mix(c, vec3(.05), max(cajaI(e, vec2(0., 1.12), vec2(.19, .33)), cajaI(e, vec2(0., .4), vec2(.13, .4)))); c = mix(c, vec3(.55), cajaI(e, vec2(0., .82), vec2(.15, .26))); c = mix(c, vec3(.55, .37, .27), discoI(e * vec2(1.15, 1.), vec2(0., 1.6), .115)); c = mix(c, vec3(.06, .04, .03), discoI(e * vec2(1.1, 1.), vec2(0., 1.66), .11) * step(1.63, e.y));
      }
      if (o == 2) for (int i = 0; i < 2; i++) { float x = float(i) * .85 - .5 + .12 * az2; vec2 e = n.xy - vec2(x, .12); float w = .085 + .075 * smoothstep(.75, 1.35, e.y) - .035 * smoothstep(.0, .1, .1 - abs(e.y - .98)); vec3 ves = vivo(az3 + float(i) * .37, .55) * (.35 + .4 * az4); c = mix(c, mix(vec3(.62, .55, .48), ves, step(e.y, 1.32) * step(.42, e.y)), max(step(abs(e.x), w + .05 * step(e.y, .85) * step(.42, e.y)) * step(e.y, 1.38) * step(0., e.y), step(length((e - vec2(0., 1.54)) * vec2(1.25, 1.)), .11))); }
      if (o == 3 && az2 > .5 || o == 7) c = mix(c, mix(vec3(.30, .18, .10), vivo(azarI(vec2(floor(n.x * 6.), az)), .75) * .75, step(.42, n.y) * step(length(vec2(fract(n.x * 12.) - .5, (n.y - .5) * 6.)), .5)), step(n.y, .62) * step(abs(n.x), .95));
      if (o == 0 || o == 8) { float k = floor(n.x * 2.2 + az * 9.); if (azarI(vec2(k, 3.) + az) > .4 && n.y < .55 + .45 * azarI(vec2(k, az))) c = vivo(azarI(vec2(k, az4)), .45) * (.4 + .35 * n.y); }
      if (o == 10) c = mix(c, mix(pa * .5, vec3(1.2, 1.1, .9), step(.86, n.y)), step(n.y, .9) * step(abs(n.x), .9));
      if (o == 9 && az3 > .5) c = mix(c, vivo(az2, .6) * .4, cajaI(n.xy, vec2(.2, .45), vec2(.55, .45)));
    }
    return vec4(max(c, 0.) * brillo * mix(.60, .30, hondo) * (o == 11 ? 1. - .9 * uNoche : 1. + .35 * uNoche), 0.);
  }`
