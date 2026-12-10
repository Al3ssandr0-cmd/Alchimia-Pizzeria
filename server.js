const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.json({ limit: '2mb' }));

// Sono pubblici solo questi file: ordini.json (con nomi, telefoni e indirizzi dei clienti),
// menu.json, server.js e package.json restano privati. Un file nuovo da mostrare va aggiunto qui.
const FILE_PUBBLICI = new Set(['/menu.html', '/asporto.html', '/cucina.html', '/admin.html', '/pizza3d.js']);
const fileStatici = express.static(__dirname, { dotfiles: 'ignore', index: false });
app.use((req, res, next) => {
  let percorso;
  try { percorso = decodeURIComponent(req.path); } catch (e) { return next(); }
  const pubblico = FILE_PUBBLICI.has(percorso) || /^\/foto\/[\w-]+\.(jpe?g|png|webp)$/i.test(percorso);
  if ((req.method === 'GET' || req.method === 'HEAD') && pubblico) return fileStatici(req, res, next);
  next();
});

// Le password si impostano su Render (Environment): PASSWORD_CUCINA e PASSWORD_ADMIN.
// Finché non ci sono, resta valida la vecchia password della cucina.
const PASSWORD_CUCINA = process.env.PASSWORD_CUCINA || 'alchimia3';
const PASSWORD_ADMIN = process.env.PASSWORD_ADMIN || PASSWORD_CUCINA;
if (!process.env.PASSWORD_CUCINA) console.warn('⚠️ PASSWORD_CUCINA non impostata: uso la password vecchia, che è pubblica.');

function passwordGiusta(data, attesa) {
  const a = crypto.createHash('sha256').update(String(data || '')).digest();
  const b = crypto.createHash('sha256').update(String(attesa)).digest();
  return crypto.timingSafeEqual(a, b);
}

const ORDINI_FILE = path.join(__dirname, 'ordini.json');
const MENU_FILE = path.join(__dirname, 'menu.json');
const MAX_PIZZE_PER_FASCIA = 20;

const FASCE_ORARIE_ASPORTO = [
  '19:00', '19:30', '20:00', '20:30',
  '21:00', '21:30', '22:00', '22:30'
];

