# L'occhio ricorda

Prototipo Godot 4 (2.5D, roguelite) costruito sull'occhio ASCII di Lo Sguardo.

**L'idea:** tutto il gioco è un unico scontro con l'occhio, in un'arena. Ogni fase è un'espressione
(ti fissa, nervoso, arrabbiato, piange, furioso) con i suoi attacchi; fra una fase e l'altra scegli una lente
(potenziamento). Se perdi ricominci da capo.
La differenza dagli altri roguelite: **la progressione fra le run è dell'occhio, non tua.** Osserva come giochi
e nella run successiva usa le tue abitudini contro di te. Per vincere devi cambiare stile.

## Cosa ricorda l'occhio
| Abitudine | Cosa fa la run dopo |
|---|---|
| Stai spesso in un angolo | Mira e piange lì, e all'inizio di ogni fase spazza quella zona ("TI RICORDO") |
| Scatti sempre nella stessa direzione | Quando scatti spara dove finiresti di solito ("TI ASPETTAVO") |
| Resti lontano | Si avvicina e manda muri di colpi dai bordi ("NON SCAPPI") |
| Gli stai addosso | Onda d'urto quando sei vicino ("TI SENTO") |
| Gli giri intorno sempre nello stesso verso | Anticipa la tua traiettoria |
| Ti fermi per sparare | Raggi più rapidi e colpi mirati quando sei fermo |

La memoria è salvata in `user://occhio_memoria.json`. Nella schermata iniziale **R** gliela fa dimenticare.

## Comandi
WASD o frecce per muoverti, mouse per mirare, clic sinistro (o J) per sparare, Spazio / Shift / clic destro per scattare.

## 2.5D
L'occhio è disegnato a caratteri in una `SubViewport` (porting semplificato di `scenes.js` + `eye-expressive.js`)
e proiettato su un piano nello spazio 3D: resta piatto ma si sposta, ruota verso di te, si inclina, piange e
si schianta sul pavimento.
Solo l'occhio è in ASCII: giocatore, arena, colpi e interfaccia hanno grafica 3D normale, così l'occhio risalta.

## Aprire il progetto
Godot 4.4 o successivo: *Importa* e scegli `occhio-ricorda/project.godot`, poi F5.

## File
- `scripts/main.gd`: arena, stati della partita, proiettili, interfaccia, lenti
- `scripts/eye_boss.gd`: l'occhio nello spazio, fasi e attacchi, attacchi della memoria
- `scripts/eye_ascii.gd`: l'occhio ASCII (palpebre, sopracciglio, iride, capillari, lacrime, crepe)
- `scripts/memoria.gd`: cosa osserva e cosa ricorda
- `scripts/player.gd`: il giocatore (una capsula luminosa)
- `tests/`: prova automatica che gioca una run e salva screenshot
  (`godot --path . res://tests/auto.tscn -- /cartella/output`; attenzione: azzera la memoria dell'occhio)
