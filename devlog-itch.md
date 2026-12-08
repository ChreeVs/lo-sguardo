# The gaze cycle, skippable sessions and a big rebalance

This update changes how a run is paced. Sessions now come in cycles, you can skip some of them for a reward, the Eye talks back while you think, and I rebalanced most of the game after simulating about 27,000 runs.

## The gaze cycle

Sessions now come in groups of 4, and the Eye looks at you a little harder in each one:

1. Distracted gaze: low threshold (70% of normal).
2. Attentive gaze (90%).
3. Fixed gaze: high threshold (105%).
4. A special eye, from session 8 on (115%). Before session 8 this slot is a third fixed gaze.

The name of the current gaze shows when a session starts, so you know what is coming before you play a card.

## Skipping sessions

From session 5, at the start of each cycle you make one choice: play both easy sessions, skip the distracted one, or skip both. Each skipped session pays out right away. The reward is one of these:

- 15 tears, plus 2 for every session you have reached
- an effect card worth 6 to 8
- a lens
- 3 extra discards in the next session

You still visit the Optician after skipping, so you can spend what you just got. The fixed gaze and the special eye can never be skipped.

In my simulations, skipping now ends up about as good as playing. Before this change it was a small loss, because you also missed the shop.

## The Eye talks while you play

The Eye used to speak only when you hit it. Now it also comments when you take too long, when you play a card and when you rearrange your row. When you stall: "Everyone thinks they are strategic. Then they play violet." When you shuffle your row around: "Rearranging your cards won't rearrange your life."

The blink counter is bigger now and turns red on your last blink. When a session is about to end, the Eye stares at you, furious.

## Rebalance

I wrote a bot that tries every possible order of the cards in its hand and plays the best one, then had it play thousands of runs on the real game rules. Three problems stood out. Sessions 1 to 7 almost never ended a run. From session 11 the difficulty jumped like a wall. And Gaze 8, the hardest difficulty, was close to impossible: the bot beat the first special eye in 1% of runs.

### Difficulty curve

Sessions 3 to 7 ask for a bit more, and after session 8 the threshold grows by 12% per session instead of 16%. Losing at session 12 went from 70% to 58% for the bot.

### Gaze 8

You still get 3 blinks instead of 4, but thresholds are 25% lower. The bot now beats the first special eye in 21% of runs, just below Gaze 7.

### Eyes

- Child Eye: after every blink the bar drops by 5% instead of 10%. It was meant to be the easy eye, and the healing used to cancel out its lower thresholds.
- Blind Eye: its bonus now starts at x2 chain instead of x3. It was winning half of its fights.

### Lenses that were too strong

- Black Monocle: the first card is worth x3 instead of x4. It was the best lens in the game, cursed or not.
- Glass Eye: cards outside the gaze are worth half instead of three quarters.
- Engraved Lens: +2 instead of +3.

### Lenses that were too weak

- Sunglasses: every card is worth +1, and neither boredom nor rage affects you.
- False Lashes: you hold 6 cards instead of getting an extra discard.
- Prism: +40 when a chain reaches 4 cards instead of 5.
- Heavy Lens: still +2 blinks, but now the row has one slot fewer instead of you holding 4 cards.
- Tear Lens: 7 extra tears per win instead of 4.
- Scratched Lens: cards of value 1 and 2 are worth 5 instead of 4.

### Gifts

- Dark Pact no longer comes with 10 tears.
- Double Colour gives two Two-tone cards worth 5 instead of 3.
- Glistening Eye gives +2 discards instead of +1.

## Clearer card text

I checked every card, lens and eye description against the code. A few of them were wrong:
- The Blink card said it reshuffles your hand. It discards your hand and you draw a new one.
- Lash said you draw 7 cards. Your hand fills up to 7.
- The Tired Eye's tear bonus now refers to the blink counter you can see on screen.

Others were hard to follow. Surge used to say it "counts as 2 links", a word the game never explains. Now it says the chain goes up by 2. Lenses that change the multiplier now say "+1 to the multiplier" instead of "the chain is worth +1".

The Eye's English lines also read more naturally now. Before, it never used contractions, so it sounded like a translation.

Thanks for playing. If something feels unfair or a description still confuses you, tell me in the comments.
