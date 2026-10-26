// ===== Inhalte: Stufen, Regler, Erklärungen, Aufgaben, Vorlagen =====
const DEFAULT_CFG = {name:'Mein Motor', layout:'R4', bore:81, stroke:77.4, redline:6800, cr:10.5, dur:248, lsa:112, adv:30, fuel:'gas', lambda:0.88, tb:55, prim:70, muffler:0, turbo:false, boost:0.8, tsize:1, ic:true, tbAuto:true};

const STAGES = [
  {n:1, title:'Grundlagen', intro:'Hubraum = Bohrung × Hub × Anzahl Zylinder. Mehr Hubraum heisst mehr Luft pro Umdrehung und damit mehr Drehmoment. Leistung ist Drehmoment × Drehzahl. Darum zählt auch, wie hoch der Motor drehen kann.'},
  {n:2, title:'Verdichtung & Nockenwelle', intro:'Die Nockenwelle entscheidet, bei welcher Drehzahl der Motor am besten atmet. Die Verdichtung entscheidet, wie viel Arbeit er aus jeder Füllung holt.'},
  {n:3, title:'Zündung & Sprit', intro:'Hier fängt Tuning an. Zündzeitpunkt und Gemisch holen Leistung raus, bis der Motor klopft. Klopfen ist die wichtigste Grenze beim Tunen.'},
  {n:4, title:'Ansaugung & Abgas', intro:'Luft muss rein und wieder raus. Engstellen kosten Leistung. Rohrlängen verschieben, wo der Motor am stärksten ist, und sie formen den Klang.'},
  {n:5, title:'Turbo', intro:'Der Turbo nutzt die Energie im Abgas, um Luft in den Motor zu pressen. Das gibt viel Leistung, bringt aber Turboloch, Hitze und Klopfgefahr mit.'},
  {n:6, title:'Meister', intro:'Alles ist offen. Bau, was du willst, und teile deinen Motor als Code.'},
];

const LAYOUT_OPTS = Object.keys(LAYOUTS).map(k => [k, LAYOUTS[k].name]);
const CONTROLS = [
  {k:'layout', st:1, type:'select', label:'Bauform', opts:LAYOUT_OPTS},
  {k:'bore', st:1, label:'Bohrung', min:60, max:110, step:0.5, unit:'mm', dec:1},
  {k:'stroke', st:1, label:'Hub', min:35, max:110, step:0.5, unit:'mm', dec:1},
  {k:'redline', st:1, label:'Drehzahlgrenze', min:3500, max:20000, step:100, unit:'rpm', dec:0},
  {k:'cr', st:2, label:'Verdichtung', min:7.5, max:15, step:0.1, unit:':1', dec:1},
  {k:'dur', st:2, label:'Nocken-Öffnungsdauer', min:220, max:360, step:1, unit:'°', dec:0},
  {k:'lsa', st:2, label:'Nocken-Spreizung', min:102, max:120, step:1, unit:'°', dec:0},
  {k:'adv', st:3, label:'Max. Frühzündung', min:10, max:50, step:0.5, unit:'° v. OT', dec:1},
  {k:'fuel', st:3, type:'select', label:'Kraftstoff', opts:Object.keys(FUELS).map(k => [k, FUELS[k].name])},
  {k:'lambda', st:3, label:'Gemisch (Lambda)', min:0.75, max:1.10, step:0.01, unit:'λ', dec:2},
  {k:'tb', st:4, label:'Drosselklappe (gesamt)', min:35, max:180, step:1, unit:'mm', dec:0},
  {k:'prim', st:4, label:'Krümmerlänge', min:20, max:110, step:1, unit:'cm', dec:0},
  {k:'muffler', st:4, type:'select', label:'Auspuff', opts:MUFFLERS.map((m, i) => [i, m.name])},
  {k:'turbo', st:5, type:'toggle', label:'Turbolader'},
  {k:'boost', st:5, label:'Ladedruck', min:0.2, max:2.5, step:0.05, unit:'bar', dec:2, needs:'turbo'},
  {k:'tsize', st:5, type:'select', label:'Turbogrösse', opts:TURBOS.map((t, i) => [i, t.name]), needs:'turbo'},
  {k:'ic', st:5, type:'toggle', label:'Ladeluftkühler', needs:'turbo'},
];

