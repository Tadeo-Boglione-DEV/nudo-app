// Nudos que van pasando, secciones que se apilan al bajar, y botones con la última versión (latest.json).
const $ = s => document.querySelector(s)
const calma = matchMedia('(prefers-reduced-motion: reduce)').matches

// ── hero: un Nudo distinto cada pocos segundos ──
const pases = [...document.querySelectorAll('.pase')], txt = $('#pase-txt'), puntos = $('#puntos')
let i = 0, reloj
const mostrar = k => {
  i = (k + pases.length) % pases.length
  pases.forEach((p, j) => p.classList.toggle('on', j === i))
  txt.textContent = pases[i].dataset.label
  puntos.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-selected', j === i))
}
pases.forEach((p, j) => {
  const b = document.createElement('button')
  b.setAttribute('role', 'tab'); b.setAttribute('aria-label', p.dataset.label)
  b.addEventListener('click', () => { mostrar(j); clearInterval(reloj); if (!calma) reloj = setInterval(() => mostrar(i + 1), 3200) })
  puntos.append(b)
})
if (pases.length) { mostrar(0); if (!calma) reloj = setInterval(() => mostrar(i + 1), 3200) }

// ── pila: cada panel queda quieto (aunque sea más alto que la pantalla) y el siguiente lo pisa ──
const panels = [...document.querySelectorAll('.panel')]
const fijar = () => panels.forEach(p => p.style.setProperty('--t', Math.min(0, innerHeight - p.offsetHeight) + 'px'))
let pend = false
const pisar = () => {
  pend = false
  panels.forEach((p, k) => {
    const next = panels[k + 1]
    if (!next) return
    const d = next.getBoundingClientRect().top                 // cuánto le falta al siguiente para tapar
    p.style.setProperty('--p', Math.max(0, Math.min(1, 1 - d / innerHeight)).toFixed(3))
  })
}
if (!calma) {
  fijar(); pisar()
  addEventListener('resize', () => { fijar(); pisar() })
  addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(pisar) } }, { passive: true })
  addEventListener('load', fijar)
}

// ── barra de arriba: se achica al bajar y marca en qué sección estás ──
const barra = $('.top'), links = [...document.querySelectorAll('.top nav a[data-sec]')]
const pilaEl = $('.pila')
/** Dónde empieza una sección en la página (las de la pila son "sticky": se cuenta su lugar sin pegarse). */
const lugar = el => {
  if (!el.classList.contains('panel')) return el.getBoundingClientRect().top + scrollY
  let y = pilaEl.getBoundingClientRect().top + scrollY
  for (const p of panels) { if (p === el) break; y += p.offsetHeight }
  return y
}
const marcar = () => {
  barra.classList.toggle('chica', scrollY > 40)
  let actual = ''
  for (const a of links) { const el = document.getElementById(a.dataset.sec); if (el && lugar(el) <= scrollY + innerHeight * .4) actual = a.dataset.sec }
  links.forEach(a => a.classList.toggle('activa', a.dataset.sec === actual))
}
addEventListener('scroll', marcar, { passive: true }); marcar()

// ── botones que llevan a una sección: se desliza hasta ahí (sin saltos) ──
let anim = 0
const deslizar = y => {
  cancelAnimationFrame(anim)
  const desde = scrollY, d = y - desde
  if (calma || Math.abs(d) < 4) { scrollTo(0, y); return }
  const dur = Math.min(1400, Math.max(600, Math.abs(d) * .35)), t0 = performance.now()
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
  const paso = ahora => { const t = Math.min(1, (ahora - t0) / dur); scrollTo(0, desde + d * ease(t)); if (t < 1) anim = requestAnimationFrame(paso) }
  anim = requestAnimationFrame(paso)
}
for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, () => cancelAnimationFrame(anim), { passive: true })
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="#"]')
  if (!a || a.getAttribute('href').length < 2) return
  const el = document.getElementById(a.getAttribute('href').slice(1))
  if (!el) return
  e.preventDefault()
  deslizar(Math.max(0, lugar(el) - (el.classList.contains('panel') || el === pilaEl ? 0 : 80)))
  history.replaceState(null, '', a.getAttribute('href'))
})

// ── descargas ──
const mb = n => (n / 1048576).toFixed(n > 1048576 * 10 ? 0 : 1).replace('.', ',') + ' MB'
const ua = navigator.userAgent, plat = navigator.userAgentData?.platform ?? navigator.platform ?? ''
const mine = /Android/i.test(ua) ? 'android' : /iPhone|iPad/i.test(ua) ? 'ios' : /Win/i.test(plat) ? 'windows' : /Mac/i.test(plat) ? 'mac-arm64' : /Linux/i.test(plat) ? 'linux' : ''
const NAME = { windows: 'Windows', android: 'Android', 'mac-arm64': 'Mac', linux: 'Linux' }

fetch('latest.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(l => {
  $('#bajar-estado').textContent = `Versión ${l.version}, del ${new Date(l.date + 'T12:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })}.`
  for (const li of document.querySelectorAll('#sistemas li')) {
    const f = l.files[li.dataset.k]
    if (!f) { li.classList.add('sin'); continue }
    const a = document.createElement('a')
    a.className = 'btn' + (li.dataset.k === mine ? ' primary' : '')
    a.href = f.url; a.textContent = 'Descargar · ' + mb(f.size)
    li.append(a)
    if (li.dataset.k === mine) li.classList.add('tuyo')
    const h = document.createElement('li')
    h.innerHTML = '<b></b><code></code>'; h.querySelector('b').textContent = f.name; h.querySelector('code').textContent = f.sha256
    $('#huellas').append(h)
  }
  const f = l.files[mine]
  if (f) { const b = $('#bajar-principal'); b.href = f.url; b.textContent = `Descargar para ${NAME[mine]}`; $('#version').textContent = `Versión ${l.version} · ${mb(f.size)} · también para los demás sistemas, más abajo.` }
  if (mine === 'ios') $('#version').textContent = 'En iPhone todavía no: Apple no deja instalarla fuera de su tienda. Está para Android, Windows, Mac y Linux.'
  fijar()
}).catch(() => { $('#bajar-estado').textContent = 'No pudimos ver la última versión. Probá recargar en un rato.' })
