/* ==========================================================================
   LO SGUARDO — Testi in italiano e inglese
   ui:   testi dell'interfaccia, per chiave ({x} = valore inserito dal gioco)
   data: (solo inglese) traduzione delle tabelle del gioco; l'italiano e'
         quello scritto direttamente in sguardo.js
   ========================================================================== */
window.SGUARDO_I18N = {
  it: {
    ui: {
      'side.deck': 'mazzo', 'side.board': 'classifica', 'side.guide': 'guida', 'side.eye': 'occhio',
      'side.cinema': 'cinema [c]', 'side.sfxOn': 'effetti:on', 'side.sfxOff': 'effetti:off',
      'side.droneOn': 'drone:on', 'side.droneOff': 'drone:off', 'side.menu': 'menu',
      'side.sfx': 'effetti', 'side.music': 'musica',
      'btn.end': 'chiudi lo<br>sguardo<br><small>[spazio]</small>',
      'cine.snap': 'scatta JPG [j]', 'cine.custom': 'personalizza [o]', 'cine.exit': 'esci [esc]',
      'dis.button': 'scarta ({n}) [d]', 'dis.confirm': 'scarta {n} carte', 'dis.cancel': 'annulla',
      'shop.reroll': 'Nuova offerta (~{n})', 'shop.upgrade': 'Migliora una carta (~3)',
      'up.done': 'Carta migliorata: {from} -> {to}',
      'up.title': 'Migliora una carta', 'up.text': 'Il numero della carta sale di 1. Una volta per Ottico.',
      'guide.h.intent': 'Le intenzioni', 'guide.intent': 'A ogni battito l\'occhio annuncia cosa fara\' (sotto la barra): minacce come fila corta, un colore odiato o una carta rubata, oppure occasioni come colpo x1,5 o catena lunga x2.',
      'guide.h.discard': 'Gli scarti', 'guide.discard': 'Hai 2 scarti per seduta: premi scarta (o D), segna fino a 3 carte e conferma per pescarne di nuove.',
      'ban.oneshot': 'SGUARDO FATALE', 'ban.oneshotSub': 'crollato al primo battito :: +5 lacrime',
      'ban.devast': 'DEVASTANTE', 'ban.perfect': 'CATENA PERFETTA',
      'side.catalog': 'carte', 'start.catalog': 'Le carte',
      'tip.plain': 'Carta semplice: vale numero x catena.', 'tip.example': 'esempio:', 'tip.now': 'adesso:',
      'cat.title': 'Le carte', 'cat.from': 'dalla seduta {n}', 'cat.h.base': 'Carte normali', 'cat.h.fx': 'Carte con effetto',
      'cat.h.special': 'Carte speciali', 'cat.h.lens': 'Lenti (bonus permanenti, massimo 3)',
      'cat.base': 'Un colore e un numero. Vale <b>numero x catena</b>: la catena conta le carte dello stesso colore messe di seguito.',
      'cine.gif': 'GIF 4s [g]', 'cine.wall': 'sfondo animato [w]',
      'gif.rec': 'REC {s}s', 'gif.encoding': 'creo la GIF... {p}%',
      'wall.building': 'preparo lo sfondo...', 'wall.error': 'non riesco a preparare lo sfondo, riprova',
      'wall.title': 'Sfondo animato', 'wall.cycle': 'cambia da sola',
      'wall.desc': 'Un occhio ASCII che ti guarda. Da Lo Sguardo.',
      'wall.text': 'Ho scaricato <b>lo-sguardo-wallpaper.zip</b> con l\'occhio e le impostazioni di adesso.<br><br><b>Wallpaper Engine:</b> estrai lo zip, apri Wallpaper Engine, <i>Crea sfondo</i> (Wallpaper Editor) e scegli <b>index.html</b> dalla cartella estratta. Oppure copia la cartella in <i>Wallpaper Engine/projects/myprojects</i>.<br>Dalle proprieta\' dello sfondo puoi cambiare espressione, sguardo, iride, colori, caratteri e dimensione.',
      'wall.link': 'Oppure usa questo indirizzo in <b>Lively Wallpaper</b> o in un browser a schermo intero:',
      'wall.copy': 'copia',
      'exr.chain': 'catena', 'exr.pts': 'punti', 'exr.without': 'senza {name}: {n} punti', 'exr.broken': 'con un colore diverso in mezzo: {n} punti',
      'board.unknown': 'Sconosciuto', 'board.tabSeduta': 'sedute', 'board.tabColpo': 'colpo migliore',
      'board.headHit': ' #   NOME                  COLPO  SEDUTA',
      'board.noColpo': 'la classifica dei colpi si attiva dopo lo script supabase-colpo.sql',
      'tut.next': 'avanti', 'tut.hide': 'non mostrarla piu\'',

      'stat.session': 'seduta', 'stat.record': 'record', 'stat.beats': 'battiti', 'stat.tears': 'lacrime',
      'lenses.title': 'lenti', 'lenses.empty': 'vuoto', 'lenses.emptyTip': 'Posto libero: compra una lente dall\'Ottico.',
      'mood.waiting': '-- L\'OCCHIO TI ASPETTA --', 'mood.eye': 'L\'OCCHIO',
      'chip.chain': '[catena: stesso colore = x+1]', 'chip.gaze': '[sguardo x{n}]',
      'chip.noia': '[noia: battito < {n}]', 'chip.rage': '[rabbia: fila a 4 oltre meta\']',
      'row.take': 'clicca per rimetterla in mano',
      'row.ready': 'colpo pronto: <b class="k-a">+{tot}</b> :: catena x{ch} :: <i>clicca una carta della fila per riprenderla</i>',
      'row.empty': 'scegli le carte :: stesso colore di seguito = moltiplicatore piu\' alto :: il colpo parte quando chiudi lo sguardo',
      'card.hint': 'passa sopra una carta per vedere da dove vengono i punti',
      'hand.newhand': 'nuova mano',
      'piles': 'pesca  {d}\nscarti {s}\ncarte  {c}',

      'ex.value': 'valore {v}', 'ex.base': ' (base {b})', 'ex.chain': 'x{m} catena', 'ex.surge': ' (slancio: vale 2 anelli)',
      'ex.new': ' (nuova)', 'ex.gaze': 'x{m} sguardo', 'ex.flash': ' (lampo)', 'ex.reptile': '/2 fuori dallo sguardo',
      'ex.pupil': 'x2 pupilla', 'ex.mono': 'x2 monocolo', 'ex.prism': '+40 prisma', 'ex.echo': '+{n} eco',
      'ex.blink1': 'scarta la mano e ne pesca una nuova', 'ex.blink2': 'non occupa la fila',

      'board.err': 'classifica non raggiungibile, riprova piu\' tardi', 'board.noname': 'scrivi un nome',
      'board.sendErr': 'invio non riuscito, riprova', 'board.loading': 'caricamento...',
      'board.empty': 'ancora nessun punteggio. sii il primo.',
      'board.head': ' #   NOME              SEDUTA      PUNTI',
      'board.title': 'Classifica', 'board.online': 'online :: tutti i giocatori',
      'board.localNote': 'locale :: solo questo browser (la classifica online non e\' ancora configurata)',
      'board.refresh': 'aggiorna',

      'start.tag': 'L\'occhio ti giudica.<br>Ma forse, ogni volta che lo guardi, sei tu a giudicare te stesso.',
      'start.example': '2x1 + 3x2 + 4x3 = <b>20 punti</b> :: il moltiplicatore sale a ogni carta dello stesso colore',
      'start.record': 'record: seduta <b>{rec}</b> :: doni sbloccati {open}/{tot}',
      'start.nextGift': ' :: prossimo alla seduta {n}',
      'start.play': 'Gioca [invio]', 'start.tutorial': 'Gioca con la guida', 'start.board': 'Classifica',
      'start.cinema': 'Modalita\' cinema', 'start.lang': 'lingua', 'start.help': 'guida e consigli',
      'start.keys': 'tasti :: 1-5 carte :: spazio chiude lo sguardo :: c cinema :: m musica',

      'news.tag': '*** NOVITA\' :: SEDUTA {n} ***', 'news.ok': 'Ho capito', 'news.hide': 'Non mostrare piu\' consigli',
      'won.title': 'L\'occhio crolla',
      'won.text': 'Seduta {n} superata con {b} battiti di avanzo.<br>Guadagni <b class="k-c">~{r} lacrime</b>.',
      'won.shop': 'Vai dall\'Ottico', 'common.next': 'Prossima seduta',
      'shop.title': 'L\'Ottico', 'shop.text': 'Hai <b class="k-c">~{l} lacrime</b> :: prossima soglia <b>{t}</b> punti',
      'shop.sold': 'preso', 'shop.remove': 'Dimenticane una (~2)',
      'remove.title': 'Dimentica una carta', 'remove.text': 'Togliere le carte basse rende le catene piu\' forti.',
      'common.back': 'Indietro', 'common.close': 'Chiudi',
      'deck.title': 'Il tuo mazzo', 'deck.count': '{n} carte',
      'lost.sent': 'punteggio inviato', 'lost.local': ' (classifica locale)', 'lost.name': 'nome:',
      'lost.sending': 'invio...', 'lost.send': 'invia alla classifica', 'lost.record': '*** NUOVO RECORD ***',
      'lost.title': 'L\'occhio ti ha retto lo sguardo',
      'lost.text': 'Sei arrivato alla seduta <b>{s}</b>, a <b>{m}</b> punti dalla soglia. Record: <b>{r}</b>.',
      'lost.gift': 'dono sbloccato: <b>{name}</b> :: {desc}', 'lost.nextGift': 'prossimo dono alla seduta {n}: {name}',
      'lost.stats': 'punti totali {t} :: colpo migliore +{h} :: carte giocate {c} :: miglior carta +{b}',
      'lost.again': 'Un\'altra [r]', 'lost.menu': 'Menu',
      'gift.title': 'Scegli un dono', 'gift.sub': 'uno per partita :: sbloccati battendo il record',
      'gift.next': 'prossimo dono alla seduta {n}: {name}', 'gift.none': 'Nessun dono',

      'set.title': 'Occhio', 'set.size': 'dimensione', 'set.detail': 'dettaglio', 'set.chars': 'caratteri',
      'set.colors': 'colori', 'set.iris': 'iride', 'set.irisNote': '(solo a colori)', 'set.stroke': 'tratto',
      'set.edges': 'contorni', 'set.dither': 'mezzatinta', 'set.glint': 'riflesso', 'set.morph': 'forma',
      'set.bossNote': '(ora comanda il boss)', 'set.pose': 'espressione', 'set.gaze': 'sguardo',
      'set.cinema': 'cinema', 'set.cinemaNote': 'espressione e sguardo si scelgono in modalita\' cinema',
      'set.openCinema': 'apri cinema', 'set.reset': 'ripristina', 'set.snap': 'scatta JPG',

      'guide.title': 'Guida', 'guide.locked': 'seduta {n}: si sblocca piu\' avanti.',
      'guide.h.base': 'La regola base',
      'guide.base1': 'Ogni carta ha un <b>colore</b> e un <b>numero</b>. Mettile in fila (massimo 5 per battito). Ogni carta vale <b>numero x catena</b>: la catena e\' quante carte dello stesso colore hai messo di seguito.',
      'guide.base2': 'Le carte scelte vanno nella fila ma <b>non colpiscono subito</b>: puoi cliccarle nella fila per riprenderle. Quando premi <b>Chiudi lo sguardo</b> parte il colpo con tutti i punti della fila. Hai <b>4 battiti</b> per seduta; le carte che non giochi restano in mano.',
      'guide.h.gaze': 'Lo sguardo', 'guide.gaze': 'L\'occhio fissa un colore: quelle carte valgono il doppio.',
      'guide.h.shop': 'L\'Ottico', 'guide.shop': 'Spendi le lacrime per comprare carte o dimenticarne una.',
      'guide.h.noia': 'La noia', 'guide.noia': 'Un battito con meno del 12% della soglia fa ridere l\'occhio: recupera l\'8% della barra.',
      'guide.h.lenses': 'Le lenti', 'guide.lenses': 'Bonus permanenti, massimo 3.',
      'guide.h.rage': 'La rabbia', 'guide.rage': 'Oltre meta\' barra la fila si accorcia a 4 carte.',
      'guide.h.fx': 'Carte con effetto', 'guide.h.special': 'Carte speciali',
      'guide.special': 'Lacrima: continua qualsiasi catena. Battito: nuova mano, non occupa la fila.',
      'guide.h.boss': 'Gli occhi speciali', 'guide.boss': 'Seduta 8, 12, 16...: un occhio con una regola speciale.',
      'guide.h.endless': 'Senza fine', 'guide.endless': 'Le sedute non finiscono: la soglia cresce ogni volta. Conta fin dove arrivi (record).',
      'guide.keys': 'tasti :: 1-5 carte :: spazio chiude lo sguardo :: c cinema :: m musica',

      'tut.0': 'Questo occhio ti giudica. Devi farlo <b>crollare</b>: riempi questa barra prima che finiscano i <b>4 battiti</b>.',
      'tut.1': 'Scegli una carta: <b>clicca quella evidenziata</b>. Va nella fila, ma <b>non colpisce ancora</b>.',
      'tut.2': 'Ora un\'altra carta <b>dello stesso colore</b> (o): la catena sale e il moltiplicatore diventa <b>x2</b>.',
      'tut.3': 'Il numero sopra ogni carta e\' quanto aggiunge <b>se la metti adesso</b>. Continua la catena ciano!',
      'tut.4': 'Vedi il <b>colpo pronto</b> e la parte <b>=====</b> nella barra? Se cambi idea, <b>clicca una carta della fila</b> per riprenderla. Quando sei pronto premi <b>Chiudi lo sguardo</b>: solo allora l\'occhio prende il colpo.',
      'tut.5': 'Colpo arrivato. Ogni battito: scegli, sistema la fila, poi colpisci. Ogni seduta aggiunge <b>una regola nuova</b>: te la spiego quando arriva.'
    }
  },

  en: {
    ui: {
      'side.deck': 'deck', 'side.board': 'leaderboard', 'side.guide': 'guide', 'side.eye': 'eye',
      'side.cinema': 'cinema [c]', 'side.sfxOn': 'sfx:on', 'side.sfxOff': 'sfx:off',
      'side.droneOn': 'drone:on', 'side.droneOff': 'drone:off', 'side.menu': 'menu',
      'side.sfx': 'sfx', 'side.music': 'music',
      'btn.end': 'close the<br>gaze<br><small>[space]</small>',
      'cine.snap': 'take JPG [j]', 'cine.custom': 'customize [o]', 'cine.exit': 'exit [esc]',
      'dis.button': 'discard ({n}) [d]', 'dis.confirm': 'discard {n} cards', 'dis.cancel': 'cancel',
      'shop.reroll': 'New offer (~{n})', 'shop.upgrade': 'Upgrade a card (~3)',
      'up.done': 'Card upgraded: {from} -> {to}',
      'up.title': 'Upgrade a card', 'up.text': 'The card\'s number goes up by 1. Once per Optician.',
      'guide.h.intent': 'Intentions', 'guide.intent': 'Every blink the eye announces what it will do (under the bar): threats like a short row, a hated colour or a stolen card, or chances like a x1.5 strike or a long chain x2.',
      'guide.h.discard': 'Discards', 'guide.discard': 'You get 2 discards per session: press discard (or D), mark up to 3 cards and confirm to draw new ones.',
      'ban.oneshot': 'FATAL GAZE', 'ban.oneshotSub': 'collapsed on the first blink :: +5 tears',
      'ban.devast': 'DEVASTATING', 'ban.perfect': 'PERFECT CHAIN',
      'side.catalog': 'cards', 'start.catalog': 'The cards',
      'tip.plain': 'Plain card: worth number x chain.', 'tip.example': 'example:', 'tip.now': 'right now:',
      'cat.title': 'The cards', 'cat.from': 'from session {n}', 'cat.h.base': 'Normal cards', 'cat.h.fx': 'Effect cards',
      'cat.h.special': 'Special cards', 'cat.h.lens': 'Lenses (permanent bonuses, up to 3)',
      'cat.base': 'A colour and a number. Worth <b>number x chain</b>: the chain counts same-colour cards placed in a row.',
      'cine.gif': 'GIF 4s [g]', 'cine.wall': 'live wallpaper [w]',
      'gif.rec': 'REC {s}s', 'gif.encoding': 'building the GIF... {p}%',
      'wall.building': 'preparing the wallpaper...', 'wall.error': 'could not prepare the wallpaper, try again',
      'wall.title': 'Live wallpaper', 'wall.cycle': 'changes by itself',
      'wall.desc': 'An ASCII eye watching you. From Lo Sguardo.',
      'wall.text': 'Downloaded <b>lo-sguardo-wallpaper.zip</b> with the eye and your current settings.<br><br><b>Wallpaper Engine:</b> unzip it, open Wallpaper Engine, <i>Create Wallpaper</i> (Wallpaper Editor) and pick <b>index.html</b> from the unzipped folder. Or copy the folder into <i>Wallpaper Engine/projects/myprojects</i>.<br>From the wallpaper properties you can change expression, gaze, iris, colours, characters and size.',
      'wall.link': 'Or use this address in <b>Lively Wallpaper</b> or a full-screen browser:',
      'wall.copy': 'copy',
      'exr.chain': 'chain', 'exr.pts': 'points', 'exr.without': 'without {name}: {n} points', 'exr.broken': 'with a different colour in the middle: {n} points',
      'board.unknown': 'Unknown', 'board.tabSeduta': 'sessions', 'board.tabColpo': 'best strike',
      'board.headHit': ' #   NAME                 STRIKE  SESSION',
      'board.noColpo': 'the strike leaderboard turns on after running supabase-colpo.sql',
      'tut.next': 'next', 'tut.hide': 'don\'t show again',

      'stat.session': 'session', 'stat.record': 'record', 'stat.beats': 'blinks', 'stat.tears': 'tears',
      'lenses.title': 'lenses', 'lenses.empty': 'empty', 'lenses.emptyTip': 'Free slot: buy a lens from the Optician.',
      'mood.waiting': '-- THE EYE IS WAITING --', 'mood.eye': 'THE EYE',
      'chip.chain': '[chain: same colour = x+1]', 'chip.gaze': '[gaze x{n}]',
      'chip.noia': '[boredom: blink < {n}]', 'chip.rage': '[rage: row of 4 past half]',
      'row.take': 'click to take it back',
      'row.ready': 'strike ready: <b class="k-a">+{tot}</b> :: chain x{ch} :: <i>click a card in the row to take it back</i>',
      'row.empty': 'pick your cards :: same colour in a row = bigger multiplier :: the strike lands when you close the gaze',
      'card.hint': 'hover a card to see where its points come from',
      'hand.newhand': 'new hand',
      'piles': 'draw    {d}\ndiscard {s}\ncards   {c}',

      'ex.value': 'value {v}', 'ex.base': ' (base {b})', 'ex.chain': 'x{m} chain', 'ex.surge': ' (surge: counts as 2 links)',
      'ex.new': ' (new)', 'ex.gaze': 'x{m} gaze', 'ex.flash': ' (flash)', 'ex.reptile': '/2 outside the gaze',
      'ex.pupil': 'x2 pupil', 'ex.mono': 'x2 monocle', 'ex.prism': '+40 prism', 'ex.echo': '+{n} echo',
      'ex.blink1': 'discards your hand and draws a new one', 'ex.blink2': 'does not take a row slot',

      'board.err': 'leaderboard unreachable, try again later', 'board.noname': 'type a name',
      'board.sendErr': 'could not send, try again', 'board.loading': 'loading...',
      'board.empty': 'no scores yet. be the first.',
      'board.head': ' #   NAME              SESSION     POINTS',
      'board.title': 'Leaderboard', 'board.online': 'online :: every player',
      'board.localNote': 'local :: this browser only (the online leaderboard is not set up yet)',
      'board.refresh': 'refresh',

      'start.tag': 'The eye judges you.<br>But perhaps, every time you look at it, you are the one judging yourself.',
      'start.example': '2x1 + 3x2 + 4x3 = <b>20 points</b> :: the multiplier grows with every card of the same colour',
      'start.record': 'record: session <b>{rec}</b> :: gifts unlocked {open}/{tot}',
      'start.nextGift': ' :: next at session {n}',
      'start.play': 'Play [enter]', 'start.tutorial': 'Play with the tutorial', 'start.board': 'Leaderboard',
      'start.cinema': 'Cinema mode', 'start.lang': 'language', 'start.help': 'tutorial and tips',
      'start.keys': 'keys :: 1-5 cards :: space closes the gaze :: c cinema :: m music',

      'news.tag': '*** NEW :: SESSION {n} ***', 'news.ok': 'Got it', 'news.hide': 'Don\'t show tips again',
      'won.title': 'The eye collapses',
      'won.text': 'Session {n} cleared with {b} blinks to spare.<br>You earn <b class="k-c">~{r} tears</b>.',
      'won.shop': 'Visit the Optician', 'common.next': 'Next session',
      'shop.title': 'The Optician', 'shop.text': 'You have <b class="k-c">~{l} tears</b> :: next threshold <b>{t}</b> points',
      'shop.sold': 'bought', 'shop.remove': 'Forget one (~2)',
      'remove.title': 'Forget a card', 'remove.text': 'Removing low cards makes your chains stronger.',
      'common.back': 'Back', 'common.close': 'Close',
      'deck.title': 'Your deck', 'deck.count': '{n} cards',
      'lost.sent': 'score sent', 'lost.local': ' (local leaderboard)', 'lost.name': 'name:',
      'lost.sending': 'sending...', 'lost.send': 'send to leaderboard', 'lost.record': '*** NEW RECORD ***',
      'lost.title': 'The eye held your gaze',
      'lost.text': 'You reached session <b>{s}</b>, <b>{m}</b> points short of the threshold. Record: <b>{r}</b>.',
      'lost.gift': 'gift unlocked: <b>{name}</b> :: {desc}', 'lost.nextGift': 'next gift at session {n}: {name}',
      'lost.stats': 'total points {t} :: best strike +{h} :: cards played {c} :: best card +{b}',
      'lost.again': 'One more [r]', 'lost.menu': 'Menu',
      'gift.title': 'Choose a gift', 'gift.sub': 'one per run :: unlocked by beating your record',
      'gift.next': 'next gift at session {n}: {name}', 'gift.none': 'No gift',

      'set.title': 'Eye', 'set.size': 'size', 'set.detail': 'detail', 'set.chars': 'characters',
      'set.colors': 'colours', 'set.iris': 'iris', 'set.irisNote': '(colour mode only)', 'set.stroke': 'stroke',
      'set.edges': 'outlines', 'set.dither': 'halftone', 'set.glint': 'highlight', 'set.morph': 'shape',
      'set.bossNote': '(the boss decides now)', 'set.pose': 'expression', 'set.gaze': 'gaze',
      'set.cinema': 'cinema', 'set.cinemaNote': 'expression and gaze are set in cinema mode',
      'set.openCinema': 'open cinema', 'set.reset': 'reset', 'set.snap': 'take JPG',
      'opt.detail.normale': 'normal', 'opt.detail.alto': 'high', 'opt.detail.massimo': 'max',
      'opt.charset.engraving': 'engraving', 'opt.charset.editorial': 'editorial', 'opt.charset.braille': 'braille',
      'opt.charset.blocks': 'blocks', 'opt.charset.cyber': 'digits',
      'opt.theme.iride': 'colour', 'opt.theme.avorio': 'ivory', 'opt.theme.fosforo': 'phosphor', 'opt.theme.ambra': 'amber',
      'opt.iris.cyan': 'ice', 'opt.iris.hazel': 'hazel', 'opt.iris.emerald': 'emerald', 'opt.iris.violet': 'violet',
      'opt.glint.spento': 'off', 'opt.glint.tenue': 'soft', 'opt.glint.medio': 'medium', 'opt.glint.forte': 'strong',
      'opt.morph.human': 'human', 'opt.morph.reptile': 'reptile', 'opt.morph.bionic': 'bionic',
      'opt.pose.auto': 'follows the game', 'opt.pose.neutro': 'watching', 'opt.pose.allegro': 'cheerful', 'opt.pose.ride': 'laughing',
      'opt.pose.nervoso': 'nervous', 'opt.pose.arrabbiato': 'angry', 'opt.pose.furia': 'furious', 'opt.pose.piange': 'crying',
      'opt.pose.crollo': 'collapsed',
      'opt.gaze.mouse': 'follows the mouse', 'opt.gaze.center': 'looks at you', 'opt.gaze.auto': 'wanders',

      'guide.title': 'Guide', 'guide.locked': 'session {n}: unlocks later.',
      'guide.h.base': 'The basic rule',
      'guide.base1': 'Every card has a <b>colour</b> and a <b>number</b>. Line them up (up to 5 per blink). Each card is worth <b>number x chain</b>: the chain is how many cards of the same colour you placed in a row.',
      'guide.base2': 'Chosen cards go into the row but <b>do not strike yet</b>: click them in the row to take them back. When you press <b>Close the gaze</b>, the strike lands with all the points in the row. You get <b>4 blinks</b> per session; cards you do not play stay in your hand.',
      'guide.h.gaze': 'The gaze', 'guide.gaze': 'The eye stares at a colour: those cards are worth double.',
      'guide.h.shop': 'The Optician', 'guide.shop': 'Spend tears to buy cards or forget one.',
      'guide.h.noia': 'Boredom', 'guide.noia': 'A blink worth less than 12% of the threshold makes the eye laugh: it recovers 8% of the bar.',
      'guide.h.lenses': 'Lenses', 'guide.lenses': 'Permanent bonuses, up to 3.',
      'guide.h.rage': 'Rage', 'guide.rage': 'Past half the bar, the row shrinks to 4 cards.',
      'guide.h.fx': 'Effect cards', 'guide.h.special': 'Special cards',
      'guide.special': 'Tear: continues any chain. Blink: new hand, does not take a row slot.',
      'guide.h.boss': 'Special eyes', 'guide.boss': 'Session 8, 12, 16...: an eye with a special rule.',
      'guide.h.endless': 'Endless', 'guide.endless': 'Sessions never end: the threshold grows every time. What counts is how far you get (record).',
      'guide.keys': 'keys :: 1-5 cards :: space closes the gaze :: c cinema :: m music',

      'tut.0': 'This eye is judging you. Make it <b>collapse</b>: fill this bar before your <b>4 blinks</b> run out.',
      'tut.1': 'Pick a card: <b>click the highlighted one</b>. It goes into the row, but <b>does not strike yet</b>.',
      'tut.2': 'Now another card <b>of the same colour</b> (o): the chain grows and the multiplier becomes <b>x2</b>.',
      'tut.3': 'The number above each card is what it adds <b>if you place it now</b>. Keep the cyan chain going!',
      'tut.4': 'See the <b>strike ready</b> and the <b>=====</b> part of the bar? Changed your mind? <b>Click a card in the row</b> to take it back. When ready, press <b>Close the gaze</b>: only then does the eye take the hit.',
      'tut.5': 'Strike landed. Every blink: choose, arrange the row, then strike. Each session adds <b>one new rule</b>: I will explain it when it comes.'
    },

    data: {
      EXAMPLES: {
        base: 'Three cyan cards in a row: the chain grows with every card. Change colour in the middle and the chain restarts at x1.',
        eco: 'Place it after a card of the same colour: on top of its own points it adds the points of the card before.',
        ciglio: 'It does not change this blink\'s points: in the next one you draw 7 cards instead of 5.',
        slancio: 'Counts as two links: it and every later card go up by one. Best as the first card.',
        pupilla: 'Doubles the card you place right after it: put it before your strongest card.',
        lampo: 'Here the eye was looking at violet: the cyan Flash moves the gaze to cyan, so every cyan card this blink is worth double.',
        bicolore: 'Has two colours: the next card can be either one without breaking the chain.',
        lacrima: 'Counts as any colour: keeps the chain alive even when you lack the right card.',
        battito: 'Does not go in the row: throws away your hand and draws 5 new cards.'
      },
      EVENTS: {
        lacrima: { title: 'A TEAR FALLS', say: 'A tear slipped out. Keep it, if you need it.', desc: '+3 tears.' },
        ricordo: { title: 'A MEMORY RESURFACES', say: 'This card... I know it. It shines brighter than before.', desc: 'A card in your hand gains +2 forever: {card}.' },
        eclisse: { title: 'ECLIPSE', say: 'It grows dark. For a moment I see every colour at once.', desc: 'This blink the gaze counts for every colour.' },
        sbatte: { title: 'SUDDEN BLINK', say: 'I blinked. The world got reshuffled.', desc: 'Your hand has been reshuffled.' },
        adrenalina: { title: 'ADRENALINE', say: 'The heart speeds up. Yours, or mine?', desc: '+1 blink this session.' }
      },
      INTENTS: {
        calma: { say: 'I breathe. For now, I let you be.', desc: 'No effect this blink.' },
        socchiude: { say: 'I narrow my lids. I only see three things at a time.', desc: 'This blink the row holds at most 3 cards.' },
        odio: { say: '{c} reminds me of something. I cannot stand it.', desc: 'This blink {c} cards are worth half.' },
        furto: { say: 'I take a memory away from you. I keep it.', desc: 'It took a card from your hand: {card}.' },
        cieco: { say: 'I look at nothing. I do not want to see.', desc: 'No gaze this blink (a Flash turns it back on).' },
        lacrime: { say: 'I am about to cry. Hit me now, if you dare.', desc: 'This blink the strike is worth x1.5.' },
        sfida: { say: 'Show me a real chain. At least four.', desc: 'If the row has a chain of 4 or more, the strike is worth x2.' }
      },
      COL: { c: { name: 'Cyan' }, a: { name: 'Amber' }, v: { name: 'Violet' } },
      NEWS: {
        gaze: { title: 'The gaze', text: 'From now on the eye <b>stares at a colour</b> every blink: you can tell by where it looks. Cards of that colour are worth <b>double</b>.' },
        shop: { title: 'The Optician', text: 'Every session you clear gives you <b>Tears</b> (more if you have blinks to spare). Between sessions you spend them at the Optician on stronger cards, or to forget a weak one. Some cards have an <b>effect</b> written at the bottom (===== border): hover them to read it.' },
        noia: { title: 'Boredom', text: 'If a blink scores <b>too few points</b>, the eye laughs at you and <b>recovers</b> part of the bar. Timid plays now cost you.' },
        lenses: { title: 'Lenses', text: 'The Optician now sells <b>lenses</b>: permanent bonuses that stay with you for the whole run. You can carry up to 3. Stronger effects arrive too: Pupil, Flash and Two-tone.' },
        rabbia: { title: 'Rage', text: 'Past half the bar the eye <b>gets angry and narrows its lids</b>: the row shrinks to <b>4 cards</b>.' },
        special: { title: 'Special cards', text: 'The Optician now offers the <b>Tear</b> (takes the colour of the card before it and continues the chain) and the <b>Blink</b> (reshuffles your hand without taking a row slot).' },
        intent: { title: 'Intentions', text: 'From now on, every blink the eye <b>announces what it will do</b>: read it under the bar. Sometimes it is a <b>threat</b> (short row, a colour it hates, a stolen card), sometimes a <b>chance</b> (x1.5 strike, long chain x2). Play accordingly.' },
        boss: { title: 'Special eyes', text: 'From session 8, and then every 4 sessions, a different eye arrives with a rule of its own. The game never ends: thresholds keep rising. How far can you go?' }
      },
      BOSSES: {
        rettile: { name: 'Reptile Eye', desc: 'Cards of a colour other than the gaze are worth half.' },
        bionico: { name: 'Bionic Eye', desc: 'The multiplier never goes above x3.' }
      },
      LENSES: {
        lenteC: { name: 'Cyan Lens', desc: 'Cyan (o) cards are worth +2.' },
        lenteA: { name: 'Amber Lens', desc: 'Amber (^) cards are worth +2.' },
        lenteV: { name: 'Violet Lens', desc: 'Violet (*) cards are worth +2.' },
        monocolo: { name: 'Monocle', desc: 'The first card of every blink is worth double.' },
        spessa: { name: 'Thick Lens', desc: 'The gaze triples instead of doubling.' },
        prisma: { name: 'Prism', desc: 'A chain of 5 cards gives +40 points.' },
        sole: { name: 'Sunglasses', desc: 'Boredom no longer takes your points.' },
        bifocale: { name: 'Bifocals', desc: '+1 blink every session.' },
        graffiata: { name: 'Scratched Lens', desc: 'Cards of value 1 and 2 are worth 4.' }
      },
      SPECIALS: {
        lacrima: { name: 'TEAR', note: 'Takes the colour of the card before it', foot: '~ TEAR ~ ' },
        battito: { name: 'BLINK', note: 'Reshuffles your hand. Does not go in the row', foot: '~ BLINK ~' }
      },
      SHORT: {
        eco: 'repeats the card before', ciglio: '+2 cards next', slancio: 'counts as 2 links',
        pupilla: 'next one is x2', lampo: 'moves the gaze here', bicolore: 'counts as 2 colours',
        lacrima: 'continues any chain', battito: 'new hand'
      },
      EFFECTS: {
        eco: { label: '  ~ECHO~ ', name: 'Echo', desc: 'Also adds the points of the card before it.' },
        ciglio: { label: ' LASH+2  ', name: 'Lash', desc: 'Next blink you draw 2 extra cards.' },
        slancio: { label: ' SURGE+1 ', name: 'Surge', desc: 'Counts as 2 chain links: it and every later card in the same chain go up by 1.' },
        pupilla: { label: 'PUPIL x2 ', name: 'Pupil', desc: 'The card placed after it is worth double.' },
        lampo: { label: ' FLASH!  ', name: 'Flash', desc: 'This blink, the eye looks at this card\'s colour.' },
        bicolore: { label: 'TWO-TONE ', name: 'Two-tone', desc: 'Has two colours: continues a chain of either.' }
      },
      GIFTS: {
        eco: { name: 'Echo in the deck', desc: 'Start with a cyan 3 Echo card.' },
        pupilla: { name: 'Pupil in the deck', desc: 'Start with an amber 4 Pupil card.' },
        lente: { name: 'Lens in your pocket', desc: 'Start with a random lens.' },
        lacrime: { name: 'Tears saved up', desc: 'Start with 15 tears for the first Optician.' },
        bicolore: { name: 'Double colour', desc: 'Start with two Two-tone cards.' }
      },
      EXPR: {
        neutro: { label: 'IS WATCHING' }, allegro: { label: 'IS CHEERFUL' }, ride: { label: 'LAUGHS AT YOU' },
        nervoso: { label: 'IS NERVOUS' }, arrabbiato: { label: 'IS ANGRY' }, furia: { label: 'IS FURIOUS' },
        piange: { label: 'IS CRYING' }, fissa: { label: 'STARES AT YOU' }, sbadiglio: { label: 'IS YAWNING' }, paura: { label: 'IS AFRAID' }, crollo: { label: 'HAS COLLAPSED' }
      },
      LINES: {
        start: [
          'Usually I am the one who watches. Let us see who gives in.',
          'I have seen a lot. You will be just one more.',
          'I do not close. Closing is for the weak. I think.',
          'They always told me I am the window of the soul. Mine is doing great.',
          'Go ahead, look at me. I know who I am.',
          'Every session I think: today no one will really see me.'
        ],
        first: ['Well? Play a card. Meanwhile, I study you.'],
        weak: [
          ['That is it? And I had prepared myself.', 'You look at me, but you do not see me. Like everyone.', 'I knew it. No one gets this far.', 'What a relief, being this hard to touch.', 'Ha. I am made of harder things.'],
          ['See? I am still in control. I keep telling myself.', 'For a moment I was afraid. Only a moment.', 'Good. I can go back to pretending I am fine.'],
          ['I breathe. I did not know I was holding my breath.', 'Maybe you are getting tired of me. So am I, sometimes.', 'A truce. Strange how much I wanted one.'],
          ['Thank you. I do not even know why I thank you.', 'Slowly... I need to remember who I was.', 'Every small card is one more breath.'],
          ['If you keep this up, maybe I stay whole.', 'I have nothing left to hide. Can you see?', 'I am still holding on... but for what?']
        ],
        mid: [
          ['Hm. You grazed me. That has not happened in a long time.', 'Interesting. I did not think I had a weak spot.', 'Hey. Who told you where to look?'],
          ['I felt that. And I do not like feeling.', 'Why do you keep pushing right there?', 'I am starting to wonder what you see in me.'],
          ['It hurts. And the hurt reminds me I am alive.', 'Every colour you play is a memory coming back.', 'Stop digging inside me.'],
          ['I no longer remember how to feel nothing.', 'You are taking down my walls. One at a time.', 'And what if there is nothing underneath?'],
          ['Again... and again... please.', 'There is nothing left to hit. Only me.', 'I am out of defences. I am out of excuses.']
        ],
        strong: [
          ['HEY! No one has ever looked at me like that.', 'A lucky shot. It must be. Right?', 'Fine. That was the warm-up. For me, it was.'],
          ['How do you know where it hurts?!', 'That... that was not supposed to go this deep.', 'You saw me. You were not supposed to see me.'],
          ['STOP IT! I do not want to remember!', 'My pupil hurts. And something else.', 'Why does everyone want to see me cry?'],
          ['ENOUGH! You are looking inside me!', 'I cannot see anything. Maybe I never could.', 'I spent my life staring at others so I would not look at myself.'],
          ['So... this is what was behind it?', 'I am breaking... and it is not so terrible.', 'It hurts... but for the first time it is real.']
        ],
        beat: [
          ['I look at {c}. I choose it. I always choose.', 'I blink. Out of habit, not fear.', 'I like my iris. It reminds me I am someone.', '{c}. It makes me feel safe, do not ask why.'],
          ['I look at {c}. At least I control that.', 'A scratch. I learned not to show them.', 'Still here. Why do you stay? What are you looking for?'],
          ['I look at {c}. It was the colour of something, once.', 'Every blink weighs more. It was not like this before.', 'I wonder how long it has been since I closed my eyes.'],
          ['{c}... I stare at {c} so I do not think.', 'Breathe, eye. Did anyone teach you to breathe?', 'If I close, will you forget me?'],
          ['I cannot stop looking at {c}. Or at you.', 'Another blink. Maybe the last. Maybe that is fine.', 'I was always afraid of being seen. Here I am.']
        ],
        noia: [
          ['How boring. I thought you would be different.', 'Zzz... boredom is a way of defending yourself too.', 'You bore me. And it is more comfortable that way.'],
          ['A pause. I use it to put my defences back.', 'You tire quickly. I never tire. I think.'],
          ['A pause... I will take it, even if I should not need it.', 'I pull myself together. I am good at that.'],
          ['Thank you for the silence. It reminds me how I was.', 'I breathe. I put my pieces back in line.'],
          ['I recover a little... just a little.', 'Even a minute of darkness is a caress.']
        ],
        tier: [
          ['Everything under control. As always.'],
          ['You scratched me. Strange: I did not remember having skin.', 'A mark. The first in a long time.'],
          ['Now it hurts. And I no longer know if it is your fault.', 'No more games. You are forcing me to feel.'],
          ['I am not crying. It is just... a memory coming out.', 'There is something in my eye. Maybe it is me.'],
          ['All right. I am about to collapse. At least look at me.', 'I have nothing left to show you. Or to hide.']
        ],
        fear: ['No... not that card.', 'Wait. Let us talk about this.', 'Please. Not now.', 'I can feel it coming... do not do it.', 'I am shaking. Are you happy?'],
        empty: ['Playing nothing? Then I will watch you.', 'Silence. Silence is an answer too.', 'Are you ignoring me? No one ignores me.', 'Fine. I will wait. I know how to wait.'],
        rabbia: ['I narrow my lids. If I see less, I feel less. Four cards.'],
        win: ['...you saw me. Really. That has not happened in years.', 'I close my eyes. For the first time, not to defend myself.', 'Thank you. I do not know why I say it.', 'I am crying. And it is strange how light I feel.'],
        lost: [
          ['I knew it. No one really sees me. And that is fine.', 'My gaze holds. My gaze always holds.', 'Come back when you have learned how to look.'],
          ['I knew it. No one really sees me.', 'I held on. As always. Why do I not feel better?'],
          ['I won. So why am I shaking?', 'You came close to something. I do not know what.'],
          ['That was close... one more blink and you would have seen me.', 'I made it. I think. Do not come back. Or do.'],
          ['That was close... I was almost ready to let myself be seen.', 'I get up. But something stays cracked. You know it.']
        ],
        boss: [
          (b) => (b === 'rettile'
            ? 'Cold blood. I stopped feeling long ago. Outside my gaze, you do not exist.'
            : 'They replaced the parts that hurt. Multiplier capped at x3. Pain too.')
        ],
        shop: ['The Optician. Go ahead, buy yourself better eyes.', 'I will wait. I have time. I always have time to wait.']
      }
    }
  }
};
