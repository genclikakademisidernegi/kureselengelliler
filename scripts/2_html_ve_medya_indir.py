import json, sys, os, urllib.request, urllib.parse, concurrent.futures as cf
root=sys.argv[1]; raw=os.path.join(root,"raw")
H={"User-Agent":"Mozilla/5.0 (site-migration)"}
def fetch(url,dest):
    if os.path.exists(dest) and os.path.getsize(dest)>0: return dest,"skip"
    os.makedirs(os.path.dirname(dest),exist_ok=True)
    try:
        with urllib.request.urlopen(urllib.request.Request(urllib.parse.quote(url,safe=":/%?=&"),headers=H),timeout=120) as r, open(dest,"wb") as f: f.write(r.read())
        return dest,"ok"
    except Exception as e: return url,f"ERR {e}"
jobs=[]
urls=set(["https://girisimciengelli.org.tr/"])
for t in ["pages","posts","cpt_team"]:
    for x in json.load(open(os.path.join(raw,t+".json"))): urls.add(x["link"])
for c in json.load(open(os.path.join(raw,"categories.json"))): urls.add(c["link"])
for u in urls:
    p=urllib.parse.urlparse(u).path.strip("/") or "index"
    jobs.append((u,os.path.join(root,"html",p.replace("/","__")+".html")))
for m in json.load(open(os.path.join(raw,"media.json"))):
    u=m["source_url"]; p=urllib.parse.urlparse(u).path.split("/wp-content/uploads/",1)[-1]
    jobs.append((u,os.path.join(root,"uploads",urllib.parse.unquote(p))))
with cf.ThreadPoolExecutor(6) as ex:
    res=list(ex.map(lambda j: fetch(*j), jobs))
bad=[r for r in res if r[1].startswith("ERR")]
print(len(jobs),"jobs,",len(bad),"errors"); [print(b) for b in bad]
