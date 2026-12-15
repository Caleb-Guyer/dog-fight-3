/* Original music for the five large arenas. The two-note train call moves
   between the lead and the bells as the last stock comes into play. */
(() => {
  'use strict';
  if(!window.YardScore)return;
  const {score}=window.YardScore;
  const route=[0,1,2,3,0,1,2,4,5,6,7,8,0,1,2,9];
  score('viaduct','Lamps Along the Line',134,.06,'bell','R..F.O.F','.t.f..t.','k.h.s.hh',`G2 B4 - D5 . E5 - D5 B4
    D3 A4 - . F#4 A4 . D5 .
    E3m G5 F#5 E5 . B4 - G4 A4
    C3 C5 - B4 A4 G4 . D4 .
    D3 D5 - A4 - F#4 . A4 B4
    C3 E5 . E5 G5 - E5 D5 .
    G2 B4 . D5 B4 - . G4 A4
    A2m C5 - E5 . A5 G5 E5 .
    D3 F#5 . D5 A4 - . A4 .
    G2 D5 B4 A4 . G4 - - .`,route);
  score('foundry','Pig Iron',156,0,'pulse','R.RF..OR','..t..ft.','kkh.s.kh',`D3m D4 A4 . A4 F4 . E4 D4
    Bb2 F4 . D5 . C5 A4 . F4
    G2m D4 G4 . G4 Bb4 . A4 G4
    A2 E4 C#5 - A4 . G4 E4 .
    A2 E5 . E5 D5 C#5 - A4 .
    F2 C5 A4 F4 . C5 . D5 .
    C3 E5 - G4 . C5 G4 E4 .
    Bb2 Bb4 . A4 G4 F4 - D4 .
    A2 E4 . A4 . C#5 A4 E4 .
    D3m D5 . A4 D5 . . D4 .`,route);
  score('signal','Clear to Cross',146,.04,'horn','R.F..F.O','..f.t..t','k.hs..sh',`E3 E4 . B4 - . G#4 A4 B4
    A2 C#5 . A4 E4 - . A4 .
    E3 E4 . B4 - . G#4 B4 E5
    B2 D#5 - F#5 D#5 B4 - . .
    B2 F#5 - D#5 - B4 . F#4 .
    C#3m G#4 . C#5 E5 - . E5 .
    A2 E5 . C#5 B4 A4 - E4 .
    F#2m F#4 A4 C#5 . A4 F#4 . A4
    B2 B4 . D#5 - F#5 . B4 .
    E3 G#5 F#5 E5 . B4 . E4 .`,route);
  score('wharf','Two Boat Shuffle',114,.14,'reed','R..F..','.t..f.','k.hs.h',`D3 A4 D5 - F#5 E5 D5
    G2 B4 - G4 D4 . G4
    D3 A4 D5 - A5 G5 F#5
    A2 E5 - C#5 A4 . .
    A2 E5 . E5 A5 - .
    B2m D5 . B4 F#4 - B4
    G2 D5 . G5 B4 - G4
    E3m G4 B4 E5 . D5 B4
    A2 C#5 - A4 E4 . .
    D3 D5 A4 F#4 D4 - .`,route);
  score('garden','Thistle Reel',138,.08,'mallet','R..F.R.O','.t.f..tf','k.h.s..h',`A2m E4 A4 C5 . B4 A4 . E4
    C3 G4 C5 . E5 - D5 C5 .
    D3m A4 . D5 F5 E5 D5 . A4
    E3 G#4 B4 . B4 G#4 . E4 .
    E3 B4 - E5 - G#5 . E5 .
    F2 A5 . G5 F5 . C5 A4 .
    C3 G4 C5 E5 G5 - . E5 .
    D3m F5 . E5 D5 A4 . F4 G4
    E3 B4 . E5 B4 G#4 - . .
    A2m E5 C5 B4 A4 - . A4 .`,route);

  // Only read the last agreed frame. Predictions never schedule a second cue.
  function lastStock(fight){
    if(fight.suddenDeath)return true;
    if(fight.timePoints)return fight.clockFrames<=600;
    let alive=0;
    for(const dog of fight.dogs){
      if(dog.stocks>1)return false;
      if(dog.stocks===1)alive++;
    }
    return alive>=2;
  }
  window.PackScore={lastStock};
})();
