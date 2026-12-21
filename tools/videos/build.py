import json,subprocess,re,os
S=json.load(open('slides.json'));GAP=0.45;FPS=30
dur=lambda f:float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
def srt(f):
  out=[]
  for blk in open(f,encoding='utf-8').read().strip().split('\n\n'):
    l=blk.split('\n');m=re.findall(r'(\d+):(\d+):(\d+),(\d+)',l[1]);t=[int(a)*3600+int(b)*60+int(c)+int(d)/1000 for a,b,c,d in m];out.append((t[0],t[1],' '.join(l[2:])))
  return out
cues=[];t0=0;clips=[]
for i,s in enumerate(S):
  a=s['a']+'.mp3';d=dur(a)+GAP;s['d']=d
  for a0,a1,tx in srt(s['a']+'.srt'):
    w=tx.split();n=max(1,round(len(tx)/58+0.4));k=-(-len(w)//n)
    parts=[' '.join(w[j:j+k]) for j in range(0,len(w),k)];L=sum(len(p) for p in parts);x=a0
    for p in parts:
      y=x+(a1-a0)*len(p)/L;cues.append((t0+0.25+x,t0+0.25+y,p));x=y
  t0+=d
T=t0
fmt=lambda t:'%d:%02d:%02d.%02d'%(t//3600,t%3600//60,int(t%60),int(t*100)%100)
ass='''[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: L,Inter,54,&H00FFFFFF,&H00FFFFFF,&H00451F0B,&HB0060F24,1,0,0,0,100,100,0,0,3,18,0,2,80,80,120,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
'''+''.join(f'Dialogue: 0,{fmt(a)},{fmt(min(b,T))},L,,0,0,0,,{tx}\n' for a,b,tx in cues)
open('legenda.ass','w').write(ass)
# clipes de imagem com zoom lento
for i,s in enumerate(S):
  f='slide%02d.png'%i;o='clip%02d.mp4'%i;N=int(s['d']*FPS)
  subprocess.run(['ffmpeg','-y','-v','error','-loop','1','-i',f,'-vf',f"scale=2160:3840,zoompan=z='1+0.035*on/{N}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={N}:s=1080x1920:fps={FPS},fade=t=in:st=0:d=0.25,fade=t=out:st={s['d']-0.25:.2f}:d=0.25,format=yuv420p",'-frames:v',str(N),'-c:v','libx264','-preset','veryfast','-crf','20',o],check=True)
open('clips.txt','w').write(''.join("file 'clip%02d.mp4'\n"%i for i in range(len(S))))
# voz: cada trecho começa 0,25 s depois do início da cena
open('voz.txt','w').write('')
parts=[]
for i,s in enumerate(S):
  o='v%02d.wav'%i;subprocess.run(['ffmpeg','-y','-v','error','-i',s['a']+'.mp3','-af',f"adelay=250|250,apad=whole_dur={s['d']:.3f}",'-ar','44100','-ac','2',o],check=True);parts.append(o)
open('voz.txt','w').write(''.join(f"file '{p}'\n" for p in parts))
subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-i','voz.txt','-c','copy','voz.wav'],check=True)
print('total',round(T,1))
json.dump(S,open('slides.json','w'),ensure_ascii=False)
open('total.txt','w').write(str(T))
