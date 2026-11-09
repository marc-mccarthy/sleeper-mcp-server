import json,sys
import numpy as np
from scipy.optimize import linear_sum_assignment
D=json.load(open(sys.argv[1])); S=D["SLOT"]; out=[]
for c in D["CASES"]:
    slots,pool=c["slots"],c["pool"]
    n,m=len(slots),len(pool)
    M=np.zeros((n,m+n))
    for i,s in enumerate(slots):
        ok=set(S.get(s,[s]))
        for j,p in enumerate(pool): M[i,j]=p["proj"] if ok & set(p["positions"]) else -1e9
    r,cidx=linear_sum_assignment(M,maximize=True)
    out.append({"tag":c["tag"],"exact":round(float(sum(max(0,M[i,j]) for i,j in zip(r,cidx))),2),"got":c["got"]})
print(json.dumps(out))