const EXPLAIN = {
  layout:{was:'Wie viele Zylinder der Motor hat und wie sie angeordnet sind.', mehr:'Mehr Zylinder: mehr Zündungen pro Umdrehung. Läuft ruhiger, klingt höher und glatter, hat aber mehr Reibung und ist schwerer.', weniger:'Weniger Zylinder: rauer, tiefer, pulsierender Ton. Leichter und günstiger.', echt:'V8 Crossplane zündet pro Zylinderbank ungleichmässig. Daher kommt das typische US-Muscle-Car-Blubbern. Flatplane-V8 und V12 kreischen. Boxer mit ungleich langen Krümmern machen das bekannte Subaru-Rumble.'},
  bore:{was:'Der Durchmesser des Zylinders.', mehr:'Grösser: mehr Hubraum und Platz für grössere Ventile, der Motor atmet bei hoher Drehzahl besser. Die Flamme braucht aber länger durch den Brennraum, darum klopft er leichter.', weniger:'Kleiner: weniger Hubraum, kleinere Ventile, verbrennt schneller und sauberer.', echt:'Ist die Bohrung grösser als der Hub, nennt man das Kurzhuber. Fast alle hochdrehenden Sportmotoren sind so gebaut.'},
  stroke:{was:'Der Weg, den der Kolben von ganz oben (OT) bis ganz unten (UT) fährt.', mehr:'Länger: mehr Hubraum und kräftig von unten raus. Der Kolben muss aber schneller fahren, und das begrenzt die Drehzahl.', weniger:'Kürzer: dreht höher, braucht aber Drehzahl für seine Leistung.', echt:'Kolbengeschwindigkeit = 2 × Hub × Drehzahl. Serienmotoren liegen bei 15–20 m/s, Rennmotoren gehen bis ca. 25 m/s.'},
  redline:{was:'Ab dieser Drehzahl unterbricht der Begrenzer die Zündung.', mehr:'Höher bringt nur dann mehr Leistung, wenn der Motor oben noch genug Luft bekommt (Nocke, Ansaugung). Sonst wird er nur lauter.', weniger:'Tiefer schont den Motor, kostet aber Leistung, wenn die Spitze weiter oben liegt.', echt:'Schau im Diagramm, wo die gelbe Leistungskurve oben ist. Die Drehzahlgrenze gehört etwas dahinter.'},
  cr:{was:'Wie stark das Gemisch zusammengedrückt wird. 10:1 heisst: auf ein Zehntel des Volumens.', mehr:'Höher: besserer Wirkungsgrad, also mehr Leistung und weniger Verbrauch. Aber die Klopfgefahr steigt stark.', weniger:'Tiefer: verträgt mehr Zündung und Ladedruck, ist aber etwas weniger effizient.', echt:'Saugmotoren fahren meist 10–13:1, Turbomotoren 8.5–9.5:1. Mit E85 oder Methanol geht mehr.'},
  dur:{was:'Wie lange die Ventile offen sind, gemessen in Grad Kurbelwinkel.', mehr:'Länger («scharfe Nocke»): mehr Luft bei hoher Drehzahl, die Leistungsspitze wandert nach oben. Unten raus wird er schwach, im Leerlauf unruhig.', weniger:'Kürzer: kräftig von unten, aber oben ist früh Schluss.', echt:'Serienmotor ca. 230–250°, Sportnocke 260–280°, Rennnocke 290° und mehr.'},
  lsa:{was:'Der Abstand zwischen den Spitzen der Einlass- und der Auslassnocke.', mehr:'Weiter (114°+): weniger Überschneidung, ruhiger Leerlauf, breites Drehmoment. Gut für Turbo.', weniger:'Enger (104–108°): mehr Überschneidung, spitzere Leistung und der typische «lopey» Leerlauf.', echt:'Überschneidung = Öffnungsdauer − 2 × Spreizung. In der Zeit sind Ein- und Auslass gleichzeitig offen.'},
  adv:{was:'Wie viele Grad vor dem oberen Totpunkt (OT) die Zündkerze zündet, bei hoher Drehzahl. Bei tiefer Drehzahl zündet die App automatisch später.', mehr:'Früher: mehr Leistung bis zum Optimum (MBT). Danach drückt der Druck gegen den hochfahrenden Kolben und der Motor klopft.', weniger:'Später: sicher vor Klopfen, aber Leistung geht verloren und das Abgas wird heiss.', echt:'Rot im Diagramm heisst: Dort nimmt der Klopfsensor Zündung zurück. Der beste Wert liegt knapp vor dem roten Bereich.'},
  fuel:{was:'Welcher Sprit verbrannt wird.', mehr:'E85 und Methanol sind viel klopffester und kühlen die Luft beim Verdampfen. Darum vertragen sie mehr Zündung, Verdichtung und Ladedruck.', weniger:'Benzin hat pro Liter am meisten Energie und ist überall erhältlich.', echt:'E85 braucht ca. 30 % mehr Sprit, Methanol etwa doppelt so viel. Methanol ist giftig und kommt vor allem im Rennsport zum Einsatz.'},
  lambda:{was:'Das Verhältnis von Luft zu Sprit. λ 1 heisst: genau so viel Luft, wie zum Verbrennen gebraucht wird (bei Benzin 14.7 kg Luft auf 1 kg Sprit).', mehr:'Magerer (über 1): spart in Teillast Sprit, unter Volllast wird es aber sehr heiss. Die Kolben können schmelzen.', weniger:'Fetter (unter 1): Die meiste Leistung gibt es bei ca. 0.87. Turbomotoren fahren 0.75–0.82, weil der Sprit kühlt.', echt:'Das Steuergerät misst λ mit der Lambdasonde im Auspuff. Beim Tunen wird das sogenannte Kennfeld angepasst.'},
  tb:{was:'Der Querschnitt, durch den die Luft angesaugt wird. Bei mehreren Drosselklappen zählt die Summe.', mehr:'Grösser bringt nur so lange mehr, bis die Klappe nicht mehr bremst. Danach ändert sich nichts mehr.', weniger:'Zu klein: Der Motor erstickt oben raus, die Leistung bricht ab.', echt:'Hochdrehende Motoren haben oft eine Drosselklappe pro Zylinder (Einzeldrosselklappen). Das ist auch der Grund für ihr typisches Ansaugröcheln.'},
  prim:{was:'Die Länge der Rohre von jedem Zylinder bis zum Sammler. Die Druckwelle läuft durchs Rohr zurück und hilft, den Zylinder leer zu saugen, aber nur bei einer bestimmten Drehzahl.', mehr:'Länger: Der Bonus kommt bei tieferer Drehzahl, also mehr Drehmoment unten. Der Klang wird tiefer.', weniger:'Kürzer: Der Bonus kommt weit oben. Der Klang wird heller und kreischender.', echt:'Darum haben Rennmotoren lange, gleich lange Krümmer, die wie Spaghetti aussehen.'},
  muffler:{was:'Wie stark der Schalldämpfer dämpft.', mehr:'Mehr Dämpfung: leiser und dumpfer, dazu etwas Gegendruck und dadurch weniger Leistung.', weniger:'Weniger Dämpfung: laut, hell, mit Knallen im Schiebebetrieb. Ein Straight Pipe ist auf der Strasse illegal.', echt:'In der Schweiz sind die Lärmvorschriften streng. Nachrüst-Auspuffe brauchen eine Typengenehmigung.'},
  turbo:{was:'Das Abgas treibt eine Turbine an. Auf derselben Welle sitzt ein Verdichter, der Luft in den Motor presst.', mehr:'Mit Turbo: mehr Luft, also mehr Sprit und viel mehr Leistung bei gleichem Hubraum.', weniger:'Ohne Turbo (Saugmotor): direkte Gasannahme, kein Turboloch, einfacher.', echt:'Heute haben fast alle neuen Autos einen Turbo. So kommt ein kleiner Motor auf viel Leistung bei wenig Verbrauch.'},
  boost:{was:'Der Überdruck, mit dem der Turbo die Luft reindrückt. Das Wastegate begrenzt ihn.', mehr:'Mehr Ladedruck: mehr Leistung. 1 bar heisst ungefähr doppelt so viel Luft wie ein Saugmotor. Aber auch mehr Klopfen, Hitze und Zylinderdruck.', weniger:'Weniger: schonender, klopft weniger.', echt:'Serien-Turbomotoren fahren 0.8–1.5 bar. Tuner drehen den Ladedruck hoch und passen Zündung und Gemisch daran an.'},
  tsize:{was:'Wie gross Turbine und Verdichter sind. «Twin» heisst zwei grosse Lader, je einer pro Zylinderbank – für grosse Motoren ab ca. 4 Liter.', mehr:'Grösser: viel Luft bei hoher Drehzahl, aber er braucht lange, bis er dreht. Das ist das Turboloch.', weniger:'Kleiner: Der Ladedruck ist sofort da, aber oben bekommt der Lader nicht genug Luft durch und erstickt.', echt:'Probier es auf dem Prüfstand: Vollgas geben und zuschauen, wie lange der Ladedruck braucht.'},
  ic:{was:'Ein Kühler für die Luft, die der Turbo verdichtet hat.', mehr:'Mit Kühler: kühlere und dichtere Luft, mehr Leistung, weniger Klopfen.', weniger:'Ohne: Die Luft wird beim Verdichten heiss (wie eine Velopumpe) und klopft schneller.', echt:'Er sitzt meist vorne hinter der Stossstange, damit Fahrtwind durchströmt.'},
};

