// Aviso de cookies (LGPD) + Pixel da Meta. MR7 Agência Digital, 24/12/2026 (Sétima 2).
// By RicharGam | 3468
//
// Nada da Meta é carregado antes de a pessoa tocar em "Aceitar". "Recusar" também fica guardado, e o
// link "Preferências de cookies" no fim da página permite mudar de ideia a qualquer momento.
//
// Uso: <script src="/mr7-cookies.js" data-pixel="NÚMERO" defer></script>
//   data-neutro="https://dominio/medicao"  carrega o Pixel dentro de uma página neutra, sem endereço nem origem da
//                                página visitada (site de terapias: a Meta não recebe qual terapia a pessoa viu).
//   data-lead="#pronto"          conta "Lead" quando esse bloco de sucesso aparece (sem nenhum dado pessoal).
(function () {
  'use strict'
  var s = document.currentScript
  var pixel = s && s.dataset.pixel
  if (!/^\d{10,20}$/.test(pixel || '')) return
  var neutro = s.dataset.neutro ? new URL(s.dataset.neutro, location.href) : null
  var alvoLead = s.dataset.lead || ''
  var CHAVE = 'mr7-cookies'

  var TEXTOS = {
    pt: ['Aviso de cookies', 'Com a sua permissão, usamos cookies da Meta (Facebook e Instagram) para medir a audiência e os anúncios. Sem o seu aceite, nada é enviado. Você escolhe.', 'Recusar', 'Aceitar', 'Preferências de cookies'],
    en: ['Cookie notice', 'With your permission, we use Meta cookies (Facebook and Instagram) to measure our audience and ads. Nothing is sent unless you accept. It is your choice.', 'Decline', 'Accept', 'Cookie preferences'],
    es: ['Aviso de cookies', 'Con tu permiso, usamos cookies de Meta (Facebook e Instagram) para medir la audiencia y los anuncios. Sin tu aceptación, no se envía nada. Tú eliges.', 'Rechazar', 'Aceptar', 'Preferencias de cookies']
  }
  function textos() { return TEXTOS[(document.documentElement.lang || 'pt').slice(0, 2).toLowerCase()] || TEXTOS.pt }
  function ler() { try { return localStorage.getItem(CHAVE) || '' } catch (e) { return '' } }
  function guardar(v) { try { localStorage.setItem(CHAVE, v) } catch (e) { /* vale só nesta visita */ } }

  // ---------- Pixel ----------
  var ligado = false
  var quadro = null
  function ligar() {
    if (ligado) return
    ligado = true
    if (neutro) {
      quadro = document.createElement('iframe')
      quadro.src = neutro.href + '?p=' + pixel
      quadro.title = 'Medição'
      quadro.setAttribute('referrerpolicy', 'no-referrer')
      quadro.setAttribute('aria-hidden', 'true')
      quadro.tabIndex = -1
      quadro.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden'
      document.body.appendChild(quadro)
      return
    }
    var f = window.fbq
    if (!f) {
      f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments) }
      window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = []; f.disablePushState = true
      var t = document.createElement('script')
      t.async = true; t.src = 'https://connect.facebook.net/en_US/fbevents.js'
      document.head.appendChild(t)
    }
    f('set', 'autoConfig', false, pixel) // não lê botões nem campos de formulário da página
    f('init', pixel)
    f('track', 'PageView')
  }
  function evento(nome) {
    if (!ligado || ler() === 'recusado') return
    if (neutro) { if (quadro && quadro.contentWindow) quadro.contentWindow.postMessage({ mr7Evento: nome }, neutro.origin); return }
    window.fbq('track', nome)
  }

  // Toque para falar no WhatsApp, entrar no grupo ou agendar = "Contact". Só o nome do evento.
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]')
    if (a && /wa\.me\/|api\.whatsapp\.com|chat\.whatsapp\.com|\/agendar\//.test(a.href)) evento('Contact')
  }, true)
  if (alvoLead) {
    var bloco = document.querySelector(alvoLead), contado = false
    if (bloco) new MutationObserver(function () {
      if (contado || bloco.hidden || /Falta um passo/.test(bloco.textContent)) return
      contado = true; evento('Lead')
    }).observe(bloco, { attributes: true, attributeFilter: ['hidden'] })
  }

  // ---------- Aviso ----------
  var caixa = null
  function fechar() { if (caixa) { caixa.remove(); caixa = null } }
  function decidir(v) {
    var recarregar = v === 'recusado' && ligado // retirar o aceite: recarrega sem o Pixel
    guardar(v); fechar()
    if (v === 'aceito') ligar()
    if (recarregar) location.reload()
  }
  function botao(texto, valor, cheio) {
    var b = document.createElement('button')
    b.type = 'button'; b.textContent = texto
    b.style.cssText = 'font:600 15px/1.2 system-ui,sans-serif;min-height:44px;padding:10px 20px;border-radius:10px;cursor:pointer;border:1px solid #fff;margin:0;' +
      (cheio ? 'background:#fff;color:#14101c' : 'background:transparent;color:#fff')
    b.addEventListener('click', function () { decidir(valor) })
    return b
  }
  function abrir() {
    fechar()
    var t = textos()
    caixa = document.createElement('div')
    caixa.setAttribute('role', 'region'); caixa.setAttribute('aria-label', t[0])
    caixa.id = 'mr7-cookies'
    caixa.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:760px;margin:0 auto;padding:16px;border-radius:14px;box-sizing:border-box;' +
      'background:#14101c;color:#fff;border:1px solid rgba(255,255,255,.28);box-shadow:0 10px 40px rgba(0,0,0,.45);display:flex;flex-wrap:wrap;gap:12px;align-items:center'
    var p = document.createElement('p')
    p.textContent = t[1]
    p.style.cssText = 'flex:1 1 300px;margin:0;font:400 14px/1.45 system-ui,sans-serif;color:#fff'
    var g = document.createElement('div')
    g.style.cssText = 'display:flex;gap:8px'
    g.append(botao(t[2], 'recusado', false), botao(t[3], 'aceito', true))
    caixa.append(p, g)
    document.body.appendChild(caixa)
  }
  function iniciar() {
    var rodape = document.createElement('p')
    // No celular, sobra espaço para a barra fixa de agendar ou de convite não cobrir o link.
    rodape.style.cssText = 'margin:0;text-align:center;background:#14101c;padding:10px 16px ' + (innerWidth < 900 ? '110px' : '10px')
    var b = document.createElement('button')
    b.type = 'button'; b.id = 'mr7-cookies-preferencias'
    b.style.cssText = 'background:none;border:0;color:#fff;font:400 13px/1.4 system-ui,sans-serif;text-decoration:underline;cursor:pointer;padding:8px'
    function rotular() { b.textContent = textos()[4]; if (caixa) abrir() }
    rotular()
    b.addEventListener('click', abrir)
    rodape.appendChild(b)
    document.body.appendChild(rodape)
    new MutationObserver(rotular).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })
    if (ler() === 'aceito') ligar()
    else if (!ler()) abrir()
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar)
  else iniciar()
})()
