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
      ["Il colore {c} e' il mio preferito. Oggi.", "Batto le palpebre. Tu perdi tempo.", "Ogni battito e' un nuovo inizio. Per me."],
      ["Il colore {c}. Mi aggrappo a quello.", "Un battito. Lo conto, come si contano le pecore.", "Dimmi che questo battito e' piu' leggero."],
      ["Fisso il colore {c} come si fissa un punto per non cadere.", "Il cuore batte. Io batto le ciglia. Siamo d'accordo.", "Ancora un battito. Ancora una domanda."],
      ["Il colore {c} si sta sbiadendo. O sono io.", "Ogni volta che sbatto le palpebre, perdo un pezzo.", "Riaprire gli occhi costa sempre di piu'."],
      ["Il colore {c}... e' l'ultima cosa a cui mi tengo.", "Batto le ciglia. Forse per dirti addio.", "Non so quanti battiti mi restano. Tu si'."]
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
      "Quella carta... la vedo. Mettila giu'.",
      "Lo so cosa stai per fare.",
      "Non farlo. Ti ho sempre guardato con rispetto.",
      "Il cuore mi batte nella pupilla.",
      "Un solo colpo. Basta un solo colpo, vero?",
      "Posso cambiare. Posso guardare altrove.",
      "Chiudo gli occhi. Non funziona. Non mi chiudo."
    ],
    empty: [
      "Una fila vuota. Coraggio o paura?",
      "Non scegli? Anche questa e' una scelta.",
      "Il vuoto ti somiglia, sai?",
      "Lo sguardo chiuso su niente. Poetico.",
      "Mi lasci in pace? Che strano regalo."
    ],
    rabbia: [],
    win: [
      "Ho smesso di guardare. Per la prima volta, ho visto.",
      "Sono stanco. Di quella stanchezza buona.",
      "Le lacrime lavano. Lo dicevano tutti. Avevano ragione.",
      "Non sono crollato. Mi sono aperto.",
      "Mi hai trovato. Ero nascosto da troppo tempo.",
      "Il buio non fa piu' paura quando qualcuno ti ha visto.",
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
      "Compra pure. Le lenti non cambiano chi sei.",
      "L'Ottico mi conosce. Non fidarti di lui.",
      "Occhiali nuovi, stesso sguardo.",
      "Prenditi il tuo tempo. Io mi ricompongo.",
      "Scegli bene. Io intanto mi asciugo."
    ]
  },
  en: {
    start: [
      "Sit down. No, stay standing. I like looking down on people.",
      "They always ask how I am. I answer by looking away.",
      "I barely slept. Eyes do not sleep, they dream wide open.",
      "I know how you play. I knew it before you arrived.",
      "Today we talk about you. I have nothing to say.",
      "Every time you come back, part of me was waiting. Tell no one.",
      "I polished my pupil for the occasion.",
      "Another round. Another chance not to be seen.",
      "Remember last time? I do. I remember everything.",
      "I have been awake forever. That is my problem."
    ],
    first: [
      "First card. The first one always says everything.",
      "Go on. Hands only shake at the beginning.",
      "Show me what is in your hand. I will show you what is in my eye."
    ],
    weak: [
      ["That tickles. I say it to be polite.", "A speck of dust. Already forgotten.", "Look: not a single tear. I am trained.", "Try again. I like watching you try."],
      ["That was almost nothing. Almost.", "I tidy myself up. You saw nothing.", "Good. Slowly. Let us stay on the surface."],
      ["Kind of you. I did not expect it.", "This one does not hurt. It feels like a wrong hug.", "You let me breathe. Why?"],
      ["A caress in the middle of the storm.", "I no longer know if I want you to stop or go on.", "Thank you for going slow."],
      ["Even the smallest hit is felt now.", "There is no difference anymore between little and a lot.", "I stay. A little longer. To see how it ends."]
    ],
    mid: [
      ["Mm. I noticed that one. I admit it.", "Not bad aim. For you.", "This is getting interesting."],
      ["Where did you learn to look like that?", "You are finding the cracks. I had forgotten them.", "Careful. I keep memories in there."],
      ["Every card is a question I do not want to answer.", "You ask who I am. I do not know either.", "It burns like light after darkness."],
      ["I built walls for years. You take them down in an afternoon.", "Stop being so precise.", "I feel transparent. I do not like it."],
      ["I am no longer sure what I am protecting.", "Hit me. I already feel everything.", "I am going out like a streetlight at dawn."]
    ],
    strong: [
      ["WHAT?! Who gave you that card?", "That did not count. Tell me it did not count.", "You caught me off guard. It will not happen again."],
      ["I felt that one in the back of my head.", "No no no. That was not planned.", "You hit something I did not know I had."],
      ["I am tearing up. It is the wind. There is no wind.", "Stop seeing what I hide!", "You opened me like a window in winter."],
      ["It hurts so much it is almost a release.", "I cannot pretend anymore. You took that too.", "Everything I buried is coming back up."],
      ["There. Now you see me. Is this what you wanted?", "I break into a thousand reflections.", "I am not afraid anymore. Just cold."]
    ],
    beat: [
      ["{c} is my favourite colour. Today.", "I blink. You waste time.", "Every blink is a new beginning. For me."],
      ["{c}. I hold on to that.", "A blink. I count it, the way you count sheep.", "Tell me this blink is lighter."],
      ["I stare at {c} the way you stare at a point so you do not fall.", "The heart beats. I blink. We agree.", "One more blink. One more question."],
      ["{c} is fading. Or I am.", "Every time I blink, I lose a piece.", "Opening my eye costs more each time."],
      ["{c}... it is the last thing I am holding on to.", "I blink. Maybe to say goodbye.", "I do not know how many blinks I have left. You do."]
    ],
    noia: [
      ["A yawn. That is the most you can get.", "While you think, I age. On purpose."],
      ["Dead time. I use it to stitch myself up.", "You stop? I do not. I rebuild."],
      ["A pause. I almost thank you for it.", "In the silence I find my pieces."],
      ["No cards. No pain. What a strange peace.", "You let me heal. Are you sure?"],
      ["I breathe slowly. One more moment like this.", "Darkness is kind, sometimes."]
    ],
    tier: [
      ["I do not crack. I am made of glances."],
      ["A thin crack. Barely visible. Is it visible?", "Something moved, inside."],
      ["Pain has a voice. It is talking over me.", "I no longer recognise myself in the reflection."],
      ["I am melting like wax near a flame.", "The tears come before the words."],
      ["I am one step from the dark. And the dark feels like home.", "I hold nothing back anymore. Not even myself."]
    ],
    fear: [
      "That card... I see it. Put it down.",
      "I know what you are about to do.",
      "Do not. I always looked at you with respect.",
      "My heart is beating in my pupil.",
      "One hit. Just one hit, right?",
      "I can change. I can look elsewhere.",
      "I close my eye. It does not work. I do not close."
    ],
    empty: [
      "An empty row. Courage or fear?",
      "Not choosing? That is a choice too.",
      "Emptiness looks like you, you know?",
      "A gaze closed on nothing. Poetic.",
      "You leave me alone? What a strange gift."
    ],
    rabbia: [],
    win: [
      "I stopped looking. For the first time, I saw.",
      "I am tired. The good kind of tired.",
      "Tears wash. Everyone said so. They were right.",
      "I did not collapse. I opened.",
      "You found me. I had been hiding too long.",
      "The dark is not scary once someone has seen you.",
      "Come back. I want to know who I will be next time."
    ],
    lost: [
      ["That is all? I overestimated you.", "My gaze does not lower. Ever."],
      ["I stay open. I stay alone.", "I won. But you almost understood me."],
      ["I held on out of habit, not strength.", "Go. Before I change my mind."],
      ["One more breath and I would have fallen. You know that, right?", "You left a mark. I will carry it."],
      ["You took me to the edge. Now I do not know how to get down.", "I won, but I am the one in pieces."]
    ],
    shop: [
      "Go on, buy. Lenses do not change who you are.",
      "The Optician knows me. Do not trust him.",
      "New glasses, same gaze.",
      "Take your time. I will pull myself together.",
      "Choose well. Meanwhile I dry my eye."
    ]
  }
};