// Aufgaben: f(cfg, metrics, flags) -> bool
const TASKS = {
  1:[
    {id:'s1a', t:'Starte den Motor und dreh ihn in den Begrenzer.', f:(c, m, F) => F.limiter},
    {id:'s1b', t:'Bau einen Motor mit über 250 PS.', f:(c, m) => m.peakPS > 250},
    {id:'s1c', t:'Drehzahlgrenze mindestens 9000 rpm, Kolbengeschwindigkeit aber unter 22 m/s.', f:(c, m) => c.redline >= 9000 && m.psRed < 22},
  ],
  2:[
    {id:'s2a', t:'Erreiche 110 PS pro Liter.', f:(c, m) => m.psPerL >= 110},
    {id:'s2b', t:'Lass einen Motor mit über 60° Überschneidung im Leerlauf laufen und hör auf den Lope.', f:(c, m, F) => F.lopeIdle},
    {id:'s2c', t:'Bau einen Durchzugsmotor: Drehmomentspitze unter 3800 rpm.', f:(c, m) => m.peakTqRpm < 3800},
  ],
  3:[
    {id:'s3a', t:'Stell die Zündung ein: kein Klopfen und höchstens 2 % unter der bestmöglichen Leistung.', f:(c, m) => !m.knockLimited && m.peakPS >= 0.98*bestNoKnockCached(c)},
    {id:'s3b', t:'Fahr eine Verdichtung von 13:1 oder mehr ohne Klopfen.', f:(c, m) => c.cr >= 13 && !m.knockLimited},
    {id:'s3c', t:'Stell das Gemisch über λ 1.0 und lies die Warnung.', f:(c) => c.lambda > 1.0},
  ],
  4:[
    {id:'s4a', t:'Verschieb die Drehmomentspitze nur mit der Krümmerlänge um mindestens 500 rpm.', f:(c, m, F) => F.primShift},
    {id:'s4b', t:'Würg den Motor mit der Drosselklappe ab: mindestens 15 % Leistungsverlust.', f:(c, m) => m.tbLoss >= 0.15},
    {id:'s4c', t:'Mit Straight Pipe in den Begrenzer drehen.', f:(c, m, F) => F.straightLimiter},
  ],
  5:[
    {id:'s5a', t:'Prüfstand an, Vollgas, und mit Turbo den vollen Ladedruck erreichen.', f:(c, m, F) => F.fullBoost},
    {id:'s5b', t:'Fahr mindestens 1.0 bar Ladedruck ohne Klopfen.', f:(c, m) => c.turbo && c.boost >= 1.0 && !m.knockLimited},
    {id:'s5c', t:'Hol über 400 PS aus höchstens 2.5 Litern.', f:(c, m) => m.peakPS > 400 && m.d.disp <= 2.5},
  ],
  6:[
    {id:'s6a', t:'Bau einen Motor mit über 600 PS ganz ohne Warnung.', f:(c, m) => m.peakPS > 600 && !m.warnings.some(w => w.sev !== 'info')},
    {id:'s6b', t:'Über 200 PS pro Liter ganz ohne Warnung.', f:(c, m) => m.psPerL > 200 && !m.warnings.some(w => w.sev !== 'info')},
    {id:'s6c', t:'Kopier deinen Motor als Code.', f:(c, m, F) => F.exported},
  ],
};