const DEFAULT_MENU = [
  { id: 'classiche', titolo: 'Le Classiche', pizze: [
    { num: '01', nome: 'Margherita', desc: 'Pomodoro, mozzarella, basilico', prezzo: 5.00, tag: '', attiva: true },
    { num: '02', nome: 'Margheritella', desc: 'Pomodoro, basilico, parmigiano grattugiato', prezzo: 5.50, tag: '', attiva: true },
    { num: '03', nome: 'Margherita senza lattosio', desc: 'Pomodoro, mozzarella senza lattosio', prezzo: 5.50, tag: 'free', attiva: true },
    { num: '04', nome: 'Napoli', desc: 'Pomodoro, mozzarella, acciughe, capperi, origano', prezzo: 6.00, tag: '', attiva: true },
    { num: '05', nome: 'Diavola', desc: 'Pomodoro, mozzarella, salamino piccante', prezzo: 6.50, tag: 'hot', attiva: true },
    { num: '06', nome: 'Nuova 4 Stagioni', desc: 'Base pomodoro e mozzarella, divisa in 4 spicchi: Margherita, Basilico, Cotto e Funghi, Salame Piccante, Acciughe', prezzo: 7.50, tag: '', attiva: true },
    { num: '07', nome: 'Tonno e Cipolla', desc: 'Pomodoro, mozzarella, tonno, cipolla', prezzo: 7.50, tag: '', attiva: true },
    { num: '08', nome: 'Wurstel e Patatine', desc: 'Mozzarella, wurstel, patatine fritte', prezzo: 7.00, tag: '', attiva: true },
    { num: '09', nome: 'Capricciosa', desc: 'Pomodoro, mozzarella, prosciutto cotto, funghi', prezzo: 7.00, tag: '', attiva: true },
    { num: '10', nome: 'Calzone', desc: 'Pomodoro, mozzarella, prosciutto cotto, funghi', prezzo: 7.00, tag: '', attiva: true },
    { num: '11', nome: 'Porcini e Salsiccia', desc: 'Pomodoro, mozzarella, funghi porcini, salsiccia', prezzo: 8.50, tag: '', attiva: true },
    { num: '12', nome: 'Ortolana', desc: 'Pomodoro, mozzarella, melanzane, zucchine, peperoni', prezzo: 7.00, tag: '', attiva: true },
    { num: '13', nome: 'Completa', desc: 'Pomodoro, mozzarella, prosciutto cotto, capperi, funghi, carciofi', prezzo: 7.50, tag: '', attiva: true },
    { num: '14', nome: 'Principessa', desc: 'Pomodoro, mozzarella, panna e crudo', prezzo: 8.00, tag: '', attiva: true }
  ]},
  { id: 'speciali', titolo: 'Le Speciali', pizze: [
    { num: '15', nome: 'Martinese', desc: 'Pomodoro, mozzarella, capocollo di Martina Franca, stracciatella', prezzo: 8.00, tag: '', attiva: true },
    { num: '16', nome: 'Alchimia', desc: 'Mozzarella, mortadella, pesto di pistacchio, burrata', prezzo: 10.00, tag: 'firma', attiva: true }
  ]},
  { id: 'bianche', titolo: 'Le Bianche & Sfiziose', pizze: [
    { num: '17', nome: 'Bufalina', desc: 'Senza pomodoro, mozzarella, mozzarella di bufala fresca', prezzo: 8.00, tag: '', attiva: true },
    { num: '18', nome: '4 Formaggi', desc: 'Mozzarella, gorgonzola, emmental, fontina', prezzo: 8.00, tag: '', attiva: true },
    { num: '19', nome: 'Fumè', desc: 'Speck e scamorza', prezzo: 8.00, tag: '', attiva: true },
    { num: '20', nome: 'Bresaola e Rucola', desc: 'Bresaola, rucola, scaglie di grana, citronette', prezzo: 8.50, tag: '', attiva: true },
    { num: '21', nome: 'Furore', desc: 'Mozzarella, tonno, scamorza affumicata', prezzo: 8.00, tag: '', attiva: true },
    { num: '22', nome: 'Fresca', desc: 'Mozzarella, pomodorini freschi, scaglie di grana, funghi (tutto in uscita)', prezzo: 7.50, tag: '', attiva: true }
  ]}
];

