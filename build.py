import json
s=open('src/page.html').read()
model=open('src/model.js').read(); content=open('src/content.js').read(); dsp=open('src/dsp.js').read(); app=open('src/app.js').read(); race=open('src/race.js').read()
s=s.replace('/*MODEL*/',model).replace('/*CONTENT*/',content).replace('/*DSPSTR*/',json.dumps(dsp).replace('</','<\\/')).replace('/*APP*/',app).replace('/*RACE*/',race)
open('index.html','w').write(s)