let _bnkKey = '', _bnkVal = 0;
function bestNoKnockCached(c) {
  const k = JSON.stringify(Object.assign({}, c, {adv:0, name:''}));
  if (k !== _bnkKey) { _bnkKey = k; _bnkVal = bestNoKnockPS(c); }
  return _bnkVal;
}

const PRESETS = [
  {name:'Startmotor 1.6 R4', cfg:DEFAULT_CFG},
  {name:'Hochdrehzahl-R4 (2.0)', cfg:{layout:'R4', bore:87, stroke:84, redline:8800, cr:11.7, dur:285, lsa:110, adv:31, fuel:'gas', lambda:0.87, tb:64, prim:45, muffler:1, turbo:false, boost:0.8, tsize:1, ic:true}},
  {name:'Reihen-6 Turbo (3.0)', cfg:{layout:'R6', bore:86, stroke:86, redline:7000, cr:8.5, dur:250, lsa:114, adv:20, fuel:'gas', lambda:0.80, tb:75, prim:60, muffler:1, turbo:true, boost:1.0, tsize:2, ic:true}},
  {name:'Boxer-4 Turbo (2.5)', cfg:{layout:'B4', bore:99.5, stroke:79, redline:7000, cr:8.2, dur:248, lsa:114, adv:20, fuel:'gas', lambda:0.80, tb:70, prim:65, muffler:1, turbo:true, boost:1.0, tsize:1, ic:true}},
  {name:'US-V8 Muscle (6.2)', cfg:{layout:'V8C', bore:103.25, stroke:92, redline:6600, cr:10.5, dur:262, lsa:110, adv:32, fuel:'gas', lambda:0.87, tb:115, prim:75, muffler:1, turbo:false, boost:0.8, tsize:1, ic:true}},
  {name:'Flatplane-V8 (4.5)', cfg:{layout:'V8F', bore:94, stroke:81, redline:9000, cr:12.5, dur:280, lsa:112, adv:27, fuel:'gas', lambda:0.87, tb:110, prim:48, muffler:2, turbo:false, boost:0.8, tsize:1, ic:true}},
  {name:'V10 Hochdrehzahl (4.8)', cfg:{layout:'V10', bore:88, stroke:79, redline:9000, cr:12, dur:285, lsa:112, adv:30, fuel:'gas', lambda:0.87, tb:120, prim:50, muffler:2, turbo:false, boost:0.8, tsize:1, ic:true}},
  {f1:true, era:'2000–2005', info:'Der lauteste F1-Motor aller Zeiten. Kreischt bis 19\'000 rpm, weil Kolben und Hub winzig sind. Gilt bei vielen Fans als bester F1-Sound.', name:'F1 V10 (2005, 3.0)', cfg:{layout:'V10', bore:98, stroke:39.7, redline:19000, cr:12, dur:360, lsa:104, adv:29, fuel:'gas', lambda:0.87, tb:180, prim:23, muffler:3, turbo:false, boost:0.8, tsize:1, ic:true}},
  {f1:true, era:'2006–2013', info:'Kleiner als der V10, die Drehzahl wurde per Regel auf 18\'000 rpm begrenzt. Flache Kurbelwelle wie bei Ferrari-Strassen-V8, darum der helle, harte Ton.', name:'F1 V8 (2010, 2.4)', cfg:{layout:'V8F', bore:98, stroke:39.7, redline:18000, cr:12, dur:360, lsa:104, adv:29, fuel:'gas', lambda:0.87, tb:180, prim:23, muffler:3, turbo:false, boost:0.8, tsize:1, ic:true}},
  {f1:true, era:'1989–1995', info:'Der letzte V12 der Formel 1, gebaut von Ferrari. Weicher, singender Ton durch zwölf gleichmässige Zündungen pro zwei Umdrehungen.', name:'F1 V12 (1995, 3.0)', cfg:{layout:'V12', bore:86, stroke:43, redline:17500, cr:13, dur:345, lsa:104, adv:28, fuel:'gas', lambda:0.87, tb:180, prim:26, muffler:3, turbo:false, boost:0.8, tsize:1, ic:true}},
  {f1:true, era:'seit 2014', info:'Heutige Formel 1: kleiner Turbo-V6 plus Elektromotor. Der Verbrenner allein hat echt rund 850 PS. Leiser und tiefer als die alten Sauger, weil der Turbo das Abgas dämpft.', name:'F1 V6 Turbo (2014+, 1.6)', cfg:{layout:'V6', bore:80, stroke:53, redline:12000, cr:9, dur:320, lsa:110, adv:18, fuel:'gas', lambda:0.78, tb:110, prim:40, muffler:3, turbo:true, boost:1.25, tsize:2, ic:true}},
  {name:'Monster V12 (8.0 Twin-Turbo)', cfg:{layout:'V12', bore:100, stroke:85, redline:8100, cr:10.5, dur:304, lsa:110, adv:27.5, fuel:'meth', lambda:0.84, tb:180, prim:40.5, muffler:3, turbo:true, boost:1.0, tsize:3, ic:true}},
  {name:'V12 Gran Turismo (6.5)', cfg:{layout:'V12', bore:95, stroke:76, redline:8600, cr:12, dur:275, lsa:112, adv:29, fuel:'gas', lambda:0.87, tb:140, prim:46, muffler:2, turbo:false, boost:0.8, tsize:1, ic:true}},
];

