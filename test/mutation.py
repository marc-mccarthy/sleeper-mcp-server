import os,shutil,subprocess,sys,tempfile
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def run(name,M,checks,timeout):
    """Injects each bug of M into a temporary copy of the server, never the real file, and runs the checks there."""
    with tempfile.TemporaryDirectory(prefix="mutation-") as tmp:
        for d in ("src","test"): shutil.copytree(os.path.join(ROOT,d),os.path.join(tmp,d))
        shutil.copy(os.path.join(ROOT,"package.json"),tmp)
        os.symlink(os.path.join(ROOT,"node_modules"),os.path.join(tmp,"node_modules"))
        src=os.path.join(tmp,"src","worker.js"); orig=open(src).read()
        def passes(): return all(subprocess.run(["node",*c],cwd=tmp,capture_output=True,timeout=timeout).returncode==0 for c in checks)
        if not passes(): sys.exit(f"{name}: the unmodified code fails its checks, so no result would mean anything")
        caught=0
        for bug,a,b in M:
            if orig.count(a)!=1: print("SKIP(not unique)",bug,orig.count(a)); continue
            open(src,"w").write(orig.replace(a,b))
            ok=passes()
            print("SURVIVED" if ok else "CAUGHT",bug,flush=True); caught+=not ok
        print(f"{name}: {caught}/{len(M)} caught")
        if caught<len(M): sys.exit(1)
