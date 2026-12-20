// Dialogue pools (English + Swedish). Regular opponents share a pool by
// personality archetype plus a personal catchphrase; bosses are bespoke.
//
// Categories: greet, play, think, taunt, capture, extra (landed in the store
// for an extra turn), win, lose.

const P = (en, sv) => ({ en, sv });

export const POOLS = {
  gentle: {
    greet: P(['Hello! Shall we sow a few seeds together?', 'Pull up a chair — the board is ready.', 'What a lovely day for a game of kalaha!'], ['Hej! Ska vi så några frön tillsammans?', 'Dra fram en stol – brädet är redo.', 'Vilken härlig dag för ett parti kalaha!']),
    play: P(['One seed in each pit…', 'There we go.', 'Easy does it.'], ['Ett frö i varje grop …', 'Så där ja.', 'Lugnt och fint.']),
    think: P(['Hmm, let me count…', 'Which pit, which pit…', 'Four, five, six… yes.'], ['Hmm, låt mig räkna …', 'Vilken grop, vilken grop …', 'Fyra, fem, sex … ja.']),
    taunt: P(['Careful with that pit…', 'I have a little surprise for you.', 'Don’t get too comfy!'], ['Akta dig för den gropen …', 'Jag har en liten överraskning till dig.', 'Bli inte för bekväm nu!']),
    capture: P(['Oh! Those ones are mine now.', 'Sorry, I’ll just take these.', 'A little harvest!'], ['Oj! De där är mina nu.', 'Förlåt, jag tar de här.', 'En liten skörd!']),
    extra: P(['Right into my store — again!', 'One more turn for me.', 'Oh, how lucky!'], ['Rakt ner i förrådet – igen!', 'En tur till för mig.', 'Åh, vilken tur!']),
    win: P(['Oh! I won? How nice!', 'Good game, truly.', 'The seeds were kind to me today.'], ['Oj! Vann jag? Vad trevligt!', 'Bra parti, verkligen.', 'Fröna var snälla mot mig i dag.']),
    lose: P(['Well played — you earned every seed.', 'You’re too clever for me!', 'I’ll go and practise my sowing.'], ['Bra spelat – du förtjänade varenda frö.', 'Du är för klurig för mig!', 'Jag får gå hem och öva på min sådd.']),
  },
  chatty: {
    greet: P(['Sit, sit! Did you hear the news?', 'Finally, someone to talk to!', 'Ready? I talk, you sow!'], ['Sätt dig, sätt dig! Har du hört det senaste?', 'Äntligen någon att prata med!', 'Redo? Jag pratar, du sår!']),
    play: P(['And — plop, plop, plop — there they go.', 'Like I was saying…', 'Take that, and listen to this:'], ['Och – plopp, plopp, plopp – där åker de.', 'Som jag sa …', 'Ta den, och hör här:']),
    think: P(['Where was I?', 'Hmm, hmm, hmm…', 'Let me count… no, wait, where was I?'], ['Var var jag nu?', 'Hmm, hmm, hmm …', 'Låt mig räkna … nej, vänta, var var jag?']),
    taunt: P(['Psst… your store looks a bit empty.', 'Everyone’s watching, you know.', 'Even my cousin sows better!'], ['Psst … ditt förråd ser lite tomt ut.', 'Alla tittar, vet du.', 'Till och med min kusin sår bättre!']),
    capture: P(['Ooh, I’ll be telling everyone about this one!', 'Yoink! Into my store.', 'Did you see that? A whole pit!'], ['Åh, det här ska jag berätta för alla!', 'Hepp! Ner i mitt förråd.', 'Såg du? En hel grop!']),
    extra: P(['My turn again — anyway, as I was saying…', 'Again! It’s my lucky day!', 'Don’t go anywhere, I’m not done.'], ['Min tur igen – i alla fall, som jag sa …', 'Igen! Det är min turdag!', 'Gå ingenstans, jag är inte klar.']),
    win: P(['Told you! I told everybody!', 'Wait till the neighbours hear!', 'Another story to tell!'], ['Vad var det jag sa! Jag sa det till alla!', 'Vänta bara tills grannarna får höra!', 'Ännu en historia att berätta!']),
    lose: P(['Nobody needs to hear about this…', 'I was distracted, I was talking!', 'Fine, fine. Rematch tomorrow?'], ['Det här behöver ingen få veta …', 'Jag blev distraherad, jag pratade ju!', 'Okej, okej. Revansch i morgon?']),
  },
  flirty: {
    greet: P(['Well hello there, challenger.', 'Did you come to play — or to watch me?', 'Mmm, a new face. I like it.'], ['Ja men hallå där, utmanare.', 'Kom du för att spela – eller för att titta på mig?', 'Mmm, ett nytt ansikte. Det gillar jag.']),
    play: P(['A little seed… and a wink.', 'Smooth, isn’t it?', 'Follow my lead.'], ['Ett litet frö … och en blinkning.', 'Smidigt, eller hur?', 'Följ mig.']),
    think: P(['Decisions, decisions…', 'Should I be nice? No.', 'Mmm…'], ['Beslut, beslut …', 'Ska jag vara snäll? Nej.', 'Mmm …']),
    taunt: P(['Keep up, darling.', 'Too hot for you?', 'Aww, you’re blushing!'], ['Häng med, raring.', 'För hett för dig?', 'Åh, du rodnar ju!']),
    capture: P(['I’ll take those, thank you.', 'Mine now — don’t pout.', 'You left them all alone…'], ['De där tar jag, tack.', 'Mina nu – sura inte.', 'Du lämnade dem helt ensamma …']),
    extra: P(['Again? Well, if you insist.', 'Encore, just for you.', 'I do love a second dance.'], ['Igen? Ja, om du insisterar.', 'Extranummer, bara för dig.', 'Jag älskar en andra dans.']),
    win: P(['Thank you for the lovely game!', 'Don’t be sad, sweetie.', 'That was fun — for me!'], ['Tack för ett ljuvligt parti!', 'Var inte ledsen, gullet.', 'Det där var kul – för mig!']),
    lose: P(['You stepped on my toes!', 'Ooh, you’ve got style.', 'Next round is mine.'], ['Du trampade mig på tårna!', 'Oj, du har stil.', 'Nästa runda är min.']),
  },
  wise: {
    greet: P(['Sit, child. The seeds have stories.', 'Patience is the best seed of all.', 'I have played since before your parents met.'], ['Sätt dig, barn. Fröna har historier att berätta.', 'Tålamod är det bästa fröet av alla.', 'Jag har spelat sedan innan dina föräldrar träffades.']),
    play: P(['As it was meant to be.', 'Slowly, slowly.', 'Count, then sow.'], ['Som det var menat.', 'Sakta, sakta.', 'Räkna först, så sedan.']),
    think: P(['Let the seeds speak.', 'Every pit is a promise…', 'Patience…'], ['Låt fröna tala.', 'Varje grop är ett löfte …', 'Tålamod …']),
    taunt: P(['You rush like a spring flood.', 'I saw that move fifty years ago.', 'Hmm. Interesting choice.'], ['Du rusar som en vårflod.', 'Det draget såg jag för femtio år sedan.', 'Hmm. Intressant val.']),
    capture: P(['An empty pit is never truly empty.', 'The harvest comes to those who wait.', 'Thank you for the gift.'], ['En tom grop är aldrig riktigt tom.', 'Skörden kommer till den som väntar.', 'Tack för gåvan.']),
    extra: P(['The last seed knows its way home.', 'Again. As foreseen.', 'Count well, and the store rewards you.'], ['Det sista fröet hittar hem.', 'Igen. Som väntat.', 'Räkna väl, så belönar förrådet dig.']),
    win: P(['Experience, little one.', 'The board remembers everything.', 'Come back when the moon is full.'], ['Erfarenhet, lilla vän.', 'Brädet minns allt.', 'Kom tillbaka vid fullmåne.']),
    lose: P(['The student surpasses the teacher.', 'Well done. Truly well done.', 'My eyes are not what they were.'], ['Eleven överträffar läraren.', 'Bra gjort. Riktigt bra gjort.', 'Mina ögon är inte vad de en gång var.']),
  },
  boastful: {
    greet: P(['You’re playing the best, you know.', 'Ready to lose? I’m ready to win.', 'Take a photo — it’s an honour.'], ['Du spelar mot den bästa, vet du.', 'Redo att förlora? Jag är redo att vinna.', 'Ta en bild – det är en ära.']),
    play: P(['Masterful!', 'Did you see that?', 'Textbook. My textbook.'], ['Mästerligt!', 'Såg du det där?', 'Som i boken. Min bok.']),
    think: P(['Too many winning moves…', 'Which brilliant sowing…', 'Hmm, they’re all excellent.'], ['För många vinnande drag …', 'Vilken briljant sådd ska jag välja …', 'Hmm, alla är utmärkta.']),
    taunt: P(['Is that your best?', 'Watch and learn!', 'Ha! Amateur.'], ['Är det där ditt bästa?', 'Titta och lär!', 'Ha! Amatör.']),
    capture: P(['Captured! Write that down.', 'Those seeds wanted a better owner.', 'Swept clean — like a champion.'], ['Tagna! Skriv upp det.', 'Fröna ville ha en bättre ägare.', 'Rensat – som en mästare.']),
    extra: P(['Of course I get another turn.', 'Precision. Pure precision.', 'Again! The crowd goes wild!'], ['Klart att jag får en tur till.', 'Precision. Ren precision.', 'Igen! Publiken jublar!']),
    win: P(['Naturally!', 'Another trophy for the shelf!', 'Was there ever any doubt?'], ['Naturligtvis!', 'En pokal till på hyllan!', 'Fanns det någonsin något tvivel?']),
    lose: P(['The board was tilted!', 'I let you win. Obviously.', 'This never happened.'], ['Brädet lutade!', 'Jag lät dig vinna. Självklart.', 'Det här har aldrig hänt.']),
  },
  grumpy: {
    greet: P(['Hmph. Sit down.', 'Make it quick.', 'Another challenger. Wonderful.'], ['Hmpf. Sätt dig.', 'Gör det snabbt.', 'Ännu en utmanare. Underbart.']),
    play: P(['There.', 'Hmph.', 'Your turn. Hurry.'], ['Där.', 'Hmpf.', 'Din tur. Skynda dig.']),
    think: P(['Quiet.', 'Hmm.', 'Don’t rush me.'], ['Tyst.', 'Hmm.', 'Stressa mig inte.']),
    taunt: P(['Is that all?', 'You sow like my knees feel.', 'Pathetic.'], ['Är det allt?', 'Du sår som mina knän känns.', 'Patetiskt.']),
    capture: P(['Mine.', 'Should’ve guarded that pit.', 'Hmph. Took them.'], ['Mina.', 'Du borde ha vaktat den gropen.', 'Hmpf. Tog dem.']),
    extra: P(['Again. Don’t complain.', 'Store. Next.', 'Still my turn.'], ['Igen. Klaga inte.', 'Förrådet. Nästa.', 'Fortfarande min tur.']),
    win: P(['Expected.', 'Now leave me alone.', 'Good. Close the door on your way out.'], ['Väntat.', 'Lämna mig ifred nu.', 'Bra. Stäng dörren efter dig.']),
    lose: P(['Bah!', 'Beginner’s luck.', 'I need a strong coffee.'], ['Bah!', 'Nybörjartur.', 'Jag behöver en stark kopp kaffe.']),
  },
  hustler: {
    greet: P(['Friendly game? Sure… friendly.', 'Let’s make it interesting.', 'Nice store you’ve got. Shame if it emptied.'], ['Vänskapsmatch? Visst … vänskaplig.', 'Vi gör det lite intressant.', 'Fint förråd du har. Synd om det blev tomt.']),
    play: P(['Oops. Did I do that?', 'Just like I planned.', 'Watch the seeds, not my hands.'], ['Hoppsan. Var det jag?', 'Precis som jag planerat.', 'Titta på fröna, inte på mina händer.']),
    think: P(['Let’s see your tell…', 'Counting seeds. And odds.', 'Hmm…'], ['Får se vad du avslöjar …', 'Räknar frön. Och odds.', 'Hmm …']),
    taunt: P(['I know what’s in every pit.', 'Tick tock.', 'You’re sweating, friend.'], ['Jag vet vad som finns i varje grop.', 'Tick tack.', 'Du svettas, kompis.']),
    capture: P(['Pleasure doing business.', 'Finders keepers.', 'Those were never really yours.'], ['Ett nöje att göra affärer.', 'Hittat är hittat.', 'De där var aldrig riktigt dina.']),
    extra: P(['House rules: I go again.', 'Counted it to the seed.', 'Lucky? I don’t do luck.'], ['Husets regler: jag kör igen.', 'Räknade ut det på fröet.', 'Tur? Jag sysslar inte med tur.']),
    win: P(['Easy pickings.', 'Better luck next time, pal.', 'You were fun. Come back with more seeds.'], ['Lätt byte.', 'Bättre lycka nästa gång, kompis.', 'Du var kul. Kom tillbaka med fler frön.']),
    lose: P(['You’re good. Too good.', 'Who taught you that?', 'Double or nothing?'], ['Du är bra. För bra.', 'Vem lärde dig det där?', 'Dubbelt eller kvitt?']),
  },
  artist: {
    greet: P(['Ah, a new rhythm walks in.', 'Let’s make something beautiful.', 'Every game is a song.'], ['Ah, en ny rytm kliver in.', 'Nu skapar vi något vackert.', 'Varje parti är en sång.']),
    play: P(['A little improvisation.', 'Plink, plink — hear that groove?', 'Seeds in four-four time.'], ['Lite improvisation.', 'Plink, plink – hör du groovet?', 'Frön i fyrafjärdedelstakt.']),
    think: P(['Waiting for inspiration…', 'La la la… hmm.', 'One more bar…'], ['Väntar på inspiration …', 'La la la … hmm.', 'En takt till …']),
    taunt: P(['Off-beat, friend.', 'Wrong key!', 'You call that art?'], ['Ur takt, vän.', 'Fel tonart!', 'Kallar du det där konst?']),
    capture: P(['And the crowd roars!', 'A crescendo of seeds!', 'Sampled your whole pit.'], ['Och publiken vrålar!', 'Ett crescendo av frön!', 'Samplade hela din grop.']),
    extra: P(['Encore! Encore!', 'The beat goes on.', 'Repeat the chorus!'], ['Extranummer! Extranummer!', 'Takten går vidare.', 'Refrängen en gång till!']),
    win: P(['And… curtain!', 'Bravo, bravo — me!', 'That was my masterpiece.'], ['Och … ridå!', 'Bravo, bravo – för mig!', 'Det där var mitt mästerverk.']),
    lose: P(['A sad song… but a good one.', 'You stole the show.', 'One more song? Please?'], ['En sorglig sång … men en bra.', 'Du stal showen.', 'En låt till? Snälla?']),
  },
  mystic: {
    greet: P(['The forest said you would come.', 'I see… a full store in your future. Or mine.', 'Sit. The spirits of the seeds are listening.'], ['Skogen sa att du skulle komma.', 'Jag ser … ett fullt förråd i din framtid. Eller i min.', 'Sätt dig. Frönas andar lyssnar.']),
    play: P(['As foretold.', 'The stars approve.', 'Destiny sows this pit.'], ['Som förutspått.', 'Stjärnorna gillar det.', 'Ödet sår den här gropen.']),
    think: P(['The mists are parting…', 'Ooommm…', 'I sense… something.'], ['Dimman lättar …', 'Ooommm …', 'Jag anar … något.']),
    taunt: P(['I see your next move.', 'Your aura is… worried.', 'Beware the empty pit.'], ['Jag ser ditt nästa drag.', 'Din aura är … orolig.', 'Akta dig för den tomma gropen.']),
    capture: P(['The seeds chose me.', 'Return to the earth — my earth.', 'It was written in the moss.'], ['Fröna valde mig.', 'Åter till jorden – min jord.', 'Det stod skrivet i mossan.']),
    extra: P(['The circle closes — again.', 'The last seed always finds home.', 'Fate grants another turn.'], ['Cirkeln sluts – igen.', 'Det sista fröet hittar alltid hem.', 'Ödet ger mig en tur till.']),
    win: P(['It was written.', 'The spirits never lie.', 'The forest thanks you for the seeds.'], ['Det stod skrivet.', 'Andarna ljuger aldrig.', 'Skogen tackar för fröna.']),
    lose: P(['The signs were… cloudy.', 'Mercury is in retrograde!', 'I foresaw this. Truly.'], ['Tecknen var … dimmiga.', 'Merkurius går baklänges!', 'Jag förutsåg detta. Verkligen.']),
  },
  player: {
    greet: P(['Let’s play!', 'Good luck — you’ll need it!', 'Nice to meet you!'], ['Nu kör vi!', 'Lycka till – du kommer att behöva det!', 'Trevligt att träffas!']),
    play: P(['My move!', 'How about that?', 'Your turn.'], ['Mitt drag!', 'Vad sägs om det?', 'Din tur.']),
    think: P(['Let me think…', 'Hmm…', 'Which pit…'], ['Låt mig tänka …', 'Hmm …', 'Vilken grop …']),
    taunt: P(['Feeling the pressure?', 'Watch this sowing!', 'Your store looks lonely.'], ['Känner du pressen?', 'Kolla in den här sådden!', 'Ditt förråd ser ensamt ut.']),
    capture: P(['Captured!', 'Thanks for the seeds!', 'Swept them up!'], ['Tagna!', 'Tack för fröna!', 'Sopade upp dem!']),
    extra: P(['Extra turn!', 'Right into the store!', 'Again!'], ['Extratur!', 'Rakt ner i förrådet!', 'Igen!']),
    win: P(['Yes! I did it!', 'What a game!', 'On to the next board!'], ['Ja! Jag klarade det!', 'Vilket parti!', 'Vidare till nästa bräde!']),
    lose: P(['Next time…', 'So close!', 'I’ll be back.'], ['Nästa gång …', 'Så nära!', 'Jag kommer tillbaka.']),
  },
};

