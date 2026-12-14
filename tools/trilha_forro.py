import mido,random,sys,os,subprocess
L=float(sys.argv[1]); out=sys.argv[2]; seed=int(sys.argv[3]) if len(sys.argv)>3 else 1
TR=int(sys.argv[4]) if len(sys.argv)>4 else 0
random.seed(seed)
BPM=128; TPB=480; beat=60/BPM
mid=mido.MidiFile(ticks_per_beat=TPB)
ev={}  # canal -> lista (tick, msg)
def n(ch,t,d,note,vel):
    vel=max(1,min(127,vel+random.randint(-6,6)))
    note=note+(TR if ch!=9 else 0)
    ev.setdefault(ch,[]).append((int(t*TPB),mido.Message('note_on',channel=ch,note=note,velocity=vel)))
    ev[ch].append((int((t+d)*TPB)-1,mido.Message('note_off',channel=ch,note=note,velocity=0)))
G,C,D,F=[55,59,62],[48,52,55],[50,54,57],[53,57,60]
CH={'G':G,'C':C,'D':D,'F':F}
prog=['G','C','D','G','G','F','C','D']
mel=[
[(0,.5,74),(.5,.5,71),(1,.5,74),(1.5,1,79),(2.5,.5,77),(3,.5,76),(3.5,.5,74)],
[(0,.75,76),(.75,.25,72),(1,.5,76),(1.5,.5,79),(2,1,76),(3,.5,74),(3.5,.5,72)],
[(0,.5,69),(.5,.5,72),(1,.5,74),(1.5,.5,72),(2,.5,69),(2.5,.5,66),(3,1,69)],
[(0,.5,71),(.5,.5,69),(1,1.5,67),(3,.5,74),(3.5,.5,76)],
[(0,.5,77),(.5,.5,76),(1,.5,74),(1.5,.5,71),(2,1,74),(3,1,79)],
[(0,.75,77),(.75,.25,76),(1,.5,74),(1.5,.5,72),(2,1,69),(3,1,72)],
[(0,.5,76),(.5,.5,74),(1,.5,72),(1.5,.5,76),(2,1.5,79),(3.5,.5,76)],
[(0,.5,78),(.5,.5,76),(1,.5,74),(1.5,.5,72),(2,1,69),(3,.5,74),(3.5,.5,76)]]
bars=int(L/(4*beat))+1
for b in range(bars):
    t0=b*4; ch=CH[prog[b%8]]; root=ch[0]
    intro = b==0
    # bateria canal 9: zabumba (36), contratempo (37 side stick), triângulo (80 mudo/81 aberto), palma (39)
    for c in (0,2):
        n(9,t0+c,.2,36,112); n(9,t0+c+.75,.2,36,92)
        n(9,t0+c+1.5,.1,37,70)
        if not intro: n(9,t0+c+1,.1,39,78)
    for s in range(16):
        n(9,t0+s*.25,.08,80 if s%2==0 else 82, 46 if s%4==2 else 30)
    if intro: 
        # na entrada só baixo e percussão
        pass
    # baixo canal 1 (baião)
    for c in (0,2):
        n(1,t0+c,.6,root-12,100); n(1,t0+c+.75,.6,root-12,90); n(1,t0+c+1.5,.4,root-5,85)
    if not intro:
        # acordes de sanfona no contratempo, canal 2
        for c in (.5,1.5,2.5,3.5):
            for x in ch: n(2,t0+c,.3,x+12,58)
        # violão (25) arpejando leve, canal 3
        for i,c in enumerate((0,1,2,3)):
            n(3,t0+c,.9,ch[i%3]+12,55)
        # melodia sanfona canal 0
        for (s,d,m) in mel[(b-1)%8]: n(0,t0+s,d*0.92,m,100)
# final: acorde de G
tf=bars*4
for x in G: n(2,tf,2,x+12,80); n(0,tf,2,79,95)
n(1,tf,2,43,100); n(9,tf,.5,36,115); n(9,tf,.5,49,90)
prog_set={0:21,1:33,2:21,3:25}
tr=mido.MidiTrack(); mid.tracks.append(tr)
tr.append(mido.MetaMessage('set_tempo',tempo=mido.bpm2tempo(BPM)))
for ch,p in prog_set.items(): tr.append(mido.Message('program_change',channel=ch,program=p))
tr.append(mido.Message('control_change',channel=2,control=10,value=40))
tr.append(mido.Message('control_change',channel=3,control=10,value=88))
tr.append(mido.Message('control_change',channel=0,control=91,value=40))
allev=sorted([e for l in ev.values() for e in l],key=lambda x:(x[0],x[1].type=='note_on'))
last=0
for t,m in allev:
    m.time=t-last; last=t; tr.append(m)
mid.save('tmp.mid')
subprocess.run(['fluidsynth','-ni','-g','0.7','-r','44100','-F','tmp_raw.wav','/usr/share/sounds/sf2/FluidR3_GM.sf2','tmp.mid'],check=True,capture_output=True)
subprocess.run(['ffmpeg','-v','error','-y','-i','tmp_raw.wav','-af',f'atrim=0:{L},afade=t=out:st={max(0,L-1.2)}:d=1.2,loudnorm=I=-16:TP=-1.5','-ar','44100',out],check=True)
