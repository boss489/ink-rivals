#!/usr/bin/env python3
"""Reproducible, wholly original INK RIVALS soundtrack.
No samples, MIDI, external melodies or downloads. Render with NumPy, SciPy, ffmpeg.
MP3 LAME gapless metadata retains an integral number of bars after decoding.
"""
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt
import json, math, subprocess, tempfile, wave, hashlib
RATE=32000
OUT=Path(__file__).resolve().parents[1]/'public'/'audio'
OUT.mkdir(parents=True,exist_ok=True)
TAU=2*np.pi
# Different harmonic worlds, rhythm grids and motifs; each 24-bar loop has
# three eight-bar sections, plus a fill before the wrap into its first phrase.
TRACKS={
    'menu': dict(bpm=104,key=45, chords=[(0,0,3,7,10),(8,0,4,7,11),(3,0,4,7,10),(10,0,4,7,10)], motif=[(0,0),(1.5,7),(2.5,10),(3.25,5)], drum='halftime', seed=719),
    'dojo': dict(bpm=116,key=48, chords=[(0,0,3,7,9),(5,0,3,7,10),(8,0,4,7,11),(10,0,2,7,10)], motif=[(.5,3),(1.25,7),(2.75,12),(3.5,10)], drum='break', seed=821),
    'sunset': dict(bpm=138,key=43,chords=[(0,0,3,7,10),(3,0,4,7,9),(8,0,4,7,11),(5,0,3,7,10)],motif=[(0,12),(0.75,7),(1.5,15),(2.5,10),(3,7)],drum='drive',seed=139),
    'city': dict(bpm=146,key=41,chords=[(0,0,3,7,10),(6,0,4,7,10),(8,0,4,7,11),(3,0,3,7,10)],motif=[(.25,7),(1,13),(1.75,10),(2.75,3),(3.5,12)],drum='sync',seed=297),
    'citadel': dict(bpm=128,key=40,chords=[(0,0,3,7,10),(1,0,4,7,11),(8,0,4,7,11),(7,0,4,7,10)],motif=[(0,0),(1.25,13),(2,10),(3.25,7)],drum='war',seed=667),
    'climax': dict(bpm=156,key=42,chords=[(0,0,3,7,10),(8,0,4,7,10),(6,0,4,7,10),(7,0,4,7,10)],motif=[(0,12),(.5,7),(1.25,13),(2,15),(2.5,10),(3.25,7)],drum='rush',seed=975),
}
def midi(n): return 440*2**((n-69)/12)
def t_for(seconds): return np.arange(max(2,round(seconds*RATE)),dtype=np.float64)/RATE
def envelope(t, attack=.004, decay=.2, release=.08):
    end=t[-1]+1/RATE
    return np.minimum(t/max(attack,1e-4),1)*np.exp(-t/max(decay,1e-4))*np.minimum(np.maximum((end-t)/release,0),1)
def filt(x, kind, freq, order=2):
    return sosfilt(butter(order,freq,fs=RATE,btype=kind,output='sos'),x)
def kick(rng,heavy=False):
    t=t_for(.44 if heavy else .31)
    phase=TAU*(47*t+(125 if heavy else 91)*.031*(1-np.exp(-t/.031)))
    body=np.sin(phase)*np.exp(-t/(.135 if heavy else .088))
    snap=filt(rng.normal(0,1,len(t)),'highpass',3300)*np.exp(-t/.010)*.095
    return (body+snap)*envelope(t,.004,1.3,.06)
def snare(rng,war=False):
    t=t_for(.34 if war else .25)
    n=filt(rng.normal(0,1,len(t)),'bandpass',[820,7100])
    tone=np.sin(TAU*(155*t+25*.025*(1-np.exp(-t/.025))))
    return (n*.59*np.exp(-t/.079)+tone*.54*np.exp(-t/.073))*envelope(t,.003,1,.035)
def hat(rng,openhat=False):
    t=t_for(.24 if openhat else .065)
    n=filt(rng.normal(0,1,len(t)),'highpass',5500)
    metal=sum(np.sin(TAU*f*t) for f in (3720,4979,6217,8029))/4
    return (n*.63+metal*.19)*envelope(t,.002,.085 if openhat else .024,.018)
def tom(rng,pitch=97):
    t=t_for(.43)
    ph=TAU*(pitch*t+68*.055*(1-np.exp(-t/.055)))
    n=filt(rng.normal(0,1,len(t)),'bandpass',[470,3600])
    return (np.sin(ph)*.85+np.sin(2.03*ph)*.15*np.exp(-t/.09)+n*.19*np.exp(-t/.029))*envelope(t,.007,.17,.04)
def bass(note,seconds,drive):
    t=t_for(seconds); f=midi(note)
    phase=TAU*f*t
    x=.71*np.sin(phase)+.25*np.sin(2*phase)*np.exp(-t/.22)+.12*np.sin(3*phase)*np.exp(-t/.15)+.08*np.sin(4*phase)
    x=np.tanh(x*(1.5 if drive else .9))
    return x*envelope(t,.009,.43,.055)
