import json, sys, urllib.request, os
B="https://girisimciengelli.org.tr/wp-json/wp/v2/"
out=sys.argv[1]
def get(url):
    req=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0 (site-migration)"})
    with urllib.request.urlopen(req,timeout=60) as r:
        return json.load(r), r.headers
for t in ["posts","pages","categories","tags","media","cpt_team","cpt_testimonials","comments","menu-items","menus","navigation"]:
    items=[]; p=1
    try:
        while True:
            d,h=get(f"{B}{t}?per_page=100&page={p}")
            if not isinstance(d,list): break
            items+=d
            if p>=int(h.get("X-WP-TotalPages","1")): break
            p+=1
    except Exception as e:
        print(t,"ERR",e); 
    json.dump(items,open(os.path.join(out,t+".json"),"w"),ensure_ascii=False,indent=1)
    print(t,len(items))
