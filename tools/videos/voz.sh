export SSL_CERT_FILE=/root/.ccr/ca-bundle.crt
P="${HTTPS_PROXY:-$https_proxy}"
python3 -c "
import sys;sys.path.insert(0,'.');from cenas import V
for k,l in V.items():
  for i,t in l: open(i+'.txt','w').write(t)
"
for f in n?.txt f?.txt; do i=${f%.txt}; [ -s $i.mp3 ] || edge-tts --proxy "$P" --voice pt-BR-AntonioNeural --rate=-3% --file $f --write-media $i.mp3 --write-subtitles $i.srt 2>&1 | tail -1; done
for f in *.mp3; do printf "%s %s\n" $f $(ffprobe -v error -show_entries format=duration -of csv=p=0 $f); done