function leggiOrdini() {
  try {
    if (fs.existsSync(ORDINI_FILE)) {
      const data = fs.readFileSync(ORDINI_FILE, 'utf8');
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch (err) {
    console.error('Errore lettura ordini.json:', err);
  }
  salvaOrdini([]);
  return [];
}

function salvaOrdini(ordini) {
  try {
    fs.writeFileSync(ORDINI_FILE, JSON.stringify(Array.isArray(ordini) ? ordini : [], null, 2), 'utf8');
  } catch (err) {
    console.error('Errore scrittura ordini.json:', err);
  }
}

function leggiMenu() {
  try {
    if (fs.existsSync(MENU_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MENU_FILE, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.error('Errore lettura menu.json:', err);
  }
  salvaMenu(DEFAULT_MENU);
  return DEFAULT_MENU;
}

function salvaMenu(menu) {
  try {
    fs.writeFileSync(MENU_FILE, JSON.stringify(menu, null, 2), 'utf8');
  } catch (err) {
    console.error('Errore scrittura menu.json:', err);
  }
}

function creaIdCategoria(titolo) {
  const base = String(titolo || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || ('cat-' + Date.now());
}

let menuCorrente = leggiMenu();

function aggiornaEBroadcastMenu() {
  salvaMenu(menuCorrente);
  io.emit('menu_aggiornato', menuCorrente);
}

// Il numero dell'ordine lo decide il server: quello scelto a caso dal telefono
// (4 cifre) poteva ripetersi, e la cucina scartava l'ordine come doppione.
function creaIdOrdine(ordini) {
  let id;
  do {
    id = 'ORD-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  } while (ordini.some(o => String(o.id) === id));
  return id;
}

function contaPizzeOrdine(ordine) {
  if (!ordine || !Array.isArray(ordine.items)) return 0;
  return ordine.items.reduce((acc, it) => acc + (parseInt(it.qty, 10) || 1), 0);
}

function calcolaDisponibilitaFasce(ordini) {
  const conteggioPerFascia = {};
  FASCE_ORARIE_ASPORTO.forEach(f => { conteggioPerFascia[f] = 0; });

  (Array.isArray(ordini) ? ordini : []).forEach(ord => {
    const isAsporto = ord.tipo === 'asporto' || (ord.table && ord.table.toLowerCase().includes('asporto'));
    const fascia = ord.slot || ord.time;
    if (isAsporto && fascia && Object.prototype.hasOwnProperty.call(conteggioPerFascia, fascia)) {
      conteggioPerFascia[fascia] += contaPizzeOrdine(ord);
    }
  });

  const adesso = minutiOraItalia();
  return FASCE_ORARIE_ASPORTO.map(fascia => {
    const occupate = conteggioPerFascia[fascia] || 0;
    const residue = Math.max(0, MAX_PIZZE_PER_FASCIA - occupate);
    const passata = fasciaPassata(fascia, adesso);
    return {
      fascia,
      occupate,
      residue,
      massimo: MAX_PIZZE_PER_FASCIA,
      passata,
      disponibile: residue > 0 && !passata
    };
  });
}

// Il server di Render usa l'ora di Londra: l'orario delle fasce va letto con l'ora italiana.
const MINUTI_PREAVVISO_ASPORTO = 15;
function minutiOraItalia() {
  const parti = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
  const h = parseInt(parti.find(p => p.type === 'hour').value, 10) % 24;
  const m = parseInt(parti.find(p => p.type === 'minute').value, 10);
  return h * 60 + m;
}
function fasciaPassata(fascia, adesso) {
  const [h, m] = fascia.split(':').map(Number);
  return h * 60 + m < adesso + MINUTI_PREAVVISO_ASPORTO;
}

// Prezzi e nomi li decide il menu del server, non il telefono del cliente.
function controllaPizze(items) {
  if (!Array.isArray(items) || items.length === 0) return { errore: 'Seleziona almeno una pizza.' };
  if (items.length > 60) return { errore: 'Troppe pizze in un solo ordine: chiama la pizzeria.' };
  const pizze = [];
  menuCorrente.forEach(c => (c.pizze || []).forEach(p => pizze.push(p)));
  const puliti = [];
  for (const it of items) {
    const num = String((it && it.name) || '').split(' - ')[0].trim();
    const pizza = pizze.find(p => p.num === num);
    if (!pizza) return { errore: 'Una pizza nel carrello non è più nel menu: ricarica la pagina.' };
    if (pizza.attiva === false) return { errore: `La pizza "${pizza.nome}" non è disponibile in questo momento.` };
    const qty = Math.min(20, Math.max(1, parseInt(it.qty, 10) || 1));
    puliti.push({ name: `${pizza.num} - ${pizza.nome}`, price: Number(pizza.prezzo), qty, selectedExtras: [] });
  }
  return { items: puliti };
}

function testo(v, max) {
  return String(v == null ? '' : v).slice(0, max);
}

function broadcastDisponibilitaFasce(ordini) {
  io.emit('disponibilita_fasce_asporto', calcolaDisponibilitaFasce(ordini));
}

app.get('/api/fasce-asporto', (req, res) => {
  res.json({
    maxPizze: MAX_PIZZE_PER_FASCIA,
    fasce: calcolaDisponibilitaFasce(leggiOrdini())
  });
});

// La cucina, dopo un riavvio del server, rimanda gli ordini che ha salvato sul tablet.
app.post('/api/sync-backup', (req, res) => {
  const { ordini, menu } = req.body || {};
  const pw = req.get('x-password');
  const okCucina = passwordGiusta(pw, PASSWORD_CUCINA), okAdmin = passwordGiusta(pw, PASSWORD_ADMIN);
  if (!okCucina && !okAdmin) return res.status(401).json({ ok: false });
  if (Array.isArray(ordini) && okCucina) {
    salvaOrdini(ordini);
    io.to('cucina').emit('lista_ordini', ordini);
    broadcastDisponibilitaFasce(ordini);
  }
  if (Array.isArray(menu) && menu.length > 0 && okAdmin) {
    menuCorrente = menu;
    aggiornaEBroadcastMenu();
  }
  res.json({ ok: true });
});

io.on('connection', (socket) => {
  console.log('⚡ Client connesso:', socket.id);

  // A tutti solo il menu e i posti liberi: gli ordini (con i dati dei clienti) solo alla cucina.
  socket.emit('disponibilita_fasce_asporto', calcolaDisponibilitaFasce(leggiOrdini()));
  socket.emit('menu_aggiornato', menuCorrente);

  socket.on('login_staff', (dati, callback) => {
    const { ruolo, password } = dati || {};
    const ok = (ruolo === 'cucina' && passwordGiusta(password, PASSWORD_CUCINA)) ||
               (ruolo === 'admin' && passwordGiusta(password, PASSWORD_ADMIN));
    if (!ok) {
      // un attimo di attesa rende lenti i tentativi a caso
      setTimeout(() => { if (typeof callback === 'function') callback({ ok: false }); }, 800);
      return;
    }
    socket.data.ruolo = ruolo;
    socket.join(ruolo);
    if (ruolo === 'cucina') socket.emit('lista_ordini', leggiOrdini());
    if (typeof callback === 'function') callback({ ok: true });
  });
  const soloCucina = fn => (...args) => { if (socket.data.ruolo === 'cucina') fn(...args); };
  const soloAdmin = fn => (...args) => { if (socket.data.ruolo === 'admin') fn(...args); };

  socket.on('nuovo_ordine', (orderData, callback) => {
    const rispondi = r => { if (typeof callback === 'function') callback(r); };
    if (!orderData || typeof orderData !== 'object') return rispondi({ ok: false, motivo: 'Ordine non valido.' });
    const ordini = leggiOrdini();
    const isAsporto = orderData.tipo === 'asporto' || String(orderData.table || '').toLowerCase().includes('asporto') || String(orderData.table || '').toLowerCase().includes('domicilio');

    const controllo = controllaPizze(orderData.items);
    if (controllo.errore) return rispondi({ ok: false, motivo: controllo.errore });

    const ordine = {
      id: creaIdOrdine(ordini),
      table: testo(orderData.table, 80).trim(),
      time: testo(orderData.time, 10),
      items: controllo.items,
      customer: {
        name: testo(orderData.customer && orderData.customer.name, 60),
        phone: testo(orderData.customer && orderData.customer.phone, 30),
        time: testo(orderData.customer && orderData.customer.time, 20),
        address: testo(orderData.customer && orderData.customer.address, 150),
        civico: testo(orderData.customer && orderData.customer.civico, 20),
        citofono: testo(orderData.customer && orderData.customer.citofono, 60)
      },
      notes: testo(orderData.notes, 500),
      stato: 'In attesa di conferma'
    };
    if (!ordine.table) return rispondi({ ok: false, motivo: 'Manca il numero del tavolo.' });

    if (isAsporto) {
      const fascia = String(orderData.slot || orderData.time || '');
      const infoFascia = calcolaDisponibilitaFasce(ordini).find(f => f.fascia === fascia);
      const pizzeNuovoOrdine = contaPizzeOrdine(ordine);

      if (!infoFascia) return rispondi({ ok: false, motivo: 'Fascia oraria non valida.' });
      if (infoFascia.passata) return rispondi({ ok: false, motivo: `Le ${fascia} non sono più prenotabili: scegli un orario più tardi.` });
      if (infoFascia.occupate + pizzeNuovoOrdine > MAX_PIZZE_PER_FASCIA) {
        return rispondi({ ok: false, motivo: `Per le ${fascia} restano solo ${infoFascia.residue} pizze disponibili su ${MAX_PIZZE_PER_FASCIA}.` });
      }
      const domicilio = String(orderData.servizio || orderData.table).toLowerCase().startsWith('domicilio');
      ordine.tipo = 'asporto';
      ordine.slot = fascia;
      ordine.time = fascia;
      ordine.statoPagamento = domicilio ? '💶 DA PAGARE ALLA CONSEGNA' : '💶 DA PAGARE AL RITIRO';
    } else {
      ordine.statoPagamento = '💶 DA PAGARE IN CASSA';
    }

    ordini.push(ordine);
    salvaOrdini(ordini);

    io.to('cucina').emit('nuovo_ordine', ordine);
    broadcastDisponibilitaFasce(ordini);
    rispondi({ ok: true, id: ordine.id });
  });

  socket.on('aggiorna_stato', soloCucina(({ id, stato } = {}) => {
    const ordini = leggiOrdini();
    const ordine = ordini.find(o => String(o.id) === String(id));
    if (ordine) {
      ordine.stato = testo(stato, 40);
      salvaOrdini(ordini);
      io.to('cucina').emit('aggiorna_stato', { id, stato: ordine.stato });
    }
  }));

  socket.on('elimina_ordine', soloCucina((id) => {
    const ordini = leggiOrdini().filter(o => String(o.id) !== String(id));
    salvaOrdini(ordini);
    io.to('cucina').emit('lista_ordini', ordini);
    broadcastDisponibilitaFasce(ordini);
  }));

  socket.on('chiudi_conto_tavolo', soloCucina((tavolo) => {
    const ordini = leggiOrdini().filter(o => o.table !== tavolo);
    salvaOrdini(ordini);
    io.to('cucina').emit('lista_ordini', ordini);
    broadcastDisponibilitaFasce(ordini);
  }));

  // --- GESTIONE MENU DA ADMIN (solo dopo la password) ---
  socket.on('admin_aggiungi_categoria', soloAdmin((payload) => {
    const titolo = payload && typeof payload === 'object' ? payload.titolo : payload;
    const titoloPulito = String(titolo || '').trim();
    if (!titoloPulito) return;

    let id = (payload && typeof payload === 'object' && payload.id)
      ? creaIdCategoria(payload.id)
      : creaIdCategoria(titoloPulito);

    if (menuCorrente.some(c => c.id === id)) {
      id = `${id}-${Date.now().toString().slice(-3)}`;
    }

    menuCorrente.push({
      id,
      titolo: titoloPulito,
      pizze: []
    });
    aggiornaEBroadcastMenu();
  }));

  socket.on('admin_aggiungi_pizza', soloAdmin(({ catId, nome, desc, prezzo, tag } = {}) => {
    const cat = menuCorrente.find(c => c.id === catId);
    if (!cat || !nome || isNaN(parseFloat(prezzo))) return;

    let maxNum = 0;
    menuCorrente.forEach(c => c.pizze.forEach(p => {
      const n = parseInt(p.num, 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }));
    const nextNum = String(maxNum + 1).padStart(2, '0');

    cat.pizze.push({
      num: nextNum,
      nome,
      desc: desc || '',
      prezzo: parseFloat(prezzo),
      tag: tag || '',
      attiva: true
    });
    aggiornaEBroadcastMenu();
  }));

  socket.on('admin_toggle_pizza', soloAdmin(({ catId, num } = {}) => {
    const cat = menuCorrente.find(c => c.id === catId);
    const pizza = cat && cat.pizze.find(p => p.num === num);
    if (pizza) {
      pizza.attiva = pizza.attiva === false ? true : false;
      aggiornaEBroadcastMenu();
    }
  }));

  socket.on('admin_modifica_prezzo', soloAdmin(({ catId, num, nuovoPrezzo } = {}) => {
    const cat = menuCorrente.find(c => c.id === catId);
    const pizza = cat && cat.pizze.find(p => p.num === num);
    if (pizza && !isNaN(nuovoPrezzo)) {
      pizza.prezzo = parseFloat(nuovoPrezzo);
      aggiornaEBroadcastMenu();
    }
  }));

  socket.on('admin_modifica_nome', soloAdmin(({ catId, num, nuovoNome, nuovaDesc } = {}) => {
    const cat = menuCorrente.find(c => c.id === catId);
    const pizza = cat && cat.pizze.find(p => p.num === num);
    if (pizza) {
      if (nuovoNome) pizza.nome = nuovoNome;
      if (nuovaDesc !== undefined) pizza.desc = nuovaDesc;
      aggiornaEBroadcastMenu();
    }
  }));

  socket.on('admin_elimina_pizza', soloAdmin(({ catId, num } = {}) => {
    const cat = menuCorrente.find(c => c.id === catId);
    if (cat) {
      cat.pizze = cat.pizze.filter(p => p.num !== num);
      aggiornaEBroadcastMenu();
    }
  }));

  socket.on('disconnect', () => {
    console.log('❌ Client disconnesso:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server avviato sulla porta ${PORT}`);
});