def pad(note,seconds):
    t=t_for(seconds); f=midi(note)
    x=(.46*np.sin(TAU*f*t)+.19*np.sin(TAU*f*1.0027*t+.6)+.16*np.sin(TAU*f*.9971*t-1.2))
    x+=.16*np.sin(TAU*f*2*t+.6*np.sin(TAU*.28*t))+.055*np.sin(TAU*f*3*t)
    env=np.minimum(t/.28,1)*np.minimum((t[-1]+1/RATE-t)/.43,1)
    return x*env*(.83+.17*np.sin(TAU*.37*t+.6))
def pluck(note,seconds,color=0):
    t=t_for(seconds);f=midi(note)
    phase=TAU*f*t
    if color==0: # struck tine / articulated strings
        x=np.sin(phase+1.15*np.sin(2.008*phase)*np.exp(-t/.092))*.65
        x+=.16*np.sin(3.01*phase)*np.exp(-t/.17)+.085*np.sin(5.02*phase)*np.exp(-t/.09)
    elif color==1: # neon FM electric lead
        x=np.sin(phase+.52*np.sin(phase*3)*np.exp(-t/.29))*.69+.17*np.sin(phase*2)+.11*np.sin(phase*.501)
    else: # distressed bell/low string combination
        x=.65*np.sin(phase)+.19*np.sin(2.015*phase)*np.exp(-t/.22)+.18*np.sin(phase+1.7*np.sin(phase*1.41)*np.exp(-t/.085))
    return x*envelope(t,.006,.24 if color==0 else .32,.045)
class Loop:
    def __init__(self, seconds):
        self.n=round(seconds*RATE); self.mix=np.zeros((self.n,2),dtype=np.float32)
    def add(self, signal,seconds,level,pan=0,echo=0):
        start=round(seconds*RATE)%self.n; v=signal.astype(np.float32)*level
        gains=np.array([math.cos((pan+1)*np.pi/4),math.sin((pan+1)*np.pi/4)],dtype=np.float32)
        while len(v):
            n=min(len(v),self.n-start); self.mix[start:start+n]+=v[:n,None]*gains
            v=v[n:];start=0
        if echo:
            self.add(signal,seconds+.19,level*echo,-pan*.9)
            self.add(signal,seconds+.38,level*echo*.45,pan*.45)
def score(name,cfg):
    bpm=cfg['bpm']; beat=60/bpm; bars=24; key=cfg['key']; kind=cfg['drum']; rng=np.random.default_rng(cfg['seed'])
    a=Loop(4*bars*beat)
    k=kick(rng,kind in ('war','rush')); s=snare(rng,kind=='war')
    h=[hat(rng) for _ in range(4)]; oh=hat(rng,True); low=tom(rng,87); high=tom(rng,129)
    drive=kind not in ('halftime','break')
    for bar in range(bars):
        pos=bar*4; section=bar//8; ch=cfg['chords'][bar%len(cfg['chords'])]
        root=key+ch[0]; degrees=ch[1:]; lift=section==1 or section==2 and bar%4!=3
        # Pads and occasional inverted voicings avoid a repetitive block chord.
        voicing=[root+12+d for d in degrees]
        if bar%8>=4: voicing[0]+=12
        for j,n in enumerate(voicing):
            a.add(pad(n,beat*4.62),(pos-.20)*beat,.071 if kind=='halftime' else .053,(-.56,-.19,.25,.64)[j])
        ks={'halftime':[0,2.5], 'break':[0,1.5,2.75], 'drive':[0,1,2,3], 'sync':[0,.75,1.5,2.5,3.25], 'war':[0,2,2.75], 'rush':[0,1,2,2.75,3.5]}[kind]
        if not lift and bar%8 in (3,): ks=ks[:2]
        for j,b in enumerate(ks):
            a.add(k,(pos+b)*beat,(.23 if drive else .18)*(1 if j==0 else .87))
        for b in ([2,3.75] if kind=='halftime' else [1,3]):
            a.add(s,(pos+b)*beat,.125 if kind=='war' else .113,-.11)
        subdivisions=4 if kind in ('sync','rush') and lift else 2
        for j in range(4*subdivisions):
            if subdivisions==4 and j%4==1 and bar%2==0: continue
            b=j/subdivisions
            a.add(h[j%4],(pos+b)*beat+.007*(j%2),(.039 if j%2==0 else .024)*(.85 if not lift else 1),.43 if j%2 else -.27)
        if lift:
            a.add(oh,(pos+3.5)*beat,.048,.42)
        if bar%8 in (3,7) or kind=='war':
            for i,b in enumerate([2.5,3,3.5,3.75] if bar%8==7 else [.5,2.5]):
                a.add(high if i%2 else low,(pos+b)*beat,.12 if kind=='war' else .082,(-.36,.31)[i%2])
        if kind in ('halftime','war'):
            bs=[(0,0,1.35),(1.75,0,.65),(2.5,7,.67),(3.5,0,.42)]
        else:
            bs=[(0,0,.43),(.5,0,.4),(1.5,7,.4),(2,0,.43),(2.75,0,.37),(3.25,12,.45)]
        if bar%8 in (3,7): bs[-1]=(3.5,2,.43)
        for b,n,l in bs:
            a.add(bass(root-12+n,beat*l,drive),(pos+b)*beat,.105 if drive else .113)
        # Original leitmotifs emerge in alternate measures with deliberate
        # call-and-response, inversion and final variation (not stock loops).
        if bar%4 in (0,2) or section==1:
            motif=cfg['motif']; color=1 if kind in ('sync','rush') else 2 if kind=='war' else 0
            for j,(b,d) in enumerate(motif):
                if bar%4==2 and j%2: d=degrees[(j+1)%len(degrees)]+12
                if section==2 and j==len(motif)-1: d+=7
                if bar%8==7 and b>=3: continue
                note=key+12+d+(0 if kind=='halftime' else 12)
                a.add(pluck(note,beat*.83,color),(pos+b)*beat,.073 if lift else .058,(-.3,.4)[j%2],.25)
        if section==1 or kind in ('drive','rush') and bar%4==3:
            for j,b in enumerate([.5,1.5,2.25,3.25]):
                a.add(pluck(root+12+degrees[j%len(degrees)],beat*.55,0),(pos+b)*beat,.037,.53 if j%2 else -.5,.20)
    return a.mix
