import json,re,collections
d=json.load(open('cty.geojson'));dd=json.load(open('dl/usab/data-raw/historical/histcounties.geojson'))
F=d['features']
# Northwest / Southwest Territory counties carry the Ohio valley and Tennessee before statehood
F+=[f for f in dd['features'] if f['properties']['STATE_TERR'] in('Northwest Territory','Southwest Territory')]
AB={'Pennsylvania':'PA','Delaware':'DE','Maryland':'MD','Virginia':'VA','West Virginia':'WV','North Carolina':'NC','New Jersey':'NJ','New York':'NY','Ohio':'OH','Kentucky':'KY','Connecticut':'CT','Tennessee':'TN','Indiana':'IN','Illinois':'IL','Indiana Territory':'IN Terr.','Illinois Territory':'IL Terr.','Northwest Territory':'NW Terr.','Southwest Territory':'SW Terr.'}
g=collections.defaultdict(list)
for f in F:
    p=f['properties']; g[p['ID']].append(f)
out=[]
def key(f): return json.dumps(f['geometry'])
for k,v in g.items():
    v.sort(key=lambda f:f['properties']['START_N']); cur=None
    for f in v:
        p=f['properties'];st=AB[p['STATE_TERR'].replace(' Colony','')]
        n=p['NAME']
        if cur and key(cur['f'])==key(f) and cur['n']==n and cur['s']==st: cur['e']=p['END_N']; continue
        cur={'f':f,'n':n,'s':st,'b':p['START_N'],'e':p['END_N'],'c':p['CHANGE'],'a':p['AREA_SQMI'],'t':p['CNTY_TYPE']}; out.append(cur)
for i in (1,): pass
fc=[{'type':'Feature','geometry':o['f']['geometry'],'properties':{q:o[q] for q in 'nsbecat'}} for o in out]
pa=[f for f in fc if f['properties']['s'] in('PA','CT')]; ot=[f for f in fc if f not in pa]
json.dump({'type':'FeatureCollection','features':fc},open('cty2.geojson','w'))
print(len(fc),len(pa),collections.Counter(f['properties']['t'] for f in fc))
print(collections.Counter(re.sub(r'[A-Z(][A-Z .()\']+','#',f['properties']['c'])[:40] for f in fc).most_common(25))
