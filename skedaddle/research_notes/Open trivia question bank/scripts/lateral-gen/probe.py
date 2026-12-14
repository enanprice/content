import sys,re; sys.path.insert(0,'/tmp/claude-0/-home-user-content/815c5b26-e016-517b-93d9-b0a407bceea8/scratchpad/gen')
from sets import *
L=lambda s: re.sub(r'[^a-z]','',s.lower().replace('the ','',1) if s.lower().startswith('the ') else s.lower())
def cq(pred):
    out=[]
    for names in COUNTRIES:
        q=[n for n in names if pred(n)]
        if q: out.append(q)
    return out
show=lambda t,x: print(t,len(x),x,"\n")
show("land",cq(lambda n:'land' in L(n)))
show("Z",cq(lambda n:'z' in L(n)))
show("four",cq(lambda n:len(L(n))==4))
show("double",cq(lambda n:re.search(r'(.)\1',L(n))))
show("samefirstlast",cq(lambda n:L(n)[0]==L(n)[-1]))
prim=[c[0] for c in COUNTRIES]
allnames=[(i,n) for i,c in enumerate(COUNTRIES) for n in c]
cont=[]
for i,c in enumerate(COUNTRIES):
    for n in c:
        for j,m in allnames:
            if j!=i and len(L(m))>=4 and L(m) in L(n): cont.append((n,m))
show("contains",cont)
st=[s for s in US_STATES]
show("us4",[s for s in st if len(L(s))==4]); show("us5",[s for s in st if len(L(s))==5])
show("us2word",[s for s in st if ' ' in s]); show("usdouble",[s for s in st if re.search(r'(.)\1',L(s))])
show("ussame",[s for s in st if L(s)[0]==L(s)[-1]])
E=ELEMENTS+['Sulphur','Cesium','Aluminum']
show("on",[e for e in E if e.endswith('on')]); show("ine",[e for e in E if e.endswith('ine')]); show("4",[e for e in E if len(e)==4])
months="january february march april may june july august september october november december"
show("notmonth",[ch for ch in "abcdefghijklmnopqrstuvwxyz" if ch not in months])
import math
isp=lambda n:n>1 and all(n%k for k in range(2,int(n**.5)+1))
show("p50-100",[n for n in range(51,100) if isp(n)])
show("sq",[n*n for n in range(1,20) if 100<n*n<200])
show("pow2",[2**k for k in range(1,20) if 100<2**k<10000])
show("3f",[n for n in range(1,100) if sum(1 for d in range(1,n+1) if n%d==0)==3])
show("emirp2",[n for n in range(10,100) if isp(n) and isp(int(str(n)[::-1]))])
show("dig10",[n for n in range(10,100) if n//10+n%10==10])
show("nps",[n for n in range(1,21) if not isp(n) and int(n**.5)**2!=n])
