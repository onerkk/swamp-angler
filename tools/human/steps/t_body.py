import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys;pass
import body,numpy as np
A='macrodetails/';fy='female-young-'
def fig(muscle,weight,ideal,cup,firm,tall=0,race=(.5,.5)):
    """體型：muscle/weight 0 最小、.5 平均、1 最大；官方參數做雙線性混合"""
    P={A+'caucasian-female-young':race[0],A+'asian-female-young':race[1]}
    mix=lambda x,n:{('min'+n):max(0,1-2*x),('average'+n):1-abs(2*x-1),('max'+n):max(0,2*x-1)}
    for m,a in mix(muscle,'muscle').items():
        for w,b in mix(weight,'weight').items():
            k=a*b
            if k<=0:continue
            P[A+f'universal-{fy}{m}-{w}']=k
            P[A+f'proportions/{fy}{m}-{w}-{"ideal" if ideal>0 else "uncommon"}proportions']=k*abs(ideal)
            if tall:P[A+f'height/{fy}{m}-{w}-{"max" if tall>0 else "min"}height']=k*abs(tall)
            for c,d in mix(cup,'cup').items():
                for r,e in mix(firm,'firmness').items():
                    if d*e>0 and not(c=='averagecup' and r=='averagefirmness'):P[f'breast/{fy}{m}-{w}-{c}-{r}']=k*d*e
    return P
if __name__=='__main__':
    P=fig(.55,.36,1,.66,.85,.1);P.update({'measure/measure-waist-circ-decr':.35,'measure/measure-hips-circ-incr':.12,'measure/measure-neck-circ-decr':.3,'measure/measure-shoulder-dist-decr':.15})
    d=body.build(P);np.savez(WORK+'mer_body.npz',**{k:v for k,v in d.items() if v is not None});print(d['v'].min(0),d['v'].max(0),len(d['v']),len(d['f']),dict(zip(d['bones'],np.round(d['head'],3).tolist()))['Bip01 Head'])
    P=fig(.25,.0,.4,.3,.4,.0,(.15,.85));P.update({'measure/measure-neck-height-incr':.5,'armslegs/*-hand-fingers-length-incr':.9,'armslegs/*-hand-fingers-diameter-decr':.5,'measure/measure-upperarm-circ-decr':.4})
    d=body.build(P);np.savez(WORK+'gh_body.npz',**{k:v for k,v in d.items() if v is not None});print(d['v'].min(0),d['v'].max(0))
