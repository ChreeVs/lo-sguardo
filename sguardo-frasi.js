// LO SGUARDO — frasi in piu' dell'occhio, aggiunte in coda a quelle base.
// Stessa forma in italiano e in inglese: ogni frase ha la sua gemella nella stessa posizione,
// cosi' il glossario sblocca la stessa frase in tutte e due le lingue.
// Le categorie a livelli hanno 5 liste: 0 intatto ... 4 a pezzi.
window.SGUARDO_MORE_LINES = {
  it: {
    start: [
      "Siediti. Anzi no, resta in piedi. Mi piace guardare dall'alto.",
      "Mi chiedono sempre come sto. Io rispondo guardando altrove.",
      "Ho dormito poco. Gli occhi non dormono, sognano aperti.",
      "Conosco il tuo modo di giocare. Lo conosco da prima che arrivassi.",
      "Oggi parliamo di te. Io non ho niente da dire.",
      "Ogni volta che torni, un po' ti aspetto. Non dirlo a nessuno.",
      "Ho lucidato la pupilla per l'occasione.",
      "Un altro giro. Un'altra occasione per non farmi vedere.",
      "Ricordi l'ultima volta? Io si'. Io ricordo tutto.",
      "Sono sveglio da sempre. E' questo il mio problema."
    ],
    first: [
      "Prima carta. La prima dice sempre tutto.",
      "Coraggio. Le mani tremano solo all'inizio.",
      "Fammi vedere cosa hai in mano. Io ti faccio vedere cosa ho negli occhi."
    ],
    weak: [
      ["Mi fai il solletico. Lo dico per gentilezza.", "Un granello di polvere. L'ho gia' dimenticato.", "Guarda: nemmeno una lacrima. Sono allenato.", "Prova ancora. Mi piace vederti provare."],
      ["Questo era quasi niente. Quasi.", "Mi rimetto in ordine. Tu non hai visto niente.", "Bene cosi'. Piano. Restiamo in superficie."],
      ["Gentile, da parte tua. Non me lo aspettavo.", "Questa non fa male. Sembra un abbraccio sbagliato.", "Mi lasci respirare. Perche'?"],
      ["Una carezza in mezzo alla tempesta.", "Non so piu' se voglio che tu smetta o che continui.", "Ti ringrazio di andare piano."],
      ["Anche il colpo piu' piccolo adesso si sente.", "Non c'e' piu' differenza tra poco e tanto.", "Resto. Ancora un po'. Per vedere come finisce."]
    ],
    mid: [
      ["Mh. Questo l'ho notato. Lo ammetto.", "Mira niente male. Per essere te.", "Comincia a farsi interessante."],
      ["Dove hai imparato a guardare cosi'?", "Stai trovando le crepe. Me le ero dimenticate.", "Piano. Ho dei ricordi li' dentro."],
      ["Ogni carta e' una domanda a cui non voglio rispondere.", "Mi chiedi chi sono. Non lo so neanche io.", "Brucia come la luce dopo il buio."],
      ["Ho costruito muri per anni. Tu li smonti in un pomeriggio.", "Smetti di essere cosi' preciso.", "Mi sento trasparente. Non mi piace."],
      ["Non sono piu' sicuro di cosa sto proteggendo.", "Colpisci. Tanto sento gia' tutto.", "Mi sto spegnendo come un lampione all'alba."]
    ],
    strong: [
      ["COSA?! Chi ti ha dato quella carta?", "Non contava. Dimmi che non contava.", "Mi hai preso di sorpresa. Non succedera' piu'."],
      ["Questa l'ho sentita fino alla nuca.", "No no no. Non era previsto.", "Hai colpito qualcosa che non sapevo di avere."],
      ["Sto lacrimando. E' il vento. Non c'e' vento.", "Smettila di vedere quello che nascondo!", "Mi hai aperto come una finestra in inverno."],
      ["Fa cosi' male che quasi e' una liberazione.", "Non posso piu' fingere. Mi hai tolto anche quello.", "Tutto quello che ho sepolto sta tornando su."],
      ["Ecco. Adesso mi vedi. Era questo che volevi?", "Mi rompo in mille riflessi.", "Non ho piu' paura. Ho solo freddo."]
    ],
    beat: [
      ["Seconda fila. La prima l'ho gia' dimenticata.", "Batto le palpebre. Tu perdi tempo.", "Le carte in attesa ti guardavano. Te ne sei accorto?"],
      ["Una fila ancora. Mi aggrappo a quello.", "Due file. Le conto, come si contano le pecore.", "Dimmi che questa fila e' piu' leggera."],
      ["Fisso le tue carte come si fissa un punto per non cadere.", "Il cuore batte. Io batto le ciglia. Siamo d'accordo.", "Ancora una fila. Ancora una domanda."],
      ["La prima fila si sta sbiadendo. O sono io.", "Ogni volta che sbatto le palpebre, perdo un pezzo.", "Riaprire gli occhi costa sempre di piu'."],
      ["Quest'ultima fila e' l'ultima cosa a cui mi tengo.", "Batto le ciglia. Forse per dirti addio.", "Non so quante file reggo ancora. Tu si'."]
    ],
    noia: [
      ["Sbadiglio. E' il massimo che riesci a ottenere.", "Mentre pensi, io invecchio. Di proposito."],
      ["Tempo morto. Lo uso per ricucirmi.", "Ti fermi? Io no. Io ricostruisco."],
      ["Una pausa. Quasi la ringrazio.", "Nel silenzio ritrovo i miei pezzi."],
      ["Niente carte. Niente dolore. Che pace strana.", "Mi lasci guarire. Sei sicuro?"],
      ["Respiro piano. Ancora un attimo cosi'.", "Il buio e' gentile, a volte."]
    ],
    tier: [
      ["Io non mi incrino. Io sono fatto di sguardi."],
      ["Una crepa sottile. Si vede appena. Si vede?", "Qualcosa si e' mosso, dentro."],
      ["Il dolore ha una voce. Sta parlando sopra di me.", "Non mi riconosco piu' nel riflesso."],
      ["Mi sto sciogliendo come cera vicino al fuoco.", "Le lacrime arrivano prima delle parole."],
      ["Sono a un passo dal buio. E il buio sembra casa.", "Non trattengo piu' niente. Nemmeno me."]
    ],
    fear: [
      "Quella carta... no. Tienila in mano.",
      "Lo so cosa stai per fare.",
      "Non farlo. Ti ho sempre guardato con rispetto.",
      "Il cuore mi batte nella pupilla.",
      "Una fila sola. Basta una fila sola, vero?",
      "Posso cambiare. Posso guardare altrove.",
      "Chiudo gli occhi. Non funziona. Non mi chiudo."
    ],
    empty: [
      "Una fila vuota. Coraggio o paura?",
      "Non scegli? Allora decido io cosa pensare di te.",
      "Il vuoto ti somiglia, sai?",
      "Lo sguardo chiuso su niente. Poetico.",
      "Mi lasci in pace? Che strano regalo."
    ],
    rabbia: [],
    win: [
      "Ho smesso di guardare. Per la prima volta, ho visto.",
      "Sono stanco. Di quella stanchezza buona.",
      "Le lacrime lavano. Lo dicevano tutti. Avevano ragione.",
      "Crollato, dicono. A me sembra di aver aperto una porta.",
      "Mi hai trovato. Ero nascosto da troppo tempo.",
      "Adesso che mi hai visto, il buio mi sembra solo buio.",
      "Torna. Voglio sapere chi saro' la prossima volta."
    ],
    lost: [
      ["Tutto qui? Ti avevo sopravvalutato.", "Il mio sguardo non si abbassa. Mai."],
      ["Resto aperto. Resto solo.", "Ho vinto. Ma tu mi hai quasi capito."],
      ["Ho retto per abitudine, non per forza.", "Vai. Prima che cambi idea."],
      ["Ancora un respiro e sarei caduto. Lo sai, vero?", "Mi hai lasciato il segno. Lo portero'."],
      ["Mi hai portato sull'orlo. Ora non so piu' scendere.", "Ho vinto, ma sono io quello in pezzi."]
    ],
    shop: [
      "Scegli pure. I jolly non cambiano chi sei.",
      "L'Ottico mi conosce. Non fidarti di lui.",
      "Un jolly nuovo, stesso sguardo.",
      "Prenditi il tuo tempo. Io mi ricompongo.",
      "Scegli bene. Io intanto mi asciugo."
    ]
  },
  en: {
    start: [
      "Sit down. No, stay standing. I like looking down on people.",
      "They always ask how I am. I answer by looking away.",
      "I barely slept. Eyes don't sleep, they dream wide open.",
      "I know how you play. I knew it before you arrived.",
      "Today we talk about you. I have nothing to say.",
      "Every time you come back, part of me was waiting. Tell no one.",
      "I polished my pupil for the occasion.",
      "Another round. Another chance not to be seen.",
      "Remember last time? I do. I remember everything.",
      "I've been awake forever. That's my problem."
    ],
    first: [
      "First card. The first one always says everything.",
      "Go on. Hands only shake at the beginning.",
      "Show me what is in your hand. I'll show you what is in my eye."
    ],
    weak: [
      ["That tickles. I say it to be polite.", "A speck of dust. Already forgotten.", "Look: not a single tear. I'm trained.", "Try again. I like watching you try."],
      ["That was almost nothing. Almost.", "I tidy myself up. You saw nothing.", "Good. Slowly. Let's stay on the surface."],
      ["Kind of you. I didn't expect it.", "This one doesn't hurt. It feels like a wrong hug.", "You let me breathe. Why?"],
      ["A caress in the middle of the storm.", "I no longer know if I want you to stop or go on.", "Thank you for going slow."],
      ["Even the smallest hit is felt now.", "There's no difference anymore between little and a lot.", "I stay. A little longer. To see how it ends."]
    ],
    mid: [
      ["Mm. I noticed that one. I admit it.", "Not bad aim. For you.", "This is getting interesting."],
      ["Where did you learn to look like that?", "You're finding the cracks. I'd forgotten them.", "Careful. I keep memories in there."],
      ["Every card is a question I don't want to answer.", "You ask who I am. I don't know either.", "It burns like light after darkness."],
      ["I built walls for years. You take them down in an afternoon.", "Stop being so precise.", "I feel transparent. I don't like it."],
      ["I'm no longer sure what I'm protecting.", "Hit me. I already feel everything.", "I'm going out like a streetlight at dawn."]
    ],
    strong: [
      ["WHAT?! Who gave you that card?", "That didn't count. Tell me it didn't count.", "You caught me off guard. It won't happen again."],
      ["I felt that one in the back of my head.", "No no no. That wasn't planned.", "You hit something I didn't know I had."],
      ["I'm tearing up. It's the wind. There's no wind.", "Stop seeing what I hide!", "You opened me like a window in winter."],
      ["It hurts so much it's almost a release.", "I can't pretend anymore. You took that too.", "Everything I buried is coming back up."],
      ["There. Now you see me. Is this what you wanted?", "I break into a thousand reflections.", "I'm not afraid anymore. Just cold."]
    ],
    beat: [
      ["Second row. I've already forgotten the first.", "I blink. You waste time.", "The waiting cards were watching you. Did you notice?"],
      ["One more row. I hold on to that.", "Two rows. I count them, the way you count sheep.", "Tell me this row is lighter."],
      ["I stare at your cards the way you stare at a point so you don't fall.", "The heart beats. I blink. We agree.", "One more row. One more question."],
      ["The first row is fading. Or I am.", "Every time I blink, I lose a piece.", "Opening my eye costs more each time."],
      ["This last row is the last thing I'm holding on to.", "I blink. Maybe to say goodbye.", "I don't know how many rows I can take. You do."]
    ],
    noia: [
      ["A yawn. That's the most you can get.", "While you think, I age. On purpose."],
      ["Dead time. I use it to stitch myself up.", "You stop? I don't. I rebuild."],
      ["A pause. I almost thank you for it.", "In the silence I find my pieces."],
      ["No cards. No pain. What a strange peace.", "You let me heal. Are you sure?"],
      ["I breathe slowly. One more moment like this.", "Darkness is kind, sometimes."]
    ],
    tier: [
      ["I don't crack. I'm made of glances."],
      ["A thin crack. Barely visible. Is it visible?", "Something moved, inside."],
      ["Pain has a voice. It's talking over me.", "I no longer recognise myself in the reflection."],
      ["I'm melting like wax near a flame.", "The tears come before the words."],
      ["I'm one step from the dark. And the dark feels like home.", "I hold nothing back anymore. Not even myself."]
    ],
    fear: [
      "That card... no. Keep it in your hand.",
      "I know what you're about to do.",
      "Don't. I always looked at you with respect.",
      "My heart is beating in my pupil.",
      "One row. Just one row, right?",
      "I can change. I can look elsewhere.",
      "I close my eye. It doesn't work. I don't close."
    ],
    empty: [
      "An empty row. Courage or fear?",
      "Not choosing? Then I'll decide what to think of you.",
      "Emptiness looks like you, you know?",
      "A gaze closed on nothing. Poetic.",
      "You leave me alone? What a strange gift."
    ],
    rabbia: [],
    win: [
      "I stopped looking. For the first time, I saw.",
      "I'm tired. The good kind of tired.",
      "Tears wash. Everyone said so. They were right.",
      "Collapsed, they call it. To me it feels like opening a door.",
      "You found me. I had been hiding too long.",
      "Now that you've seen me, the dark just looks dark.",
      "Come back. I want to know who I'll be next time."
    ],
    lost: [
      ["That's all? I overestimated you.", "My gaze doesn't lower. Ever."],
      ["I stay open. I stay alone.", "I won. But you almost understood me."],
      ["I held on out of habit, not strength.", "Go. Before I change my mind."],
      ["One more breath and I would have fallen. You know that, right?", "You left a mark. I'll carry it."],
      ["You took me to the edge. Now I don't know how to get down.", "I won, but I'm the one in pieces."]
    ],
    shop: [
      "Go on, choose. Jokers don't change who you are.",
      "The Optician knows me. Don't trust him.",
      "A new joker, same gaze.",
      "Take your time. I'll pull myself together.",
      "Choose well. Meanwhile I dry my eye."
    ]
  }
};
