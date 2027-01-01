import json,collections
d=json.load(open('dl/usab/data-raw/historical/histcounties.geojson'))
S=['Pennsylvania','Pennsylvania Colony','Delaware','Delaware Colony','Maryland','Maryland Colony','Virginia','Virginia Colony','West Virginia','North Carolina','North Carolina Colony','New Jersey','New Jersey Colony','New York','New York Colony','Ohio','Kentucky','Connecticut','Connecticut Colony','Tennessee','Indiana','Indiana Territory','Illinois','Illinois Territory']
end=lambda s:18801231 if s.startswith('Penn') else 18501231
o=[]
c=collections.Counter()
for f in d['features']:
    p=f['properties'];s=p['STATE_TERR']
    if s not in S and 'erritory' not in s and 'District' not in s and 'New Sweden' not in s: continue
    if s in S and p['START_N']<=end(s):
        if s.startswith('Conn') and 'WESTM' not in p['NAME']: continue
        o.append(f); c[s]+=1
print(c,len(o))
oth=collections.Counter(f['properties']['STATE_TERR'] for f in d['features'] if f['properties']['STATE_TERR'] not in S); print(oth)
json.dump({'type':'FeatureCollection','features':o},open('cty.geojson','w'))
for f in o:
    p=f['properties']
    if p['STATE_TERR'].startswith('Conn') or p['NAME'].startswith(('YOHO','MONONG','PA NCA')) and p['START_N']<18200000 or (p['STATE_TERR'].startswith('Penn') and p['START_N']<17600000): print(p['STATE_TERR'],p['NAME'],p['START_N'],p['END_N'],p['AREA_SQMI'],p['CNTY_TYPE'],p['CHANGE'][:150])