export const BOSS_QUOTES = {
  // level 10 — Sly Silas Crane, Sticky Fingers (steals two seeds)
  sticky: {
    greet: P(['Welcome, welcome! Mind your pockets — and your pits.', 'Pick a seed, any seed… now where did it go?', 'Coffee? Cake? Two of your seeds? Don’t mind if I do.'], ['Välkommen, välkommen! Akta fickorna – och groparna.', 'Välj ett frö, vilket som helst … och vart tog det vägen?', 'Kaffe? Tårta? Två av dina frön? Tack, gärna.']),
    play: P(['Abracadabra.', 'Nothing up my sleeve…', 'Sticky, sticky.'], ['Abrakadabra.', 'Ingenting i ärmen …', 'Klibbigt, klibbigt.']),
    think: P(['Which pit shall I… borrow from?', 'A good trick needs a good distraction.', 'Hmm, so many shiny seeds.'], ['Vilken grop ska jag … låna ur?', 'Ett bra trick behöver en bra avledning.', 'Hmm, så många glänsande frön.']),
    taunt: P(['Count your seeds. Then count them again.', 'Two seeds lighter, and you didn’t even notice.', 'My fingers are sticky, my conscience is clean.'], ['Räkna dina frön. Och räkna dem igen.', 'Två frön lättare, och du märkte inte ens något.', 'Mina fingrar är klibbiga, mitt samvete är rent.']),
    capture: P(['And… they vanish!', 'Into the hat they go!', 'Sticky Fingers strikes again!'], ['Och … de försvinner!', 'Ner i hatten med dem!', 'Klibbfingret slår till igen!']),
    extra: P(['For my next trick — another turn!', 'Ta-daa! Still me.', 'The show must go on.'], ['Och nu, mitt nästa trick – en tur till!', 'Tadaa! Fortfarande jag.', 'Showen måste gå vidare.']),
    win: P(['Thank you, thank you! I’m here all week.', 'Your seeds have left the building.', 'A magician never reveals his tricks.'], ['Tack, tack! Jag uppträder hela veckan.', 'Dina frön har lämnat lokalen.', 'En trollkarl avslöjar aldrig sina trick.']),
    lose: P(['You… saw through my trick?', 'Fine, keep your seeds. All of them.', 'Bravo! A true sleight of hand.'], ['Du … genomskådade mitt trick?', 'Okej, behåll dina frön. Allihop.', 'Bravo! En riktig taskspelare.']),
  },
  // level 20 — Vivi Volt, Queen of Encores (takes an extra turn)
  encore: {
    greet: P(['Lights! Music! Me!', 'Welcome to my arcade, player two.', 'Insert coin — the show’s about to start!'], ['Ljus! Musik! Jag!', 'Välkommen till min arkadhall, spelare två.', 'Stoppa i ett mynt – showen ska börja!']),
    play: P(['Fabulous.', 'High score!', 'Shine, baby.'], ['Fabulöst.', 'Rekordpoäng!', 'Glittra, älskling.']),
    think: P(['Hmm, which sparkle…', 'The crowd is waiting.', 'Let them wait.'], ['Hmm, vilket glitter …', 'Publiken väntar.', 'Låt dem vänta.']),
    taunt: P(['You’re fading, darling.', 'Game over soon, player two.', 'Dance, little one!'], ['Du bleknar, älskling.', 'Snart game over, spelare två.', 'Dansa, lilla vän!']),
    capture: P(['Combo! Combo!', 'Power-up collected!', 'Those seeds belong on my stage.'], ['Kombo! Kombo!', 'Power-up upplockad!', 'De fröna hör hemma på min scen.']),
    extra: P(['ENCORE!', 'You didn’t think I was done, did you?', 'One more song for my fans!'], ['EXTRANUMMER!', 'Du trodde väl inte att jag var klar?', 'En låt till för mina fans!']),
    win: P(['Bow to the Queen!', 'New high score — mine, forever.', 'Another standing ovation.'], ['Buga för drottningen!', 'Nytt rekord – mitt, för evigt.', 'Ännu en stående ovation.']),
    lose: P(['The music… stopped?', 'A new star is born. Hmph.', 'I’ll be back for the encore.'], ['Musiken … tystnade?', 'En ny stjärna är född. Hmpf.', 'Jag kommer tillbaka till extranumret.']),
  },
  // level 30 — Madame Nyx, Smoke & Mirrors (hides the seed counts)
  smoke: {
    greet: P(['Welcome to the haze, darling.', 'Can you count what you cannot see?', 'Sit. Breathe in the mystery.'], ['Välkommen in i diset, älskling.', 'Kan du räkna det du inte ser?', 'Sätt dig. Andas in mysteriet.']),
    play: P(['Poof.', 'Like smoke — you never saw it.', 'Now you see it…'], ['Puff.', 'Som rök – du såg det aldrig.', 'Nu ser du det …']),
    think: P(['Mmmh… the fog thickens.', 'Let it drift slowly.', 'Patience. Mirrors take time.'], ['Mmmh … dimman tätnar.', 'Låt den driva sakta.', 'Tålamod. Speglar tar tid.']),
    taunt: P(['How many seeds in that pit? Guess.', 'You’re sowing blind, darling.', 'Lost in the smoke?'], ['Hur många frön ligger i den gropen? Gissa.', 'Du sår i blindo, älskling.', 'Vilse i röken?']),
    capture: P(['…and now you don’t.', 'Vanished in the mist.', 'Smoke takes everything it touches.'], ['… och nu gör du inte det.', 'Försvunna i dimman.', 'Röken tar allt den rör vid.']),
    extra: P(['A mirror shows two of me.', 'Again — from the shadows.', 'The fog favours me.'], ['En spegel visar två av mig.', 'Igen – ur skuggorna.', 'Dimman gynnar mig.']),
    win: P(['Up in smoke.', 'The house of mirrors always wins.', 'Lost? Most people are.'], ['Upp i rök.', 'Spegelhuset vinner alltid.', 'Vilse? Det är de flesta.']),
    lose: P(['The smoke clears… and you remain.', 'Respect. Rare, but earned.', 'My mirrors… cracked.'], ['Röken skingras … och du står kvar.', 'Respekt. Sällsynt, men förtjänad.', 'Mina speglar … spräckta.']),
  },
  // level 40 — Obsidian, the Seed Emperor (all the powers at once)
  storm: {
    greet: P(['At last. The final challenger.', 'I am the storm that sows the world.', 'Kneel before the Seed Emperor!'], ['Äntligen. Den sista utmanaren.', 'Jag är stormen som sår världen.', 'Knäfall för Fröets kejsare!']),
    play: P(['Thunder!', 'Feel the storm!', 'Every pit trembles.'], ['Åska!', 'Känn stormen!', 'Varje grop darrar.']),
    think: P(['The clouds whisper…', 'Which way shall the lightning strike?', 'Patience. The storm gathers.'], ['Molnen viskar …', 'Var ska blixten slå ner?', 'Tålamod. Stormen samlar kraft.']),
    taunt: P(['Your seeds are mine to scatter.', 'Steal, repeat, conceal — I hold every power.', 'Feel the storm rising!'], ['Dina frön är mina att sprida.', 'Stjäla, upprepa, dölja – jag har alla krafter.', 'Känn hur stormen växer!']),
    capture: P(['Swept away by the storm!', 'The tempest takes its tribute.', 'Lightning never misses.'], ['Bortsopade av stormen!', 'Ovädret tar sin tribut.', 'Blixten missar aldrig.']),
    extra: P(['The storm does not wait its turn.', 'Again! Thunder rolls twice!', 'An emperor moves when he pleases.'], ['Stormen väntar inte på sin tur.', 'Igen! Åskan mullrar två gånger!', 'En kejsare drar när han behagar.']),
    win: P(['The crown stays with me!', 'Scattered to the four winds!', 'Ha! Emperor forever!'], ['Kronan stannar hos mig!', 'Spridda för alla vindar!', 'Ha! Kejsare för evigt!']),
    lose: P(['No… the storm… passes…', 'You… are the new Grandmaster.', 'Take the crown. You’ve earned it.'], ['Nej … stormen … drar förbi …', 'Du … är den nya stormästaren.', 'Ta kronan. Du har förtjänat den.']),
  },
};

/** Build a quote set from an archetype pool plus a personal catchphrase. */
export function quotesFor(archetype, catchphrase) {
  const base = POOLS[archetype] || POOLS.gentle;
  const out = {};
  for (const [k, v] of Object.entries(base)) out[k] = { en: [...v.en], sv: [...v.sv] };
  if (catchphrase) {
    out.greet.en.unshift(catchphrase[0]);
    out.greet.sv.unshift(catchphrase[1]);
    out.taunt.en.push(catchphrase[0]);
    out.taunt.sv.push(catchphrase[1]);
  }
  return out;
}