// ===== Geführte Lektionen =====
// check(c, m, flags, startCfg) ; after(c, m, startCfg, startMetrics) -> HTML
const LESSONS = {
  1: [
    {t:'Motor starten', text:'Drück <b>START</b>. Der Anlasser dreht den Motor, bis er von selbst läuft. Dann hältst du die <b>Leertaste</b> gedrückt (oder den GAS-Knopf). Loslassen heisst Gas weg.', ctl:[], try:'Starte den Motor und gib so lange Vollgas, bis die Nadel an der roten Linie anschlägt.', check:(c, m, F) => F.limiter, after:() => 'An der roten Linie schaltet der <b>Begrenzer</b> kurz die Zündung ab, damit der Motor nicht zu schnell dreht. Darum stottert er dort.'},
    {t:'Das Diagramm lesen', text:'Unter dem Drehzahlmesser ist der <b>Prüfstand</b>. Die <b class="c-tq">blaue Linie</b> ist das <b>Drehmoment</b>: wie kräftig der Motor dreht. Die <b class="c-pw">gelbe Linie</b> ist die <b>Leistung</b> in PS: Kraft mal Drehzahl.', ctl:[], try:'Fahr mit der Maus über das Diagramm (oder tipp drauf). Bei welcher Drehzahl hat der Motor am meisten PS?', check:(c, m, F) => F.hovered, after:(c, m) => `Am meisten Leistung hat er bei <b>${fmt(m.peakPSRpm)} rpm</b> (gelber Punkt): ${fmt(m.peakPS)} PS. Darüber geht ihm die Luft aus. Ein Motor ist also nicht überall gleich stark.`},
    {t:'Hub', text:'Der <b>Hub</b> ist der Weg, den der Kolben im Zylinder hoch und runter fährt. Längerer Hub heisst mehr Platz im Zylinder, also mehr <b>Hubraum</b>. Mehr Hubraum saugt mehr Luft an, und mehr Luft verbrennt mehr Sprit.', ctl:['stroke'], sweep:{k:'stroke', span:10}, try:'Verschieb den Hub um mindestens 10 mm (zum Beispiel von 77 auf 90 mm) und schau auf Hubraum und Kolbengeschwindigkeit.', afterSweep:(lo, hi) => `Hub ${fmt(lo.v, 1)} → ${fmt(hi.v, 1)} mm: Hubraum ${fmt(lo.m.d.disp, 2)} → <b>${fmt(hi.m.d.disp, 2)} L</b>, Leistung ${fmt(lo.m.peakPS)} → <b>${fmt(hi.m.peakPS)} PS</b>. Aber der Kolben fährt mit langem Hub schneller: ${fmt(lo.m.psRed, 1)} → ${fmt(hi.m.psRed, 1)} m/s. Wird er zu schnell, reisst irgendwann ein Pleuel. Darum kann ein langer Hub nicht beliebig hoch drehen.`},
    {t:'Bohrung', text:'Die <b>Bohrung</b> ist der Durchmesser des Zylinders. Auch eine grössere Bohrung gibt mehr Hubraum.', ctl:['bore'], sweep:{k:'bore', span:6}, try:'Verschieb die Bohrung um mindestens 6 mm (grösser oder kleiner) und vergleich die Kolbengeschwindigkeit mit dem Hub-Schritt.', afterSweep:(lo, hi) => `Bohrung ${fmt(lo.v, 1)} → ${fmt(hi.v, 1)} mm: Hubraum ${fmt(lo.m.d.disp, 2)} → <b>${fmt(hi.m.d.disp, 2)} L</b>, Leistung ${fmt(lo.m.peakPS)} → <b>${fmt(hi.m.peakPS)} PS</b>. Die Kolbengeschwindigkeit bleibt aber gleich (${fmt(hi.m.psRed, 1)} m/s), weil sich der Hub nicht ändert. Darum haben Sportmotoren meist eine grosse Bohrung und einen kurzen Hub.`},
    {t:'Höher drehen', text:'<b>Leistung = Drehmoment × Drehzahl.</b> Dreht der Motor höher, sollte er also mehr Leistung haben. Probier es aus.', ctl:['redline'], try:'Stell die Drehzahlgrenze auf mindestens 8000 rpm.', check:c => c.redline >= 8000, after:(c, m, s, m0) => `Leistung ${fmt(m0.peakPS)} → ${fmt(m.peakPS)} PS. ${m.peakPS - m0.peakPS < 10 ? 'Kaum mehr!' : 'Etwas mehr.'} Oben bekommt der Motor nicht genug Luft, deshalb fällt die gelbe Kurve dort ab. Hohe Drehzahl bringt nur etwas, wenn der Motor dort auch atmen kann. Das lernst du in Stufe 2 mit der Nockenwelle.`},
    {t:'Mehr Zylinder', text:'Die <b>Bauform</b> sagt, wie viele Zylinder es gibt und wie sie stehen: in einer Reihe, als V oder flach gegenüber (Boxer).', ctl:['layout'], try:'Wähl «V8 Crossplane», starte und hör hin.', check:c => c.layout === 'V8C', after:(c, m) => `Doppelt so viele Zylinder heisst doppelt so viel Hubraum: jetzt ${fmt(m.d.disp, 2)} L und ${fmt(m.peakPS)} PS. Der V8 Crossplane <b>blubbert</b>, weil jede Zylinderseite ungleichmässig zündet. Hör dir auch V12 und Boxer-4 an.`},
  ],
  2: [
    {t:'Verdichtung', text:'Bevor es zündet, drückt der Kolben das Luft-Sprit-Gemisch zusammen. Die <b>Verdichtung</b> sagt, wie stark: 10:1 heisst auf ein Zehntel. Stärker zusammengedrückt verbrennt es wirkungsvoller.', ctl:['cr'], try:'Stell die Verdichtung auf mindestens 12:1.', check:c => c.cr >= 12, after:(c, m, s, m0) => `${fmt(m0.peakPS)} → <b>${fmt(m.peakPS)} PS</b>, ohne mehr Hubraum. Ganz gratis ist das nicht: Bei zu viel Verdichtung klopft der Motor. Das kommt in Stufe 3.`},
    {t:'Nockenwelle', text:'Die <b>Nockenwelle</b> öffnet die Ventile. Die <b>Öffnungsdauer</b> sagt, wie lange sie offen bleiben. Unter dem Prüfstand siehst du jetzt die <b>Ventilsteuerzeiten</b>: blau der Auslass, gelb der Einlass.', ctl:['dur'], try:'Stell die Öffnungsdauer auf mindestens 285°. Schau dabei auf die Ventilkurven und auf die gelbe Leistungskurve.', check:c => c.dur >= 285, after:(c, m, s, m0) => `Die Ventile sind länger offen, deshalb bekommt der Motor bei hoher Drehzahl mehr Luft. Die Leistungsspitze ist von ${fmt(m0.peakPSRpm)} auf <b>${fmt(m.peakPSRpm)} rpm</b> gewandert. Dafür ist er unten schwächer: Vergleich links mit der gestrichelten Linie.`},
    {t:'Jetzt lohnt Drehzahl', text:'Mit der langen Nocke bekommt der Motor auch oben genug Luft. Jetzt bringt hohe Drehzahl wirklich etwas.', ctl:['redline', 'stroke'], try:'Stell die Drehzahlgrenze auf mindestens 8500 rpm. Kommt eine Warnung zur Kolbengeschwindigkeit, mach den Hub kürzer.', check:(c, m) => c.redline >= 8500 && c.dur >= 275 && m.psRed < 26, after:(c, m) => `${fmt(m.peakPS)} PS bei ${fmt(m.peakPSRpm)} rpm. So funktionieren hochdrehende Sportmotoren: kurzer Hub, scharfe Nocke, hohe Drehzahl.`},
    {t:'Spreizung und Lope', text:'Die <b>Spreizung</b> ist der Abstand zwischen Einlass- und Auslassnocke. Je enger sie ist, desto länger sind beide Ventile gleichzeitig offen. Diese Zeit heisst <b>Überschneidung</b> (grüner Bereich im Ventildiagramm).', ctl:['lsa'], try:'Stell die Spreizung auf 106° oder weniger. Dann START und im Leerlauf zuhören.', check:c => c.lsa <= 106, after:(c, m) => `Jetzt ${fmt(m.d.overlap)}° Überschneidung. Im Leerlauf läuft er unruhig und stottert im Takt. Das nennt man <b>Lope</b>, typisch für Rennmotoren und Muscle Cars.`},
  ],
  3: [
    {t:'Zu früh zünden', text:'Die Zündkerze zündet ein paar Grad <b>bevor</b> der Kolben oben ist, weil das Verbrennen einen Moment braucht. Zündet sie zu früh, explodiert das Gemisch, statt sauber zu brennen. Das nennt man <b>Klopfen</b>.', ctl:['adv'], try:'Stell die Frühzündung auf 45° und gib Vollgas. Hör hin.', check:c => c.adv >= 45, after:(c, m) => m.knockLimited ? `Rot im Diagramm heisst: Ab ${fmt(m.knockFrom)} rpm klopft er. Der Klopfsensor nimmt Zündung zurück und die Leistung sinkt. Im echten Motor zerstört starkes Klopfen die Kolben. Achte auf die Zustandsanzeige!` : 'Er klopft noch nicht, weil die Verdichtung tief ist. Dreh sie in der Werkstatt hoch, dann siehst du es.'},
    {t:'Die Grenze finden', text:'Tunen heisst: so nah wie möglich an die Grenze, aber nicht darüber.', ctl:['adv'], try:'Finde die Zündung, bei der nichts mehr rot ist und die Leistung am höchsten. Tipp: Das «?» am Regler zeigt dir das Ziel in PS.', check:(c, m) => !m.knockLimited && m.peakPS >= 0.98*bestNoKnockCached(c), after:(c, m) => `${fmt(m.peakPS)} PS ohne Klopfen. Genau das machen Tuner auf dem Prüfstand, nur in viel kleineren Schritten.`},
    {t:'Besserer Sprit', text:'<b>E85</b> (Ethanol) und <b>Methanol</b> sind klopffester als Benzin und kühlen beim Verdampfen.', ctl:['fuel', 'cr', 'adv'], try:'Wechsle auf E85 und dreh die Verdichtung auf 13:1.', check:c => c.fuel !== 'gas' && c.cr >= 13, after:(c, m) => m.knockLimited ? 'Er klopft noch etwas, nimm ein wenig Zündung zurück. Mit Benzin wäre es bei 13:1 viel schlimmer.' : `${fmt(m.peakPS)} PS bei 13:1 ohne Klopfen. Mit Benzin ginge das kaum. Der Preis: E85 braucht etwa 30 % mehr Sprit.`},
    {t:'Gemisch (Lambda)', text:'<b>Lambda (λ)</b> ist das Verhältnis von Luft zu Sprit. λ 1 heisst: genau so viel Luft, wie der Sprit zum Verbrennen braucht. Unter 1 ist fett (mehr Sprit), über 1 ist mager.', ctl:['lambda'], try:'Stell das Gemisch auf 1.00 oder mehr und lies die Warnung. Dann stell es zurück auf 0.85–0.90.', check:(c, m, F) => { if (c.lambda >= 1.0) F.lean = true; return F.lean && c.lambda <= 0.9; }, after:() => 'Bei λ 1.00 gab es weniger Leistung und eine Warnung: Mager wird die Verbrennung sehr heiss. Unter Volllast fahren Motoren deshalb fett (0.85–0.88), Turbos sogar noch fetter (0.75–0.82).'},
  ],
  4: [
    {t:'Drosselklappe', text:'Die <b>Drosselklappe</b> ist das Tor für die Luft. Das Gaspedal öffnet sie. Ihr Durchmesser legt fest, wie viel Luft höchstens durchpasst.', ctl:['tb'], try:'Mach die Drosselklappe kleiner als 45 mm und schau auf die Kurve. Dann mach sie wieder so gross, bis der Verlust (siehe «?») unter 3 % liegt.', check:(c, m, F) => { if (c.tb < 45) F.tbSmall = true; return F.tbSmall && m.tbLoss < 0.03; }, after:() => 'Mit der kleinen Klappe ist die Leistung oben eingebrochen: Der Motor hat wie durch einen Strohhalm geatmet. Grösser als nötig bringt aber nichts mehr. Ab einer gewissen Grösse bremst die Klappe einfach nicht mehr.'},
    {t:'Krümmerlänge', text:'Die Abgasrohre direkt am Motor heissen <b>Krümmer</b>. In ihnen läuft eine Druckwelle hin und zurück. Bei einer bestimmten Drehzahl hilft sie, den Zylinder leer zu saugen.', ctl:['prim'], try:'Ändere die Krümmerlänge um mindestens 30 cm und vergleich die neue Kurve mit der gestrichelten.', check:(c, m, F, s) => Math.abs(c.prim - s.prim) >= 30, after:(c, m, s, m0) => `${Math.abs(m.peakTqRpm - m0.peakTqRpm) >= 150 ? `Die Drehmomentspitze ist von ${fmt(m0.peakTqRpm)} auf <b>${fmt(m.peakTqRpm)} rpm</b> gewandert.` : 'Schau auf die Beule in der blauen Kurve: Sie ist gewandert.'} Lange Rohre geben Kraft unten, kurze Kraft oben. Hör dir auch an, wie sich der Klang verändert.`},
    {t:'Auspuff', text:'Der <b>Schalldämpfer</b> macht den Motor leiser, bremst das Abgas aber ein wenig.', ctl:['muffler'], try:'Wähl «Straight Pipe», gib Gas und lass dann los.', check:c => c.muffler === 3, after:(c, m, s, m0) => `Laut, rau, und beim Gaswegnehmen knallt es. Leistung: nur ${fmt(Math.max(0, m.peakPS - m0.peakPS))} PS mehr. Auf der Strasse ist das illegal.`},
  ],
  5: [
    {t:'Turbo an', text:'Ein <b>Turbo</b> nutzt das Abgas, um eine Turbine zu drehen. Die treibt einen Verdichter an, der Luft in den Motor presst. Mehr Luft heisst mehr Sprit und damit mehr Leistung.', ctl:['turbo'], try:'Schalte den Turbolader ein.', check:c => c.turbo, after:(c, m) => `Die grüne Linie im Diagramm ist der <b>Ladedruck</b>. Er ist erst ab ${m.boostFrom ? fmt(m.boostFrom) + ' rpm' : 'hoher Drehzahl'} voll da, weil der Turbo genug Abgas braucht. Leistung jetzt: ${fmt(m.peakPS)} PS.`},
    {t:'Das Turboloch', text:'Ein grosser Turbo bringt viel Luft, braucht aber lange, bis er auf Touren kommt. Spüren kannst du das nur unter Last. Dafür gibt es den Schalter <b>Prüfstand (Last)</b> beim Drehzahlmesser.', ctl:['tsize'], try:'Wähl den grossen Turbo, schalte «Prüfstand (Last)» ein und halte Vollgas, bis der Ladedruck oben ist.', check:(c, m, F) => F.fullBoost && c.tsize >= 2, after:() => 'Gemerkt? Erst passiert wenig, dann kommt der Schub. Das ist das <b>Turboloch</b>. Kleine Turbos reagieren schneller, bekommen oben aber zu wenig Luft durch.'},
    {t:'Mehr Ladedruck', text:'Der <b>Ladedruck</b> sagt, wie stark der Turbo presst. 1 bar heisst ungefähr doppelt so viel Luft wie ohne Turbo.', ctl:['boost', 'cr', 'adv', 'fuel'], try:'Dreh den Ladedruck auf 1.5 bar, ohne dass er klopft. Hilft: Verdichtung auf ca. 8.5:1, Zündung runter auf ca. 14°, oder E85.', check:(c, m) => c.turbo && c.boost >= 1.5 && !m.knockLimited, after:(c, m) => `${fmt(m.peakPS)} PS. Turbomotoren haben darum eine tiefere Verdichtung und weniger Zündung als Saugmotoren. Sonst macht der Ladedruck das Gemisch klopfanfällig.`},
    {t:'Ladeluftkühler', text:'Luft wird beim Zusammenpressen heiss, wie bei einer Velopumpe. Heisse Luft hat weniger Sauerstoff und klopft leichter. Der <b>Ladeluftkühler</b> kühlt sie wieder ab.', ctl:['ic'], try:'Schalte den Ladeluftkühler aus und schau auf die Kurve. Dann schalte ihn wieder ein.', check:(c, m, F) => { if (!c.ic) { F.icOff = true; F.icPS = m.peakPS; F.icKnock = m.knockLimited; } return F.icOff && c.ic; }, after:(c, m, s, m0, F) => `Ohne Kühler: ${fmt(F.icPS)} PS${F.icKnock ? ' und Klopfen' : ''}. Mit Kühler: ${fmt(m.peakPS)} PS. Deshalb hat fast jeder Turbomotor einen Ladeluftkühler.`},
  ],
  6: [],
};
