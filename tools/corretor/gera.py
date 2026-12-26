import subprocess,unicodedata
# Gera crm/corretor.txt (lista de palavras do corretor do Atendimento, da mais usada para a menos usada).
# Precisa: pip install wordfreq spylls ; npm pack dictionary-pt (abrir em pk/). Fontes: wordfreq (CC BY-SA 4.0) e VERO pt-BR (LGPL/MPL).
from wordfreq import word_frequency as f,top_n_list
ws=[x for x in top_n_list('pt',90000) if x.isalpha()]
from spylls.hunspell import Dictionary
from multiprocessing import Pool
D=Dictionary.from_files('pk/package/index')
def ck(l):return [w for w in l if not(D.lookup(w))]
import os
with Pool(os.cpu_count()) as p:ruim={w for r in p.imap_unordered(ck,[ws[i:i+1000] for i in range(0,len(ws),1000)]) for w in r}
ok=[w for w in ws if w not in ruim]
sem=lambda s:''.join(c for c in unicodedata.normalize('NFD',s) if not unicodedata.combining(c))
g={}
for w in ok:
    if sem(w)!=w:g.setdefault(sem(w),[]).append(w)
tira={w for w in ok if w in g and max(f(x,'pt') for x in g[w])>=6*f(w,'pt')}
print(len(ok),len(tira),'tira ex:',[w for w in ok if w in tira][:80])
ex='paçoca paçocas paçoquinha bolachinha bolachinhas mercadinho mercadinhos bomboniere bombonieres fardo fardos cocada cocadas rapadura amendoim moleque goiabada pix boleto boletos zap whatsapp link ok pra pro pras pros tá tô né oi olá opa blz site app email reposição repor'.split()
fim=[w for w in ok if w not in tira]
s=set(fim);fim=fim[:400]+[x for x in ex if x not in s]+fim[400:]
fim=[w for w in fim if len(w)>1 or w in 'aeoéàó'][:45000]
fim+=[x for x in ex if x not in set(fim)]
open('corretor.txt','w').write('\n'.join(fim));print(len(fim))
for t in 'esta está amanha ate voce nao ja sabado terca preco entao tambem obrigado voces pedio pedidu entrega quizer ce e é bairro rua açucar açúcar vlamir'.split():print(t,t in set(fim),end='; ')