def sting(won):
    a=Loop(2.6); rng=np.random.default_rng(931 if won else 939); b=.32
    motif=[(0,48),(.5,55),(1,60),(1.5,64),(2.5,67)] if won else [(0,55),(.75,51),(1.5,48),(2.5,44)]
    for i,(t,n) in enumerate(motif):
        a.add(pluck(n+12,.48,1 if won else 2),t*b,.19,(-.2,.30)[i%2],.19)
        a.add(tom(rng,115-i*7),t*b,.08)
    chord=[48,55,60,64] if won else [44,48,51,55]
    for j,n in enumerate(chord): a.add(pad(n,1.22),.92,.105,-.6+j*.4)
    a.add(kick(rng,True),.012,.20)
    a.mix[:round(.012*RATE)]*=np.linspace(0,1,round(.012*RATE))[:,None]
    a.mix[-round(.25*RATE):]*=np.linspace(1,0,round(.25*RATE))[:,None]
    return a.mix
def finish(m):
    # No DC, subsonic headroom, gentle saturation and consistent RMS. Circular
    # notes overlap the loop boundary; taper just 8 ms to remove codec clicks.
    m-=m.mean(axis=0)
    m=m*.92
    m=np.tanh(m*1.55)
    peak=float(np.max(np.abs(m))); rms=float(np.sqrt(np.mean(m*m)))
    m*=min(.76/max(peak,1e-9),.145/max(rms,1e-9))
    n=round(.008*RATE)
    taper=np.sin(np.linspace(0,np.pi/2,n))**2
    m[:n]*=taper[:,None];m[-n:]*=taper[::-1,None]
    return m
def encode(name,m,bpm=None):
    m=finish(m)
    path=OUT/(name+'.mp3')
    with tempfile.TemporaryDirectory() as d:
        tmp=Path(d)/'music.wav'
        with wave.open(str(tmp),'wb') as w:
            w.setnchannels(2);w.setsampwidth(2);w.setframerate(RATE)
            w.writeframes(np.rint(np.clip(m,-1,1)*32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(tmp),'-c:a','libmp3lame','-b:a','96k','-write_xing','1','-map_metadata','-1',str(path)],check=True)
    raw=subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(path),'-f','f32le','-acodec','pcm_f32le','-'])
    d=np.frombuffer(raw,dtype='<f4').reshape(-1,2)
    peak=float(np.max(np.abs(d)));rms=float(np.sqrt(np.mean(d*d)))
    assert len(d)==len(m),(name,len(d),len(m))
    assert peak<.94 and rms>.025
    return dict(bpm=bpm,seconds=round(len(d)/RATE,5),samples=len(d),bytes=path.stat().st_size,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),peak=round(peak,5),rmsDb=round(20*np.log10(rms),2),edgeDelta=round(float(np.max(np.abs(d[0]-d[-1]))),6),overloads=int(np.sum(np.abs(d)>=1)))
def main():
    report={}
    for name,cfg in TRACKS.items():
        report[name]=encode(name,score(name,cfg),cfg['bpm'])
        print(name,report[name],flush=True)
    for name in ('win','loss'):
        report[name]=encode(name,sting(name=='win'))
        print(name,report[name],flush=True)
    (OUT/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
if __name__=='__main__':main()
