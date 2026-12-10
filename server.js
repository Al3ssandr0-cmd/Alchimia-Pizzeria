const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.json({ limit: '2mb' }));
app.use(express.static(__dirname));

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

  return FASCE_ORARIE_ASPORTO.map(fascia => {
    const occupate = conteggioPerFascia[fascia] || 0;
    const residue = Math.max(0, MAX_PIZZE_PER_FASCIA - occupate);
    return {
      fascia,
      occupate,
      residue,
      massimo: MAX_PIZZE_PER_FASCIA,
      disponibile: residue > 0
    };
  });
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

app.post('/api/sync-backup', (req, res) => {
  const { ordini, menu } = req.body || {};
  if (Array.isArray(ordini)) {
    salvaOrdini(ordini);
    io.emit('lista_ordini', ordini);
    broadcastDisponibilitaFasce(ordini);
  }
  if (Array.isArray(menu) && menu.length > 0) {
    menuCorrente = menu;
    aggiornaEBroadcastMenu();
  }
  res.json({ ok: true });
});

io.on('connection', (socket) => {
  console.log('⚡ Client connesso:', socket.id);

  const ordiniAttuali = leggiOrdini();
  socket.emit('lista_ordini', ordiniAttuali);
  socket.emit('disponibilita_fasce_asporto', calcolaDisponibilitaFasce(ordiniAttuali));
  socket.emit('menu_aggiornato', menuCorrente);

  socket.on('nuovo_ordine', (orderData, callback) => {
    if (!orderData || typeof orderData !== 'object') return;
    const ordini = leggiOrdini();
    const isAsporto = orderData && (orderData.tipo === 'asporto' || (orderData.table && orderData.table.toLowerCase().includes('asporto')));

    if (isAsporto) {
      const fascia = orderData.slot || orderData.time;
      const pizzeNuovoOrdine = contaPizzeOrdine(orderData);
      const fasceInfo = calcolaDisponibilitaFasce(ordini);
      const infoFascia = fasceInfo.find(f => f.fascia === fascia);

      if (!infoFascia) {
        if (typeof callback === 'function') callback({ ok: false, motivo: 'Fascia oraria non valida.' });
        return;
      }
      if (pizzeNuovoOrdine <= 0) {
        if (typeof callback === 'function') callback({ ok: false, motivo: 'Seleziona almeno una pizza.' });
        return;
      }
      if (infoFascia.occupate + pizzeNuovoOrdine > MAX_PIZZE_PER_FASCIA) {
        if (typeof callback === 'function') {
          callback({
            ok: false,
            motivo: `Per le ${fascia} restano solo ${infoFascia.residue} pizze disponibili su ${MAX_PIZZE_PER_FASCIA}.`
          });
        }
        return;
      }
    }

    orderData.id = creaIdOrdine(ordini);
    ordini.push(orderData);
    salvaOrdini(ordini);

    io.emit('nuovo_ordine', orderData);
    broadcastDisponibilitaFasce(ordini);
    if (typeof callback === 'function') callback({ ok: true });
  });

  socket.on('aggiorna_stato', ({ id, stato }) => {
    const ordini = leggiOrdini();
    const ordine = ordini.find(o => String(o.id) === String(id));
    if (ordine) {
      ordine.stato = stato;
      salvaOrdini(ordini);
      io.emit('aggiorna_stato', { id, stato });
    }
  });

  socket.on('elimina_ordine', (id) => {
    const ordini = leggiOrdini().filter(o => String(o.id) !== String(id));
    salvaOrdini(ordini);
    io.emit('lista_ordini', ordini);
    broadcastDisponibilitaFasce(ordini);
  });

  socket.on('chiudi_conto_tavolo', (tavolo) => {
    const ordini = leggiOrdini().filter(o => o.table !== tavolo);
    salvaOrdini(ordini);
    io.emit('lista_ordini', ordini);
    broadcastDisponibilitaFasce(ordini);
  });

  // --- GESTIONE MENU DA ADMIN ---
  socket.on('admin_aggiungi_categoria', (payload) => {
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
  });

  socket.on('admin_aggiungi_pizza', ({ catId, nome, desc, prezzo, tag }) => {
    const cat = menuCorrente.find(c => c.id === catId);
    if (!cat) return;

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
  });

  socket.on('admin_toggle_pizza', ({ catId, num }) => {
    const cat = menuCorrente.find(c => c.id === catId);
    const pizza = cat && cat.pizze.find(p => p.num === num);
    if (pizza) {
      pizza.attiva = pizza.attiva === false ? true : false;
      aggiornaEBroadcastMenu();
    }
  });

  socket.on('admin_modifica_prezzo', ({ catId, num, nuovoPrezzo }) => {
    const cat = menuCorrente.find(c => c.id === catId);
    const pizza = cat && cat.pizze.find(p => p.num === num);
    if (pizza && !isNaN(nuovoPrezzo)) {
      pizza.prezzo = parseFloat(nuovoPrezzo);
      aggiornaEBroadcastMenu();
    }
  });

  socket.on('admin_modifica_nome', ({ catId, num, nuovoNome, nuovaDesc }) => {
    const cat = menuCorrente.find(c => c.id === catId);
    const pizza = cat && cat.pizze.find(p => p.num === num);
    if (pizza) {
      if (nuovoNome) pizza.nome = nuovoNome;
      if (nuovaDesc !== undefined) pizza.desc = nuovaDesc;
      aggiornaEBroadcastMenu();
    }
  });

  socket.on('admin_elimina_pizza', ({ catId, num }) => {
    const cat = menuCorrente.find(c => c.id === catId);
    if (cat) {
      cat.pizze = cat.pizze.filter(p => p.num !== num);
      aggiornaEBroadcastMenu();
    }
  });

  socket.on('disconnect', () => {
    console.log('❌ Client disconnesso:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server avviato sulla porta ${PORT}`);
});
